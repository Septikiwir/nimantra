import {
  ARTICLE_COVER_IMAGES,
  extractArticleFaqs,
  extractArticleStats,
  parseCmsBlocks,
  parseInlineCms,
  resolveArticleCover,
} from "./blog-seo.ts";
import { resolveArticleSeo } from "./article-seo.ts";
import {
  ADAT_DEFAULT_OG_IMAGE,
  resolveAdatSeo,
  resolvePageSeo,
} from "./page-seo.ts";
import {
  buildFaqSchema,
  filterVisibleFaqs,
  type LandingFaq,
} from "./landing-faq.ts";
import {
  ABOUT_FAQS,
  BLOG_FAQS,
  CONTACT_FAQS,
  KATALOG_FAQS,
} from "./page-faqs.ts";
import {
  CORE_PAGE_CANONICAL,
  SEO_PAGE_KEYS,
  type AdatPageEntry,
  type LandingBlogArticle,
  type LandingContent,
  type SeoPageKey,
} from "./landing-content.ts";

/**
 * Penilai skor SEO bersama (tahap satu, 29 Des 2026).
 *
 * Satu modul menilai artikel, halaman adat, dan halaman tetap dari data
 * yang sama dengan yang diterbitkan (resolver SEO yang sama), supaya
 * standar tidak berpisah lagi. Skor adalah alat bantu editor, bukan
 * gerbang peringkat dan bukan nilai dari Google: publish tidak pernah
 * diblokir skor rendah. Cek keselamatan indeks (noindex, kanonis manual)
 * sengaja bukan bagian skor.
 *
 * Bobot lengkap 100 (tahap dua, 29 Des 2026): fondasi 45 + jawaban
 * langsung 12 + FAQ 10 + gambar khusus 10 + tautan internal 9 +
 * tabrakan kata kunci 8 + CTA 6. Skor adalah poin itu sendiri,
 * tanpa penskalaan. Artikel tanpa FAQ: cek FAQ netral, lulus separuh
 * (5 dari 10), bukan gagal dan bukan dialihkan bobotnya.
 */

export type SeoScoreCheck = {
  id: string;
  label: string;
  status: "lulus" | "gagal" | "netral";
  passed: boolean;
  points: number;
  maxPoints: number;
  /** Saran perbaikan satu kalimat bahasa customer. */
  tip: string;
  /** Lokasi field yang perlu diubah editor. */
  field: string;
};

export type SeoScoreResult = {
  score: number;
  points: number;
  maxPoints: number;
  grade: "Sangat Baik" | "Baik" | "Perlu Optimasi";
  checks: SeoScoreCheck[];
  /** URL konten terbit yang kata kunci/slugnya berpotensi tabrakan. */
  collisions: SeoKeywordCollision[];
  stats: {
    wordCount: number;
    h2Count: number;
    internalLinks: number;
    moneyLinks: number;
    faqCount: number;
    readingMinutes: number;
  };
};

export type SeoScoreLink = { label: string; href: string };

export type SeoScoreInput = {
  kind: "artikel" | "adat" | "halaman";
  slug: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  /** Paragraf pertama yang tampil, untuk cek jawaban langsung. */
  firstParagraph: string;
  paragraphs: string[];
  headingLevels: number[];
  wordCount: number;
  links: SeoScoreLink[];
  /** CTA WhatsApp/harga/katalog yang dirender template di akhir halaman. */
  renderedCta: boolean;
  visibleFaqs: LandingFaq[];
  /** FAQ persis seperti di JSON-LD yang dihasilkan untuk halaman ini. */
  schemaFaqs: Array<{ question: string; answer: string }>;
  coverCustom: boolean;
  coverAlt: string;
  ogCustom: boolean;
  ogWidth?: number;
  ogHeight?: number;
  /** Unggahan sampul/OG tidak menempel setelah publish (kembali default). */
  imageReverted?: boolean;
  /** URL publik halaman ini, untuk mengecualikan diri dari indeks. */
  url: string;
  /** Identitas unik di indeks tabrakan; kosong = kecualikan URL sama. */
  selfId?: string;
  /**
   * Indeks kata kunci + slug semua konten terbit. Undefined berarti
   * belum diperiksa (cek netral separuh); array kosong berarti sudah
   * diperiksa dan tidak ada konten lain.
   */
  keywordIndex?: SeoKeywordIndexEntry[];
};

