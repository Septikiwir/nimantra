import type { Metadata } from "next";
import {
  ARTICLE_COVER_IMAGES,
  extractArticleFaqs,
  extractArticleStats,
  isAllowedCmsImageUrl,
  parseIndonesianDateToIso,
  resolveArticleCover,
  toAbsoluteBlogImageUrl,
} from "./blog-seo.ts";
import type {
  LandingBlogArticle,
  LandingContent,
} from "./landing-content.ts";
import { SITE_URL, toAbsoluteSiteUrl } from "./site-url.ts";
import { buildFaqSchema } from "./landing-faq.ts";
import { absoluteBrandTitle } from "./page-title.ts";

/**
 * Resolver SEO artikel satu sumber (Fase 1 SEO CMS).
 *
 * Metadata, Open Graph/Twitter, robots, canonical, JSON-LD, sitemap, dan
 * pratinjau CMS semuanya membaca hasil fungsi di modul ini agar tidak ada
 * salinan manual yang bisa basi. Keputusan yang dikunci dari audit:
 * toggle indeks/tautan + canonical manual hanya admin utama (ditegakkan
 * server), domain utama tetap env NEXT_PUBLIC_SITE_URL (read-only di CMS),
 * schema artikel memakai tipe Article, dan dimensi gambar OG hanya
 * ditulis bila diketahui pasti.
 */

export type CanonicalValidation =
  | { ok: true; value: string }
  | { ok: false; error: string };

const BLOCKED_CANONICAL_PREFIXES = [
  "/admin",
  "/dashboard",
  "/login",
  "/onboarding",
  "/tamu",
  "/api",
  "/auth",
];

/**
 * Validasi URL kanonis manual. Kosong berarti otomatis (ok, value "").
 * Wajib https absolut, tanpa kredensial/query/fragment, tidak menunjuk
 * area privat pada domain sendiri, dan tidak sama dengan URL otomatis
 * (yang terakhir dinormalisasi menjadi kosong/otomatis).
 */
export function validateCanonicalManual(
  raw: unknown,
  articleSlug: string
): CanonicalValidation {
  if (typeof raw !== "string" || !raw.trim()) return { ok: true, value: "" };
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Alamat harus berupa URL lengkap, contoh https://ulemika.id/blog/judul-artikel." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: "Alamat kanonis harus memakai https://." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Alamat kanonis tidak boleh memuat nama pengguna atau kata sandi." };
  }
  if (parsed.search || parsed.hash) {
    return { ok: false, error: "Alamat kanonis tidak boleh memuat tanda tanya (?) atau pagar (#)." };
  }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(parsed.hostname)) {
    return { ok: false, error: "Nama domain pada alamat kanonis tidak valid." };
  }
  const path = parsed.pathname.replace(/\/+$/, "") || "/";
  const siteHost = new URL(SITE_URL).hostname;
  if (parsed.hostname.toLowerCase() === siteHost.toLowerCase()) {
    const lower = path.toLowerCase();
    if (
      BLOCKED_CANONICAL_PREFIXES.some(
        (prefix) => lower === prefix || lower.startsWith(`${prefix}/`)
      )
    ) {
      return { ok: false, error: "Alamat kanonis tidak boleh menunjuk area admin/akun." };
    }
    // Path undangan klien berbentuk /<slug>/<template>; artikel blog
    // hanya boleh menunjuk /blog/... pada domain sendiri.
    if (!lower.startsWith("/blog/") && lower !== "/blog") {
      return {
        ok: false,
        error:
          "Pada domain Ulemika sendiri, alamat kanonis artikel hanya boleh menunjuk halaman /blog/... lain.",
      };
    }
  }
  const value = `https://${parsed.hostname.toLowerCase()}${path === "/" ? "" : path}`;
  const automatic = `${SITE_URL}/blog/${articleSlug}`;
  if (value === automatic) return { ok: true, value: "" };
  return { ok: true, value };
}


const PAGE_CANONICAL_OWN_PATHS = new Set([
  "/", "/katalog", "/vendor", "/blog", "/about-us", "/contact-us", "/kontak", "/harga", "/contoh",
]);

/**
 * Validasi URL kanonis manual halaman website (Fase 2). Aturan dasar sama
 * dengan artikel; pada domain sendiri hanya boleh menunjuk halaman publik
 * (inti, blog, demo, atau satu segmen halaman adat), tidak pernah area
 * privat atau path undangan klien /<slug>/<template>.
 */
