import {
  validatePageCanonicalManual,
} from "./article-seo.ts";
import {
  CORE_PAGE_CANONICAL,
  SEO_PAGE_KEYS,
  type AdatPageEntry,
  type LandingContent,
  type PageSeoEntry,
  type SeoPageKey,
} from "./landing-content.ts";
import { SITE_URL, toAbsoluteSiteUrl } from "./site-url.ts";

/**
 * Resolver SEO halaman website satu sumber (Fase 2 SEO CMS).
 * Metadata, OG/Twitter, robots, canonical, JSON-LD, sitemap, dan
 * pratinjau CMS membaca hasil yang sama. Toggle tampil/ikuti dan
 * kanonis manual hanya admin utama (ditegakkan server), domain tetap
 * env NEXT_PUBLIC_SITE_URL, dimensi OG hanya bila diketahui pasti.
 */

export type PageSeoResolved = {
  pageKey: SeoPageKey;
  metaTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogImageUrl: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  automaticUrl: string;
  canonicalUrl: string;
  isCanonicalManual: boolean;
  isCanonicalExternal: boolean;
  showInSearch: boolean;
  followLinks: boolean;
  completeness: Array<{ id: string; label: string; passed: boolean }>;
};

const KNOWN_OG_DIMENSIONS: Record<string, { width: number; height: number }> = {
  "/opengraph-image.jpg": { width: 1200, height: 630 },
  "/categories/adat-nusantara.jpg": { width: 840, height: 473 },
  "/categories/floral-romantis.jpg": { width: 840, height: 473 },
  "/categories/islami-syari.jpg": { width: 840, height: 473 },
  "/categories/klasik-vintage.jpg": { width: 840, height: 473 },
  "/categories/luxury-sinematik.jpg": { width: 840, height: 473 },
  "/categories/modern-minimalis.jpg": { width: 840, height: 473 },
};

export function pageAutomaticUrl(pageKey: SeoPageKey): string {
  const path = CORE_PAGE_CANONICAL[pageKey];
  return `${SITE_URL}${path === "/" ? "" : path}`;
}

export function resolvePageSeo(
  content: LandingContent,
  pageKey: SeoPageKey
): PageSeoResolved {
  const entry = content.pageSeo[pageKey];
  const metaTitle = entry.title.trim();
  const metaDescription = entry.description.trim();
  const ogTitle = entry.ogTitle.trim() || metaTitle;
  const ogDescription = entry.ogDescription.trim() || metaDescription;
  const ogImage = entry.ogImage.trim() || "/opengraph-image.jpg";
  const dims = KNOWN_OG_DIMENSIONS[ogImage];
  const automaticUrl = pageAutomaticUrl(pageKey);
  const canonical = validatePageCanonicalManual(
    entry.canonicalManual,
    CORE_PAGE_CANONICAL[pageKey]
  );
  const canonicalUrl =
    canonical.ok && canonical.value ? canonical.value : automaticUrl;
  const isCanonicalManual = canonicalUrl !== automaticUrl;
  const isCanonicalExternal =
    isCanonicalManual &&
    new URL(canonicalUrl).hostname.toLowerCase() !==
      new URL(SITE_URL).hostname.toLowerCase();
  const showInSearch = !entry.noIndex;
  const followLinks = entry.followLinks !== false;
  return {
    pageKey,
    metaTitle,
    metaDescription,
    ogTitle,
    ogDescription,
    ogImage,
    ogImageUrl: toAbsoluteSiteUrl(ogImage),
    ...(dims ? { ogImageWidth: dims.width, ogImageHeight: dims.height } : {}),
    automaticUrl,
    canonicalUrl,
    isCanonicalManual,
    isCanonicalExternal,
    showInSearch,
    followLinks,
    completeness: [
      { id: "judul", label: "Judul meta terisi", passed: Boolean(metaTitle) },
      { id: "deskripsi", label: "Deskripsi meta terisi", passed: Boolean(metaDescription) },
      { id: "gambar", label: "Gambar berbagi tersedia", passed: Boolean(ogImage) },
      { id: "tampil", label: "Boleh tampil di hasil pencarian", passed: showInSearch },
      { id: "kanonis", label: "URL kanonis otomatis / manual valid", passed: canonical.ok },
    ],
  };
}

