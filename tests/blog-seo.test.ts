import assert from "node:assert/strict";
import test from "node:test";
import {
  extractArticleStats,
  getArticleCoverImage,
  parseCmsBlocks,
  parseIndonesianDateToIso,
  serializeJsonLd,
} from "../lib/blog-seo.ts";
import { DEFAULT_LANDING_CONTENT } from "../lib/landing-content.ts";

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

test("serializeJsonLd neutralizes script-closing angle brackets", () => {
  const json = serializeJsonLd({ headline: "A </script> B" });
  assert.equal(json.includes("<"), false);
  assert.match(json, /\\u003c\/script>/);
});
