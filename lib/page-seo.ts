import {
  validateAdatCanonicalManual,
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
  canonicalUrl: string;
  isCanonicalManual: boolean;
  showInSearch: boolean;
  followLinks: boolean;
};

export function resolveAdatSeo(adat: AdatPageEntry): AdatSeoResolved {
  const metaTitle = adat.metaTitle.trim();
  const metaDescription = adat.metaDescription.trim();
  const ogImage = adat.ogImage?.trim() || ADAT_DEFAULT_OG_IMAGE;
  const dims = KNOWN_OG_DIMENSIONS[ogImage];
  const focusKeyword = adat.focusKeyword.trim();
  const automaticUrl = toAbsoluteSiteUrl(`/${adat.slug}`);
  const showInSearch = adat.showInSearch !== false;
  // Fase 4 PR2: kanonis manual satu domain ulemika.id; tidak valid atau
  // kombinasi noindex + kanonis manual jatuh ke otomatis (normalisasi
  // CMS membuangnya, resolver defensif dengan aturan yang sama).
  const canonical = validateAdatCanonicalManual(adat.canonicalManual, adat.slug);
  const canonicalUrl =
    showInSearch && canonical.ok && canonical.value
      ? canonical.value
      : automaticUrl;
  return {
    metaTitle,
    metaDescription,
    ogTitle: adat.ogTitle?.trim() || metaTitle,
    ogDescription: adat.ogDescription?.trim() || metaDescription,
    ogImage,
    ogImageUrl: toAbsoluteSiteUrl(ogImage),
    ...(dims ? { ogImageWidth: dims.width, ogImageHeight: dims.height } : {}),
    keywords: focusKeyword ? [focusKeyword] : [],
    automaticUrl,
    canonicalUrl,
    isCanonicalManual: canonicalUrl !== automaticUrl,
    showInSearch,
    followLinks: adat.followLinks !== false,
  };
}

/**
 * Halaman adat layak masuk sitemap: diterbitkan (published mengendalikan
 * halaman pengunjung), boleh tampil di pencarian, dan kanonis URL sendiri.
 * Noindex tidak mematikan halaman; kanonis manual keluar sitemap.
 */
