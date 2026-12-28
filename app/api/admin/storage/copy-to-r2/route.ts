import { NextResponse } from "next/server";
import {
  COPY_BATCH_MAX_BYTES,
  COPY_BATCH_MAX_FILES,
  estimateBatches,
  summarizeByFolder,
  validateCopyRequest,
} from "@/lib/media-copy-r2";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  copyBatch,
  listSourceObjects,
  type CopyStorageBucket,
} from "@/lib/server-media-copy-r2";
import { r2ConfigFromEnv } from "@/lib/server-storage";

// Endpoint admin SEKALI PAKAI (Tahap 3 migrasi media, 2026-12-28):
// salin media lama bucket Supabase `invitations` ke R2 memakai env
// Vercel yang sudah ada, tanpa kredensial di shell lokal.
//
// - Hanya super_admin terautentikasi server (requireSuperAdmin);
//   impersonasi, operator, website_admin, dan member ditolak.
// - mode "dry-run": inventaris saja, jumlah/ukuran per folder.
// - mode "apply": satu batch terbatas (maks file/byte + anggaran
//   waktu) dari cursor; panggil berulang dengan nextCursor sampai
//   done. Idempoten: objek R2 berukuran sama dilewati.
// - Sumber Supabase tidak pernah dihapus di jalur ini.
// Setelah flip MEDIA_BACKEND=r2 stabil, endpoint ini beserta panel
// Pengaturan dihapus dalam PR pembersihan (docs/migrasi-media-r2.md).

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = validateCopyRequest(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const config = r2ConfigFromEnv();
  if (!config) {
    return NextResponse.json(
      {
        error:
          "Env R2 belum lengkap di server (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET).",
      },
      { status: 503 }
    );
  }

  const bucket = auth.supabase.storage.from(
    "invitations"
  ) as unknown as CopyStorageBucket;

  let inventory;
  try {
    inventory = await listSourceObjects(bucket);
  } catch (err) {
    console.error("[media-copy-r2] inventaris gagal:", err);
    return NextResponse.json(
      { error: "Gagal memindai bucket Supabase" },
      { status: 502 }
    );
  }
  const { files, truncated } = inventory;
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  const summary = {
    totalFiles: files.length,
    totalBytes,
    folders: summarizeByFolder(files),
    truncated,
    batchLimits: {
      maxFiles: COPY_BATCH_MAX_FILES,
      maxBytes: COPY_BATCH_MAX_BYTES,
    },
    estimatedBatches: estimateBatches(files),
  };

  if (parsed.mode === "dry-run") {
    console.info(
      `[media-copy-r2] dry-run oleh ${auth.userId}: ${files.length} file, ${totalBytes} byte, ${summary.folders.length} folder`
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

  const result = await copyBatch({
    bucket,
    config,
    files,
    cursor: parsed.cursor,
  });
  console.info(
    `[media-copy-r2] apply oleh ${auth.userId}: dicoba ${result.attempted}, ` +
      `disalin ${result.copied} (${result.bytesCopied} byte), ` +
      `dilewati ${result.skippedSameSize}, gagal ${result.failures.length}, ` +
      `sisa ${result.remainingFiles}, done ${result.done}`
  );
  return NextResponse.json({ mode: "apply", ...summary, ...result });
}
