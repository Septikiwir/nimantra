import type { Metadata } from "next";
import {
  parseIndonesianDateToIso,
  resolveArticleCover,
  serializeJsonLd,
  toAbsoluteBlogImageUrl,
} from "./blog-seo.ts";
import {
  filterVisibleFaqs,
  type LandingContent,
  type LandingFaq,
  type PageSeoEntry,
  type SeoPageKey,
} from "./landing-content.ts";
import { SITE_URL, toAbsoluteSiteUrl } from "./site-url.ts";
import { CATALOG_CATEGORIES, CATALOG_CATEGORY_PRICE, TEMPLATES } from "./templates.ts";

export { serializeJsonLd };

export type PageSeoAuditCheck = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type PageSeoAuditResult = {
  score: number;
  grade: "Siap Peringkat" | "Cukup Baik" | "Perlu Optimasi";
  checks: PageSeoAuditCheck[];
};

const BRAND_LOGO_URL = `${SITE_URL}/brand/ulemika-mark-berwarna.svg`;

/**
 * Audit SEO ringkas per halaman CMS agar Admin Website dan Admin Utama
 * mendapat panduan objektif (Focus Keyword, panjang judul 45–65,
 * deskripsi 130–165, Open Graph, dan status indeks Google).
 */
export function evaluatePageSeo(entry: PageSeoEntry): PageSeoAuditResult {
  const kw = entry.focusKeyword.trim().toLowerCase();
  const title = entry.title.trim();
  const desc = entry.description.trim();
  const ogTitle = (entry.ogTitle || title).trim();
  const ogDesc = (entry.ogDescription || desc).trim();

  const checks: PageSeoAuditCheck[] = [
    {
      id: "title-len",
      label: "Panjang Meta Title ideal (45–65 karakter)",
      passed: title.length >= 45 && title.length <= 65,
      detail: `${title.length} karakter saat ini.`,
    },
    {
      id: "desc-len",
      label: "Panjang Meta Description ideal (130–165 karakter)",
      passed: desc.length >= 130 && desc.length <= 165,
      detail: `${desc.length} karakter saat ini.`,
    },
    {
      id: "kw-set",
      label: "Focus Keyword terisi dan muncul di Meta Title",
      passed: Boolean(kw) && title.toLowerCase().includes(kw),
      detail: kw
        ? title.toLowerCase().includes(kw)
          ? `Kata kunci "${entry.focusKeyword.trim()}" ada di Meta Title.`
          : `Sisipkan "${entry.focusKeyword.trim()}" secara alami di Meta Title.`
        : "Isi Focus Keyword agar pemeriksaan relevansi berjalan.",
    },
    {
      id: "kw-desc",
      label: "Focus Keyword muncul di Meta Description",
      passed: Boolean(kw) && desc.toLowerCase().includes(kw),
      detail: kw
        ? desc.toLowerCase().includes(kw)
          ? "Kata kunci sudah muncul di ringkasan pencarian Google."
          : "Sebutkan focus keyword pada Meta Description."
        : "Menunggu Focus Keyword.",
    },
    {
      id: "og-ready",
      label: "Open Graph lengkap (judul, deskripsi, gambar)",
      passed: ogTitle.length >= 15 && ogDesc.length >= 50 && Boolean(entry.ogImage.trim()),
      detail: entry.ogImage.trim()
        ? "Pratinjau kartu WhatsApp / media sosial siap tampil."
        : "Pasang URL atau unggah gambar OG (default logo/cover).",
    },
    {
      id: "indexable",
      label: "Halaman diizinkan terindeks Google",
      passed: !entry.noIndex,
      detail: entry.noIndex
        ? "Toggle noindex aktif — halaman disembunyikan dari mesin pencari & sitemap."
        : "Aktif terindeks (`index, follow`) dan terdaftar di sitemap.xml.",
    },
  ];

  const weights: Record<string, number> = {
    "title-len": 20,
    "desc-len": 20,
    "kw-set": 20,
    "kw-desc": 15,
    "og-ready": 15,
    indexable: 10,
  };
  let score = 0;
  for (const c of checks) {
    if (c.passed) score += weights[c.id] || 0;
  }
  const grade =
    score >= 85 ? "Siap Peringkat" : score >= 60 ? "Cukup Baik" : "Perlu Optimasi";

  return { score, grade, checks };
}

/** Bentuk metadata Next.js lengkap (canonical + robots + Open Graph + Twitter). */
export function buildPageMetadata(
  content: LandingContent,
  pageKey: SeoPageKey,
  extras?: { keywords?: string[] }
): Metadata {
  const entry = content.pageSeo[pageKey];
  const title = entry.title;
  const description = entry.description;
  const canonicalPath = entry.canonicalPath;
  const ogTitle = entry.ogTitle || title;
  const ogDescription = entry.ogDescription || description;
  const ogImage = toAbsoluteSiteUrl(entry.ogImage || "/opengraph-image.jpg");
  const keywords = Array.from(
    new Set(
      [
        entry.focusKeyword.trim(),
        ...(extras?.keywords ?? []),
        "undangan pernikahan digital",
        "ulemika",
      ].filter(Boolean)
    )
  );

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: canonicalPath,
    },
    robots: entry.noIndex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
    openGraph: {
      type: "website",
      url: canonicalPath,
      title: ogTitle,
      description: ogDescription,
      siteName: "Ulemika",
      locale: "id_ID",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: ogTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [ogImage],
    },
  };
}