export function isAdatIndexable(adat: AdatPageEntry): boolean {
  if (!adat.published || !adat.slug.trim()) return false;
  const seo = resolveAdatSeo(adat);
  return seo.showInSearch && !seo.isCanonicalManual;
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

function adatIndexingSignature(adat: AdatPageEntry): string {
  const canonical = validateAdatCanonicalManual(adat.canonicalManual, adat.slug);
  return JSON.stringify([
    adat.showInSearch !== false,
    adat.followLinks !== false,
    adat.showInSearch !== false && canonical.ok ? canonical.value : "",
  ]);
}

/**
 * Slug halaman adat yang toggle/kanonisnya berubah dibanding baseline.
 * Halaman adat baru dengan pengaturan non-default juga terhitung, agar
 * admin website tidak bisa menerbitkan halaman adat noindex/kanonis
 * manual baru tanpa admin utama (pola artikel Fase 1).
 */
export function findAdatIndexingChanges(
  before: LandingContent,
  after: LandingContent
): string[] {
  const beforeBySlug = new Map(before.adatPages.map((a) => [a.slug, a]));
  const changed: string[] = [];
  for (const adat of after.adatPages) {
    const prev = beforeBySlug.get(adat.slug);
    const baseline: AdatPageEntry = prev ?? { ...adat, showInSearch: undefined, followLinks: undefined, canonicalManual: undefined };
    if (adatIndexingSignature(baseline) !== adatIndexingSignature(adat)) {
      changed.push(adat.slug);
    }
  }
  return changed;
}

/**
 * Batas peran Fase 2 + Fase 4 PR2: hanya admin utama mengubah
 * toggle/kanonis halaman website dan halaman adat. Ditegakkan server
 * pada semua API simpan CMS landing (terbit, draf, pratinjau, restore).
 */
export function pageIndexingChangeError(
  role: string,
  before: LandingContent,
  after: LandingContent
): string | null {
  if (role === "super_admin") return null;
  const changedPages = findPageIndexingChanges(before, after);
  const changedAdat = findAdatIndexingChanges(before, after);
  if (changedPages.length === 0 && changedAdat.length === 0) return null;
  const parts: string[] = [];
  if (changedPages.length > 0) parts.push(`halaman ${changedPages.join(", ")}`);
  if (changedAdat.length > 0) parts.push(`halaman adat ${changedAdat.join(", ")}`);
  return `Hanya admin utama yang bisa mengubah pengaturan tampil di pencarian, ikuti tautan, atau URL kanonis (${parts.join("; ")}).`;
}

/**
 * Penolakan eksplisit server untuk kanonis manual adat tidak valid —
 * terutama domain selain ulemika.id — pada dokumen CMS mentah sebelum
 * normalisasi membuangnya diam-diam. Berlaku untuk semua peran,
 * termasuk admin utama. Mengembalikan pesan error atau null.
 */
export function adatCanonicalManualError(rawContent: unknown): string | null {
  if (!rawContent || typeof rawContent !== "object") return null;
  const adatPages = (rawContent as { adatPages?: unknown }).adatPages;
  if (!Array.isArray(adatPages)) return null;
  for (const item of adatPages) {
    if (!item || typeof item !== "object") continue;
    const entry = item as { slug?: unknown; canonicalManual?: unknown };
    if (typeof entry.canonicalManual !== "string" || !entry.canonicalManual.trim()) {
      continue;
    }
    const slug = typeof entry.slug === "string" ? entry.slug : "";
    const check = validateAdatCanonicalManual(entry.canonicalManual, slug);
    if (!check.ok) {
      return `URL kanonis halaman adat ${slug || "(tanpa slug)"} ditolak: ${check.error}`;
    }
  }
  return null;
}

/**
 * Registry rute publik SEO (Fase 4 PR2). Setiap berkas page.tsx di bawah app/ yang publik
 * wajib terdaftar di sini dengan resolver bersama yang dipakai metadata
 * halamannya dan tercakup builder sitemap (`buildPublicSitemapEntries`),
 * atau masuk daftar pengecualian eksplisit di bawah. Test invarian
 * `tests/seo-fase4-pr2.test.ts` memindai pohon app/ dan gagal bila ada
 * rute baru yang belum terdaftar — rute publik baru tidak boleh lahir
 * tanpa keputusan SEO/sitemap.
 */
export type PublicSeoRoute = {
  /** Berkas rute relatif repo, mis. "app/katalog/page.tsx". */
  file: string;
  /** Pola URL publik, mis. "/katalog" atau "/demo/[template]". */
  pattern: string;
  /** Sumber pengaturan SEO rute ini. */
  source: string;
  /** Token resolver bersama yang wajib muncul di berkas rute. */
  resolver: string;
};

export const PUBLIC_SEO_ROUTES: PublicSeoRoute[] = [
  { file: "app/page.tsx", pattern: "/", source: "pageSeo:landing", resolver: "buildPageMetadata" },
  { file: "app/katalog/page.tsx", pattern: "/katalog", source: "pageSeo:katalog", resolver: "buildPageMetadata" },
  { file: "app/vendor/page.tsx", pattern: "/vendor", source: "pageSeo:vendor", resolver: "buildPageMetadata" },
  { file: "app/blog/page.tsx", pattern: "/blog", source: "pageSeo:blog", resolver: "buildPageMetadata" },
  { file: "app/about-us/page.tsx", pattern: "/about-us", source: "pageSeo:about", resolver: "buildPageMetadata" },
  { file: "app/contact-us/page.tsx", pattern: "/contact-us", source: "pageSeo:contact", resolver: "buildPageMetadata" },
  { file: "app/kontak/page.tsx", pattern: "/kontak", source: "pageSeo:kontak", resolver: "buildPageMetadata" },
  { file: "app/harga/page.tsx", pattern: "/harga", source: "pageSeo:harga", resolver: "buildPageMetadata" },
  { file: "app/contoh/page.tsx", pattern: "/contoh", source: "pageSeo:contoh", resolver: "buildPageMetadata" },
  { file: "app/[slug]/page.tsx", pattern: "/[slug-adat]", source: "adatPages", resolver: "resolveAdatSeo" },
  { file: "app/blog/[slug]/page.tsx", pattern: "/blog/[slug]", source: "blog.articles", resolver: "resolveArticleSeo" },
  { file: "app/demo/[template]/page.tsx", pattern: "/demo/[template]", source: "templates", resolver: "resolveDemoOgCover" },
];

/** Rute yang sengaja di luar sitemap/indeks: area privat & undangan pelanggan. */
export const SEO_ROUTE_EXCLUSIONS: Array<{ prefix: string; reason: string }> = [
  { prefix: "app/admin/", reason: "area admin, noindex" },
  { prefix: "app/dashboard/", reason: "area member/vendor, noindex" },
  { prefix: "app/auth/", reason: "alur autentikasi, noindex" },
  { prefix: "app/login/", reason: "halaman masuk, noindex" },
  { prefix: "app/onboarding/", reason: "alur pendaftaran, noindex" },
  { prefix: "app/tamu/", reason: "Portal Pengantin per slug, noindex" },
  { prefix: "app/[slug]/[template]/", reason: "undangan pelanggan, noindex" },
  { prefix: "app/fizah-hanif/", reason: "undangan pelanggan hardcoded, noindex" },
];

/**
 * Cap updatedAt server saat publish/restore halaman adat, meniru
 * stampArticleUpdatedAt: adat baru/berubah mendapat waktu sekarang,
 * adat tidak berubah mempertahankan cap lama. Nilai klien tidak
 * dipercaya. Dipakai sebagai lastmod sitemap per halaman adat.
 */
export function stampAdatUpdatedAt(
  before: AdatPageEntry[],
  after: AdatPageEntry[],
  nowIso: string
): AdatPageEntry[] {
  const signature = (page: AdatPageEntry): string => {
    const rest: Record<string, unknown> = { ...page };
    delete rest.updatedAt;
    return JSON.stringify(rest);
  };
  const beforeBySlug = new Map(before.map((page) => [page.slug, page]));
  return after.map((page) => {
    const prev = beforeBySlug.get(page.slug);
    if (!prev || signature(prev) !== signature(page)) {
      return { ...page, updatedAt: nowIso };
    }
    const rest: AdatPageEntry = { ...page };
    delete rest.updatedAt;
    return prev.updatedAt ? { ...rest, updatedAt: prev.updatedAt } : rest;
  });
}
