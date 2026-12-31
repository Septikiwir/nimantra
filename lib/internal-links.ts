import type { LandingContent } from "./landing-content.ts";
import { CATALOG_CATEGORIES, TEMPLATES } from "./templates.ts";

export type InternalLinkItem = {
  title: string;
  href: string;
  group: "Halaman Utama" | "Halaman Adat" | "Kategori" | "Artikel Blog";
  keywords: string;
};

/**
 * Menghasilkan daftar seluruh tautan internal publik Ulemika untuk pemilih tautan
 * di editor artikel blog maupun halaman CMS (Fitur 6b).
 */
export function buildPublicLinkDirectory(content: LandingContent): InternalLinkItem[] {
  const core: InternalLinkItem[] = [
    { title: "Beranda Ulemika", href: "/", group: "Halaman Utama", keywords: "utama home" },
    { title: "Daftar Harga Resmi", href: "/harga", group: "Halaman Utama", keywords: "harga paket biaya tarif" },
    { title: `Contoh & Live Demo ${TEMPLATES.length} Tema`, href: "/contoh", group: "Halaman Utama", keywords: "contoh demo pratinjau" },
    { title: "Katalog Template Lengkap", href: "/katalog", group: "Halaman Utama", keywords: "katalog tema desain" },
    { title: "Kemitraan Vendor & Reseller", href: "/vendor", group: "Halaman Utama", keywords: "vendor mitra wo reseller komisi" },
    { title: "Blog & Panduan Pernikahan", href: "/blog", group: "Halaman Utama", keywords: "blog panduan artikel" },
    { title: "Tentang Ulemika", href: "/about-us", group: "Halaman Utama", keywords: "tentang profil ulemika" },
    { title: "Hubungi & Konsultasi WhatsApp", href: "/contact-us", group: "Halaman Utama", keywords: "kontak wa konsultasi" },
  ];

  const categories: InternalLinkItem[] = CATALOG_CATEGORIES.map((cat) => ({
    title: `Katalog Kategori ${cat}`,
    href: `/katalog?kategori=${encodeURIComponent(cat)}`,
    group: "Kategori",
    keywords: `${cat.toLowerCase()} tema harga`,
  }));

  const adat: InternalLinkItem[] = content.adatPages
    .filter((p) => p.published && p.slug)
    .map((p) => ({
      title: `Undangan ${p.region}`,
      href: `/${p.slug}`,
      group: "Halaman Adat",
      keywords: `${p.region.toLowerCase()} ${p.focusKeyword.toLowerCase()} ${p.slug}`,
    }));

  const articles: InternalLinkItem[] = content.blog.articles
    .filter((a) => Boolean(a.slug))
    .map((a) => ({
      title: a.title || a.slug,
      href: `/blog/${a.slug}`,
      group: "Artikel Blog",
      keywords: `${(a.category || "").toLowerCase()} ${(a.focusKeyword || "").toLowerCase()} ${a.slug}`,
    }));

  return [...core, ...adat, ...categories, ...articles];
}

export function filterInternalLinks(
  items: InternalLinkItem[],
  query: string
): InternalLinkItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) =>
    `${item.title} ${item.href} ${item.group} ${item.keywords}`
      .toLowerCase()
      .includes(q)
  );
}
