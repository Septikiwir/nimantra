import assert from "node:assert/strict";
import test from "node:test";
import {
  buildArticleJsonLd,
  buildArticleMetadata,
  findIndexingChanges,
  indexingChangeError,
  isArticleIndexable,
  resolveArticleSeo,
  stampArticleUpdatedAt,
  validateCanonicalManual,
} from "../lib/article-seo.ts";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingBlogArticle,
} from "../lib/landing-content.ts";
import { detectSensitiveChanges } from "../lib/landing-versions.ts";
import { buildPublicSitemapEntries } from "../lib/seo-schema.ts";
import { SITE_URL } from "../lib/site-url.ts";

const base: LandingBlogArticle = {
  slug: "panduan-uji",
  category: "Panduan",
  title: "Panduan Uji Undangan Digital",
  excerpt: "Ringkasan panduan uji untuk tamu dan mempelai.",
  date: "12 Desember 2026",
  body: "Pembuka.\n\n## Bagian\nIsi panduan.",
  authorName: "Tim Editorial Ulemika",
};
const contact = DEFAULT_LANDING_CONTENT.contact;

test("dokumen lama tanpa field baru: index follow, kanonis otomatis, Article graph", () => {
  const normalized = normalizeLandingContent({
    blog: { articles: [base] },
  });
  const article = normalized.blog.articles[0];
  assert.equal(article.showInSearch, undefined);
  assert.equal(article.followLinks, undefined);
  const seo = resolveArticleSeo(article, 0);
  assert.equal(seo.showInSearch, true);
  assert.equal(seo.followLinks, true);
  assert.equal(seo.canonicalUrl, `${SITE_URL}/blog/panduan-uji`);
  const jsonLd = buildArticleJsonLd(article, 0, contact);
  assert.ok(jsonLd);
  const types = jsonLd["@graph"].map((n) => n["@type"]);
  assert.deepEqual(types, [
    "Organization",
    "WebSite",
    "WebPage",
    "Article",
    "BreadcrumbList",
  ]);
  const articleNode = jsonLd["@graph"][3] as Record<string, unknown>;
  assert.equal(articleNode.headline, base.title);
  assert.equal(articleNode.dateModified, articleNode.datePublished);
});

test("slug dan harga default tidak berubah oleh normalisasi Fase 1", () => {
  const normalized = normalizeLandingContent(DEFAULT_LANDING_CONTENT);
  assert.deepEqual(
    normalized.blog.articles.map((a) => a.slug),
    DEFAULT_LANDING_CONTENT.blog.articles.map((a) => a.slug)
  );
  assert.deepEqual(normalized.catalogPrices, DEFAULT_LANDING_CONTENT.catalogPrices);
});

test("fallback OG dan OG khusus mengalahkan fallback", () => {
  const fallback = resolveArticleSeo(
    { ...base, seoTitle: "Judul SEO", seoDescription: "Deskripsi SEO" },
    0
  );
  assert.equal(fallback.ogTitle, "Judul SEO");
  assert.equal(fallback.ogDescription, "Deskripsi SEO");
  assert.equal(fallback.ogImageWidth, 840);
  assert.equal(fallback.ogImageHeight, 473);

  const custom = resolveArticleSeo(
    {
      ...base,
      ogTitle: "Judul Berbagi",
      ogDescription: "Deskripsi Berbagi",
      ogImage: "/categories/floral-romantis.jpg",
    },
    0
  );
  assert.equal(custom.ogTitle, "Judul Berbagi");
  assert.equal(custom.ogImage, "/categories/floral-romantis.jpg");

  const meta = buildArticleMetadata(
    { ...base, coverImage: "https://tracker.example.com/x.jpg" },
    0
  );
  const images = meta.openGraph?.images as Array<Record<string, unknown>>;
  assert.ok(!String(images[0].url).includes("tracker.example.com"));
});

test("empat kombinasi toggle menghasilkan robots yang benar", () => {
  const combos: Array<[boolean | undefined, boolean | undefined, boolean, boolean]> = [
    [undefined, undefined, true, true],
    [false, undefined, false, true],
    [undefined, false, true, false],
    [false, false, false, false],
  ];
  for (const [show, follow, expectIndex, expectFollow] of combos) {
    const meta = buildArticleMetadata(
      { ...base, showInSearch: show, followLinks: follow },
      0
    );
    const robots = meta.robots as { index: boolean; follow: boolean };
    assert.equal(robots.index, expectIndex);
    assert.equal(robots.follow, expectFollow);
  }
  assert.equal(
    buildArticleJsonLd({ ...base, showInSearch: false }, 0, contact),
    null
  );
});

