import assert from "node:assert/strict";
import test from "node:test";
import { evaluateArticleSeoScore as evaluateArticleSeo } from "../lib/seo-score.ts";
import {
  EDITORIAL_TEMPLATES,
  buildCmsImageMarkdown,
  extractArticleStats,
  formatIndonesianDate,
  getArticleCoverImage,
  isAllowedCmsImageUrl,
  parseCmsBlocks,
  parseIndonesianDateToIso,
  parseInlineCms,
  resolveArticleCover,
  sanitizeCmsBodyImages,
  serializeJsonLd,
  slugifyArticleTitle,
  toAbsoluteBlogImageUrl,
  toDateInputValue,
} from "../lib/blog-seo.ts";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";

const BLOG_PHOTO =
  "https://example.supabase.co/storage/v1/object/public/invitations/account-123e4567-e89b-12d3-a456-426614174000/blog/123-foto.webp";
// Unggahan sesudah migrasi R2 disajikan dari assets.ulemika.id.
const BLOG_PHOTO_R2 =
  "https://assets.ulemika.id/account-123e4567-e89b-12d3-a456-426614174000/blog/123-foto.webp";

test("parseIndonesianDateToIso converts Indonesian month names accurately", () => {
  assert.equal(parseIndonesianDateToIso("12 Desember 2026"), "2026-12-12T08:00:00+07:00");
  assert.equal(parseIndonesianDateToIso("8 Desember 2026"), "2026-12-08T08:00:00+07:00");
  assert.equal(parseIndonesianDateToIso("25 November 2026"), "2026-11-25T08:00:00+07:00");
  assert.equal(parseIndonesianDateToIso(""), "2026-12-01T08:00:00+07:00");
});

test("parseCmsBlocks parses headings, subheadings, lists, callouts, and unique IDs", () => {
  const sample = [
    "Paragraf pembuka.",
    "",
    "## Bagian Pertama",
    "Isi pertama.",
    "### Subjudul",
    "- Poin A",
    "- Poin B",
    "1. Langkah satu",
    "2. Langkah dua",
    "> Tips penting untuk dibaca.",
    "## Bagian Pertama",
  ].join("\n");

  const blocks = parseCmsBlocks(sample);
  assert.equal(blocks[0]?.type, "p");
  assert.deepEqual(blocks[1], { type: "h2", id: "bagian-pertama", text: "Bagian Pertama" });
  assert.deepEqual(blocks[3], { type: "h3", id: "subjudul", text: "Subjudul" });
  assert.deepEqual(blocks[4], { type: "ul", items: ["Poin A", "Poin B"] });
  assert.deepEqual(blocks[5], { type: "ol", items: ["Langkah satu", "Langkah dua"] });
  assert.deepEqual(blocks[6], { type: "blockquote", text: "Tips penting untuk dibaca." });
  assert.deepEqual(blocks[7], { type: "h2", id: "bagian-pertama-2", text: "Bagian Pertama" });
});

test("default blog articles expose headings and SEO stats", () => {
  for (const [idx, article] of DEFAULT_LANDING_CONTENT.blog.articles.entries()) {
    const stats = extractArticleStats(article.body);
    assert.ok(stats.headings.length >= 2, `Article ${article.slug} should have >= 2 headings`);
    assert.ok(stats.wordCount >= 140, `Article ${article.slug} should have substantial body`);
    assert.ok(stats.readingMinutes >= 1);
    assert.match(getArticleCoverImage(idx), /^\/categories\/.+\.jpg$/);
  }
});

