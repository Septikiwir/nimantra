import { createHash, createHmac } from "crypto";
import {
  assetsBaseUrl,
  mediaBackendFromEnv,
  type MediaBackend,
} from "@/lib/media-url";
import { encodeR2ObjectPath } from "@/lib/r2-path";

// Tahap 3 migrasi media (2026-12-28): lapisan storage dual-write.
// - Upload selalu menulis ke Supabase Storage (jalur lama, tidak
//   berubah) dan, bila env R2 lengkap, menyalin byte yang sama ke
//   bucket R2 dengan path yang sama persis.
// - MEDIA_BACKEND hanya menentukan URL yang disajikan: "supabase"
//   (default) URL lama, "r2" URL assets.ulemika.id. Membalik flag
//   adalah rollback seketika; salinan di kedua backend tetap ada.
// - Bila flag "r2" tetapi salinan R2 gagal, upload digagalkan dan
//   salinan Supabase dibersihkan: tidak ada URL assets yang menunjuk
//   file kosong. Bila flag masih "supabase", kegagalan salinan R2
//   hanya dicatat log agar operasional lama tidak berhenti sebelum
//   flip; skrip copy-media-to-r2 menambal kekurangannya.
// - Hapus menghapus dari kedua backend; kegagalan R2 menggagalkan
//   hapus (kuota belum dibebaskan) agar tidak ada salinan publik yatim.
// R2 diakses via S3 API dengan SigV4 ringan (crypto + fetch), tanpa
// dependensi baru agar bundle tetap kecil untuk tahap hosting nanti.

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

type SupabaseBucket = {
  upload: (
    path: string,
    buffer: Buffer,
    options: { contentType: string; cacheControl: string; upsert: boolean }
  ) => Promise<{ error: { message: string } | null }>;
  remove: (paths: string[]) => Promise<{ error: { message: string } | null }>;
  getPublicUrl: (path: string) => { data: { publicUrl: string } };
};

export type SupabaseStorageClient = {
  storage: { from: (bucket: string) => SupabaseBucket };
};

export function r2ConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): R2Config | null {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = env.R2_BUCKET?.trim();
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

/**
 * Satu request S3 SigV4 ke R2 (PUT/DELETE/HEAD objek). HEAD yang
 * menjawab 404 dikembalikan apa adanya (objek belum ada adalah
 * jawaban sah untuk pemeriksaan salinan); kegagalan lain melempar.
 */
export async function r2Request(
  config: R2Config,
  method: "PUT" | "DELETE" | "HEAD",
  path: string,
  body?: Buffer,
  contentType?: string,
  fetchImpl: typeof fetch = fetch,
  options: { metaSha256?: string } = {}
): Promise<Response> {
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  // Encoding SigV4 ketat (kurung/spasi ter-encode); lihat lib/r2-path.
  const encodedPath = encodeR2ObjectPath(path);
  const canonicalUri = `/${config.bucket}/${encodedPath}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body ?? Buffer.alloc(0));

  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (method === "PUT") {
    // Nama file unik per upload: cache satu tahun aman, sama seperti
    // cacheControl jalur Supabase lama.
    headers["cache-control"] = "public, max-age=31536000, immutable";
    if (contentType) headers["content-type"] = contentType;
    if (options.metaSha256) headers["x-amz-meta-sha256"] = options.metaSha256;
  }
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders =
    signedHeaderNames.map((name) => `${name}:${headers[name]}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${config.secretAccessKey}`, dateStamp), "auto"), "s3"),
    "aws4_request"
  );
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");

  const response = await fetchImpl(`https://${host}${canonicalUri}`, {
    method,
    headers: {
      ...headers,
      authorization:
        `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, ` +
        `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    body: body ? new Uint8Array(body) : undefined,
  });
  if (!response.ok && !(method === "HEAD" && response.status === 404)) {
    throw new Error(`R2 ${method} gagal: HTTP ${response.status}`);
  }
  return response;
}

export type UploadMediaResult = {
  publicUrl: string;
  backend: MediaBackend;
  /** True bila salinan R2 terkonfirmasi tertulis. */
  r2Copied: boolean;
};

export async function uploadMedia(input: {
  supabase: SupabaseStorageClient;
  path: string;
  buffer: Buffer;
  contentType: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<UploadMediaResult> {
  const env = input.env ?? process.env;
  const backend = mediaBackendFromEnv(env);
  const config = r2ConfigFromEnv(env);
  if (backend === "r2" && !config) {
    throw new Error(
      "MEDIA_BACKEND=r2 tetapi env R2 belum lengkap; upload ditolak agar tidak ada URL assets kosong."
    );
  }

  const bucket = input.supabase.storage.from("invitations");
  const { error } = await bucket.upload(input.path, input.buffer, {
    contentType: input.contentType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(error.message);

  let r2Copied = false;
  if (config) {
    try {
      await r2Request(
        config,
        "PUT",
        input.path,
        input.buffer,
        input.contentType,
        input.fetchImpl
      );
      r2Copied = true;
    } catch (r2Error) {
      if (backend === "r2") {
        // URL yang akan disajikan menunjuk R2: jangan tinggalkan
        // salinan Supabase tanpa metadata yang sah.
        await bucket.remove([input.path]).catch(() => undefined);
        throw r2Error;
      }
      console.error(
        "[storage] salinan R2 gagal (flag masih supabase, upload tetap sah):",
        r2Error instanceof Error ? r2Error.message : r2Error
      );
    }
  }

  const publicUrl =
    backend === "r2"
      ? `${assetsBaseUrl(env)}/${input.path}`
      : bucket.getPublicUrl(input.path).data.publicUrl;
  return { publicUrl, backend, r2Copied };
}

export async function removeMedia(input: {
  supabase: SupabaseStorageClient;
  path: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const env = input.env ?? process.env;
  const backend = mediaBackendFromEnv(env);
  const config = r2ConfigFromEnv(env);
  if (backend === "r2" && !config) {
    throw new Error(
      "MEDIA_BACKEND=r2 tetapi env R2 belum lengkap; hapus ditolak agar salinan publik tidak yatim."
    );
  }
  // R2 dulu: bila gagal, file lama masih utuh dan hapus bisa diulang;
  // kuota belum dibebaskan oleh pemanggil.
  if (config) {
    await r2Request(config, "DELETE", input.path, undefined, undefined, input.fetchImpl);
  }
  const { error } = await input.supabase.storage
    .from("invitations")
    .remove([input.path]);
  if (error) throw new Error(error.message);
}
