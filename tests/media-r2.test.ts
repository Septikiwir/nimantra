import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  assetsBaseUrl,
  isUlemikaMediaUrl,
  mediaBackendFromEnv,
  rewriteMediaUrl,
  rewriteMediaUrlsDeep,
} from "../lib/media-url.ts";
import { extractInvitationStoragePath } from "../lib/entitlements.ts";
import { encodeR2ObjectPath } from "../lib/r2-path.ts";

// Tahap 3 migrasi media (2026-12-28): dual-write Supabase + R2,
// MEDIA_BACKEND default supabase, rewrite URL lama ke assets saat r2,
// skrip copy dry-run tanpa menghapus sumber.

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const OLD =
  "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/media/heroVideo_20cyxblngpp.mp4";

test("flag default supabase, hanya nilai persis r2 yang mengalihkan", () => {
  assert.equal(mediaBackendFromEnv({}), "supabase");
  assert.equal(mediaBackendFromEnv({ MEDIA_BACKEND: "supabase" }), "supabase");
  assert.equal(mediaBackendFromEnv({ MEDIA_BACKEND: "R2" }), "supabase");
  assert.equal(mediaBackendFromEnv({ MEDIA_BACKEND: "r2" }), "r2");
  assert.equal(assetsBaseUrl({}), "https://assets.ulemika.id");
  assert.equal(
    assetsBaseUrl({ NEXT_PUBLIC_ASSETS_URL: "https://assets.ulemika.id/" }),
    "https://assets.ulemika.id"
  );
});

test("rewrite hanya saat r2 dan hanya URL bucket invitations", () => {
  assert.equal(rewriteMediaUrl(OLD, "supabase"), OLD);
  assert.equal(
    rewriteMediaUrl(OLD, "r2"),
    "https://assets.ulemika.id/raymond-lusi/media/heroVideo_20cyxblngpp.mp4"
  );
  assert.equal(
    rewriteMediaUrl("https://example.com/foto.jpg", "r2"),
    "https://example.com/foto.jpg"
  );
  assert.equal(rewriteMediaUrl("/fizah-hanif/1.webp", "r2"), "/fizah-hanif/1.webp");
  assert.equal(
    rewriteMediaUrl("https://assets.ulemika.id/a/b.webp", "r2"),
    "https://assets.ulemika.id/a/b.webp"
  );
});

test("rewrite deep tidak memutasi konten tersimpan", () => {
  const content = { media: { gallery: [{ src: OLD }], music: OLD }, n: 1 };
  const out = rewriteMediaUrlsDeep(content, "r2");
  assert.equal(
    out.media.gallery[0].src,
    "https://assets.ulemika.id/raymond-lusi/media/heroVideo_20cyxblngpp.mp4"
  );
  assert.equal(content.media.music, OLD);
  assert.equal(rewriteMediaUrlsDeep(content, "supabase"), content);
});

test("path diekstrak dari URL lama maupun assets, eksternal ditolak", () => {
  assert.equal(
    extractInvitationStoragePath(OLD),
    "raymond-lusi/media/heroVideo_20cyxblngpp.mp4"
  );
  assert.equal(
    extractInvitationStoragePath(
      "https://assets.ulemika.id/raymond-lusi/media/heroVideo_20cyxblngpp.mp4"
    ),
    "raymond-lusi/media/heroVideo_20cyxblngpp.mp4"
  );
  assert.equal(extractInvitationStoragePath("https://example.com/x/y.jpg"), null);
  assert.equal(
    extractInvitationStoragePath("https://assets.ulemika.id/../rahasia.jpg"),
    null
  );
  assert.equal(isUlemikaMediaUrl(OLD), true);
  assert.equal(isUlemikaMediaUrl("https://assets.ulemika.id/a/b.webp"), true);
  assert.equal(isUlemikaMediaUrl("https://example.com/a.jpg"), false);
});

test("upload/DELETE memakai lapisan dual-write, bukan storage langsung", () => {
  const route = read("app/api/upload/route.ts");
  assert.match(route, /uploadMedia\(\{/);
  assert.match(route, /removeMedia\(\{ supabase: auth\.supabase, path \}\)/);
  assert.doesNotMatch(route, /\.storage\s*\n?\s*\.from\("invitations"\)\s*\n?\s*\.(upload|remove)/);
  const storage = read("lib/server-storage.ts");
  // Flag r2 tanpa env lengkap gagal tertutup; hapus R2 lebih dulu.
  assert.match(storage, /MEDIA_BACKEND=r2 tetapi env R2 belum lengkap/);
  assert.match(storage, /cache-control.*31536000, immutable/);
  assert.doesNotMatch(storage, /@aws-sdk/);
});

test("rewrite saat baca terpasang di undangan tamu, CMS, demo katalog", () => {
  assert.match(read("app/[slug]/[template]/page.tsx"), /rewriteMediaUrlsDeep\(/);
  assert.match(read("app/[slug]/[template]/page.tsx"), /rewriteMediaUrl\(/);
  assert.match(read("lib/landing-server.ts"), /rewriteMediaUrlsDeep\(/);
  assert.match(read("app/CatalogPreview.tsx"), /NEXT_PUBLIC_MEDIA_BACKEND/);
});

test("skrip copy dry-run default dan tidak pernah menghapus sumber", () => {
  const script = read("scripts/copy-media-to-r2.mjs");
  assert.match(script, /const apply = args\.includes\("--apply"\)/);
  assert.match(script, /DRY-RUN/);
  assert.match(script, /x-amz-meta-sha256/);
  assert.doesNotMatch(script, /method:\s*"DELETE"/);
  assert.doesNotMatch(script, /DELETE[\s\S]*storage\/v1\/object\/invitations/);
});

test("canonical URI R2 meng-encode spasi dan tanda kurung (SigV4 ketat)", () => {
  // Path persis yang gagal DELETE 403 saat replace fizah-hanif:
  // encodeURIComponent membiarkan kurung apa adanya sehingga tanda
  // tangan canonical URI tidak cocok dengan hitungan server.
  assert.equal(
    encodeR2ObjectPath(
      "fizah-hanif/Nadhif Basalamah - Kota Ini Tak Sama Tanpamu (Official Music Video Lyric).mp3"
    ),
    "fizah-hanif/Nadhif%20Basalamah%20-%20Kota%20Ini%20Tak%20Sama%20Tanpamu%20%28Official%20Music%20Video%20Lyric%29.mp3"
  );
  assert.equal(
    encodeR2ObjectPath("fizah-hanif/preview (1).jpg"),
    "fizah-hanif/preview%20%281%29.jpg"
  );
  // Karakter unreserved dan pemisah folder tidak berubah; karakter
  // khusus lain yang dibiarkan encodeURIComponent ikut ter-encode.
  assert.equal(
    encodeR2ObjectPath("raymond-lusi/gallery/a-b_c.d~e.webp"),
    "raymond-lusi/gallery/a-b_c.d~e.webp"
  );
  assert.equal(encodeR2ObjectPath("a/it's !*x.jpg"), "a/it%27s%20%21%2Ax.jpg");
  // Lapisan storage dan skrip copy memakai encoding ketat yang sama.
  assert.match(read("lib/server-storage.ts"), /encodeR2ObjectPath\(path\)/);
  assert.match(read("scripts/copy-media-to-r2.mjs"), /\[!'\(\)\*\]/);
});
