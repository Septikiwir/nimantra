/**
 * URL dasar kanonik situs publik Ulemika.
 *
 * Seluruh canonical URL, sitemap, robots, Open Graph, dan JSON-LD membaca
 * sumber tunggal ini agar migrasi domain (mis. ke https://ulemika.id via env
 * NEXT_PUBLIC_SITE_URL) otomatis memperbarui seluruh titik SEO sekaligus.
 */

const DEFAULT_SITE_URL = "https://nimantra.vercel.app";

export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).trim();
  const normalized = raw.replace(/\/+$/, "");
  if (!/^https?:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(normalized)) {
    return DEFAULT_SITE_URL;
  }
  return normalized;
}

export const SITE_URL = getSiteUrl();

export function toAbsoluteSiteUrl(pathOrUrl: string): string {
  const clean = pathOrUrl.trim();
  if (!clean) return SITE_URL;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${SITE_URL}${clean.startsWith("/") ? clean : `/${clean}`}`;
}
