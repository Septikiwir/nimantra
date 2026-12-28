import { createHash } from "node:crypto";
import {
  COPY_MAX_OBJECTS,
  COPY_TIME_BUDGET_MS,
  planBatch,
  type SourceObject,
} from "@/lib/media-copy-r2";
import { r2Request, type R2Config } from "@/lib/server-storage";

// Eksekutor endpoint admin sekali pakai salin media lama ke R2.
// Memakai klien service-role yang sudah terverifikasi super_admin
// oleh route dan env R2 yang sudah ada di Vercel; tidak ada kredensial
// baru dan tidak ada yang dikirim ke browser. Sumber Supabase TIDAK
// PERNAH dihapus di sini: satu-satunya tulisan adalah PUT ke R2.

type StorageEntry = {
  name: string;
  id: string | null;
  metadata?: { size?: number; mimetype?: string } | null;
};

export type CopyStorageBucket = {
  list: (
    prefix: string,
    options: {
      limit: number;
      offset: number;
      sortBy: { column: string; order: string };
    }
  ) => Promise<{ data: StorageEntry[] | null; error: { message: string } | null }>;
  download: (
    path: string
  ) => Promise<{ data: Blob | null; error: { message: string } | null }>;
};

export type Inventory = {
  files: SourceObject[];
  truncated: boolean;
};

/**
 * Inventaris rekursif bucket `invitations`, terurut path, dengan
 * paginasi offset per folder (folder fizah-hanif saja 61 file;
 * batas 1.000 per halaman tidak boleh memotong diam-diam).
 */
