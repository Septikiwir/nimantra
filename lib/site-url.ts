/**
 * URL dasar kanonik situs publik Ulemika.
 *
 * Seluruh canonical URL, sitemap, robots, Open Graph, dan JSON-LD membaca
 * sumber tunggal ini agar migrasi domain otomatis memperbarui seluruh
 * titik SEO sekaligus. Domain kanonik sejak 2026-12-28 adalah
 * https://ulemika.id; env NEXT_PUBLIC_SITE_URL tetap menang bila diisi.
 */

const DEFAULT_SITE_URL = "https://ulemika.id";

export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).trim();
  const normalized = raw.replace(/\/+$/, "");
  if (!/^https?:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(normalized)) {
    return DEFAULT_SITE_URL;
  }
  return normalized;
}

export const SITE_URL = getSiteUrl();

/** Host kanonik tanpa skema, untuk teks helper admin (mis. ulemika.id). */
export const SITE_HOST = new URL(SITE_URL).hostname;

export function toAbsoluteSiteUrl(pathOrUrl: string): string {
  const clean = pathOrUrl.trim();
  if (!clean) return SITE_URL;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${SITE_URL}${clean.startsWith("/") ? clean : `/${clean}`}`;
}
