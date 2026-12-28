import { NextResponse } from "next/server";
import {
  FIZAH_CLEAN_BYTES,
  FIZAH_CLEAN_SET,
  planReplace,
  validateReplaceRequest,
} from "@/lib/fizah-replace";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  listSourceObjects,
  type CopyStorageBucket,
} from "@/lib/server-media-copy-r2";
import {
  replaceBatch,
  type ReplaceBucket,
} from "@/lib/server-fizah-replace";
import { r2ConfigFromEnv } from "@/lib/server-storage";
import { SITE_URL } from "@/lib/site-url";

// Endpoint admin SEKALI PAKAI (2026-12-28): replace folder Supabase
// fizah-hanif (61 file/265 MiB) dengan set bersih repo (31 file/
// 17,14 MiB) sebelum penyalinan media lama ke R2, atas perintah user.
//
// - Hanya super_admin terautentikasi server; apply wajib confirm.
// - dry-run: bandingkan folder lama vs manifest set bersih, tampilkan
//   daftar unggah/hapus dan proyeksi ukuran bucket; tidak menulis.
// - apply per batch dari cursor indeks manifest: unggah set bersih
//   ke Supabase+R2 dengan verifikasi ukuran+checksum kedua backend,
//   fase hapus hanya setelah ke-31 file terverifikasi penuh.
// - Hanya path fizah-hanif/ yang disentuh; folder lain tidak berubah.
// Dihapus bersama panel salin R2 dalam PR pembersihan setelah flip.

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json().catch(() => null);
  const parsed = validateReplaceRequest(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const config = r2ConfigFromEnv();
  if (!config) {
    return NextResponse.json(
      { error: "Env R2 belum lengkap di server." },
      { status: 503 }
    );
  }
  const rawBucket = auth.supabase.storage.from("invitations");
  let inventory;
  try {
    inventory = await listSourceObjects(
      rawBucket as unknown as CopyStorageBucket
    );
  } catch (err) {
    console.error("[fizah-replace] inventaris gagal:", err);
    return NextResponse.json(
      { error: "Gagal memindai bucket Supabase" },
      { status: 502 }
    );
  }
  const { files, truncated } = inventory;
  const plan = planReplace(files);
  const bucketBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  const summary = {
    oldFiles: plan.oldFiles,
    oldBytes: plan.oldBytes,
    cleanFiles: FIZAH_CLEAN_SET.length,
    cleanBytes: FIZAH_CLEAN_BYTES,
    uploadFiles: plan.upload.length,
    sameSizeFiles: plan.sameSize.length,
    deleteFiles: plan.deleteOld.length,
    deleteBytes: plan.deleteBytes,
    deletePaths: plan.deleteOld.map((f) => f.path),
    bucketFiles: files.length,
    bucketBytes,
    projectedBucketFiles:
      files.length - plan.oldFiles + FIZAH_CLEAN_SET.length,
    projectedBucketBytes: bucketBytes - plan.oldBytes + FIZAH_CLEAN_BYTES,
    truncated,
  };

  if (parsed.mode === "dry-run") {
    console.info(
      `[fizah-replace] dry-run oleh ${auth.userId}: lama ${plan.oldFiles} file/${plan.oldBytes} byte, hapus ${plan.deleteOld.length} file`
    );
    return NextResponse.json({ mode: "dry-run", ...summary });
  }
  if (truncated) {
    return NextResponse.json(
      {
        error:
          "Inventaris melebihi pagar keamanan objek; apply ditolak agar tidak ada file terlewat diam-diam.",
        ...summary,
      },
      { status: 409 }
    );
  }
  const result = await replaceBatch({
    bucket: rawBucket as unknown as ReplaceBucket,
    config,
    oldFiles: files,
    cursor: parsed.cursor,
    siteBase: SITE_URL,
  });
  console.info(
    `[fizah-replace] apply oleh ${auth.userId}: fase ${result.phase}, ` +
      `diunggah ${result.uploaded}, dihapus ${result.deleted}, ` +
      `gagal ${result.failures.length}, done ${result.done}`
  );
  return NextResponse.json({ mode: "apply", ...summary, ...result });
}