test("parseCmsBlocks renders blog photos with alt and caption only from allowed hosts", () => {
  const blocks = parseCmsBlocks(
    [
      "Pembuka.",
      "",
      `![Dekorasi sage](${BLOG_PHOTO} "Contoh dekorasi sage.")`,
      "",
      "![Pelacak](https://tracker.example.com/pixel.webp)",
      "![Media pasangan](https://example.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/foto.webp)",
      "![Lokal](/categories/floral-romantis.jpg)",
      "Penutup.",
    ].join("\n")
  );
  assert.deepEqual(blocks[1], {
    type: "image",
    src: BLOG_PHOTO,
    alt: "Dekorasi sage",
    caption: "Contoh dekorasi sage.",
  });
  // Host eksternal dan media undangan pasangan lain dibuang, bukan dirender.
  assert.equal(blocks.filter((block) => block.type === "image").length, 2);
  assert.equal(isAllowedCmsImageUrl(BLOG_PHOTO), true);
  assert.equal(isAllowedCmsImageUrl(BLOG_PHOTO_R2), true);
  // Host R2 pun hanya folder blog akun, bukan media undangan pelanggan.
  assert.equal(
    isAllowedCmsImageUrl("https://assets.ulemika.id/raymond-lusi/payment/qris.png"),
    false
  );
  assert.equal(isAllowedCmsImageUrl("https://tracker.example.com/pixel.webp"), false);
  assert.equal(
    isAllowedCmsImageUrl(
      "https://example.supabase.co/storage/v1/object/public/invitations/raymond-lusi/payment/qris.png"
    ),
    false
  );
  assert.equal(isAllowedCmsImageUrl("http://example.supabase.co/storage/v1/object/public/invitations/account-123e4567-e89b-12d3-a456-426614174000/blog/foto.webp"), false);
});

test("buildCmsImageMarkdown sanitizes alt and caption; sanitize drops foreign hosts", () => {
  assert.equal(
    buildCmsImageMarkdown({ src: BLOG_PHOTO, alt: 'Foto [sage] "cantik"', caption: "Caption" }),
    `![Foto sage cantik](${BLOG_PHOTO} "Caption")`
  );
  const cleaned = sanitizeCmsBodyImages(
    `Tetap.\n\n![Asing](https://cdn.example.com/foto.jpg)\n\n![Sendiri](${BLOG_PHOTO})`
  );
  assert.equal(cleaned.includes("cdn.example.com"), false);
  assert.equal(cleaned.includes(BLOG_PHOTO), true);
});

test("normalizeLandingContent keeps blog photos and strips foreign image hosts", () => {
  const content = normalizeLandingContent({
    blog: {
      articles: [
        {
          slug: "artikel-foto",
          category: "Panduan",
          title: "Artikel Foto",
          excerpt: "Ringkasan",
          date: "19 Desember 2026",
          body: `Pembuka.\n\n![Dekorasi](${BLOG_PHOTO} "Caption")\n\n![Asing](https://cdn.example.com/foto.jpg)`,
        },
      ],
    },
  });
  const body = content.blog.articles[0]?.body ?? "";
  assert.equal(body.includes(BLOG_PHOTO), true);
  assert.equal(body.includes("cdn.example.com"), false);
});

test("serializeJsonLd neutralizes script-closing angle brackets", () => {
  const json = serializeJsonLd({ headline: "A </script> B" });
  assert.equal(json.includes("<"), false);
  assert.match(json, /\\u003c\/script>/);
});

test("parseInlineCms mem-parse bold, italic, dan link internal/https aman serta menolak skema berbahaya", () => {
  const tokens = parseInlineCms(
    "Pilih **tema minimalis** atau *adat* di [katalog](/katalog), cek [sumber](https://ulemika.id/info), abaikan [xss](javascript:alert(1))."
  );
  assert.equal(tokens.some((t) => t.type === "bold" && t.text === "tema minimalis"), true);
  assert.equal(tokens.some((t) => t.type === "italic" && t.text === "adat"), true);
  assert.equal(
    tokens.some((t) => t.type === "link" && t.href === "/katalog" && t.external === false),
    true
  );
  assert.equal(
    tokens.some((t) => t.type === "link" && t.href === "https://ulemika.id/info" && t.external === true),
    true
  );
  assert.equal(tokens.some((t) => t.type === "link" && t.href.includes("javascript")), false);
  assert.equal(tokens.some((t) => t.type === "text" && t.text === "xss"), true);
});

