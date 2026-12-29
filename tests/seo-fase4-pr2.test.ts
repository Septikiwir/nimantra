import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { validateAdatCanonicalManual } from "../lib/article-seo.ts";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingContent,
} from "../lib/landing-content.ts";
import { detectSensitiveChanges } from "../lib/landing-versions.ts";
import {
  PUBLIC_SEO_ROUTES,
  SEO_ROUTE_EXCLUSIONS,
  adatCanonicalManualError,
  findAdatIndexingChanges,
  isAdatIndexable,
  pageIndexingChangeError,
  resolveAdatSeo,
} from "../lib/page-seo.ts";
import { buildPublicSitemapEntries } from "../lib/seo-schema.ts";
import { SITE_URL } from "../lib/site-url.ts";
import { TEMPLATES } from "../lib/templates.ts";

function read(relPath: string): string {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
}

function cloneContent(): LandingContent {
  return JSON.parse(JSON.stringify(DEFAULT_LANDING_CONTENT)) as LandingContent;
}

function sitemapUrls(content: LandingContent): string[] {
  return buildPublicSitemapEntries(content, null).map((e) => e.url);
}

test("Fase 4 PR2 default: index/follow/kanonis diri = perilaku live sekarang persis", () => {
  const urls = sitemapUrls(DEFAULT_LANDING_CONTENT);
  for (const adat of DEFAULT_LANDING_CONTENT.adatPages) {
    const seo = resolveAdatSeo(adat);
    assert.equal(seo.showInSearch, true, adat.slug);
    assert.equal(seo.followLinks, true, adat.slug);
    assert.equal(seo.canonicalUrl, `${SITE_URL}/${adat.slug}`);
    assert.equal(seo.canonicalUrl, seo.automaticUrl);
    assert.equal(seo.isCanonicalManual, false);
    assert.equal(isAdatIndexable(adat), adat.published);
    if (adat.published) assert.ok(urls.includes(`${SITE_URL}/${adat.slug}`), adat.slug);
  }
  // Metadata publik membaca resolver yang sama, bukan nilai tetap.
  const page = read("app/[slug]/page.tsx");
  assert.match(page, /robots: \{ index: seo\.showInSearch, follow: seo\.followLinks \}/);
  assert.match(page, /alternates: \{ canonical: seo\.canonicalUrl \}/);
});

test("Fase 4 PR2 matriks: noindex keluar sitemap, published tetap mengendalikan halaman", () => {
  const content = cloneContent();
  const target = content.adatPages[0];
  target.showInSearch = false;
  target.canonicalManual = `${SITE_URL}/katalog`;
  const normalized = normalizeLandingContent(content);
  const adat = normalized.adatPages[0];
  assert.equal(adat.published, true, "noindex tidak mematikan halaman pengunjung");
  assert.equal(adat.showInSearch, false);
  // Kombinasi noindex + kanonis manual: kanonis dibuang (pola Fase 1-2).
  assert.equal(adat.canonicalManual, undefined);
  const seo = resolveAdatSeo(adat);
  assert.equal(seo.showInSearch, false);
  assert.equal(seo.followLinks, true);
  assert.equal(seo.canonicalUrl, seo.automaticUrl);
  assert.equal(isAdatIndexable(adat), false);
  assert.ok(!sitemapUrls(normalized).includes(`${SITE_URL}/${adat.slug}`));
  // Halaman tetap dirender berdasar published saja, bukan toggle pencarian.
  const page = read("app/[slug]/page.tsx");
  assert.match(page, /p\.published && p\.slug === normalizedSlug/);
  assert.doesNotMatch(page, /showInSearch !== false && p\.published|p\.published && p\.showInSearch/);
});

test("Fase 4 PR2 matriks: followLinks false saja tidak mengubah indeks/sitemap", () => {
  const content = cloneContent();
  content.adatPages[1].followLinks = false;
  const normalized = normalizeLandingContent(content);
  const adat = normalized.adatPages[1];
  const seo = resolveAdatSeo(adat);
  assert.equal(seo.showInSearch, true);
  assert.equal(seo.followLinks, false);
  assert.equal(isAdatIndexable(adat), true);
  assert.ok(sitemapUrls(normalized).includes(`${SITE_URL}/${adat.slug}`));
});