export type SeoKeywordIndexEntry = {
  id: string;
  kind: "artikel" | "adat" | "halaman";
  key: string;
  url: string;
  /** Kata kunci utama ternormalisasi (huruf kecil, tanda hubung = spasi). */
  keyword: string;
  /** Slug ternormalisasi menjadi frasa kata. */
  slugPhrase: string;
};

/** Normalisasi kata kunci/slug: huruf kecil, tanda hubung jadi spasi. */
export function normalizeSeoKeyword(text: string): string {
  return text
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function keywordIndexEntry(
  id: string,
  kind: SeoKeywordIndexEntry["kind"],
  key: string,
  url: string,
  focusKeyword: string,
  slug: string
): SeoKeywordIndexEntry {
  return {
    id,
    kind,
    key,
    url,
    keyword: normalizeSeoKeyword(focusKeyword),
    slugPhrase: normalizeSeoKeyword(slug),
  };
}

/** Indeks tabrakan dari artikel saja (cadangan editor tanpa konten penuh). */
export function buildArticleKeywordIndex(
  articles: LandingBlogArticle[]
): SeoKeywordIndexEntry[] {
  return articles
    .filter((a) => a.showInSearch !== false && a.slug.trim())
    .map((a, i) =>
      keywordIndexEntry(
        `artikel:${i}:${a.slug}`,
        "artikel",
        a.slug,
        `/blog/${a.slug}`,
        a.focusKeyword ?? "",
        a.slug
      )
    );
}

/**
 * Indeks kata kunci + slug semua konten terbit yang boleh tampil di
 * pencarian: artikel, halaman adat terbit, dan halaman tetap.
 */
export function buildSeoKeywordIndex(
  content: LandingContent
): SeoKeywordIndexEntry[] {
  const entries = buildArticleKeywordIndex(content.blog.articles);
  for (const adat of content.adatPages) {
    if (!adat.published || adat.showInSearch === false) continue;
    entries.push(
      keywordIndexEntry(
        `adat:${adat.slug}`,
        "adat",
        adat.slug,
        `/${adat.slug}`,
        adat.focusKeyword,
        adat.slug
      )
    );
  }
  for (const key of SEO_PAGE_KEYS) {
    const entry = content.pageSeo[key];
    if (entry.noIndex) continue;
    const url = CORE_PAGE_CANONICAL[key];
    entries.push(
      keywordIndexEntry(
        `halaman:${key}`,
        "halaman",
        key,
        url,
        entry.focusKeyword,
        url.replace(/^\//, "") || "beranda"
      )
    );
  }
  return entries;
}

export type SeoKeywordCollision = {
  url: string;
  kind: SeoKeywordIndexEntry["kind"];
  /** "persis" = kata kunci/slug sama; "mirip" = frasa sangat berdekatan. */
  level: "persis" | "mirip";
};

function tokenSet(phrase: string): Set<string> {
  return new Set(phrase.split(" ").filter((t) => t.length > 2));
}

function phrasesSimilar(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const ta = tokenSet(a);
  const tb = tokenSet(b);
  if (ta.size < 2 || tb.size < 2) return false;
  const shared = [...ta].filter((t) => tb.has(t)).length;
  const union = new Set([...ta, ...tb]).size;
  // Jaccard >= 0,75 atau satu frasa memuat seluruh kata frasa lain.
  return shared / union >= 0.75 || shared === Math.min(ta.size, tb.size);
}

/** Cari tabrakan kata kunci/slug halaman ini terhadap indeks terbit. */
export function findSeoKeywordCollisions(
  input: Pick<SeoScoreInput, "focusKeyword" | "slug" | "url" | "selfId">,
  index: SeoKeywordIndexEntry[]
): SeoKeywordCollision[] {
  const keyword = normalizeSeoKeyword(input.focusKeyword);
  const slugPhrase = normalizeSeoKeyword(input.slug);
  const collisions: SeoKeywordCollision[] = [];
  let selfExcluded = false;
  for (const entry of index) {
    const isSelf = input.selfId
      ? entry.id === input.selfId
      : entry.url === input.url;
    if (isSelf && !selfExcluded) {
      selfExcluded = true;
      continue;
    }
    const exact =
      (keyword && (keyword === entry.keyword || keyword === entry.slugPhrase)) ||
      (slugPhrase &&
        (slugPhrase === entry.slugPhrase || slugPhrase === entry.keyword));
    const similar =
      !exact &&
      (phrasesSimilar(keyword, entry.keyword) ||
        phrasesSimilar(keyword, entry.slugPhrase) ||
        phrasesSimilar(slugPhrase, entry.keyword));
    if (exact || similar) {
      collisions.push({
        url: entry.url,
        kind: entry.kind,
        level: exact ? "persis" : "mirip",
      });
    }
  }
  return collisions;
}

export const SEO_SCORE_MAX_POINTS = 100;

const MONEY_PATHS = ["/harga", "/katalog", "/contoh", "/vendor"];
const BENEFIT_WORDS =
  /\b(gratis|tanpa|cepat|mudah|termasuk|sekali bayar|hemat|praktis|langsung|siap)\b/i;
const PRICE_TOPIC = /\b(harga|biaya|tarif|paket)\b/i;
const PRICE_ANSWER = /(rp\s?[\d.]+|sekali bayar)/i;

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function plainText(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_>#-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function check(
  id: string,
  label: string,
  points: number,
  maxPoints: number,
  tip: string,
  field: string,
  status?: SeoScoreCheck["status"]
): SeoScoreCheck {
  const resolved =
    status ?? (points >= maxPoints ? "lulus" : "gagal");
  return {
    id,
    label,
    status: resolved,
    passed: resolved !== "gagal",
    points,
    maxPoints,
    tip,
    field,
  };
}

export function evaluateSeoScore(input: SeoScoreInput): SeoScoreResult {
  const keyword = input.focusKeyword.trim().toLowerCase();
  const keywordTokens = keyword.split(/\s+/).filter((t) => t.length > 2);
  const seoTitle = input.seoTitle.trim() || input.title.trim();
  const seoDesc = input.seoDescription.trim();
  const titleLower = seoTitle.toLowerCase();
  const firstPara = plainText(input.firstParagraph);
  const firstParaWords = words(firstPara).length;

  // ── Fondasi (45) ────────────────────────────────────────────────
  const keywordInTitle = keyword
    ? titleLower.includes(keyword)
      ? 10
      : keywordTokens.length > 0 &&
          keywordTokens.every((t) => titleLower.includes(t))
        ? 7
        : 3
    : 0;

  const titleLengthOk = seoTitle.length >= 30 && seoTitle.length <= 60;
  const titleIntent =
    keywordTokens.length === 0 ||
    keywordTokens.some((t) => titleLower.includes(t));
  const seoTitlePoints = (titleLengthOk ? 5 : 0) + (titleIntent && seoTitle ? 3 : 0);

  const descLengthOk = seoDesc.length >= 120 && seoDesc.length <= 160;
  const descBenefit = /\d/.test(seoDesc) || BENEFIT_WORDS.test(seoDesc);
  const seoDescPoints = (descLengthOk ? 5 : 0) + (descBenefit ? 3 : 0);

  const h2Count = input.headingLevels.filter((l) => l === 2).length;
  const firstHeading = input.headingLevels[0];
  const headingPoints =
    h2Count >= 2 && firstHeading === 2
      ? 7
      : h2Count >= 1 && firstHeading === 2
        ? 4
        : 0;

  const longestParagraph = Math.max(
    0,
    ...input.paragraphs.map((p) => words(plainText(p)).length)
  );
  const wordPoints =
    input.wordCount >= 400 ? 6 : input.wordCount >= 250 ? 3 : 0;
  const contentPoints =
    longestParagraph > 120 ? Math.max(0, wordPoints - 2) : wordPoints;

  const slugClean =
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug) &&
    input.slug.length <= 60 &&
    input.slug.split("-").length <= 8;

  // ── Cek baru tahap satu (47) ────────────────────────────────────
  const priceTopic = PRICE_TOPIC.test(`${keyword} ${input.title}`);
  const answerSignal = priceTopic
    ? PRICE_ANSWER.test(firstPara)
    : keywordTokens.length === 0 ||
      keywordTokens.filter((t) => firstPara.toLowerCase().includes(t))
        .length >=
        Math.ceil(keywordTokens.length / 2);
  const directAnswerPoints =
    (firstParaWords >= 40 && firstParaWords <= 70 ? 6 : 0) +
    (answerSignal && firstParaWords >= 20 ? 6 : 0);

  const visibleFaqs = filterVisibleFaqs(input.visibleFaqs);
  const faqMatch =
    visibleFaqs.length > 0 &&
    visibleFaqs.length === input.schemaFaqs.length &&
    visibleFaqs.every(
      (faq, i) =>
        faq.question.trim() === input.schemaFaqs[i].question.trim() &&
        faq.answer.trim() === input.schemaFaqs[i].answer.trim()
    );
  const faqPoints = visibleFaqs.length === 0 ? 5 : faqMatch ? 10 : 0;

  const ogDimsKnown = Boolean(input.ogWidth && input.ogHeight);
  const ogDimsOk =
    ogDimsKnown && input.ogWidth! >= 1200 && input.ogHeight! >= 630;
  const imagePoints = input.imageReverted
    ? 0
    : (input.coverCustom ? 4 : 0) +
      (input.coverAlt.trim().length >= 5 ? 2 : 0) +
      (ogDimsOk ? 4 : input.ogCustom && !ogDimsKnown ? 2 : 0);

  const internalLinks = input.links.filter(
    (l) =>
      l.href.startsWith("/") &&
      !/^klik di sini$/i.test(l.label.trim()) &&
      l.label.trim().length >= 3
  );
  const moneyLinks = internalLinks.filter(
    (l) =>
      MONEY_PATHS.some((p) => l.href === p || l.href.startsWith(`${p}/`)) ||
      /^\/undangan-digital-adat-/.test(l.href)
  );
  const internalPoints =
    (internalLinks.length >= 2 ? 5 : internalLinks.length === 1 ? 2 : 0) +
    (moneyLinks.length >= 1 ? 4 : 0);

  const ctaInLinks = input.links.some(
    (l) =>
      /wa\.me|api\.whatsapp\.com/.test(l.href) ||
      l.href === "/harga" ||
      l.href === "/katalog"
  );
  const ctaPoints = input.renderedCta || ctaInLinks ? 6 : 0;

  // ── Tabrakan kata kunci (8, tahap dua) ──────────────────────────
  const collisions =
    input.keywordIndex === undefined
      ? null
      : findSeoKeywordCollisions(input, input.keywordIndex);
  const hasExactCollision = collisions?.some((c) => c.level === "persis");
  const collisionPoints =
    collisions === null || !keyword
      ? 4
      : hasExactCollision
        ? 0
        : collisions.length > 0
          ? 4
          : 8;
  const collisionUrls = (collisions ?? []).map((c) => c.url);

  const checks: SeoScoreCheck[] = [
    check(
      "kata-kunci-judul",
      "Kata kunci utama muncul alami di judul",
      keywordInTitle,
      10,
      "Isi kata kunci utama lalu sebutkan frasa itu secara alami di judul.",
      "Kata kunci utama"
    ),
    check(
      "judul-seo",
      `Judul SEO 30–60 karakter (${seoTitle.length} karakter)`,
      seoTitlePoints,
      8,
      "Buat judul SEO 30–60 karakter yang memuat kata kunci atau maksud pencarian pembaca.",
      "Judul SEO"
    ),
    check(
      "deskripsi-seo",
      `Deskripsi SEO 120–160 karakter (${seoDesc.length} karakter)`,
      seoDescPoints,
      8,
      "Tulis deskripsi SEO 120–160 karakter yang menyebut manfaat atau angka untuk pembaca.",
      "Deskripsi SEO"
    ),
    check(
      "struktur-heading",
      `Struktur subjudul jelas (${h2Count} subjudul)`,
      headingPoints,
      7,
      "Bagi isi menjadi minimal dua bagian bersubjudul agar mudah dipindai pembaca.",
      "Isi"
    ),
    check(
      "kedalaman-isi",
      `Isi cukup dalam (${input.wordCount} kata)`,
      contentPoints,
      6,
      "Lengkapi isi sampai sekitar 400 kata dengan paragraf yang tidak terlalu panjang.",
      "Isi"
    ),
    check(
      "slug-bersih",
      "Alamat halaman bersih dan ringkas",
      slugClean ? 6 : 0,
      6,
      "Pakai alamat huruf kecil bertanda hubung tanpa kata berlebih.",
      "Alamat halaman"
    ),
    check(
      "jawaban-langsung",
      `Paragraf pertama langsung menjawab (${firstParaWords} kata)`,
      directAnswerPoints,
      12,
      priceTopic
        ? "Tambahkan jawaban singkat berisi harga di paragraf pertama."
        : "Tulis jawaban singkat 40–70 kata di paragraf pertama sebelum pembuka umum.",
      "Paragraf pertama"
    ),
    check(
      "faq-schema",
      visibleFaqs.length === 0
        ? "Tidak ada FAQ (netral, lulus separuh)"
        : "FAQ yang tampil sama persis dengan data Google",
      faqPoints,
      10,
      "Samakan teks tanya-jawab yang tampil dengan data terstruktur yang dihasilkan.",
      "FAQ",
      visibleFaqs.length === 0 ? "netral" : undefined
    ),
    check(
      "gambar-khusus",
      input.imageReverted
        ? "Gambar unggahan tidak menempel setelah terbit"
        : "Sampul khusus, teks alt, dan gambar berbagi 1200×630",
      imagePoints,
      10,
      input.imageReverted
        ? "Pasang kembali gambar unggahan lalu terbitkan ulang dan periksa sampulnya menempel."
        : "Pasang sampul khusus halaman ini, isi teks alt, dan pakai gambar berbagi 1200×630.",
      "Gambar sampul & berbagi"
    ),
    check(
      "tautan-internal",
      `Tautan internal relevan (${internalLinks.length} tautan)`,
      internalPoints,
      9,
      "Sisipkan minimal dua tautan internal berteks jelas, satu di antaranya ke halaman harga, katalog, contoh, vendor, atau adat terkait.",
      "Isi"
    ),
    check(
      "tabrakan-kata-kunci",
      collisions === null
        ? "Tabrakan kata kunci belum diperiksa (netral, lulus separuh)"
        : !keyword
          ? "Kata kunci utama kosong, tabrakan belum bisa dinilai penuh"
          : collisionUrls.length > 0
            ? `Kata kunci berpotensi tabrakan dengan ${collisionUrls.join(", ")}`
            : "Kata kunci tidak tabrakan dengan halaman lain",
      collisionPoints,
      8,
      collisionUrls.length > 0
        ? `Bedakan maksud halaman ini dari ${collisionUrls.join(", ")} dengan kata kunci dan alamat yang lebih spesifik.`
        : "Pilih kata kunci utama yang membedakan maksud halaman ini dari artikel dan halaman lain.",
      "Kata kunci utama",
      collisions === null || !keyword ? "netral" : undefined
    ),
    check(
      "cta-jelas",
      "Ada ajakan chat admin atau lihat harga/katalog di akhir",
      ctaPoints,
      6,
      "Akhiri halaman dengan tautan WhatsApp resmi atau ajakan melihat harga dan katalog.",
      "Penutup"
    ),
  ];

  const points = checks.reduce((sum, c) => sum + c.points, 0);
  const score = points;
  return {
    score,
    points,
    maxPoints: SEO_SCORE_MAX_POINTS,
    grade:
      score >= 85 ? "Sangat Baik" : score >= 60 ? "Baik" : "Perlu Optimasi",
    checks,
    collisions: collisions ?? [],
    stats: {
      wordCount: input.wordCount,
      h2Count,
      internalLinks: internalLinks.length,
      moneyLinks: moneyLinks.length,
      faqCount: visibleFaqs.length,
      readingMinutes: Math.max(1, Math.ceil(input.wordCount / 180)),
    },
  };
}

// ── Adapter artikel ─────────────────────────────────────────────────

export type ArticleSeoScoreOptions = {
  ogWidth?: number;
  ogHeight?: number;
  imageReverted?: boolean;
  keywordIndex?: SeoKeywordIndexEntry[];
  selfId?: string;
  /** Hanya untuk test: schema FAQ yang menyimpang dari teks tampil. */
  schemaFaqsOverride?: Array<{ question: string; answer: string }>;
};

export function evaluateArticleSeoScore(
  rawArticle: Partial<LandingBlogArticle>,
  articleIndex = 0,
  options: ArticleSeoScoreOptions = {}
): SeoScoreResult {
  // Draf editor bisa belum lengkap; penilai tidak boleh meledak.
  const article: LandingBlogArticle = {
    ...rawArticle,
    slug: rawArticle.slug ?? "",
    category: rawArticle.category ?? "",
    title: rawArticle.title ?? "",
    excerpt: rawArticle.excerpt ?? "",
    date: rawArticle.date ?? "",
    body: rawArticle.body ?? "",
  };
  const seo = resolveArticleSeo(article, articleIndex);
  const blocks = parseCmsBlocks(article.body);
  const { wordCount } = extractArticleStats(article.body);
  const paragraphs = blocks
    .filter((b) => b.type === "p")
    .map((b) => (b as { text: string }).text);
  const links: SeoScoreLink[] = [];
  for (const block of blocks) {
    const texts =
      block.type === "p" || block.type === "blockquote"
        ? [block.text]
        : block.type === "ul" || block.type === "ol"
          ? block.items
          : [];
    for (const text of texts) {
      for (const token of parseInlineCms(text)) {
        if (token.type === "link") {
          links.push({ label: token.label, href: token.href });
        }
      }
    }
  }
  const visibleFaqs = extractArticleFaqs(article.body);
  const schema = buildFaqSchema(visibleFaqs, seo.canonicalUrl);
  const cover = resolveArticleCover(article, articleIndex);
  return evaluateSeoScore({
    kind: "artikel",
    slug: article.slug,
    title: article.title,
    seoTitle: seo.metaTitle,
    seoDescription: seo.metaDescription,
    focusKeyword: article.focusKeyword ?? "",
    firstParagraph: paragraphs[0] ?? article.excerpt,
    paragraphs,
    headingLevels: blocks
      .filter((b) => b.type === "h2" || b.type === "h3")
      .map((b) => (b.type === "h2" ? 2 : 3)),
    wordCount,
    links,
    // Halaman artikel selalu menutup dengan CTA katalog + WhatsApp resmi.
    renderedCta: true,
    visibleFaqs,
    schemaFaqs:
      options.schemaFaqsOverride ??
      schema.mainEntity.map((q) => ({
        question: q.name,
        answer: q.acceptedAnswer.text,
      })),
    coverCustom: !(ARTICLE_COVER_IMAGES as readonly string[]).includes(cover),
    coverAlt: article.coverAlt ?? "",
    ogCustom: Boolean(article.ogImage?.trim()),
    ogWidth: options.ogWidth ?? seo.ogImageWidth,
    ogHeight: options.ogHeight ?? seo.ogImageHeight,
    imageReverted: options.imageReverted,
    url: `/blog/${article.slug}`,
    selfId: options.selfId,
    keywordIndex: options.keywordIndex,
  });
}

/** Nama lama editor blog; hasil kini dari penilai bersama. */
export const evaluateArticleSeo = evaluateArticleSeoScore;

// ── Adapter halaman adat ────────────────────────────────────────────

export function evaluateAdatSeoScore(
  adat: AdatPageEntry,
  options: {
    ogWidth?: number;
    ogHeight?: number;
    imageReverted?: boolean;
    keywordIndex?: SeoKeywordIndexEntry[];
  } = {}
): SeoScoreResult {
  const seo = resolveAdatSeo(adat);
  const paragraphs = [
    adat.directAnswer,
    adat.invitationSampleBody,
    ...adat.processions.map((p) => `${p.term}. ${p.description}`),
    ...filterVisibleFaqs(adat.faqs).map((f) => f.answer),
  ].filter(Boolean);
  const schema = buildFaqSchema(adat.faqs, seo.canonicalUrl);
  return evaluateSeoScore({
    kind: "adat",
    slug: adat.slug,
    title: adat.title,
    seoTitle: seo.metaTitle,
    seoDescription: seo.metaDescription,
    focusKeyword: adat.focusKeyword,
    firstParagraph: adat.directAnswer,
    paragraphs,
    headingLevels: [2, 2, 2],
    wordCount: words(paragraphs.join(" ")).length,
    // Tautan yang dirender template adat: demo tema, harga, contoh.
    links: [
      { label: "Lihat contoh tema adat", href: `/demo/${adat.templateId}` },
      { label: "Lihat harga undangan", href: "/harga" },
      { label: "Lihat contoh undangan", href: "/contoh" },
    ],
    renderedCta: true,
    visibleFaqs: adat.faqs,
    schemaFaqs: schema.mainEntity.map((q) => ({
      question: q.name,
      answer: q.acceptedAnswer.text,
    })),
    coverCustom: Boolean(adat.ogImage?.trim()),
    coverAlt: adat.title,
    ogCustom: Boolean(adat.ogImage?.trim()),
    ogWidth: options.ogWidth ?? seo.ogImageWidth,
    ogHeight: options.ogHeight ?? seo.ogImageHeight,
    imageReverted: options.imageReverted,
    url: `/${adat.slug}`,
    selfId: `adat:${adat.slug}`,
    keywordIndex: options.keywordIndex,
  });
}

// ── Adapter halaman tetap ───────────────────────────────────────────

const PAGE_FAQS: Partial<Record<SeoPageKey, (c: LandingContent) => LandingFaq[]>> = {
  landing: (c) => c.faqs,
  katalog: () => KATALOG_FAQS,
  harga: (c) => c.pricingPage.faqs,
  vendor: (c) => c.partner.faqs,
  blog: () => BLOG_FAQS,
  about: () => ABOUT_FAQS,
  contact: () => CONTACT_FAQS,
};

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    const text = value.trim();
    if (text.length >= 25 && !text.startsWith("/") && !/^https?:/.test(text)) {
      out.push(text);
    }
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectStrings(item, out);
  }
  return out;
}