test("kanonis manual valid diikuti metadata, OG, schema; tidak valid ditolak", () => {
  const manual = "https://contoh.com/blog/artikel-asli";
  const article = { ...base, canonicalManual: manual };
  const meta = buildArticleMetadata(article, 0);
  assert.equal(meta.alternates?.canonical, manual);
  assert.equal((meta.openGraph as { url: string }).url, manual);
  const jsonLd = buildArticleJsonLd(article, 0, contact);
  assert.ok(jsonLd);
  assert.equal((jsonLd["@graph"][2] as Record<string, unknown>).url, manual);
  assert.equal(isArticleIndexable(article), false);

  for (const bad of [
    "http://contoh.com/blog/x",
    "https://contoh.com/blog/x?ref=1",
    "https://contoh.com/blog/x#frag",
    "https://user:pass@contoh.com/blog/x",
    `${SITE_URL}/admin`,
    `${SITE_URL}/fizah-hanif/v1`,
    "bukan-url",
  ]) {
    assert.equal(validateCanonicalManual(bad, base.slug).ok, false, bad);
  }
  // Sama dengan otomatis = kembali otomatis.
  assert.deepEqual(validateCanonicalManual(`${SITE_URL}/blog/${base.slug}`, base.slug), {
    ok: true,
    value: "",
  });
  // Normalisasi membuang kanonis rusak dan kombinasi noindex+kanonis.
  const normalized = normalizeLandingContent({
    blog: {
      articles: [
        { ...base, canonicalManual: "http://rusak" },
        { ...base, slug: "kedua", showInSearch: false, canonicalManual: manual },
      ],
    },
  });
  assert.equal(normalized.blog.articles[0].canonicalManual, undefined);
  assert.equal(normalized.blog.articles[1].canonicalManual, undefined);
  assert.equal(normalized.blog.articles[1].showInSearch, false);
});

test("sitemap menghormati toggle dan kanonis eksternal, lastmod updatedAt", () => {
  const content = normalizeLandingContent({
    ...DEFAULT_LANDING_CONTENT,
    blog: {
      ...DEFAULT_LANDING_CONTENT.blog,
      articles: [
        { ...base, updatedAt: "2026-12-20T00:00:00.000Z" },
        { ...base, slug: "sembunyi", showInSearch: false },
        {
          ...base,
          slug: "salinan",
          canonicalManual: "https://contoh.com/blog/asli",
        },
      ],
    },
  });
  const entries = buildPublicSitemapEntries(content, null);
  const urls = entries.map((e) => e.url);
  assert.ok(urls.includes(`${SITE_URL}/blog/panduan-uji`));
  assert.ok(!urls.includes(`${SITE_URL}/blog/sembunyi`));
  assert.ok(!urls.includes(`${SITE_URL}/blog/salinan`));
  const entry = entries.find((e) => e.url.endsWith("/blog/panduan-uji"));
  assert.equal(entry?.lastModified?.toISOString(), "2026-12-20T00:00:00.000Z");
});

test("updatedAt hanya berubah untuk artikel yang berubah", () => {
  const before = [{ ...base, updatedAt: "2026-12-01T00:00:00.000Z" }];
  const unchanged = stampArticleUpdatedAt(
    before,
    [{ ...base, updatedAt: "2099-01-01T00:00:00.000Z" }],
    "2026-12-28T00:00:00.000Z"
  );
  assert.equal(unchanged[0].updatedAt, "2026-12-01T00:00:00.000Z");
  const changed = stampArticleUpdatedAt(
    before,
    [{ ...base, title: "Judul Baru" }],
    "2026-12-28T00:00:00.000Z"
  );
  assert.equal(changed[0].updatedAt, "2026-12-28T00:00:00.000Z");
  const created = stampArticleUpdatedAt([], [base], "2026-12-28T00:00:00.000Z");
  assert.equal(created[0].updatedAt, "2026-12-28T00:00:00.000Z");
});

test("hanya admin utama yang boleh mengubah indeks/tautan/kanonis", () => {
  const after = [{ ...base, showInSearch: false }];
  assert.deepEqual(findIndexingChanges([base], after), ["panduan-uji"]);
  assert.ok(indexingChangeError("website_admin", [base], after));
  assert.equal(indexingChangeError("super_admin", [base], after), null);
  assert.equal(indexingChangeError("website_admin", [base], [base]), null);
  // Artikel baru noindex oleh website_admin juga ditolak.
  assert.ok(indexingChangeError("website_admin", [], after));

  const sensitive = detectSensitiveChanges(
    { ...DEFAULT_LANDING_CONTENT, blog: { ...DEFAULT_LANDING_CONTENT.blog, articles: [base] } },
    { ...DEFAULT_LANDING_CONTENT, blog: { ...DEFAULT_LANDING_CONTENT.blog, articles: after } }
  );
  assert.ok(sensitive.some((c) => c.category === "Indeks Artikel Blog"));
});
