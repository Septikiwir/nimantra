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
  buildArticleKeywordIndex,
  buildSeoKeywordIndex,
  buildSeoScoreAudit,
  evaluateAdatSeoScore,
  evaluateArticleSeoScore,
  evaluateFixedPageSeoScore,
  findSeoKeywordCollisions,
  normalizeSeoKeyword,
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
    keywordIndex: [],
  });
  assert.ok(result.score >= 85, `skor ${result.score}`);
  assert.equal(result.maxPoints, SEO_SCORE_MAX_POINTS);
  assert.equal(SEO_SCORE_MAX_POINTS, 100);
  assert.equal(result.score, result.points, "skor lengkap tanpa penskalaan");
  assert.equal(
    result.checks.reduce((sum, c) => sum + c.maxPoints, 0),
    100,
    "bobot lengkap 100 termasuk tabrakan kata kunci 8 poin"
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
  assert.equal(audit.stage, 2);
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
  // Snapshot riwayat memakai contentWithSource: penilaian SEO per versi
  // plus metadata sumber media demo (dibuang dari dokumen terbit).
  assert.match(publish, /snapshot: seoScoreAudit\s*\? \{ \.\.\.contentWithSource, seoScoreAudit \}/);
  // Satu penilai bersama dipakai editor artikel, panel halaman, panel adat.
  assert.match(read("app/admin/landing/BlogEditorialStudio.tsx"), /evaluateArticleSeoScore/);
  assert.match(read("app/admin/landing/PageSeoPanel.tsx"), /evaluateFixedPageSeoScore/);
  assert.match(read("app/admin/landing/AdatSeoPanel.tsx"), /evaluateAdatSeoScore/);
});

test("tabrakan kata kunci persis kehilangan 8 poin dan menyebut URL lawan", () => {
  const content = normalizeLandingContent({
    ...DEFAULT_LANDING_CONTENT,
    blog: {
      ...DEFAULT_LANDING_CONTENT.blog,
      articles: [
        completeArticle(),
        {
          ...completeArticle(),
          slug: "biaya-undangan-digital",
          title: "Biaya Undangan Digital",
          // Huruf besar + tanda hubung harus ternormalisasi sama persis.
          focusKeyword: "Harga-Undangan Digital",
        },
      ],
    },
  });
  const audit = buildSeoScoreAudit(content);
  const entry = audit.entries.find(
    (e) => e.kind === "artikel" && e.key === "harga-undangan-digital"
  );
  assert.ok(entry?.collisions.includes("/blog/biaya-undangan-digital"));
  assert.ok(entry?.collisions.includes("/harga"), "kata kunci sama dengan halaman harga");
  const failed = entry?.failed.find((f) => f.id === "tabrakan-kata-kunci");
  assert.ok(failed, "cek tabrakan gagal");
  assert.match(failed!.label, /\/blog\/biaya-undangan-digital/);
  assert.match(failed!.tip, /Bedakan maksud/);

  const index = buildSeoKeywordIndex(content);
  const result = evaluateArticleSeoScore(content.blog.articles[0], 0, {
    ogWidth: 1200,
    ogHeight: 630,
    keywordIndex: index,
    selfId: "artikel:0:harga-undangan-digital",
  });
  const check = result.checks.find((c) => c.id === "tabrakan-kata-kunci");
  assert.equal(check?.status, "gagal");
  assert.equal(check?.points, 0);
  assert.equal(check?.maxPoints, 8);
});

test("kata kunci mirip lulus separuh, bersih penuh, tanpa indeks netral", () => {
  const index = buildArticleKeywordIndex([
    {
      ...completeArticle(),
      slug: "harga-undangan-digital-adat",
      focusKeyword: "harga undangan digital adat",
    },
  ]);
  const similar = evaluateArticleSeoScore(completeArticle(), 0, {
    ogWidth: 1200,
    ogHeight: 630,
    keywordIndex: index,
  });
  const similarCheck = similar.checks.find(
    (c) => c.id === "tabrakan-kata-kunci"
  );
  assert.equal(similarCheck?.points, 4);
  assert.equal(similar.collisions[0]?.level, "mirip");

  const clean = evaluateArticleSeoScore(completeArticle(), 0, {
    ogWidth: 1200,
    ogHeight: 630,
    keywordIndex: [],
  });
  assert.equal(
    clean.checks.find((c) => c.id === "tabrakan-kata-kunci")?.points,
    8
  );

  const unchecked = evaluateArticleSeoScore(completeArticle(), 0, {
    ogWidth: 1200,
    ogHeight: 630,
  });
  const netral = unchecked.checks.find((c) => c.id === "tabrakan-kata-kunci");
  assert.equal(netral?.status, "netral");
  assert.equal(netral?.points, 4);
});

test("indeks tabrakan mencakup artikel, adat terbit, halaman tetap; normalisasi jalan", () => {
  assert.equal(normalizeSeoKeyword("Harga-Undangan_Digital!"), "harga undangan digital");
  const index = buildSeoKeywordIndex(DEFAULT_LANDING_CONTENT);
  assert.equal(
    index.filter((e) => e.kind === "artikel").length,
    DEFAULT_LANDING_CONTENT.blog.articles.length
  );
  assert.equal(index.filter((e) => e.kind === "adat").length, 7);
  assert.equal(
    index.filter((e) => e.kind === "halaman").length,
    SEO_PAGE_KEYS.length
  );
  for (const entry of index) {
    assert.equal(entry.keyword, normalizeSeoKeyword(entry.keyword));
    assert.ok(entry.url.startsWith("/"));
  }
  // Halaman tidak menabrak dirinya sendiri.
  const harga = evaluateFixedPageSeoScore(DEFAULT_LANDING_CONTENT, "harga");
  assert.ok(!harga.collisions.some((c) => c.url === "/harga"));
  // Slug sama dengan kata kunci halaman lain terdeteksi persis.
  const collisions = findSeoKeywordCollisions(
    {
      focusKeyword: "topik lain sama sekali",
      slug: "harga",
      url: "/blog/harga",
    },
    index
  );
  assert.ok(collisions.some((c) => c.url === "/harga" && c.level === "persis"));
  // Editor artikel dan adat menerima indeks dari halaman induk.
  assert.match(read("app/admin/landing/page.tsx"), /keywordIndex=\{buildSeoKeywordIndex\(content\)\}/);
  assert.match(read("app/admin/landing/BlogEditorialStudio.tsx"), /resolvedKeywordIndex/);
  assert.match(read("app/admin/landing/AdatSeoPanel.tsx"), /keywordIndex/);
});
