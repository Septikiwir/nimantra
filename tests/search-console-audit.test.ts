import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Audit Search Console 2026-12-31: noindex "/&", 404 root assets,
// alternate canonical "/katalog?kategori=...", dan crawled-not-indexed
// demo/blog. Yang memang perilaku benar (404 root R2, kanonis katalog)
// tidak diubah; yang diperbaiki adalah slug sampah, HTML awal demo yang
// hampir tanpa teks, dan tautan kontekstual ke artikel harga.

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("slug sampah tanda baca diarahkan permanen ke beranda", () => {
  const proxy = read("proxy.ts");
  assert.match(proxy, /\^\\\/\[\^a-zA-Z0-9\\\/\._~-\]\+\$/);
  assert.match(proxy, /homeUrl\.pathname = "\/";/);
  assert.match(proxy, /NextResponse\.redirect\(homeUrl, 301\)/);
});

test("demo punya ringkasan aksesibel server-rendered dan tautan internal", () => {
  const demo = read("app/demo/[template]/page.tsx");
  assert.match(demo, /Tentang demo \$\{displayName\}/);
  assert.match(demo, /<h1>/);
  assert.match(demo, /href="\/katalog"/);
  assert.match(demo, /href="\/contoh"/);
  assert.match(demo, /href="\/harga"/);
  // Metadata demo tetap index/follow dengan kanonis bersih.
  assert.match(demo, /robots: \{ index: true, follow: true \}/);
  assert.match(demo, /alternates: \{ canonical: `\/demo\/\$\{version\}` \}/);
});

test("halaman harga menaut artikel panduan harga bila artikelnya ada", () => {
  const harga = read("app/harga/page.tsx");
  assert.match(harga, /article\.slug === "harga-undangan-digital"/);
  assert.match(harga, /href="\/blog\/harga-undangan-digital"/);
});

test("schema Product tidak mengirim crawler ke varian ?kategori=", () => {
  const schema = read("lib/seo-schema.ts");
  assert.doesNotMatch(schema, /katalog\?kategori=/);
  assert.match(schema, /url: `\$\{SITE_URL\}\/katalog`,/);
});

test("judul direktori tautan internal mengikuti jumlah tema registry", () => {
  const links = read("lib/internal-links.ts");
  assert.match(links, /Live Demo \$\{TEMPLATES\.length\} Tema/);
  assert.doesNotMatch(links, /Live Demo 22 Tema/);
});