test("Fase 4 PR2 matriks: kanonis manual domain sendiri menang + keluar sitemap", () => {
  const content = cloneContent();
  const target = content.adatPages[2];
  target.canonicalManual = `${SITE_URL}/${content.adatPages[0].slug}`;
  const normalized = normalizeLandingContent(content);
  const adat = normalized.adatPages[2];
  const seo = resolveAdatSeo(adat);
  assert.equal(seo.canonicalUrl, `${SITE_URL}/${content.adatPages[0].slug}`);
  assert.equal(seo.isCanonicalManual, true);
  assert.equal(seo.showInSearch, true, "kanonis manual bukan noindex");
  assert.equal(isAdatIndexable(adat), false);
  const urls = sitemapUrls(normalized);
  assert.ok(!urls.includes(`${SITE_URL}/${adat.slug}`), "kanonis manual keluar sitemap");
  assert.ok(urls.includes(`${SITE_URL}/${content.adatPages[0].slug}`));
  // Kanonis ke URL sendiri dinormalisasi menjadi otomatis.
  const self = validateAdatCanonicalManual(`${SITE_URL}/${adat.slug}`, adat.slug);
  assert.deepEqual(self, { ok: true, value: "" });
});

test("Fase 4 PR2 pengaman: kanonis domain lain ditolak validator + server, bukan hanya UI", () => {
  const slug = DEFAULT_LANDING_CONTENT.adatPages[0].slug;
  for (const bad of [
    "https://contoh.com/halaman-asli",
    "https://www.ulemika.id/katalog",
    "https://ulemika.id.evil.com/katalog",
    "http://ulemika.id/katalog",
    "https://ulemika.id/admin",
    "https://ulemika.id/undangan-klien/sogan-keraton",
    "bukan-url",
  ]) {
    const check = validateAdatCanonicalManual(bad, slug);
    assert.equal(check.ok, false, bad);
  }
  // Penolakan eksplisit server pada dokumen mentah (semua peran).
  const raw = cloneContent();
  raw.adatPages[0].canonicalManual = "https://contoh.com/halaman-asli";
  const err = adatCanonicalManualError(raw);
  assert.ok(err && /ditolak/.test(err), String(err));
  assert.equal(adatCanonicalManualError(cloneContent()), null);
  // Normalisasi dokumen tersimpan membuang nilai tidak valid.
  const normalized = normalizeLandingContent(raw);
  assert.equal(normalized.adatPages[0].canonicalManual, undefined);
  assert.equal(resolveAdatSeo(normalized.adatPages[0]).isCanonicalManual, false);
  // Keempat API simpan CMS menegakkan penolakan ini.
  for (const route of [
    "app/api/admin/landing/route.ts",
    "app/api/admin/landing/draft/route.ts",
    "app/api/admin/landing/preview/route.ts",
    "app/api/admin/landing/revisions/route.ts",
  ]) {
    assert.match(read(route), /adatCanonicalManualError\(/, route);
    assert.match(read(route), /pageIndexingChangeError\(/, route);
  }
});

test("Fase 4 PR2 pengaman: toggle+kanonis adat hanya super_admin di server", () => {
  const before = normalizeLandingContent(cloneContent());
  const after = cloneContent();
  after.adatPages[0].showInSearch = false;
  const afterNorm = normalizeLandingContent(after);
  assert.deepEqual(findAdatIndexingChanges(before, afterNorm), [before.adatPages[0].slug]);
  assert.ok(pageIndexingChangeError("website_admin", before, afterNorm));
  assert.equal(pageIndexingChangeError("super_admin", before, afterNorm), null);
  assert.equal(pageIndexingChangeError("website_admin", before, before), null);

  const canonical = cloneContent();
  canonical.adatPages[1].canonicalManual = `${SITE_URL}/katalog`;
  assert.ok(
    pageIndexingChangeError("website_admin", before, normalizeLandingContent(canonical))
  );

  // Halaman adat baru non-default juga terhitung perubahan terlarang.
  const added = cloneContent();
  added.adatPages.push({
    ...added.adatPages[0],
    slug: "undangan-digital-adat-baru",
    showInSearch: false,
  });
  assert.ok(
    pageIndexingChangeError("website_admin", before, normalizeLandingContent(added))
  );
});

test("Fase 4 PR2: dokumen CMS lama tanpa field baru tetap valid + default live", () => {
  const legacy = cloneContent() as unknown as Record<string, unknown>;
  for (const adat of legacy.adatPages as Array<Record<string, unknown>>) {
    delete adat.showInSearch;
    delete adat.followLinks;
    delete adat.canonicalManual;
    delete adat.ogTitle;
  }
  const normalized = normalizeLandingContent(legacy);
  for (const adat of normalized.adatPages) {
    assert.equal(adat.showInSearch, undefined);
    assert.equal(adat.followLinks, undefined);
    assert.equal(adat.canonicalManual, undefined);
    const seo = resolveAdatSeo(adat);
    assert.equal(seo.showInSearch, true);
    assert.equal(seo.followLinks, true);
    assert.equal(seo.isCanonicalManual, false);
  }
});

test("Fase 4 PR2: peringatan sebelum simpan + konfirmasi noindex terpasang di panel", () => {
  const before = normalizeLandingContent(cloneContent());
  const after = cloneContent();
  after.adatPages[0].canonicalManual = `${SITE_URL}/katalog`;
  const sensitive = detectSensitiveChanges(before, normalizeLandingContent(after));
  const item = sensitive.find((c) => c.category === "Indeks Halaman Adat");
  assert.ok(item, "dialog konfirmasi terbit harus memuat perubahan indeks adat");
  assert.match(item.after, /keluar sitemap/);

  const panel = read("app/admin/landing/AdatSeoPanel.tsx");
  assert.match(panel, /confirmDialog\(/);
  assert.match(panel, /isCurrentlyIndexed/);
  assert.match(panel, /Sembunyikan dari Google/);
  assert.match(panel, /keluar\s+dari sitemap|keluar sitemap/);
  assert.match(panel, /domain lain ditolak server/);
  assert.match(panel, /disabled=\{!canEditIndexing\}/);
  assert.doesNotMatch(panel, /window\.confirm|[^.]confirm\(/);
  // Panel menerima izin peran dari halaman CMS (canEditIndexing Fase 2).
  assert.match(read("app/admin/landing/page.tsx"), /<AdatSeoPanel[\s\S]*?canEditIndexing=\{canEditIndexing\}/);
});

test("Fase 4 PR2 invarian: setiap rute page.tsx di app/ terdaftar publik atau pengecualian eksplisit", () => {
  const appDir = new URL("../app/", import.meta.url);
  const files: string[] = [];
  const walk = (dir: URL, prefix: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        walk(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`);
      } else if (entry.name === "page.tsx") {
        files.push(`app/${prefix}page.tsx`);
      }
    }
  };
  walk(appDir, "");
  assert.ok(files.length > 30, `pemindaian rute menemukan ${files.length} berkas`);

  const registered = new Map(PUBLIC_SEO_ROUTES.map((r) => [r.file, r]));
  const unregistered = files.filter(
    (file) =>
      !registered.has(file) &&
      !SEO_ROUTE_EXCLUSIONS.some((ex) => file.startsWith(ex.prefix))
  );
  assert.deepEqual(
    unregistered,
    [],
    "Rute publik baru wajib didaftarkan di PUBLIC_SEO_ROUTES (resolver bersama + sitemap) atau SEO_ROUTE_EXCLUSIONS dengan alasan"
  );

  // Setiap rute terdaftar benar-benar memakai resolver bersamanya.
  for (const route of PUBLIC_SEO_ROUTES) {
    assert.ok(files.includes(route.file), `${route.file} terdaftar tapi tidak ada`);
    assert.ok(
      read(route.file).includes(route.resolver),
      `${route.file} wajib memakai resolver bersama ${route.resolver}`
    );
  }
});

test("Fase 4 PR2 invarian: sitemap builder mencakup registry publik, mengecualikan area privat", () => {
  const urls = sitemapUrls(DEFAULT_LANDING_CONTENT);
  // Halaman inti dari registry.
  for (const route of PUBLIC_SEO_ROUTES) {
    if (route.source.startsWith("pageSeo:")) {
      const expected = route.pattern === "/" ? SITE_URL : `${SITE_URL}${route.pattern}`;
      assert.ok(urls.includes(expected), `${route.pattern} harus di sitemap`);
    }
  }
  // Adat terbit, demo semua tema, artikel indeks.
  for (const adat of DEFAULT_LANDING_CONTENT.adatPages.filter((a) => a.published)) {
    assert.ok(urls.includes(`${SITE_URL}/${adat.slug}`), adat.slug);
  }
  for (const tpl of TEMPLATES) {
    assert.ok(urls.includes(`${SITE_URL}/demo/${tpl.id}`), tpl.id);
  }
  assert.ok(urls.some((u) => u.startsWith(`${SITE_URL}/blog/`)), "artikel blog di sitemap");
  // Pengecualian tidak pernah masuk sitemap.
  for (const bad of ["/admin", "/dashboard", "/login", "/onboarding", "/tamu", "/auth", "/fizah-hanif"]) {
    assert.ok(
      !urls.some((u) => u === `${SITE_URL}${bad}` || u.startsWith(`${SITE_URL}${bad}/`)),
      `${bad} tidak boleh di sitemap`
    );
  }
});
