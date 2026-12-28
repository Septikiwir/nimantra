// Endpoint admin sekali pakai: salin media lama bucket Supabase
// `invitations` ke R2 dengan path sama persis (Tahap 3, 2026-12-28).
// Modul ini murni (tanpa env/jaringan) agar batas batch, ringkasan
// per folder, dan validasi request bisa diuji unit. Eksekusi jaringan
// ada di lib/server-media-copy-r2.ts. Sumber tidak pernah dihapus;
// setelah flip MEDIA_BACKEND=r2 stabil, endpoint + panel ini dihapus
// dalam PR pembersihan (lihat docs/migrasi-media-r2.md).

export type SourceObject = {
  path: string;
  bytes: number;
  mime: string;
};

export type FolderSummary = {
  folder: string;
  files: number;
  bytes: number;
};

/** Batas satu batch apply: cukup kecil untuk fungsi Vercel 60 detik. */
export const COPY_BATCH_MAX_FILES = 25;
export const COPY_BATCH_MAX_BYTES = 32 * 1024 * 1024;
/** Berhenti mengambil file baru setelah anggaran waktu ini lewat. */
export const COPY_TIME_BUDGET_MS = 45_000;
/** Pagar inventaris: jauh di atas isi bucket saat ini (~200 objek). */
export const COPY_MAX_OBJECTS = 5_000;

export function folderOf(path: string): string {
  const slash = path.indexOf("/");
  return slash === -1 ? "(root)" : path.slice(0, slash);
}

export function summarizeByFolder(files: SourceObject[]): FolderSummary[] {
  const byFolder = new Map<string, FolderSummary>();
  for (const file of files) {
    const folder = folderOf(file.path);
    const row = byFolder.get(folder) || { folder, files: 0, bytes: 0 };
    row.files += 1;
    row.bytes += file.bytes;
    byFolder.set(folder, row);
  }
  return [...byFolder.values()].sort(
    (a, b) => b.bytes - a.bytes || a.folder.localeCompare(b.folder)
  );
}

export type CopyRequest =
  | { ok: true; mode: "dry-run" | "apply"; cursor: string }
  | { ok: false; error: string };

/**
 * Body hanya { mode, cursor }. Cursor adalah path terakhir yang
 * sudah diproses pada batch sebelumnya (resume idempoten); path
 * tidak boleh mengandung traversal karena hanya dipakai sebagai
 * penanda urutan, bukan untuk mengakses file.
 */
export function validateCopyRequest(body: unknown): CopyRequest {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Body harus objek JSON" };
  }
  const input = body as Record<string, unknown>;
  if (input.mode !== "dry-run" && input.mode !== "apply") {
    return { ok: false, error: 'mode harus "dry-run" atau "apply"' };
  }
  let cursor = "";
  if (input.cursor !== undefined) {
    if (typeof input.cursor !== "string" || input.cursor.length > 512) {
      return { ok: false, error: "cursor tidak valid" };
    }
    cursor = input.cursor;
    if (
      cursor.startsWith("/") ||
      cursor.split("/").includes("..") ||
      cursor.includes("\\")
    ) {
      return { ok: false, error: "cursor tidak valid" };
    }
  }
  return { ok: true, mode: input.mode, cursor };
}

export type BatchPlan = {
  batch: SourceObject[];
  /** Path terakhir batch ini; kirim sebagai cursor berikutnya. */
  nextCursor: string;
  /** File setelah batch ini (belum diproses). */
  remaining: SourceObject[];
  done: boolean;
};

/**
 * Rencanakan batch berikutnya dari daftar terurut path. File yang
 * sendirian melebihi batas byte tetap diambil satu (video besar
 * tidak boleh macet selamanya); file berikutnya menunggu batch
 * selanjutnya. Resume: mulai setelah cursor secara leksikografis,
 * jadi cursor yang file-nya sudah terhapus pun tetap aman.
 */
export function planBatch(
  sortedFiles: SourceObject[],
  cursor: string,
  limits: { maxFiles: number; maxBytes: number } = {
    maxFiles: COPY_BATCH_MAX_FILES,
    maxBytes: COPY_BATCH_MAX_BYTES,
  }
): BatchPlan {
  const pending = cursor
    ? sortedFiles.filter((file) => file.path > cursor)
    : [...sortedFiles];
  const batch: SourceObject[] = [];
  let batchBytes = 0;
  for (const file of pending) {
    if (batch.length >= limits.maxFiles) break;
    if (batch.length > 0 && batchBytes + file.bytes > limits.maxBytes) break;
    batch.push(file);
    batchBytes += file.bytes;
  }
  const remaining = pending.slice(batch.length);
  return {
    batch,
    nextCursor: batch.length > 0 ? batch[batch.length - 1].path : cursor,
    remaining,
    done: remaining.length === 0,
  };
}

/** Perkiraan jumlah batch untuk seluruh inventaris (info dry-run). */
export function estimateBatches(sortedFiles: SourceObject[]): number {
  let batches = 0;
  let cursor = "";
  for (;;) {
    const plan = planBatch(sortedFiles, cursor);
    if (plan.batch.length === 0) return batches;
    batches += 1;
    cursor = plan.nextCursor;
    if (plan.done) return batches;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
}
