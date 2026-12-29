import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { isAllowedCmsImageUrl } from "../lib/blog-seo.ts";
import {
  collectContentStrings,
  extractInvitationStoragePath,
} from "../lib/entitlements.ts";
import { isOwnMediaOrigin, isUlemikaMediaUrl } from "../lib/media-url.ts";

// Audit besar-besaran 2026-12-29: unggahan baru disajikan dari R2
// (assets.ulemika.id), unggahan lama dari Supabase Storage. Validator
// host media yang hanya mengenal satu host membuat unggahan berhasil
// tetapi dibuang/ditolak saat publish/simpan (sampul blog, logo
// branding vendor). Test ini mengunci semua validator ke dua host.

const SUPABASE_ORIGIN = "https://moiverzptaelrnqfmsjo.supabase.co";
const ACCOUNT = "account-123e4567-e89b-12d3-a456-426614174000";
const BLOG_SUPABASE = `${SUPABASE_ORIGIN}/storage/v1/object/public/invitations/${ACCOUNT}/blog/123-foto.webp`;
const BLOG_R2 = `https://assets.ulemika.id/${ACCOUNT}/blog/123-foto.webp`;
const LOGO_SUPABASE = `${SUPABASE_ORIGIN}/storage/v1/object/public/invitations/${ACCOUNT}/branding/123-logo.png`;
const LOGO_R2 = `https://assets.ulemika.id/${ACCOUNT}/branding/123-logo.png`;

test("origin media sah: Supabase lama dan R2 baru, host asing ditolak", () => {
  assert.equal(isOwnMediaOrigin(SUPABASE_ORIGIN, SUPABASE_ORIGIN), true);
  assert.equal(isOwnMediaOrigin("https://assets.ulemika.id", SUPABASE_ORIGIN), true);
  assert.equal(isOwnMediaOrigin("https://tracker.example.com", SUPABASE_ORIGIN), false);
  assert.equal(isOwnMediaOrigin("", SUPABASE_ORIGIN), false);
  // Tanpa env Supabase pun origin R2 tetap sah.
  assert.equal(isOwnMediaOrigin("https://assets.ulemika.id", ""), true);
});

test("semua validator media menerima URL kedua host", () => {
  assert.equal(isAllowedCmsImageUrl(BLOG_SUPABASE), true);
  assert.equal(isAllowedCmsImageUrl(BLOG_R2), true);
  assert.equal(
    extractInvitationStoragePath(LOGO_SUPABASE),
    `${ACCOUNT}/branding/123-logo.png`
  );
  assert.equal(
    extractInvitationStoragePath(LOGO_R2),
    `${ACCOUNT}/branding/123-logo.png`
  );
  assert.equal(isUlemikaMediaUrl(LOGO_SUPABASE), true);
  assert.equal(isUlemikaMediaUrl(LOGO_R2), true);
  const collected = collectContentStrings({ a: LOGO_SUPABASE, b: LOGO_R2 });
  assert.deepEqual(collected.sort(), [LOGO_R2, LOGO_SUPABASE].sort());
});

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

test("tidak ada validator host media yang hanya mengenal Supabase", () => {
  // Berkas data demo (URL aset raymond-lusi ditulis ulang saat render)
  // dan placeholder klien Supabase bukan validator.
  const exempt = new Set([
    join("app", "CatalogPreview.tsx"),
    join("app", "[slug]", "[template]", "page.tsx"),
    join("lib", "supabase.ts"),
  ]);
  const offenders: string[] = [];
  for (const root of ["app", "components", "lib"]) {
    for (const file of sourceFiles(root)) {
      if (exempt.has(file)) continue;
      const text = readFileSync(file, "utf8");
      const mentionsSupabaseHost = /supabase\\?\.co/.test(text);
      const mentionsAssetsHost =
        text.includes("assets.ulemika.id") ||
        text.includes("DEFAULT_ASSETS_URL") ||
        text.includes("isOwnMediaOrigin") ||
        text.includes("assetsBaseUrl");
      if (mentionsSupabaseHost && !mentionsAssetsHost) offenders.push(file);
    }
  }
  assert.deepEqual(offenders, []);
});
