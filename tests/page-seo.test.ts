import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validatePageCanonicalManual } from "../lib/article-seo.ts";
import {
  DEFAULT_LANDING_CONTENT,
  SEO_PAGE_KEYS,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import { detectSensitiveChanges } from "../lib/landing-versions.ts";
import {
  findPageIndexingChanges,
  isPageIndexable,
  pageIndexingChangeError,
  resolvePageSeo,
} from "../lib/page-seo.ts";
import {
  buildOrganizationSchema,
  buildPageJsonLd,
  buildPageMetadata,
  buildPublicSitemapEntries,
} from "../lib/seo-schema.ts";
import { SITE_URL } from "../lib/site-url.ts";

function read(relPath: string): string {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
}

test("Fase 2: dokumen lama default tampil+ikuti, kanonis otomatis, harga/slug tidak berubah", () => {
  const d = DEFAULT_LANDING_CONTENT;
  const normalized = normalizeLandingContent({});
  for (const key of SEO_PAGE_KEYS) {
    assert.equal(normalized.pageSeo[key].noIndex, false, key);
    assert.equal(normalized.pageSeo[key].followLinks, true, key);
    assert.equal(normalized.pageSeo[key].canonicalManual, "", key);
    assert.equal(isPageIndexable(normalized, key), true, key);
  }
  assert.deepEqual(normalized.catalogPrices, d.catalogPrices);
  assert.deepEqual(
    normalized.blog.articles.map((a) => a.slug),
    d.blog.articles.map((a) => a.slug)
  );
  assert.equal(normalized.contact.facebook, "");
  assert.equal(normalized.contact.youtube, "");
});

test("Fase 2: empat kombinasi toggle halaman menghasilkan robots terpisah", () => {
  for (const [noIndex, followLinks, index, follow] of [
    [false, true, true, true],
    [true, true, false, true],
    [false, false, true, false],
    [true, false, false, false],
  ] as const) {
    const content = normalizeLandingContent({
      pageSeo: { katalog: { noIndex, followLinks } },
    });
    const meta = buildPageMetadata(content, "katalog");
    const robots = meta.robots as { index: boolean; follow: boolean };
    assert.equal(robots.index, index);
    assert.equal(robots.follow, follow);
    // Noindex mematikan schema promosi; index menyalakannya.
    const graph = buildPageJsonLd(content, "katalog", {
      includeProduct: true,
      includeItemList: true,
    });
    assert.equal(Boolean(graph), index);
  }
});

test("Fase 2: kanonis manual valid diikuti metadata/OG/schema, keluar sitemap; tidak valid dibuang", () => {
  const content = normalizeLandingContent({
    pageSeo: {
      katalog: { canonicalManual: "https://contoh.com/katalog-asli" },
      vendor: { canonicalManual: "http://tidak-aman.example/vendor" },
      harga: { canonicalManual: `${SITE_URL}/fizah-hanif/v1` },
      contoh: { noIndex: true, canonicalManual: "https://contoh.com/contoh" },
    },
  });
  assert.equal(content.pageSeo.katalog.canonicalManual, "https://contoh.com/katalog-asli");
  assert.equal(content.pageSeo.vendor.canonicalManual, "");
  assert.equal(content.pageSeo.harga.canonicalManual, "");
  assert.equal(content.pageSeo.contoh.canonicalManual, "");

  const meta = buildPageMetadata(content, "katalog");
  assert.equal(meta.alternates?.canonical, "https://contoh.com/katalog-asli");
  assert.equal(
    (meta.openGraph as { url?: string }).url,
    "https://contoh.com/katalog-asli"
  );
  const graph = buildPageJsonLd(content, "katalog", { includeItemList: true })!;
  const types = graph["@graph"].map((n) => n["@type"]);
  assert.deepEqual(types, [
    "Organization",
    "WebSite",
    "WebPage",
    "BreadcrumbList",
    "ItemList",
  ]);
  const webPage = graph["@graph"].find((n) => n["@type"] === "WebPage")!;
  assert.equal(webPage.url, "https://contoh.com/katalog-asli");
  const urls = buildPublicSitemapEntries(content, null).map((e) => e.url);
  assert.equal(urls.some((u) => u.endsWith("/katalog")), false);
  assert.ok(urls.some((u) => u.endsWith("/harga")));

  assert.equal(validatePageCanonicalManual(`${SITE_URL}/admin`, "/katalog").ok, false);
  assert.equal(validatePageCanonicalManual(`${SITE_URL}/katalog?x=1`, "/katalog").ok, false);
  assert.deepEqual(validatePageCanonicalManual(`${SITE_URL}/katalog`, "/katalog"), {
    ok: true,
    value: "",
  });
});

test("Fase 2: graph halaman satu blok berisi WebPage/FAQ/ItemList/Product sesuai halaman", () => {
  const d = DEFAULT_LANDING_CONTENT;
  const landing = buildPageJsonLd(d, "landing", {
    includeProduct: true,
    faqs: d.faqs,
  })!;
  assert.deepEqual(
    landing["@graph"].map((n) => n["@type"]),
    ["Organization", "WebSite", "WebPage", "BreadcrumbList", "Product", "FAQPage"]
  );
  const katalog = buildPageJsonLd(d, "katalog", {
    includeProduct: true,
    includeItemList: true,
    faqs: d.faqs,
  })!;
  const itemList = katalog["@graph"].find((n) => n["@type"] === "ItemList") as {
    numberOfItems: number;
    itemListElement: Array<{ url: string }>;
  };
  assert.equal(itemList.numberOfItems, d.templates.length);
  assert.ok(itemList.itemListElement.every((i) => i.url.includes("/demo/")));
  // Harga schema tetap harga katalog tampil, tidak diubah Fase 2.
  const product = katalog["@graph"].find((n) => n["@type"] === "Product") as {
    offers: { offers: Array<{ price: number }> };
  };
  assert.equal(product.offers.offers[0].price, d.catalogPrices.Minimalis.price);
});

test("Fase 2: dimensi OG jujur dan fallback berbagi", () => {
  const d = DEFAULT_LANDING_CONTENT;
  const landing = resolvePageSeo(d, "landing");
  assert.equal(landing.ogImageWidth, 2340);
  assert.equal(landing.ogImageHeight, 2340);
  const katalog = resolvePageSeo(d, "katalog");
  assert.equal(katalog.ogImageWidth, 840);
  assert.equal(katalog.ogImageHeight, 473);
  const custom = normalizeLandingContent({
    pageSeo: {
      landing: {
        ogTitle: "",
        ogDescription: "",
        ogImage: "/blog/custom-og.jpg",
      },
    },
  });
  const resolved = resolvePageSeo(custom, "landing");
  assert.equal(resolved.ogTitle, resolved.metaTitle);
  assert.equal(resolved.ogDescription, resolved.metaDescription);
  assert.equal(resolved.ogImageWidth, undefined);
});

test("Fase 2: Facebook/YouTube hanya masuk Organization bila terisi", () => {
  const empty = buildOrganizationSchema(DEFAULT_LANDING_CONTENT);
  assert.equal(empty.sameAs?.length, 2);
  const filled = normalizeLandingContent({
    contact: {
      facebook: "https://www.facebook.com/ulemika.id",
      youtube: "https://www.youtube.com/@ulemika.id",
    },
  });
  assert.deepEqual(buildOrganizationSchema(filled).sameAs, [
    "https://www.instagram.com/ulemika.id",
    "https://www.tiktok.com/@ulemika.id",
    "https://www.facebook.com/ulemika.id",
    "https://www.youtube.com/@ulemika.id",
  ]);
});

test("Fase 2: batas peran halaman dan perubahan sensitif", () => {
  const before = DEFAULT_LANDING_CONTENT;
  const after = normalizeLandingContent({
    pageSeo: { katalog: { noIndex: true } },
  });
  assert.deepEqual(findPageIndexingChanges(before, after), ["katalog"]);
  assert.match(pageIndexingChangeError("website_admin", before, after) ?? "", /admin utama/);
  assert.equal(pageIndexingChangeError("super_admin", before, after), null);
  assert.equal(pageIndexingChangeError("website_admin", before, before), null);
  const sensitive = detectSensitiveChanges(before, after);
  assert.ok(sensitive.some((c) => c.category === "Indeks Halaman Website"));
  for (const route of [
    "app/api/admin/landing/route.ts",
    "app/api/admin/landing/draft/route.ts",
    "app/api/admin/landing/preview/route.ts",
    "app/api/admin/landing/revisions/route.ts",
  ]) {
    assert.match(read(route), /pageIndexingChangeError/, route);
  }
});

test("Fase 2: panel katalog, UI customer, FAQ satu blok, meta privat, demo/adat eksplisit", () => {
  const cms = read("app/admin/landing/page.tsx");
  assert.equal((cms.match(/<PageSeoPanel/g) ?? []).length, 8);
  assert.match(cms, /pageKey="katalog"/);
  assert.match(cms, /label="Facebook"/);
  assert.match(cms, /label="YouTube"/);
  const panel = read("app/admin/landing/PageSeoPanel.tsx");
  for (const text of [
    "Boleh tampil di hasil pencarian",
    "Boleh mengikuti tautan di halaman",
    "Tampilan saat dibagikan",
    "Isi alamat lengkap",
    "Kembalikan ke otomatis",
    "Structured data (JSON-LD)",
    "Uji di Google",
    "Tidak tampil di Google",
  ]) {
    assert.ok(panel.includes(text), text);
  }
  for (const page of [
    "app/page.tsx",
    "app/katalog/page.tsx",
    "app/harga/page.tsx",
    "app/contoh/page.tsx",
    "app/vendor/page.tsx",
    "app/blog/page.tsx",
    "app/about-us/page.tsx",
    "app/contact-us/page.tsx",
  ]) {
    const src = read(page);
    assert.match(src, /buildPageJsonLd/, page);
    assert.doesNotMatch(src, /includeSchema=\{true\}/, page);
  }
  assert.doesNotMatch(read("app/LandingClient.tsx"), /buildFaqSchema/);
  for (const layout of [
    "app/admin/layout.tsx",
    "app/dashboard/layout.tsx",
    "app/onboarding/layout.tsx",
    "app/login/page.tsx",
  ]) {
    assert.match(read(layout), /robots: \{ index: false, follow: false \}/, layout);
  }
  const adat = read("app/[slug]/page.tsx");
  assert.match(adat, /type: "website"/);
  assert.match(adat, /"@type": "ItemList"/);
  assert.match(adat, /includeSchema=\{false\}/);
  const demo = read("app/demo/[template]/page.tsx");
  assert.match(demo, /Keputusan eksplisit Fase 2: demo tetap tampil/);
  assert.match(demo, /index: true, follow: true/);
});