function pageParagraphs(content: LandingContent, key: SeoPageKey): string[] {
  switch (key) {
    case "landing":
      return collectStrings([
        content.hero,
        content.features,
        content.steps,
        content.faqs,
      ]);
    case "harga":
      return collectStrings([content.pricingPage, content.packages]);
    case "contoh":
      return collectStrings([content.examplesPage, content.templates]);
    case "vendor":
      return collectStrings(content.partner);
    case "blog":
      return collectStrings([
        content.blog.title,
        content.blog.subtitle,
        ...content.blog.articles.map((a) => `${a.title}. ${a.excerpt}`),
      ]);
    case "about":
      return collectStrings(content.about);
    case "contact":
      return collectStrings(content.contactPage);
    case "kontak":
      return collectStrings([content.features, content.steps]);
    case "katalog":
      return collectStrings([content.templates, content.features]);
  }
}

function pageFirstParagraph(content: LandingContent, key: SeoPageKey): string {
  if (key === "harga") return content.pricingPage.directAnswer;
  if (key === "contoh") return content.examplesPage.directAnswer;
  if (key === "landing") return content.hero.subtitle;
  return pageParagraphs(content, key)[0] ?? content.pageSeo[key].description;
}

export function evaluateFixedPageSeoScore(
  content: LandingContent,
  pageKey: SeoPageKey,
  options: {
    ogWidth?: number;
    ogHeight?: number;
    imageReverted?: boolean;
    keywordIndex?: SeoKeywordIndexEntry[];
  } = {}
): SeoScoreResult {
  const entry = content.pageSeo[pageKey];
  const seo = resolvePageSeo(content, pageKey);
  const paragraphs = pageParagraphs(content, pageKey);
  const visibleFaqs = PAGE_FAQS[pageKey]?.(content) ?? [];
  const schema = buildFaqSchema(visibleFaqs, seo.canonicalUrl);
  const whatsappDigits = content.contact.whatsapp.replace(/\D/g, "");
  return evaluateSeoScore({
    kind: "halaman",
    slug: CORE_PAGE_CANONICAL[pageKey].replace(/^\//, "") || "beranda",
    title: entry.title,
    seoTitle: seo.metaTitle,
    seoDescription: seo.metaDescription,
    focusKeyword: entry.focusKeyword,
    firstParagraph: pageFirstParagraph(content, pageKey),
    paragraphs,
    headingLevels: [2, 2],
    wordCount: words(paragraphs.join(" ")).length,
    // Navbar, CTA penutup, dan footer halaman marketing selalu memuat
    // katalog, harga, dan WhatsApp resmi.
    links: [
      { label: "Lihat katalog tema", href: "/katalog" },
      { label: "Lihat harga undangan", href: "/harga" },
      ...(whatsappDigits
        ? [{ label: "Chat admin WhatsApp", href: `https://wa.me/${whatsappDigits}` }]
        : []),
    ],
    renderedCta: true,
    visibleFaqs,
    schemaFaqs: schema.mainEntity.map((q) => ({
      question: q.name,
      answer: q.acceptedAnswer.text,
    })),
    coverCustom: Boolean(entry.ogImage.trim()),
    coverAlt: entry.ogTitle.trim() || entry.title,
    ogCustom: Boolean(entry.ogImage.trim()),
    ogWidth: options.ogWidth ?? seo.ogImageWidth,
    ogHeight: options.ogHeight ?? seo.ogImageHeight,
    imageReverted: options.imageReverted,
    url: CORE_PAGE_CANONICAL[pageKey],
    selfId: `halaman:${pageKey}`,
    keywordIndex: options.keywordIndex ?? buildSeoKeywordIndex(content),
  });
}

// ── Audit satu dokumen CMS (disimpan per versi) ─────────────────────

export type SeoScoreAuditEntry = {
  kind: "artikel" | "adat" | "halaman";
  key: string;
  score: number;
  grade: SeoScoreResult["grade"];
  failed: Array<{ id: string; label: string; tip: string; field: string }>;
  /** URL berpotensi tabrakan kata kunci, kosong bila bersih. */
  collisions: string[];
};

export type SeoScoreAudit = {
  stage: 2;
  evaluatedAt: string;
  entries: SeoScoreAuditEntry[];
};

function auditEntry(
  kind: SeoScoreAuditEntry["kind"],
  key: string,
  result: SeoScoreResult
): SeoScoreAuditEntry {
  return {
    kind,
    key,
    score: result.score,
    grade: result.grade,
    failed: result.checks
      .filter((c) => c.status === "gagal")
      .map(({ id, label, tip, field }) => ({ id, label, tip, field })),
    collisions: result.collisions.map((c) => c.url),
  };
}

/**
 * Nilai seluruh konten CMS yang akan diterbitkan. `submitted` adalah
 * dokumen mentah dari editor sebelum normalisasi: bila sampul/OG
 * unggahan artikel berubah kembali ke bawaan sesudah normalisasi, cek
 * gambar gagal dan pemanggil mencatat log — bug diam jadi sinyal.
 */
export function buildSeoScoreAudit(
  content: LandingContent,
  options: {
    evaluatedAt?: string;
    ogDimensions?: Record<string, { width: number; height: number }>;
    submitted?: unknown;
  } = {}
): SeoScoreAudit {
  const dims = options.ogDimensions ?? {};
  const submittedArticles = new Map<string, { coverImage?: string; ogImage?: string }>();
  const rawArticles = (
    options.submitted as { blog?: { articles?: unknown } } | undefined
  )?.blog?.articles;
  if (Array.isArray(rawArticles)) {
    for (const raw of rawArticles) {
      if (raw && typeof raw === "object") {
        const item = raw as Record<string, unknown>;
        if (typeof item.slug === "string") {
          submittedArticles.set(item.slug, {
            coverImage:
              typeof item.coverImage === "string" ? item.coverImage.trim() : "",
            ogImage: typeof item.ogImage === "string" ? item.ogImage.trim() : "",
          });
        }
      }
    }
  }

  const keywordIndex = buildSeoKeywordIndex(content);
  const entries: SeoScoreAuditEntry[] = [];
  content.blog.articles.forEach((article, index) => {
    const submitted = submittedArticles.get(article.slug);
    const imageReverted = Boolean(
      submitted &&
        ((submitted.coverImage &&
          submitted.coverImage !== (article.coverImage ?? "")) ||
          (submitted.ogImage && submitted.ogImage !== (article.ogImage ?? "")))
    );
    const ogUrl = article.ogImage?.trim() || article.coverImage?.trim() || "";
    entries.push(
      auditEntry(
        "artikel",
        article.slug,
        evaluateArticleSeoScore(article, index, {
          ogWidth: dims[ogUrl]?.width,
          ogHeight: dims[ogUrl]?.height,
          imageReverted,
          keywordIndex,
          selfId: `artikel:${index}:${article.slug}`,
        })
      )
    );
  });
  for (const adat of content.adatPages) {
    const ogUrl = adat.ogImage?.trim() || ADAT_DEFAULT_OG_IMAGE;
    entries.push(
      auditEntry(
        "adat",
        adat.slug,
        evaluateAdatSeoScore(adat, {
          ogWidth: dims[ogUrl]?.width,
          ogHeight: dims[ogUrl]?.height,
          keywordIndex,
        })
      )
    );
  }
  for (const key of SEO_PAGE_KEYS) {
    const ogUrl = content.pageSeo[key].ogImage.trim() || "/opengraph-image.jpg";
    entries.push(
      auditEntry(
        "halaman",
        key,
        evaluateFixedPageSeoScore(content, key, {
          ogWidth: dims[ogUrl]?.width,
          ogHeight: dims[ogUrl]?.height,
          keywordIndex,
        })
      )
    );
  }
  return {
    stage: 2,
    evaluatedAt: options.evaluatedAt ?? new Date().toISOString(),
    entries,
  };
}
