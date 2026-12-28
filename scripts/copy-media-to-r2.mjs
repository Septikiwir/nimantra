#!/usr/bin/env node
// Tahap 3 migrasi media: salin bucket Supabase `invitations` ke R2
// `ulemika-media` dengan path yang sama persis. TIDAK PERNAH menghapus
// sumber. Default DRY-RUN (hanya daftar + total); salin sungguhan
// hanya dengan --apply.
//
// Env yang dibutuhkan (isi di shell lokal / dashboard, jangan di chat):
//   SUPABASE_URL (atau NEXT_PUBLIC_SUPABASE_URL)
//   SUPABASE_SERVICE_ROLE_KEY
//   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
//   R2_BUCKET=ulemika-media
//   NEXT_PUBLIC_ASSETS_URL=https://assets.ulemika.id (opsional)
//
// Contoh:
//   node scripts/copy-media-to-r2.mjs                # dry-run
//   node scripts/copy-media-to-r2.mjs --apply        # salin + verifikasi
//   node scripts/copy-media-to-r2.mjs --apply --prefix raymond-lusi/
//   node scripts/copy-media-to-r2.mjs --apply --verify-sample 25
//
// Verifikasi: objek yang sudah ada di R2 dengan ukuran sama dilewati;
// setiap salinan baru dicek ulang ukuran + metadata sha256 via HEAD,
// dan sampel acak diunduh dari assets.ulemika.id lalu hash-nya
// dibandingkan dengan sumber. Keluar nonzero bila ada kegagalan.

import { createHash, createHmac } from "node:crypto";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const prefixArg = args.indexOf("--prefix");
const prefix = prefixArg !== -1 ? args[prefixArg + 1] || "" : "";
const sampleArg = args.indexOf("--verify-sample");
const verifySample =
  sampleArg !== -1 ? Math.max(0, Number(args[sampleArg + 1]) || 0) : 10;

const supabaseUrl = (
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  ""
).replace(/\/+$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const r2 = {
  accountId: process.env.R2_ACCOUNT_ID || "",
  accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
  bucket: process.env.R2_BUCKET || "ulemika-media",
};
const assetsUrl = (
  process.env.NEXT_PUBLIC_ASSETS_URL || "https://assets.ulemika.id"
).replace(/\/+$/, "");

const missing = [];
if (!supabaseUrl) missing.push("SUPABASE_URL");
if (!serviceKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
if (apply) {
  if (!r2.accountId) missing.push("R2_ACCOUNT_ID");
  if (!r2.accessKeyId) missing.push("R2_ACCESS_KEY_ID");
  if (!r2.secretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
}
if (missing.length > 0) {
  console.error(`Env belum lengkap: ${missing.join(", ")}`);
  process.exit(2);
}

// Encoding SigV4 ketat: encodeURIComponent membiarkan ! ' ( ) * apa
// adanya dan tanda tangan ditolak 403 untuk path bertanda kurung;
// samakan dengan lib/r2-path.ts.
const encodeSegment = (segment) =>
  encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();

async function r2Request(method, path, body, contentType, sha) {
  const host = `${r2.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${r2.bucket}/${path
    .split("/")
    .map(encodeSegment)
    .join("/")}`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256(body ?? Buffer.alloc(0));
  const headers = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (method === "PUT") {
    headers["cache-control"] = "public, max-age=31536000, immutable";
    if (contentType) headers["content-type"] = contentType;
    if (sha) headers["x-amz-meta-sha256"] = sha;
  }
  const names = Object.keys(headers).sort();
  const canonicalRequest = [
    method,
    canonicalUri,
    "",
    names.map((n) => `${n}:${headers[n]}\n`).join(""),
    names.join(";"),
    payloadHash,
  ].join("\n");
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256(canonicalRequest),
  ].join("\n");
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${r2.secretAccessKey}`, dateStamp), "auto"), "s3"),
    "aws4_request"
  );
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");
  return fetch(`https://${host}${canonicalUri}`, {
    method,
    headers: {
      ...headers,
      authorization:
        `AWS4-HMAC-SHA256 Credential=${r2.accessKeyId}/${scope}, ` +
        `SignedHeaders=${names.join(";")}, Signature=${signature}`,
    },
    body: body ? new Uint8Array(body) : undefined,
  });
}