export function validatePageCanonicalManual(
  raw: unknown,
  automaticPath: string
): CanonicalValidation {
  if (typeof raw !== "string" || !raw.trim()) return { ok: true, value: "" };
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ok: false, error: "Alamat harus berupa URL lengkap, contoh https://ulemika.id/katalog." };
  }
  if (parsed.protocol !== "https:") return { ok: false, error: "Alamat kanonis harus memakai https://." };
  if (parsed.username || parsed.password) return { ok: false, error: "Alamat kanonis tidak boleh memuat nama pengguna atau kata sandi." };
  if (parsed.search || parsed.hash) return { ok: false, error: "Alamat kanonis tidak boleh memuat tanda tanya (?) atau pagar (#)." };
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(parsed.hostname)) return { ok: false, error: "Nama domain pada alamat kanonis tidak valid." };
  const path = parsed.pathname.replace(/\/+$/, "") || "/";
  const siteHost = new URL(SITE_URL).hostname;
  if (parsed.hostname.toLowerCase() === siteHost.toLowerCase()) {
    const lower = path.toLowerCase();
    if (BLOCKED_CANONICAL_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`))) {
      return { ok: false, error: "Alamat kanonis tidak boleh menunjuk area admin/akun." };
    }
    const segments = lower.split("/").filter(Boolean);
    const allowed =
      PAGE_CANONICAL_OWN_PATHS.has(lower) ||
      lower.startsWith("/blog/") ||
      lower.startsWith("/demo/") ||
      segments.length === 1;
    if (!allowed) {
      return { ok: false, error: "Pada domain Ulemika sendiri, alamat kanonis halaman hanya boleh menunjuk halaman publik, bukan undangan klien." };
    }
  }
  const value = `https://${parsed.hostname.toLowerCase()}${path === "/" ? "" : path}`;
  const automatic = `${SITE_URL}${automaticPath === "/" ? "" : automaticPath}`;
  if (value === automatic) return { ok: true, value: "" };
  return { ok: true, value };
}

/**
 * Validasi URL kanonis manual halaman adat (Fase 4 PR2). Pengaman pemilik:
 * satu domain saja — alamat harus memakai domain utama Ulemika persis
 * (host SITE_URL); domain lain, termasuk subdomain seperti www, ditolak.
 * Aturan path mengikuti halaman website: hanya halaman publik, tidak
 * pernah area privat atau undangan klien. Penolakan ini ditegakkan server
 * pada API simpan CMS, bukan hanya panel.
 */
export function validateAdatCanonicalManual(
  raw: unknown,
  adatSlug: string
): CanonicalValidation {
  const check = validatePageCanonicalManual(raw, `/${adatSlug}`);
  if (!check.ok || !check.value) return check;
  const siteHost = new URL(SITE_URL).hostname.toLowerCase();
  if (new URL(check.value).hostname.toLowerCase() !== siteHost) {
    return {
      ok: false,
      error: `Alamat kanonis halaman adat hanya boleh memakai domain ${siteHost}; domain lain ditolak server.`,
    };
  }
  return check;
}

export function articleAutomaticUrl(article: { slug: string }): string {
  return `${SITE_URL}/blog/${article.slug}`;
}

export function isArticleShownInSearch(article: LandingBlogArticle): boolean {
  return article.showInSearch !== false;
}

export function isArticleFollowingLinks(article: LandingBlogArticle): boolean {
  return article.followLinks !== false;
}

/** Artikel layak masuk sitemap & schema indeks blog. */
export function isArticleIndexable(article: LandingBlogArticle): boolean {
  if (!isArticleShownInSearch(article)) return false;
  const canonical = validateCanonicalManual(article.canonicalManual, article.slug);
  // Canonical manual ke alamat lain = artikel ini salinan; jangan
  // daftarkan URL sendiri ke sitemap.
  return canonical.ok && canonical.value === "";
}

export type ArticleSeoResolved = {
  metaTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogImageUrl: string;
  ogImageAlt: string;
  /** Dimensi hanya bila diketahui pasti (sampul kategori bawaan). */
  ogImageWidth?: number;
  ogImageHeight?: number;
  canonicalUrl: string;
  isCanonicalManual: boolean;
  isCanonicalExternal: boolean;
  showInSearch: boolean;
  followLinks: boolean;
  authorName: string;
  datePublishedIso: string;
  dateModifiedIso: string;
  wordCount: number;
  readingMinutes: number;
  keywords: string[];
  completeness: Array<{ id: string; label: string; passed: boolean }>;
};

export function resolveArticleSeo(
  article: LandingBlogArticle,
  articleIndex: number
): ArticleSeoResolved {
  const metaTitle = article.seoTitle?.trim() || article.title.trim();
  const metaDescription =
    article.seoDescription?.trim() || article.excerpt.trim();
  const ogTitle = article.ogTitle?.trim() || metaTitle;
  const ogDescription = article.ogDescription?.trim() || metaDescription;

  const customOg =
    article.ogImage?.trim() && isAllowedCmsImageUrl(article.ogImage.trim())
      ? article.ogImage.trim()
      : "";
  const ogImage = customOg || resolveArticleCover(article, articleIndex);
  const isBuiltinCover = (ARTICLE_COVER_IMAGES as readonly string[]).includes(ogImage);

  const canonical = validateCanonicalManual(article.canonicalManual, article.slug);
  const canonicalUrl =
    canonical.ok && canonical.value ? canonical.value : articleAutomaticUrl(article);
  const isCanonicalManual = canonicalUrl !== articleAutomaticUrl(article);
  const isCanonicalExternal =
    isCanonicalManual &&
    new URL(canonicalUrl).hostname.toLowerCase() !==
      new URL(SITE_URL).hostname.toLowerCase();

  const showInSearch = isArticleShownInSearch(article);
  const followLinks = isArticleFollowingLinks(article);
  const authorName = article.authorName?.trim() || "Tim Editorial Ulemika";
  const datePublishedIso = parseIndonesianDateToIso(article.date);
  const updatedValid =
    article.updatedAt && !Number.isNaN(Date.parse(article.updatedAt))
      ? new Date(article.updatedAt).toISOString()
      : "";
  const dateModifiedIso = updatedValid || datePublishedIso;
  const { wordCount, readingMinutes } = extractArticleStats(article.body);
  const keywords = Array.from(
    new Set(
      [
        article.focusKeyword?.trim(),
        ...(article.keywords ?? []),
        article.category.trim().toLowerCase(),
      ].filter((kw): kw is string => Boolean(kw))
    )
  );

  return {
    metaTitle,
    metaDescription,
    ogTitle,
    ogDescription,
    ogImage,
    ogImageUrl: toAbsoluteBlogImageUrl(ogImage),
    ogImageAlt: article.coverAlt?.trim() || `${article.title.trim()} — Ulemika`,
    ...(isBuiltinCover ? { ogImageWidth: 840, ogImageHeight: 473 } : {}),
    canonicalUrl,
    isCanonicalManual,
    isCanonicalExternal,
    showInSearch,
    followLinks,
    authorName,
    datePublishedIso,
    dateModifiedIso,
    wordCount,
    readingMinutes,
    keywords,
    completeness: [
      { id: "judul", label: "Judul artikel terisi", passed: Boolean(article.title.trim()) },
      { id: "ringkasan", label: "Ringkasan / deskripsi terisi", passed: Boolean(metaDescription) },
      { id: "sampul", label: "Gambar sampul / berbagi tersedia", passed: Boolean(ogImage) },
      { id: "penulis", label: "Penulis terisi", passed: Boolean(article.authorName?.trim()) },
      {
        id: "tanggal",
        label: "Tanggal terbit valid",
        passed: !Number.isNaN(Date.parse(datePublishedIso)) && Boolean(article.date.trim()),
      },
      { id: "tampil", label: "Boleh tampil di hasil pencarian", passed: showInSearch },
      {
        id: "kanonis",
        label: "URL kanonis otomatis / manual valid",
        passed: canonical.ok,
      },
    ],
  };
}

/** Metadata Next.js artikel dari resolver yang sama dengan schema/sitemap. */
export function buildArticleMetadata(
  article: LandingBlogArticle,
  articleIndex: number
): Metadata {
  const seo = resolveArticleSeo(article, articleIndex);
  const keywords = Array.from(
    new Set([...seo.keywords, "undangan pernikahan digital", "undangan digital", "ulemika"])
  );
  return {
    title: absoluteBrandTitle(seo.metaTitle),
    description: seo.metaDescription,
    keywords,
    authors: [{ name: seo.authorName, url: `${SITE_URL}/about-us` }],
    alternates: { canonical: seo.canonicalUrl },
    robots: {
      index: seo.showInSearch,
      follow: seo.followLinks,
      googleBot: {
        index: seo.showInSearch,
        follow: seo.followLinks,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      type: "article",
      url: seo.canonicalUrl,
      title: seo.ogTitle,
      description: seo.ogDescription,
      siteName: "Ulemika",
      locale: "id_ID",
      publishedTime: seo.datePublishedIso,
      modifiedTime: seo.dateModifiedIso,
      section: article.category,
      authors: [seo.authorName],
      images: [
        {
          url: seo.ogImageUrl,
          ...(seo.ogImageWidth && seo.ogImageHeight
            ? { width: seo.ogImageWidth, height: seo.ogImageHeight }
            : {}),
          alt: seo.ogImageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.ogTitle,
      description: seo.ogDescription,
      images: [seo.ogImageUrl],
    },
  };
}

const BRAND_LOGO_URL = `${SITE_URL}/brand/ulemika-mark-berwarna.svg`;

/** Node Organization dari kontak CMS; dipakai halaman & artikel. */
export function buildOrganizationNode(contact: LandingContent["contact"]) {
  const sameAs = [contact.instagram, contact.tiktok, contact.facebook, contact.youtube]
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));
  const wa = contact.whatsapp.replace(/[^0-9]/g, "");
  const contactPoints: Record<string, unknown>[] = [];
  if (wa) {
    contactPoints.push({
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: `+${wa}`,
      areaServed: "ID",
      availableLanguage: ["Indonesian"],
    });
  }
  if (contact.email.trim()) {
    contactPoints.push({
      "@type": "ContactPoint",
      contactType: "customer service",
      email: contact.email.trim(),
      areaServed: "ID",
      availableLanguage: ["Indonesian"],
    });
  }
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}#organization`,
    name: "Ulemika",
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: BRAND_LOGO_URL },
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(contactPoints.length > 0 ? { contactPoint: contactPoints } : {}),
  };
}

