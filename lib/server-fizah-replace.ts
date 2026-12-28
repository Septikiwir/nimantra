import { createHash } from "node:crypto";
import {
  FIZAH_CLEAN_SET,
  REPLACE_BATCH_MAX_BYTES,
  REPLACE_BATCH_MAX_FILES,
  mimeOf,
  planReplace,
  type CleanFile,
  type OldFile,
} from "@/lib/fizah-replace";
import { r2Request, type R2Config } from "@/lib/server-storage";

// Eksekutor replace fizah-hanif sekali pakai. Sumber byte adalah set
// bersih yang disajikan situs sendiri (/fizah-hanif/... dari repo);
// setiap file diverifikasi ukuran+sha256 terhadap manifest SEBELUM
// diunggah, lalu diverifikasi lagi di Supabase (unduh+hash) dan R2
// (HEAD ukuran+metadata checksum). File lama di luar manifest hanya
// dihapus pada fase hapus, setelah ke-31 file terverifikasi penuh di
// kedua backend pada panggilan yang sama. Idempoten/resume: unggah
// memakai upsert/PUT path sama, hapus file yang sudah tidak ada aman,
// cursor indeks manifest; berhenti di tengah tidak menghapus apa pun.

export type ReplaceBucket = {
  upload: (
    path: string,
    buffer: Buffer,
    options: { contentType: string; cacheControl: string; upsert: boolean }
  ) => Promise<{ error: { message: string } | null }>;
  remove: (paths: string[]) => Promise<{ error: { message: string } | null }>;
  download: (
    path: string
  ) => Promise<{ data: Blob | null; error: { message: string } | null }>;
};

export type ReplaceFailure = { path: string; error: string };
export type ReplaceResult = {
  phase: "upload" | "delete";
  attempted: number;
  uploaded: number;
  deleted: number;
  failures: ReplaceFailure[];
  nextCursor: number;
  done: boolean;
  remainingUpload: number;
  remainingDelete: number;
};

const sha256 = (buffer: Buffer) =>
  createHash("sha256").update(buffer).digest("hex");