/**
 * Resolver SEO halaman adat satu sumber (Fase 4 PR1).
 * Metadata, OG/Twitter, dan pratinjau CMS membaca hasil yang sama.
 * Field OG kosong mengikuti meta/gambar adat bawaan sehingga perilaku
 * live tidak berubah; dimensi hanya bila diketahui pasti.
 */
export const ADAT_DEFAULT_OG_IMAGE = "/categories/adat-nusantara.jpg";

export type AdatSeoResolved = {
  metaTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogImageUrl: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  keywords: string[];
  automaticUrl: string;
};

export function resolveAdatSeo(adat: AdatPageEntry): AdatSeoResolved {
  const metaTitle = adat.metaTitle.trim();
  const metaDescription = adat.metaDescription.trim();
  const ogImage = adat.ogImage?.trim() || ADAT_DEFAULT_OG_IMAGE;
  const dims = KNOWN_OG_DIMENSIONS[ogImage];
  const focusKeyword = adat.focusKeyword.trim();
  return {
    metaTitle,
    metaDescription,
    ogTitle: adat.ogTitle?.trim() || metaTitle,
    ogDescription: adat.ogDescription?.trim() || metaDescription,
    ogImage,
    ogImageUrl: toAbsoluteSiteUrl(ogImage),
    ...(dims ? { ogImageWidth: dims.width, ogImageHeight: dims.height } : {}),
    keywords: focusKeyword ? [focusKeyword] : [],
    automaticUrl: toAbsoluteSiteUrl(`/${adat.slug}`),
  };
}

/**
 * Cover asli per tema untuk OG demo (Fase 4 PR1): thumbnail katalog
 * `public/orbit-covers/<tema>.webp` 320×569, satu berkas per tema.
 */
export const DEMO_OG_COVER_WIDTH = 320;
export const DEMO_OG_COVER_HEIGHT = 569;

export function resolveDemoOgCover(templateId: string): {
  ogImage: string;
  ogImageUrl: string;
  ogImageWidth: number;
  ogImageHeight: number;
} {
  const ogImage = `/orbit-covers/${templateId}.webp`;
  return {
    ogImage,
    ogImageUrl: toAbsoluteSiteUrl(ogImage),
    ogImageWidth: DEMO_OG_COVER_WIDTH,
    ogImageHeight: DEMO_OG_COVER_HEIGHT,
  };
}

/** Halaman layak masuk sitemap: tampil di pencarian + kanonis URL sendiri. */
export function isPageIndexable(
  content: LandingContent,
  pageKey: SeoPageKey
): boolean {
  const seo = resolvePageSeo(content, pageKey);
  return seo.showInSearch && !seo.isCanonicalManual;
}

function pageIndexingSignature(entry: PageSeoEntry, pageKey: SeoPageKey): string {
  const canonical = validatePageCanonicalManual(
    entry.canonicalManual,
    CORE_PAGE_CANONICAL[pageKey]
  );
  return JSON.stringify([
    !entry.noIndex,
    entry.followLinks !== false,
    canonical.ok ? canonical.value : "",
  ]);
}

export function findPageIndexingChanges(
  before: LandingContent,
  after: LandingContent
): SeoPageKey[] {
  return SEO_PAGE_KEYS.filter(
    (key) =>
      pageIndexingSignature(before.pageSeo[key], key) !==
      pageIndexingSignature(after.pageSeo[key], key)
  );
}

/** Batas peran Fase 2: hanya admin utama mengubah toggle/kanonis halaman. */
export function pageIndexingChangeError(
  role: string,
  before: LandingContent,
  after: LandingContent
): string | null {
  if (role === "super_admin") return null;
  const changed = findPageIndexingChanges(before, after);
  if (changed.length === 0) return null;
  return `Hanya admin utama yang bisa mengubah pengaturan tampil di pencarian, ikuti tautan, atau URL kanonis halaman (${changed.join(", ")}).`;
}
