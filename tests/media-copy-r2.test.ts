import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  COPY_BATCH_MAX_BYTES,
  COPY_BATCH_MAX_FILES,
  estimateBatches,
  planBatch,
  summarizeByFolder,
  validateCopyRequest,
  type SourceObject,
} from "../lib/media-copy-r2.ts";

// Endpoint admin sekali pakai salin media lama ke R2 (2026-12-28):
// dry-run per folder, apply per batch terbatas dengan cursor resume,
// hanya super_admin, sumber tidak pernah dihapus.

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const file = (path: string, bytes: number): SourceObject => ({
  path,
  bytes,
  mime: "image/webp",
});

test("ringkasan per folder menjumlah file dan byte, terbesar dulu", () => {
  const rows = summarizeByFolder([
    file("fizah-hanif/a.webp", 100),
    file("fizah-hanif/b.webp", 50),
    file("raymond-lusi/c.webp", 300),
    file("root.webp", 10),
  ]);
  assert.deepEqual(rows, [
    { folder: "raymond-lusi", files: 1, bytes: 300 },
    { folder: "fizah-hanif", files: 2, bytes: 150 },
    { folder: "(root)", files: 1, bytes: 10 },
  ]);
});

test("batch dibatasi jumlah file dan byte, resume dari cursor", () => {
  const files = Array.from({ length: 60 }, (_, i) =>
    file(`slug/${String(i).padStart(3, "0")}.webp`, 1024)
  );
  const first = planBatch(files, "");
  assert.equal(first.batch.length, COPY_BATCH_MAX_FILES);
  assert.equal(first.done, false);
  const second = planBatch(files, first.nextCursor);
  assert.equal(second.batch[0].path, "slug/025.webp");
  const third = planBatch(files, second.nextCursor);
  assert.equal(third.batch.length, 10);
  assert.equal(third.done, true);
  assert.equal(estimateBatches(files), 3);

  const big = [
    file("a/1.mp4", COPY_BATCH_MAX_BYTES - 10),
    file("a/2.mp4", 100),
    file("a/3.mp4", 100),
  ];
  const plan = planBatch(big, "");
  assert.deepEqual(
    plan.batch.map((f) => f.path),
    ["a/1.mp4"]
  );
  // File tunggal melebihi batas byte tetap diambil satu agar tidak macet.
  const huge = planBatch([file("a/x.mp4", COPY_BATCH_MAX_BYTES * 3)], "");
  assert.equal(huge.batch.length, 1);
  assert.equal(huge.done, true);
  // Cursor file yang sudah hilang tetap resume leksikografis.
  const resumed = planBatch(files, "slug/024x.webp");
  assert.equal(resumed.batch[0].path, "slug/025.webp");
});

test("validasi request hanya menerima dry-run/apply dan cursor aman", () => {
  assert.deepEqual(validateCopyRequest({ mode: "dry-run" }), {
    ok: true,
    mode: "dry-run",
    cursor: "",
  });
  assert.equal(validateCopyRequest({ mode: "apply", cursor: "a/b.webp" }).ok, true);
  assert.equal(validateCopyRequest({ mode: "delete" }).ok, false);
  assert.equal(validateCopyRequest({ mode: "apply", cursor: "../x" }).ok, false);
  assert.equal(validateCopyRequest({ mode: "apply", cursor: "/x" }).ok, false);
  assert.equal(validateCopyRequest(null).ok, false);
});

test("endpoint hanya super_admin, dry-run terpisah, tidak menghapus sumber", () => {
  const route = read("app/api/admin/storage/copy-to-r2/route.ts");
  assert.match(route, /requireSuperAdmin\(request\)/);
  assert.match(route, /export const maxDuration = 60/);
  assert.match(route, /parsed\.mode === "dry-run"/);
  assert.doesNotMatch(route, /\.remove\(|method:\s*"DELETE"/);

  const server = read("lib/server-media-copy-r2.ts");
  // Verifikasi ukuran + checksum metadata setelah PUT.
  assert.match(server, /x-amz-meta-sha256/);
  assert.match(server, /content-length/);
  // Idempoten: HEAD ukuran sama dilewati; cursor mundur saat gagal.
  assert.match(server, /skippedSameSize/);
  assert.match(server, /firstFailed/);
  // Tidak ada penghapusan sumber di jalur salin.
  assert.doesNotMatch(server, /\.remove\(|"DELETE"/);
  // Paginasi inventaris, bukan satu halaman 1.000 saja.
  assert.match(server, /offset \+= entries\.length/);
});

test("panel hanya untuk super_admin dan wajib dry-run sebelum apply", () => {
  const settings = read("app/admin/settings/page.tsx");
  assert.match(settings, /role === "super_admin" && <MediaCopyR2Panel \/>/);
  const panel = read("app/admin/MediaCopyR2Panel.tsx");
  assert.match(panel, /mode: "dry-run"/);
  assert.match(panel, /mode: "apply", cursor/);
  assert.match(panel, /disabled=\{busy !== null \|\| !dryRun/);
  assert.match(panel, /Sumber tidak pernah dihapus/);
});

test("runbook mencatat endpoint sekali pakai dan rencana penghapusannya", () => {
  const docs = read("docs/migrasi-media-r2.md");
  assert.match(docs, /copy-to-r2/);
  assert.match(docs, /PR pembersihan/);
});