async function uploadOne(input: {
  bucket: ReplaceBucket;
  config: R2Config;
  file: CleanFile;
  siteBase: string;
  fetchImpl: typeof fetch;
}): Promise<void> {
  const { bucket, config, file, siteBase, fetchImpl } = input;
  const response = await fetchImpl(`${siteBase}/${file.path}`);
  if (!response.ok) {
    throw new Error(`ambil set bersih gagal: HTTP ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length !== file.bytes || sha256(buffer) !== file.sha256) {
    throw new Error("byte set bersih tidak cocok manifest (ukuran/checksum)");
  }
  const mime = mimeOf(file.path);
  const { error } = await bucket.upload(file.path, buffer, {
    contentType: mime,
    cacheControl: "31536000",
    upsert: true,
  });
  if (error) throw new Error(`unggah Supabase gagal: ${error.message}`);
  await r2Request(config, "PUT", file.path, buffer, mime, fetchImpl, {
    metaSha256: file.sha256,
  });
  // Verifikasi kedua backend sebelum file ini dianggap selesai.
  const { data, error: downloadError } = await bucket.download(file.path);
  if (downloadError || !data) {
    throw new Error(
      `verifikasi Supabase gagal: ${downloadError?.message || "kosong"}`
    );
  }
  const stored = Buffer.from(await data.arrayBuffer());
  if (stored.length !== file.bytes || sha256(stored) !== file.sha256) {
    throw new Error("verifikasi Supabase tidak cocok (ukuran/checksum)");
  }
  const head = await r2Request(
    config,
    "HEAD",
    file.path,
    undefined,
    undefined,
    fetchImpl
  );
  if (
    !head.ok ||
    Number(head.headers.get("content-length")) !== file.bytes ||
    head.headers.get("x-amz-meta-sha256") !== file.sha256
  ) {
    throw new Error("verifikasi R2 tidak cocok (ukuran/checksum)");
  }
}

/** Verifikasi penuh sebelum hapus: 31 file utuh di kedua backend. */
async function verifyCleanSet(input: {
  bucket: ReplaceBucket;
  config: R2Config;
  oldFiles: OldFile[];
  fetchImpl: typeof fetch;
}): Promise<ReplaceFailure[]> {
  const failures: ReplaceFailure[] = [];
  const byPath = new Map(input.oldFiles.map((f) => [f.path, f.bytes]));
  for (const file of FIZAH_CLEAN_SET) {
    if (byPath.get(file.path) !== file.bytes) {
      failures.push({ path: file.path, error: "ukuran Supabase belum cocok" });
      continue;
    }
    const head = await r2Request(
      input.config,
      "HEAD",
      file.path,
      undefined,
      undefined,
      input.fetchImpl
    );
    if (
      !head.ok ||
      Number(head.headers.get("content-length")) !== file.bytes ||
      head.headers.get("x-amz-meta-sha256") !== file.sha256
    ) {
      failures.push({ path: file.path, error: "R2 belum terverifikasi" });
    }
  }
  return failures;
}

export async function replaceBatch(input: {
  bucket: ReplaceBucket;
  config: R2Config;
  oldFiles: OldFile[];
  cursor: number;
  siteBase: string;
  fetchImpl?: typeof fetch;
}): Promise<ReplaceResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const plan = planReplace(input.oldFiles);

  if (input.cursor < FIZAH_CLEAN_SET.length) {
    const batch: CleanFile[] = [];
    let bytes = 0;
    for (const file of FIZAH_CLEAN_SET.slice(input.cursor)) {
      if (batch.length >= REPLACE_BATCH_MAX_FILES) break;
      if (batch.length > 0 && bytes + file.bytes > REPLACE_BATCH_MAX_BYTES)
        break;
      batch.push(file);
      bytes += file.bytes;
    }
    const failures: ReplaceFailure[] = [];
    let uploaded = 0;
    for (const file of batch) {
      try {
        await uploadOne({
          bucket: input.bucket,
          config: input.config,
          file,
          siteBase: input.siteBase,
          fetchImpl,
        });
        uploaded += 1;
      } catch (err) {
        failures.push({
          path: file.path,
          error: err instanceof Error ? err.message : String(err),
        });
        break; // cursor berhenti di file gagal: resume mencoba ulang dari sana
      }
    }
    const nextCursor = input.cursor + uploaded;
    return {
      phase: "upload",
      attempted: uploaded + failures.length,
      uploaded,
      deleted: 0,
      failures,
      nextCursor,
      done: false,
      remainingUpload: FIZAH_CLEAN_SET.length - nextCursor,
      remainingDelete: plan.deleteOld.length,
    };
  }

  // Fase hapus: verifikasi penuh dulu, tanpa pengecualian.
  const verifyFailures = await verifyCleanSet({
    bucket: input.bucket,
    config: input.config,
    oldFiles: input.oldFiles,
    fetchImpl,
  });
  if (verifyFailures.length > 0) {
    return {
      phase: "delete",
      attempted: 0,
      uploaded: 0,
      deleted: 0,
      failures: verifyFailures,
      nextCursor: 0, // unggah ulang dari awal untuk menambal yang belum utuh
      done: false,
      remainingUpload: FIZAH_CLEAN_SET.length,
      remainingDelete: plan.deleteOld.length,
    };
  }
  const batch = plan.deleteOld.slice(0, 25);
  const failures: ReplaceFailure[] = [];
  let deleted = 0;
  for (const file of batch) {
    try {
      // R2 dulu (idempoten bila belum pernah tersalin), lalu Supabase
      // lewat Storage API remove() — bukan DELETE metadata.
      await r2Request(
        input.config,
        "DELETE",
        file.path,
        undefined,
        undefined,
        fetchImpl
      );
      const { error } = await input.bucket.remove([file.path]);
      if (error) throw new Error(error.message);
      deleted += 1;
    } catch (err) {
      failures.push({
        path: file.path,
        error: err instanceof Error ? err.message : String(err),
      });
      break;
    }
  }
  const remainingDelete = plan.deleteOld.length - deleted;
  return {
    phase: "delete",
    attempted: deleted + failures.length,
    uploaded: 0,
    deleted,
    failures,
    nextCursor: FIZAH_CLEAN_SET.length,
    done: remainingDelete === 0 && failures.length === 0,
    remainingUpload: 0,
    remainingDelete,
  };
}
