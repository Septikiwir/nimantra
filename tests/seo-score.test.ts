import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_LANDING_CONTENT,
  SEO_PAGE_KEYS,
  normalizeLandingContent,
  type LandingBlogArticle,
} from "../lib/landing-content.ts";
import { buildArticleJsonLd } from "../lib/article-seo.ts";
import { PUBLIC_SEO_ROUTES } from "../lib/page-seo.ts";
import {
  SEO_SCORE_MAX_POINTS,
  buildSeoScoreAudit,
  evaluateAdatSeoScore,
  evaluateArticleSeoScore,
  evaluateFixedPageSeoScore,
} from "../lib/seo-score.ts";
import { parseImageDimensions } from "../lib/seo-score-server.ts";

function read(relPath: string): string {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
}

const filler =
  "Calon pengantin cukup menyiapkan nama mempelai, jadwal akad dan resepsi, titik lokasi, foto pilihan, musik latar, serta rekening amplop digital agar tim dapat menyusun undangan dengan rapi, memeriksa ejaan, menguji tautan tamu, dan memastikan setiap tombol peta, kalender, RSVP, dan ucapan bekerja nyaman dibuka dari ponsel tamu undangan.";

function completeArticle(): LandingBlogArticle {
  return {
    slug: "harga-undangan-digital",
    category: "Panduan",
    title: "Harga Undangan Digital Sekali Bayar",
    excerpt:
      "Harga undangan digital Ulemika mulai Rp99.000 sekali bayar, sudah termasuk RSVP, amplop QRIS, musik, nama tamu, peta, dan kalender acara.",
    date: "29 Desember 2026",
    focusKeyword: "harga undangan digital",
    seoTitle: "Harga Undangan Digital Mulai Rp99.000",
    seoDescription:
      "Harga undangan digital mulai Rp99.000 sekali bayar, termasuk RSVP, amplop QRIS, musik latar, nama tamu personal, peta, dan kalender.",
    coverImage:
      "https://assets.ulemika.id/account-123e4567-e89b-12d3-a456-426614174000/blog/sampul-harga.webp",
    coverAlt: "Contoh undangan digital Ulemika di layar ponsel",
    ogImage:
      "https://assets.ulemika.id/account-123e4567-e89b-12d3-a456-426614174000/blog/og-harga.webp",
    body: [
      "Harga undangan digital di Ulemika mulai Rp99.000 sekali bayar untuk satu undangan jadi, sudah termasuk nama tamu personal, RSVP dan ucapan, amplop digital QRIS, musik latar, tautan peta lokasi, tombol simpan kalender, serta bantuan tim sampai undangan siap dibagikan kepada seluruh tamu undangan keluarga.",
      "",
      "## Rincian Harga per Kategori Tema",
      filler,
      `Bandingkan pilihan tema di [katalog tema undangan](/katalog) lalu cek [rincian harga tiap kategori](/harga) sebelum menentukan gaya yang paling cocok. ${filler}`,
      "",
      "## Yang Sudah Termasuk dalam Sekali Bayar",
      filler,
      filler,
      "",
      "## FAQ",
      "### Apakah harga undangan digital dibayar sekali?",
      "Ya, harga undangan digital dibayar sekali untuk satu undangan jadi dan amplop digitalnya aktif selamanya tanpa biaya bulanan.",
      "",
      "### Apakah tamu perlu memasang aplikasi?",
      "Tidak, tamu cukup membuka tautan undangan dari peramban ponsel tanpa memasang aplikasi apa pun.",
    ].join("\n"),
  };
}

test("artikel contoh lengkap mendapat skor minimal 85 dari penilai bersama", () => {
  const result = evaluateArticleSeoScore(completeArticle(), 0, {
    ogWidth: 1200,
    ogHeight: 630,
  });
  assert.ok(result.score >= 85, `skor ${result.score}`);
  assert.equal(result.maxPoints, SEO_SCORE_MAX_POINTS);
  assert.equal(
    result.checks.reduce((sum, c) => sum + c.maxPoints, 0),
    92,
    "tahap satu 92 poin, tabrakan kata kunci 8 poin tahap dua"
  );
  for (const failed of result.checks.filter((c) => c.status === "gagal")) {
    assert.ok(failed.tip.length > 10 && failed.field.length > 0);
  }
});

test("tanpa jawaban langsung atau gambar khusus hanya kehilangan bobot cek itu", () => {
  const complete = evaluateArticleSeoScore(completeArticle(), 0, {
    ogWidth: 1200,
    ogHeight: 630,
  });
  const noAnswer = evaluateArticleSeoScore(
    {
      ...completeArticle(),
      body: completeArticle().body.replace(
        /^Harga undangan digital[^\n]+/,
        "Pernikahan adalah momen istimewa yang dinantikan setiap pasangan dan keluarga besar mereka."
      ),
    },
    0,
    { ogWidth: 1200, ogHeight: 630 }
  );
  const answerCheck = noAnswer.checks.find((c) => c.id === "jawaban-langsung");
  assert.equal(answerCheck?.status, "gagal");
  assert.ok(noAnswer.score > 0 && complete.score - noAnswer.score <= 14);

  const noImage = evaluateArticleSeoScore(
    { ...completeArticle(), coverImage: "", coverAlt: "", ogImage: "" },
    0
  );
  assert.equal(
    noImage.checks.find((c) => c.id === "gambar-khusus")?.status,
    "gagal"
  );
  assert.ok(noImage.score > 0 && complete.score - noImage.score <= 12);
});

