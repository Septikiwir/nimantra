import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_LANDING_CONTENT } from "../lib/landing-content.ts";
import { PUBLIC_SEO_ROUTES } from "../lib/page-seo.ts";
import { buildPublicSitemapEntries } from "../lib/seo-schema.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("halaman /kontak terdaftar resolver bersama dan masuk sitemap", () => {
  const route = PUBLIC_SEO_ROUTES.find((r) => r.pattern === "/kontak");
  assert.ok(route, "rute /kontak wajib terdaftar di PUBLIC_SEO_ROUTES");
  assert.equal(route.file, "app/kontak/page.tsx");
  assert.ok(read(route.file).includes(route.resolver));
  const urls = buildPublicSitemapEntries(DEFAULT_LANDING_CONTENT, null).map(
    (e) => e.url
  );
  assert.ok(
    urls.some((u) => u.endsWith("/kontak")),
    "sitemap wajib memuat /kontak"
  );
  // Default SEO kontak tampil di pencarian dengan kanonis URL sendiri.
  assert.equal(DEFAULT_LANDING_CONTENT.pageSeo.kontak.noIndex, false);
  assert.equal(DEFAULT_LANDING_CONTENT.pageSeo.kontak.canonicalPath, "/kontak");
});

test("halaman /kontak mengarahkan ke admin WhatsApp resmi dan katalog", () => {
  const page = read("app/kontak/page.tsx");
  assert.match(page, /Chat Admin Sekarang/);
  assert.match(page, /Lihat Katalog Undangan/);
  assert.match(page, /href="\/katalog"/);
  // Nomor/kanal dari kontak CMS resmi, tidak ditulis keras di halaman.
  assert.match(page, /contact\.whatsapp/);
  assert.match(page, /contact\.instagram/);
  assert.match(page, /contact\.tiktok/);
  assert.doesNotMatch(page, /6285\d{8,}/);
  // Fitur dan langkah membaca konten beranda yang sama.
  assert.match(page, /content\.features/);
  assert.match(page, /content\.steps/);
  assert.match(page, /Portal Pengantin/);
  // Tanpa testimoni dummy atau klaim jumlah pasangan.
  assert.doesNotMatch(page, /testimoni|pasangan setiap|dipercaya lebih/i);
});

test("halaman /kontak memakai identitas visual homepage", () => {
  const page = read("app/kontak/page.tsx");
  const css = read("app/kontak/kontak.module.css");
  // Token .root homepage (beige/biru/navy/powder, Fraunces + Plus Jakarta).
  assert.match(page, /styles\.root/);
  assert.match(page, /styles\.btnPrimary/);
  assert.match(page, /styles\.eyebrow/);
  assert.match(css, /var\(--rm-blue-600\)/);
  assert.match(css, /var\(--rm-navy-900\)/);
  assert.match(css, /var\(--font-display\)/);
  // Cover tema asli katalog, bukan aproksimasi.
  assert.match(read("app/kontak/CoverRotator.tsx"), /\/orbit-covers\//);
});

test("cover hero /kontak berotasi semua 27 tema, ringan dan sopan", () => {
  const page = read("app/kontak/page.tsx");
  const rotator = read("app/kontak/CoverRotator.tsx");
  // Semua tema dari konten yang sama dengan katalog ikut rotasi.
  assert.match(page, /CoverRotator/);
  assert.match(page, /content\.templates/);
  assert.equal(DEFAULT_LANDING_CONTENT.templates.length, 27);
  // Cover katalog asli, crossfade, interval beberapa detik.
  assert.match(rotator, /\/orbit-covers\/\$\{current\.version\}\.webp/);
  assert.match(rotator, /INTERVAL_MS = 3000/);
  assert.match(rotator, /coverFadeIn/);
  // Ringan: prefetch trio berikutnya saja, lazy.
  assert.match(rotator, /coverPrefetch/);
  assert.match(rotator, /loading="lazy"/);
  // Pause tab tersembunyi + hormati reduced-motion.
  assert.match(rotator, /visibilitychange/);
  assert.match(rotator, /prefers-reduced-motion/);
  assert.match(rotator, /IntersectionObserver/);
});