/** Schema Organization otomatis dari Kontak & Sosmed CMS. */
export function buildOrganizationSchema(content: LandingContent) {
  const sameAs = [content.contact.instagram, content.contact.tiktok]
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));

  const wa = content.contact.whatsapp.replace(/[^0-9]/g, "");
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
  if (content.contact.email.trim()) {
    contactPoints.push({
      "@type": "ContactPoint",
      contactType: "customer service",
      email: content.contact.email.trim(),
      areaServed: "ID",
      availableLanguage: ["Indonesian"],
    });
  }

  return {
    "@type": "Organization",
    "@id": `${SITE_URL}#organization`,
    name: "Ulemika",
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: BRAND_LOGO_URL,
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(contactPoints.length > 0 ? { contactPoint: contactPoints } : {}),
  };
}

/** Schema WebSite otomatis untuk situs utama. */
export function buildWebSiteSchema() {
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
 * Schema Product + 4 Offer otomatis dari harga katalog aktif CMS (`catalogPrices`).
 * Mengubah harga kategori di CMS otomatis memperbarui schema tanpa edit manual.
 */
export function buildCatalogProductSchema(content: LandingContent) {
  const prices = content.catalogPrices;
  const numericPrices = CATALOG_CATEGORIES.map(
    (cat) => prices?.[cat]?.price ?? CATALOG_CATEGORY_PRICE[cat].price
  );
  const lowPrice = Math.min(...numericPrices);
  const highPrice = Math.max(...numericPrices);

  return {
    "@type": "Product",
    "@id": `${SITE_URL}#product-undangan`,
    name: "Jasa & Template Undangan Pernikahan Digital Ulemika",
    description: content.pageSeo.landing.description,
    image: toAbsoluteSiteUrl(content.pageSeo.landing.ogImage || "/opengraph-image.jpg"),
    brand: {
      "@type": "Brand",
      name: "Ulemika",
    },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "IDR",
      lowPrice,
      highPrice,
      offerCount: CATALOG_CATEGORIES.length,
      offers: CATALOG_CATEGORIES.map((category) => {
        const tier = prices?.[category] ?? CATALOG_CATEGORY_PRICE[category];
        return {
          "@type": "Offer",
          name: `Undangan Digital Kategori ${category}`,
          price: tier.price,
          priceCurrency: "IDR",
          availability: "https://schema.org/InStock",
          url: `${SITE_URL}/katalog?kategori=${encodeURIComponent(category)}`,
        };
      }),
    },
  };
}

export function buildBreadcrumbSchema(
  items: { name: string; path: string }[]
) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: toAbsoluteSiteUrl(item.path),
    })),
  };
}

/**
 * Schema `FAQPage` selalu dihasilkan dari daftar FAQ yang sama persis dengan
 * yang tampil pada halaman HTML agar isi visual & structured data identik.
 */
export function buildFaqSchema(faqs: LandingFaq[]) {
  const visibleFaqs = filterVisibleFaqs(faqs);
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: visibleFaqs.map((faq) => ({
      "@type": "Question",
      name: faq.question.trim(),
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer.trim(),
      },
    })),
  };
}

export type PublicSitemapItem = {
  url: string;
  lastModified: Date;
  changeFrequency: "weekly" | "monthly";
  priority: number;
  images?: string[];
};

/**
 * Satu sumber daftar URL sitemap publik. Hanya halaman publik aktif (tidak
 * ber-flag noIndex) dan artikel blog yang masuk — undangan klien (seperti
 * `/fizah-hanif` atau `/<slug>/<template>`) serta rute admin/dashboard/tamu
 * selalu dikecualikan.
 */
export function buildPublicSitemapEntries(
  content: LandingContent,
  updatedAt?: string | null
): PublicSitemapItem[] {
  const cmsDate =
    updatedAt && !Number.isNaN(Date.parse(updatedAt))
      ? new Date(updatedAt)
      : new Date("2026-12-27T08:00:00+07:00");

  const coreDefs: Array<{
    key: SeoPageKey;
    changeFrequency: "weekly" | "monthly";
    priority: number;
  }> = [
    { key: "landing", changeFrequency: "weekly", priority: 1 },
    { key: "katalog", changeFrequency: "weekly", priority: 0.9 },
    { key: "harga", changeFrequency: "weekly", priority: 0.9 },
    { key: "contoh", changeFrequency: "weekly", priority: 0.9 },
    { key: "blog", changeFrequency: "weekly", priority: 0.85 },
    { key: "vendor", changeFrequency: "monthly", priority: 0.7 },
    { key: "about", changeFrequency: "monthly", priority: 0.65 },
    { key: "contact", changeFrequency: "monthly", priority: 0.65 },
  ];

  const staticRoutes: PublicSitemapItem[] = [];
  for (const def of coreDefs) {
    const seo = content.pageSeo[def.key];
    if (seo?.noIndex) continue;
    staticRoutes.push({
      url: toAbsoluteSiteUrl(seo?.canonicalPath || "/"),
      lastModified: cmsDate,
      changeFrequency: def.changeFrequency,
      priority: def.priority,
    });
  }

  const adatRoutes: PublicSitemapItem[] = content.adatPages
    .filter((page) => page.published && page.slug.trim().length > 0)
    .map((page) => ({
      url: toAbsoluteSiteUrl(`/${page.slug}`),
      lastModified: cmsDate,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    }));

  const demoRoutes: PublicSitemapItem[] = TEMPLATES.map((tpl) => ({
    url: toAbsoluteSiteUrl(`/demo/${tpl.id}`),
    lastModified: cmsDate,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const articleRoutes: PublicSitemapItem[] = content.blog.articles.map(
    (article, idx) => ({
      url: `${SITE_URL}/blog/${article.slug}`,
      lastModified: new Date(parseIndonesianDateToIso(article.date)),
      changeFrequency: "monthly",
      priority: 0.8,
      images: [toAbsoluteBlogImageUrl(resolveArticleCover(article, idx))],
    })
  );

  return [...staticRoutes, ...adatRoutes, ...demoRoutes, ...articleRoutes];
}