test("tanpa FAQ cek netral lulus separuh, FAQ schema menyimpang gagal", () => {
  const noFaq = evaluateArticleSeoScore(
    {
      ...completeArticle(),
      body: completeArticle().body.split("\n## FAQ")[0],
    },
    0,
    { ogWidth: 1200, ogHeight: 630 }
  );
  const netral = noFaq.checks.find((c) => c.id === "faq-schema");
  assert.equal(netral?.status, "netral");
  assert.equal(netral?.points, 5);
  assert.equal(netral?.maxPoints, 10);

  const mismatch = evaluateArticleSeoScore(completeArticle(), 0, {
    ogWidth: 1200,
    ogHeight: 630,
    schemaFaqsOverride: [
      { question: "Pertanyaan lain?", answer: "Jawaban yang tidak tampil." },
    ],
  });
  assert.equal(
    mismatch.checks.find((c) => c.id === "faq-schema")?.status,
    "gagal"
  );

  // Schema artikel dihasilkan dari FAQ yang tampil, teks sama persis.
  const jsonLd = buildArticleJsonLd(
    completeArticle(),
    0,
    DEFAULT_LANDING_CONTENT.contact
  );
  const faqNode = jsonLd?.["@graph"].find(
    (node) => (node as { "@type"?: string })["@type"] === "FAQPage"
  ) as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
  assert.equal(faqNode.mainEntity.length, 2);
  assert.equal(
    faqNode.mainEntity[0].name,
    "Apakah harga undangan digital dibayar sekali?"
  );
});

test("sampul kembali ke bawaan setelah publish membuat cek gambar gagal", () => {
  const submitted = {
    blog: {
      articles: [
        {
          ...completeArticle(),
          coverImage: "https://contoh-luar.example/sampul.jpg",
        },
      ],
    },
  };
  const content = normalizeLandingContent(submitted);
  const audit = buildSeoScoreAudit(content, { submitted });
  const entry = audit.entries.find(
    (e) => e.kind === "artikel" && e.key === "harga-undangan-digital"
  );
  assert.ok(entry?.failed.some((f) => f.id === "gambar-khusus"));
});

test("audit menilai artikel, adat, dan halaman tetap; rute publik terdaftar tercakup", () => {
  const audit = buildSeoScoreAudit(DEFAULT_LANDING_CONTENT, {
    evaluatedAt: "2026-12-29T00:00:00.000Z",
  });
  assert.equal(audit.stage, 1);
  assert.equal(
    audit.entries.filter((e) => e.kind === "artikel").length,
    DEFAULT_LANDING_CONTENT.blog.articles.length
  );
  assert.equal(audit.entries.filter((e) => e.kind === "adat").length, 7);
  assert.equal(
    audit.entries.filter((e) => e.kind === "halaman").length,
    SEO_PAGE_KEYS.length
  );
  for (const entry of audit.entries) {
    assert.ok(entry.score >= 0 && entry.score <= 100);
  }
  // Setiap sumber rute publik di registry punya penilai bersama;
  // rute demo memakai cover tema bawaan dan di luar skor CMS.
  const sources = new Set(PUBLIC_SEO_ROUTES.map((r) => r.source));
  for (const key of SEO_PAGE_KEYS) {
    assert.ok(sources.has(`pageSeo:${key}`), `rute pageSeo:${key} terdaftar`);
    assert.ok(
      evaluateFixedPageSeoScore(DEFAULT_LANDING_CONTENT, key).score >= 0
    );
  }
  assert.ok(sources.has("adatPages") && sources.has("blog.articles"));
  assert.ok(
    evaluateAdatSeoScore(DEFAULT_LANDING_CONTENT.adatPages[0]).score >= 0
  );
});

test("dimensi gambar OG dibaca dari kepala berkas PNG, JPEG, dan WebP", () => {
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(png.buffer).setUint32(16, 1200);
  new DataView(png.buffer).setUint32(20, 630);
  assert.deepEqual(parseImageDimensions(png), { width: 1200, height: 630 });

  const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x76, 0x04, 0xb0,
  ]);
  assert.deepEqual(parseImageDimensions(jpeg), { width: 1200, height: 630 });

  const webp = new Uint8Array(30);
  webp.set([... "RIFF"].map((c) => c.charCodeAt(0)), 0);
  webp.set([... "WEBP"].map((c) => c.charCodeAt(0)), 8);
  webp.set([... "VP8X"].map((c) => c.charCodeAt(0)), 12);
  webp[24] = 0xaf; webp[25] = 0x04; // 1199 -> 1200
  webp[27] = 0x75; webp[28] = 0x02; // 629 -> 630
  assert.deepEqual(parseImageDimensions(webp), { width: 1200, height: 630 });
});

test("penilaian server tersimpan per versi dan publish tidak diblokir skor", () => {
  const publish = read("app/api/admin/landing/route.ts");
  const draft = read("app/api/admin/landing/draft/route.ts");
  const revisions = read("app/api/admin/landing/revisions/route.ts");
  for (const route of [publish, draft, revisions]) {
    assert.match(route, /buildServerSeoScoreAudit/);
    assert.match(route, /seoScoreAudit/);
    assert.doesNotMatch(route, /score\s*<\s*\d+[\s\S]{0,120}status:\s*4/);
  }
  assert.match(publish, /snapshot: seoScoreAudit \? \{ \.\.\.content, seoScoreAudit \}/);
  // Satu penilai bersama dipakai editor artikel, panel halaman, panel adat.
  assert.match(read("app/admin/landing/BlogEditorialStudio.tsx"), /evaluateArticleSeoScore/);
  assert.match(read("app/admin/landing/PageSeoPanel.tsx"), /evaluateFixedPageSeoScore/);
  assert.match(read("app/admin/landing/AdatSeoPanel.tsx"), /evaluateAdatSeoScore/);
});