export async function listSourceObjects(
  bucket: CopyStorageBucket
): Promise<Inventory> {
  const files: SourceObject[] = [];
  let truncated = false;

  async function walk(prefix: string, depth: number): Promise<void> {
    let offset = 0;
    for (;;) {
      const { data, error } = await bucket.list(prefix, {
        limit: 1000,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw new Error(`List Supabase gagal: ${error.message}`);
      const entries = data || [];
      for (const entry of entries) {
        const path = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.id === null) {
          if (depth < 6) await walk(path, depth + 1);
        } else {
          files.push({
            path,
            bytes:
              typeof entry.metadata?.size === "number"
                ? entry.metadata.size
                : 0,
            mime: entry.metadata?.mimetype || "application/octet-stream",
          });
          if (files.length >= COPY_MAX_OBJECTS) {
            truncated = true;
            return;
          }
        }
      }
      if (entries.length < 1000) break;
      offset += entries.length;
    }
  }

  await walk("", 0);
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { files, truncated };
}

export type CopyFailure = { path: string; error: string };

export type BatchResult = {
  attempted: number;
  copied: number;
  skippedSameSize: number;
  bytesCopied: number;
  failures: CopyFailure[];
  /** Cursor untuk batch berikutnya; mundur ke sebelum kegagalan pertama. */
  nextCursor: string;
  done: boolean;
  remainingFiles: number;
  remainingBytes: number;
  /** True bila anggaran waktu menghentikan batch lebih awal. */
  timeBudgetHit: boolean;
};

const CONCURRENCY = 3;

async function copyOne(input: {
  bucket: CopyStorageBucket;
  config: R2Config;
  file: SourceObject;
  fetchImpl: typeof fetch;
}): Promise<"copied" | "skipped"> {
  const { bucket, config, file, fetchImpl } = input;
  const head = await r2Request(
    config,
    "HEAD",
    file.path,
    undefined,
    undefined,
    fetchImpl
  );
  if (
    head.ok &&
    file.bytes > 0 &&
    Number(head.headers.get("content-length")) === file.bytes
  ) {
    // Sudah ada dengan ukuran sama (dual-write upload baru atau
    // batch sebelumnya): idempoten, lewati tanpa mengunduh sumber.
    return "skipped";
  }

  const { data, error } = await bucket.download(file.path);
  if (error || !data) {
    throw new Error(`unduh Supabase gagal: ${error?.message || "kosong"}`);
  }
  const buffer = Buffer.from(await data.arrayBuffer());
  if (file.bytes > 0 && buffer.length !== file.bytes) {
    throw new Error(
      `ukuran berubah: daftar ${file.bytes}, unduh ${buffer.length}`
    );
  }
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  await r2Request(config, "PUT", file.path, buffer, file.mime, fetchImpl, {
    metaSha256: sha256,
  });
  const verify = await r2Request(
    config,
    "HEAD",
    file.path,
    undefined,
    undefined,
    fetchImpl
  );
  if (
    !verify.ok ||
    Number(verify.headers.get("content-length")) !== buffer.length ||
    verify.headers.get("x-amz-meta-sha256") !== sha256
  ) {
    throw new Error("verifikasi R2 tidak cocok (ukuran/checksum)");
  }
  return "copied";
}

/**
 * Salin satu batch dari cursor. Kegagalan per file tidak menghentikan
 * batch, tetapi cursor berikutnya mundur ke sebelum kegagalan pertama
 * agar file gagal dicoba lagi pada panggilan berikutnya (file sukses
 * sesudahnya akan dilewati cepat oleh HEAD ukuran sama). Anggaran
 * waktu menghentikan pengambilan file baru; file yang sedang jalan
 * diselesaikan, sisanya lanjut batch berikutnya.
 */
export async function copyBatch(input: {
  bucket: CopyStorageBucket;
  config: R2Config;
  files: SourceObject[];
  cursor: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  timeBudgetMs?: number;
}): Promise<BatchResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const now = input.now ?? Date.now;
  const startedAt = now();
  const budget = input.timeBudgetMs ?? COPY_TIME_BUDGET_MS;
  const plan = planBatch(input.files, input.cursor);

  const queue = [...plan.batch];
  const attemptedPaths: string[] = [];
  const failures: CopyFailure[] = [];
  let copied = 0;
  let skippedSameSize = 0;
  let bytesCopied = 0;
  let timeBudgetHit = false;

  async function worker(): Promise<void> {
    for (;;) {
      const file = queue.shift();
      if (!file) return;
      if (attemptedPaths.length > 0 && now() - startedAt > budget) {
        timeBudgetHit = true;
        queue.unshift(file);
        return;
      }
      attemptedPaths.push(file.path);
      try {
        const outcome = await copyOne({
          bucket: input.bucket,
          config: input.config,
          file,
          fetchImpl,
        });
        if (outcome === "copied") {
          copied += 1;
          bytesCopied += file.bytes;
        } else {
          skippedSameSize += 1;
        }
      } catch (err) {
        failures.push({
          path: file.path,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, plan.batch.length) }, worker)
  );

  const attempted = new Set(attemptedPaths);
  const notAttempted = plan.batch.filter((file) => !attempted.has(file.path));
  const remaining = [...notAttempted, ...plan.remaining];

  let nextCursor = input.cursor;
  if (failures.length > 0) {
    const firstFailed = failures
      .map((failure) => failure.path)
      .sort()[0];
    // Mundur ke file terakhir sebelum kegagalan pertama dalam urutan
    // inventaris, agar panggilan berikutnya mencoba ulang dari sana.
    const before = input.files.filter((file) => file.path < firstFailed);
    nextCursor = before.length > 0 ? before[before.length - 1].path : "";
  } else if (attemptedPaths.length > 0) {
    nextCursor = [...attemptedPaths].sort()[attemptedPaths.length - 1];
  }

  return {
    attempted: attemptedPaths.length,
    copied,
    skippedSameSize,
    bytesCopied,
    failures: failures.sort((a, b) => a.path.localeCompare(b.path)),
    nextCursor,
    done: remaining.length === 0 && failures.length === 0,
    remainingFiles: remaining.length,
    remainingBytes: remaining.reduce((sum, file) => sum + file.bytes, 0),
    timeBudgetHit,
  };
}