export function buildWebSiteNode() {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}#website`,
    url: SITE_URL,
    name: "Ulemika",
    inLanguage: "id-ID",
    publisher: { "@id": `${SITE_URL}#organization` },
  };
}

/**
 * Satu blok JSON-LD @graph artikel: Organization, WebSite, WebPage,
 * Article, BreadcrumbList. Mengembalikan null bila artikel tidak boleh
 * tampil di pencarian — halaman noindex tidak diberi schema promosi.
 */
export function buildArticleJsonLd(
  article: LandingBlogArticle,
  articleIndex: number,
  contact: LandingContent["contact"]
) {
  const seo = resolveArticleSeo(article, articleIndex);
  if (!seo.showInSearch) return null;
  // FAQPage hanya dari bagian FAQ yang benar-benar tampil di isi
  // artikel (sumber sama dengan penilai skor), tidak pernah karangan.
  const articleFaqs = extractArticleFaqs(article.body);
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(contact),
      buildWebSiteNode(),
      {
        "@type": "WebPage",
        "@id": `${seo.canonicalUrl}#webpage`,
        url: seo.canonicalUrl,
        name: seo.metaTitle,
        description: seo.metaDescription,
        isPartOf: { "@id": `${SITE_URL}#website` },
        inLanguage: "id-ID",
        dateModified: seo.dateModifiedIso,
        breadcrumb: { "@id": `${seo.canonicalUrl}#breadcrumb` },
      },
      {
        "@type": "Article",
        "@id": `${seo.canonicalUrl}#article`,
        mainEntityOfPage: { "@id": `${seo.canonicalUrl}#webpage` },
        headline: article.title.trim(),
        description: seo.metaDescription,
        image: [seo.ogImageUrl],
        datePublished: seo.datePublishedIso,
        dateModified: seo.dateModifiedIso,
        inLanguage: "id-ID",
        articleSection: article.category,
        ...(seo.keywords.length > 0 ? { keywords: seo.keywords.join(", ") } : {}),
        wordCount: seo.wordCount,
        timeRequired: `PT${seo.readingMinutes}M`,
        author: {
          "@type":
            seo.authorName === "Tim Editorial Ulemika" ? "Organization" : "Person",
          name: seo.authorName,
          url: `${SITE_URL}/about-us`,
        },
        publisher: { "@id": `${SITE_URL}#organization` },
      },
      ...(articleFaqs.length > 0
        ? [buildFaqSchema(articleFaqs, seo.canonicalUrl)]
        : []),
      {
        "@type": "BreadcrumbList",
        "@id": `${seo.canonicalUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Beranda", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
          {
            "@type": "ListItem",
            position: 3,
            name: article.title.trim(),
            item: seo.canonicalUrl,
          },
        ],
      },
    ],
  };
}

/** URL Rich Results Test Google untuk artikel terbit. */
export function richResultsTestUrl(articleUrl: string): string {
  return `https://search.google.com/test/rich-results?url=${encodeURIComponent(articleUrl)}`;
}

export { toAbsoluteSiteUrl };

/** Field artikel yang hanya boleh diubah admin utama. */
export const INDEXING_FIELDS = ["showInSearch", "followLinks", "canonicalManual"] as const;

function indexingSignature(article: LandingBlogArticle): string {
  return JSON.stringify([
    article.showInSearch !== false,
    article.followLinks !== false,
    validateCanonicalManual(article.canonicalManual, article.slug).ok
      ? (validateCanonicalManual(article.canonicalManual, article.slug) as { value: string }).value
      : "",
  ]);
}

/**
 * Daftar slug yang pengaturan indeks/tautan/kanonisnya berubah dibanding
 * baseline. Artikel baru dengan pengaturan non-default juga terhitung,
 * agar admin website tidak bisa menerbitkan artikel noindex/kanonis
 * manual baru tanpa admin utama.
 */
export function findIndexingChanges(
  before: LandingBlogArticle[],
  after: LandingBlogArticle[]
): string[] {
  const beforeBySlug = new Map(before.map((a) => [a.slug, a]));
  const changed: string[] = [];
  for (const article of after) {
    const prev = beforeBySlug.get(article.slug);
    const baseline: LandingBlogArticle = prev ?? {
      slug: article.slug,
      category: "",
      title: "",
      excerpt: "",
      date: "",
      body: "",
    };
    if (indexingSignature(baseline) !== indexingSignature(article)) {
      changed.push(article.slug);
    }
  }
  return changed;
}

function articleContentSignature(article: LandingBlogArticle): string {
  const rest: Record<string, unknown> = { ...article };
  delete rest.updatedAt;
  return JSON.stringify(rest);
}

/**
 * Cap updatedAt server saat publish/restore: artikel baru atau yang
 * berubah mendapat waktu sekarang, artikel tidak berubah mempertahankan
 * cap lama. Nilai updatedAt dari klien tidak pernah dipercaya.
 */
export function stampArticleUpdatedAt(
  before: LandingBlogArticle[],
  after: LandingBlogArticle[],
  nowIso: string
): LandingBlogArticle[] {
  const beforeBySlug = new Map(before.map((a) => [a.slug, a]));
  return after.map((article) => {
    const prev = beforeBySlug.get(article.slug);
    if (!prev) return { ...article, updatedAt: nowIso };
    if (articleContentSignature(prev) !== articleContentSignature(article)) {
      return { ...article, updatedAt: nowIso };
    }
    const rest: LandingBlogArticle = { ...article };
    delete rest.updatedAt;
    return prev.updatedAt ? { ...rest, updatedAt: prev.updatedAt } : rest;
  });
}

/**
 * Batas peran Fase 1: hanya admin utama (super_admin) yang boleh mengubah
 * toggle tampil di pencarian, toggle ikuti tautan, dan URL kanonis manual.
 * Mengembalikan pesan penolakan, atau null bila perubahan diizinkan.
 */
export function indexingChangeError(
  role: string,
  before: LandingBlogArticle[],
  after: LandingBlogArticle[]
): string | null {
  if (role === "super_admin") return null;
  const changed = findIndexingChanges(before, after);
  if (changed.length === 0) return null;
  return `Hanya admin utama yang bisa mengubah pengaturan tampil di pencarian, ikuti tautan, atau URL kanonis artikel (${changed.join(", ")}).`;
}
