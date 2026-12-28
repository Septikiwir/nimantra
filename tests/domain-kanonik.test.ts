import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

// Tahap 2 migrasi domain (2026-12-28): domain kanonik ulemika.id sudah
// Valid di Vercel (apex + www redirect + tamu). PR ini mengganti semua
// alamat hardcoded lama ke sumber tunggal lib/site-url.ts. Alamat lama
// nimantra.vercel.app tetap hidup dan di-301 per-URL oleh proxy.ts bila
// CANONICAL_HOST diisi; slug pelanggan tidak berubah.

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function listSourceFiles(dir: URL, prefix: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      out.push(
        ...listSourceFiles(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`)
      );
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(`${prefix}${entry.name}`);
    }
  }
  return out;
}

test("default kanonik ulemika.id, env NEXT_PUBLIC_SITE_URL tetap menang", () => {
  const source = read("lib/site-url.ts");
  assert.match(source, /const DEFAULT_SITE_URL = "https:\/\/ulemika\.id";/);
  assert.match(source, /process\.env\.NEXT_PUBLIC_SITE_URL \|\| DEFAULT_SITE_URL/);
});

test("tidak ada host lama hardcoded di app/lib/components", () => {
  // Pengecualian yang disengaja hanya proxy.ts (di root, bukan di tiga
  // folder ini): host lama harus dikenali untuk redirect 301. Pola
  // normalisasi copy CMS lama di lib/landing-content.ts memakai regex
  // ter-escape, bukan literal host, jadi tidak ikut terlarang di sini.
  const offenders: string[] = [];
  for (const root of ["app", "lib", "components"]) {
    for (const file of listSourceFiles(new URL(`../${root}/`, import.meta.url), `${root}/`)) {
      if (read(file).includes("nimantra.vercel.app")) offenders.push(file);
    }
  }
  assert.deepEqual(offenders, []);
});

test("proxy tetap mengenali host lama untuk 301 ke CANONICAL_HOST", () => {
  const proxy = read("proxy.ts");
  assert.match(proxy, /host === "nimantra\.vercel\.app"/);
  assert.match(proxy, /process\.env\.CANONICAL_HOST/);
  assert.match(proxy, /NextResponse\.redirect\(target, 301\)/);
});

test("copy CMS lama berhost lama dinormalisasi ke ulemika.id saat dibaca", () => {
  const source = read("lib/landing-content.ts");
  assert.match(source, /tamu\\\.nimantra\\\.vercel\\\.app/);
  assert.match(source, /"tamu\.ulemika\.id"/);
  assert.match(source, /"ulemika\.id"/);
});

test("persiapan R2: assets.ulemika.id di remotePatterns dan connect-src", () => {
  const config = read("next.config.ts");
  assert.match(config, /hostname: "assets\.ulemika\.id"/);
  assert.match(config, /connect-src[^"]*https:\/\/assets\.ulemika\.id/);
});

test("docs dan env contoh menunjuk domain baru + CANONICAL_HOST", () => {
  for (const file of ["docs/xendit.md", ".env.example"]) {
    assert.equal(read(file).includes("https://nimantra.vercel.app"), false, file);
    assert.match(read(file), /https:\/\/ulemika\.id\/api\/webhooks\/xendit/);
  }
  assert.match(read(".env.example"), /^CANONICAL_HOST=$/m);
});
