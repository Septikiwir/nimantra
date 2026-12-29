import type { Metadata } from "next";
import {
  buildOrganizationNode,
  buildWebSiteNode,
  isArticleIndexable,
  resolveArticleSeo,
} from "./article-seo.ts";
import { serializeJsonLd } from "./json-ld.ts";
import {
  buildFaqSchema,
  filterVisibleFaqs,
  type LandingFaq,
} from "./landing-faq.ts";
import type {
  LandingContent,
  PageSeoEntry,
  SeoPageKey,
} from "./landing-content.ts";
import { isAdatIndexable, isPageIndexable, resolvePageSeo } from "./page-seo.ts";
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
        ? "Boleh tampil di hasil pencarian dimatikan — halaman disembunyikan dari mesin pencari & sitemap."
        : entry.canonicalManual
          ? "Tampil di pencarian, tetapi URL kanonis manual membuat halaman ini dianggap salinan alamat tersebut."
          : `Aktif terindeks (index, ${entry.followLinks === false ? "nofollow" : "follow"}) dan terdaftar di sitemap.xml.`,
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

/** Bentuk metadata Next.js lengkap dari resolver halaman satu sumber. */
export function buildPageMetadata(
  content: LandingContent,
  pageKey: SeoPageKey,
  extras?: { keywords?: string[] }
): Metadata {
  const entry = content.pageSeo[pageKey];
  const seo = resolvePageSeo(content, pageKey);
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
    title: seo.metaTitle,
    description: seo.metaDescription,
    keywords,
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
      type: "website",
      url: seo.canonicalUrl,
      title: seo.ogTitle,
      description: seo.ogDescription,
      siteName: "Ulemika",
      locale: "id_ID",
      images: [
        {
          url: seo.ogImageUrl,
          ...(seo.ogImageWidth && seo.ogImageHeight
            ? { width: seo.ogImageWidth, height: seo.ogImageHeight }
            : {}),
          alt: seo.ogTitle,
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

/** Schema Organization otomatis dari Kontak & Sosmed CMS. */
export function buildOrganizationSchema(content: LandingContent) {
  return buildOrganizationNode(content.contact);
}

/** Schema WebSite otomatis untuk situs utama. */
export function buildWebSiteSchema() {
  return buildWebSiteNode();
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
 * Implementasi di modul kecil `landing-faq.ts` (Lighthouse Tahap 5) agar
 * komponen client tidak menyeret modul SEO utuh; re-export menjaga
 * import lama.
 */
export { buildFaqSchema } from "./landing-faq.ts";



/** Node Blog indeks /blog; hanya artikel yang boleh tampil di pencarian. */
export function buildBlogNode(content: LandingContent) {
  return {
    "@type": "Blog",
    "@id": `${SITE_URL}/blog#blog`,
    url: `${SITE_URL}/blog`,
    name: "Blog & Panduan Ulemika",
    description: content.blog.subtitle,
    inLanguage: "id-ID",
    publisher: { "@id": `${SITE_URL}#organization` },
    blogPost: content.blog.articles
      .map((article, idx) => ({ article, idx }))
      .filter(({ article }) => isArticleIndexable(article))
      .map(({ article, idx }) => {
        const seo = resolveArticleSeo(article, idx);
        return {
          "@type": "Article",
          headline: article.title,
          description: seo.metaDescription,
          url: seo.canonicalUrl,
          datePublished: seo.datePublishedIso,
          dateModified: seo.dateModifiedIso,
          image: seo.ogImageUrl,
          articleSection: article.category,
        };
      }),
  };
}

export type PageJsonLdOptions = {
  breadcrumb?: { name: string; path: string }[];
  faqs?: LandingFaq[];
  includeProduct?: boolean;
  includeItemList?: boolean;
  extraNodes?: Record<string, unknown>[];
};

/** ItemList tema yang tampil di katalog/contoh; URL demo tiap tema. */
export function buildTemplateItemListSchema(content: LandingContent, pageUrl: string) {
  return {
    "@type": "ItemList",
    "@id": `${pageUrl}#itemlist`,
    name: "Tema Undangan Digital Ulemika",
    numberOfItems: content.templates.length,
    itemListElement: content.templates.map((tpl, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: tpl.name,
      url: `${SITE_URL}/demo/${tpl.version}`,
    })),
  };
}

/**
 * Satu blok JSON-LD @graph halaman website: Organization, WebSite,
 * WebPage, BreadcrumbList, plus Product/ItemList/FAQPage sesuai halaman.
 * Null bila halaman tidak boleh tampil di pencarian — halaman noindex
 * tidak diberi schema promosi.
 */
export function buildPageJsonLd(
  content: LandingContent,
  pageKey: SeoPageKey,
  options: PageJsonLdOptions = {}
) {
  const seo = resolvePageSeo(content, pageKey);
  if (!seo.showInSearch) return null;
  const breadcrumbItems =
    options.breadcrumb ??
    (pageKey === "landing"
      ? [{ name: "Beranda", path: "/" }]
      : [
          { name: "Beranda", path: "/" },
          { name: seo.metaTitle, path: content.pageSeo[pageKey].canonicalPath },
        ]);
  const breadcrumb = {
    ...buildBreadcrumbSchema(breadcrumbItems),
    "@id": `${seo.canonicalUrl}#breadcrumb`,
    itemListElement: buildBreadcrumbSchema(breadcrumbItems).itemListElement.map(
      (item, idx) =>
        idx === breadcrumbItems.length - 1
          ? { ...item, item: seo.canonicalUrl }
          : item
    ),
  };
  const graph: Record<string, unknown>[] = [
    buildOrganizationSchema(content) as Record<string, unknown>,
    buildWebSiteSchema() as Record<string, unknown>,
    {
      "@type": "WebPage",
      "@id": `${seo.canonicalUrl}#webpage`,
      url: seo.canonicalUrl,
      name: seo.metaTitle,
      description: seo.metaDescription,
      isPartOf: { "@id": `${SITE_URL}#website` },
      inLanguage: "id-ID",
      breadcrumb: { "@id": `${seo.canonicalUrl}#breadcrumb` },
    },
    breadcrumb as Record<string, unknown>,
  ];
  if (options.includeProduct) graph.push(buildCatalogProductSchema(content) as Record<string, unknown>);
  if (options.includeItemList) graph.push(buildTemplateItemListSchema(content, seo.canonicalUrl));
  if (options.extraNodes) graph.push(...options.extraNodes);
  if (options.faqs && filterVisibleFaqs(options.faqs).length > 0) {
    graph.push(buildFaqSchema(options.faqs, seo.canonicalUrl) as Record<string, unknown>);
  }
  return { "@context": "https://schema.org", "@graph": graph };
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
    { key: "kontak", changeFrequency: "weekly", priority: 0.8 },
  ];

  const staticRoutes: PublicSitemapItem[] = [];
  for (const def of coreDefs) {
    if (!isPageIndexable(content, def.key)) continue;
    staticRoutes.push({
      url: resolvePageSeo(content, def.key).canonicalUrl,
      lastModified: cmsDate,
      changeFrequency: def.changeFrequency,
      priority: def.priority,
    });
  }

  // Fase 4 PR2: adat noindex atau kanonis manual keluar sitemap;
  // published tetap mengendalikan halaman pengunjungnya.
  const adatRoutes: PublicSitemapItem[] = content.adatPages
    .filter((page) => isAdatIndexable(page))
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

  const articleRoutes: PublicSitemapItem[] = content.blog.articles
    .map((article, idx) => ({ article, idx }))
    .filter(({ article }) => isArticleIndexable(article))
    .map(({ article, idx }) => {
      const seo = resolveArticleSeo(article, idx);
      return {
        url: seo.canonicalUrl,
        lastModified: new Date(seo.dateModifiedIso),
        changeFrequency: "monthly" as const,
        priority: 0.8,
        images: [seo.ogImageUrl],
      };
    });

  return [...staticRoutes, ...adatRoutes, ...demoRoutes, ...articleRoutes];
}
