import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCmsImageMarkdown,
  extractArticleStats,
  getArticleCoverImage,
  isAllowedCmsImageUrl,
  parseCmsBlocks,
  parseIndonesianDateToIso,
  sanitizeCmsBodyImages,
  serializeJsonLd,
} from "../lib/blog-seo.ts";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";

const BLOG_PHOTO =
  "https://example.supabase.co/storage/v1/object/public/invitations/account-123e4567-e89b-12d3-a456-426614174000/blog/123-foto.webp";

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