async function listBucket(prefixPath, out) {
  let offset = 0;
  for (;;) {
    const response = await fetch(
      `${supabaseUrl}/storage/v1/object/list/invitations`,
      {
        method: "POST",
        headers: {
          apikey: serviceKey,
          authorization: `Bearer ${serviceKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          prefix: prefixPath,
          limit: 1000,
          offset,
          sortBy: { column: "name", order: "asc" },
        }),
      }
    );
    if (!response.ok) {
      throw new Error(`List Supabase gagal: HTTP ${response.status}`);
    }
    const entries = await response.json();
    for (const entry of entries) {
      const path = prefixPath ? `${prefixPath}/${entry.name}` : entry.name;
      if (entry.id === null) {
        await listBucket(path, out);
      } else {
        out.push({
          path,
          bytes: entry.metadata?.size ?? 0,
          mime: entry.metadata?.mimetype || "application/octet-stream",
        });
      }
    }
    if (entries.length < 1000) break;
    offset += entries.length;
  }
}

const files = [];
await listBucket(prefix.replace(/\/+$/, ""), files);
const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
console.log(
  `${apply ? "APPLY" : "DRY-RUN"}: ${files.length} objek, ` +
    `${(totalBytes / 1048576).toFixed(1)} MiB di bucket invitations` +
    (prefix ? ` (prefix ${prefix})` : "")
);
if (!apply) {
  for (const f of files.slice(0, 20)) {
    console.log(`  ${f.path} (${f.bytes} byte)`);
  }
  if (files.length > 20) console.log(`  ... dan ${files.length - 20} lainnya`);
  console.log("Tidak ada yang disalin. Jalankan ulang dengan --apply untuk menyalin.");
  process.exit(0);
}

let copied = 0;
let skipped = 0;
let failed = 0;
const copiedFiles = [];

async function copyOne(file) {
  const head = await r2Request("HEAD", file.path);
  if (head.ok && Number(head.headers.get("content-length")) === file.bytes) {
    skipped += 1;
    return;
  }
  const download = await fetch(
    `${supabaseUrl}/storage/v1/object/invitations/${file.path
      .split("/")
      .map(encodeSegment)
      .join("/")}`,
    { headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` } }
  );
  if (!download.ok) throw new Error(`unduh HTTP ${download.status}`);
  const buffer = Buffer.from(await download.arrayBuffer());
  if (buffer.length !== file.bytes) {
    throw new Error(`ukuran berubah: daftar ${file.bytes}, unduh ${buffer.length}`);
  }
  const hash = sha256(buffer);
  const put = await r2Request("PUT", file.path, buffer, file.mime, hash);
  if (!put.ok) throw new Error(`PUT R2 HTTP ${put.status}`);
  const verify = await r2Request("HEAD", file.path);
  if (
    !verify.ok ||
    Number(verify.headers.get("content-length")) !== buffer.length ||
    verify.headers.get("x-amz-meta-sha256") !== hash
  ) {
    throw new Error("verifikasi HEAD R2 tidak cocok (ukuran/checksum)");
  }
  copied += 1;
  copiedFiles.push({ ...file, hash });
}

const queue = [...files];
async function worker() {
  while (queue.length > 0) {
    const file = queue.shift();
    try {
      await copyOne(file);
    } catch (err) {
      failed += 1;
      console.error(`GAGAL ${file.path}: ${err.message}`);
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);

// Sampel verifikasi ujung-ke-ujung lewat domain publik assets.
let sampleChecked = 0;
let sampleFailed = 0;
const sample = [...copiedFiles]
  .sort(() => Math.random() - 0.5)
  .slice(0, verifySample);
for (const file of sample) {
  try {
    const response = await fetch(
      `${assetsUrl}/${file.path.split("/").map(encodeSegment).join("/")}`
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    if (sha256(buffer) !== file.hash) throw new Error("checksum beda");
    sampleChecked += 1;
  } catch (err) {
    sampleFailed += 1;
    console.error(`SAMPEL GAGAL ${file.path}: ${err.message}`);
  }
}

console.log(
  `Selesai: ${copied} disalin, ${skipped} sudah ada (ukuran sama), ` +
    `${failed} gagal; sampel assets ${sampleChecked} cocok, ${sampleFailed} gagal.`
);
console.log("Sumber Supabase tidak dihapus.");
process.exit(failed > 0 || sampleFailed > 0 ? 1 : 0);