test("evaluateArticleSeo menghitung skor editorial SEO secara objektif", () => {
  const tpl = EDITORIAL_TEMPLATES[0];
  const fullBody = `${tpl.body}\n\n## Keuntungan Undangan Digital Dibanding Cetak\nUndangan digital memberi kemudahan pembaruan jadwal secara real-time, pelacakan konfirmasi tamu, serta pengiriman tautan terpersonalisasi tanpa biaya cetak tambahan. Calon pengantin juga dapat langsung membagikan peta lokasi dan detail siaran langsung kepada tamu yang berhalangan hadir sehingga informasi tetap tersampaikan dengan rapi dan jelas.`;
  const fullArticle = {
    slug: slugifyArticleTitle(tpl.title),
    title: tpl.title,
    seoTitle: tpl.title,
    excerpt: tpl.excerpt,
    seoDescription: tpl.excerpt,
    focusKeyword: tpl.focusKeyword,
    coverAlt: "Ilustrasi undangan pernikahan digital minimalis Ulemika",
    body: fullBody,
  };
  const good = evaluateArticleSeo(fullArticle);
  // Kerangka template belum punya sampul khusus dan jawaban langsung
  // penuh, jadi skor tahap satu jujur di kisaran Baik, bukan Sangat Baik.
  assert.ok(good.score >= 70, `Expected score >= 70, got ${good.score}`);
  assert.equal(good.grade, "Baik");
  assert.ok(good.stats.internalLinks >= 1);
  assert.ok(good.stats.h2Count >= 2);

  const weak = evaluateArticleSeo({
    slug: "judul-pendek",
    title: "Halo",
    excerpt: "Singkat",
    body: "Paragraf singkat saja.",
  });
  assert.ok(weak.score < 30);
  assert.equal(weak.grade, "Perlu Optimasi");
});

test("resolveArticleCover, toAbsoluteBlogImageUrl, konversi tanggal, dan field SEO CMS dinormalisasi dengan aman", () => {
  assert.equal(
    toDateInputValue("27 Desember 2026"),
    "2026-12-27"
  );
  assert.equal(
    formatIndonesianDate("2026-12-27"),
    "27 Desember 2026"
  );
  assert.equal(
    resolveArticleCover({ coverImage: BLOG_PHOTO }, 0),
    BLOG_PHOTO
  );
  assert.equal(
    resolveArticleCover({ coverImage: "https://evil.example.com/cover.jpg" }, 0),
    getArticleCoverImage(0)
  );
  assert.equal(toAbsoluteBlogImageUrl(BLOG_PHOTO), BLOG_PHOTO);
  assert.equal(
    toAbsoluteBlogImageUrl("/categories/modern-minimalis.jpg"),
    "https://ulemika.id/categories/modern-minimalis.jpg"
  );

  const normalized = normalizeLandingContent({
    blog: {
      articles: [
        {
          slug: "panduan-editorial",
          category: "Panduan",
          title: "Panduan Editorial",
          excerpt: "Ringkasan",
          date: "27 Desember 2026",
          body: "Isi [katalog](/katalog)",
          coverImage: BLOG_PHOTO_R2,
          ogImage: BLOG_PHOTO_R2,
          coverAlt: "Sampul editorial",
          seoTitle: "Panduan Editorial Terbaik",
          seoDescription: "Pelajari panduan editorial lengkap untuk memilih tema undangan pernikahan digital yang elegan dan ringan di ponsel tamu.",
          focusKeyword: "panduan editorial",
          keywords: ["undangan digital", "tips wedding"],
          authorName: "Rina Editorial",
        },
        {
          slug: "artikel-host-asing",
          category: "Panduan",
          title: "Artikel Cover Asing",
          excerpt: "Ringkasan",
          date: "27 Desember 2026",
          body: "Isi",
          coverImage: "https://evil.example.com/a.jpg",
        },
      ],
    },
  });

  // Regresi: sampul unggahan R2 tidak boleh dibuang normalisasi publish
  // (artikel kembali ke gambar kategori lama).
  assert.equal(normalized.blog.articles[0]?.coverImage, BLOG_PHOTO_R2);
  assert.equal(normalized.blog.articles[0]?.ogImage, BLOG_PHOTO_R2);
  assert.equal(
    resolveArticleCover({ coverImage: BLOG_PHOTO_R2 }, 0),
    BLOG_PHOTO_R2
  );
  assert.equal(normalized.blog.articles[0]?.seoTitle, "Panduan Editorial Terbaik");
  assert.equal(normalized.blog.articles[0]?.focusKeyword, "panduan editorial");
  assert.deepEqual(normalized.blog.articles[0]?.keywords, ["undangan digital", "tips wedding"]);
  assert.equal(normalized.blog.articles[0]?.authorName, "Rina Editorial");
  assert.equal(normalized.blog.articles[1]?.coverImage, undefined);
});
