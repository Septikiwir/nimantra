import { CATALOG_CATEGORIES, formatRupiah } from "./templates.ts";
import type { LandingContent } from "./landing-content.ts";
import { findIndexingChanges } from "./article-seo.ts";
import { findAdatIndexingChanges, findPageIndexingChanges } from "./page-seo.ts";

export type SensitiveChangeItem = {
  category: string;
  label: string;
  before: string;
  after: string;
};

/**
 * Deteksi perubahan sensitif komersial sebelum diterbitkan (harga katalog,
 * harga kredit vendor, komisi mitra, dan nomor WhatsApp resmi) agar CMS
 * selalu menampilkan konfirmasi eksplisit `Nilai Lama -> Nilai Baru`.
 */
export function detectSensitiveChanges(
  before: LandingContent,
  after: LandingContent
): SensitiveChangeItem[] {
  const changes: SensitiveChangeItem[] = [];

  for (const cat of CATALOG_CATEGORIES) {
    const prev = before.catalogPrices[cat];
    const next = after.catalogPrices[cat];
    if (!prev || !next) continue;
    if (
      prev.price !== next.price ||
      prev.compareAt !== next.compareAt ||
      prev.discountPercent !== next.discountPercent
    ) {
      const formatEntry = (e: typeof prev) =>
        `${formatRupiah(e.price)}${
          e.discountPercent > 0 ? ` (DISC ${e.discountPercent}%, coret ${formatRupiah(e.compareAt)})` : ""
        }`;
      changes.push({
        category: "Harga Katalog",
        label: `Kategori ${cat}`,
        before: formatEntry(prev),
        after: formatEntry(next),
      });
    }
  }

  const maxPlans = Math.max(
    before.partner.vendorPlans.length,
    after.partner.vendorPlans.length
  );
  for (let i = 0; i < maxPlans; i += 1) {
    const prevPlan = before.partner.vendorPlans[i];
    const nextPlan = after.partner.vendorPlans[i];
    if (!prevPlan && nextPlan) {
      changes.push({
        category: "Kredit Vendor",
        label: `Plan ${nextPlan.name}`,
        before: "(Belum ada)",
        after: `${nextPlan.price} (${nextPlan.quota})`,
      });
      continue;
    }
    if (prevPlan && !nextPlan) {
      changes.push({
        category: "Kredit Vendor",
        label: `Plan ${prevPlan.name}`,
        before: `${prevPlan.price} (${prevPlan.quota})`,
        after: "(Dihapus)",
      });
      continue;
    }
    if (
      prevPlan &&
      nextPlan &&
      (prevPlan.price !== nextPlan.price ||
        prevPlan.quota !== nextPlan.quota ||
        prevPlan.name !== nextPlan.name)
    ) {
      changes.push({
        category: "Kredit Vendor",
        label: `Plan ${nextPlan.name || prevPlan.name}`,
        before: `${prevPlan.name}: ${prevPlan.price} (${prevPlan.quota})`,
        after: `${nextPlan.name}: ${nextPlan.price} (${nextPlan.quota})`,
      });
    }
  }

  if (before.partner.commissionRate !== after.partner.commissionRate) {
    changes.push({
      category: "Komisi Mitra",
      label: "Persentase Komisi Referral",
      before: `${before.partner.commissionRate}%`,
      after: `${after.partner.commissionRate}%`,
    });
  }

  if (before.contact.googleAnalyticsId !== after.contact.googleAnalyticsId) {
    changes.push({
      category: "Analitik",
      label: "Google Analytics ID",
      before: before.contact.googleAnalyticsId || "(Kosong / GA nonaktif)",
      after: after.contact.googleAnalyticsId || "(Kosong / GA nonaktif)",
    });
  }

  if (before.contact.whatsapp !== after.contact.whatsapp) {
    changes.push({
      category: "Kontak Resmi",
      label: "Nomor WhatsApp Utama",
      before: before.contact.whatsapp || "(Kosong / Fallback Env)",
      after: after.contact.whatsapp || "(Kosong / Fallback Env)",
    });
  }

  for (const slug of findIndexingChanges(
    before.blog.articles,
    after.blog.articles
  )) {
    const prev = before.blog.articles.find((a) => a.slug === slug);
    const next = after.blog.articles.find((a) => a.slug === slug);
    const describe = (a: typeof prev) =>
      !a
        ? "(Belum ada)"
        : [
            a.showInSearch === false ? "tidak tampil di Google" : "tampil di Google",
            a.followLinks === false ? "tautan tidak diikuti" : "tautan diikuti",
            a.canonicalManual
              ? `kanonis manual ${a.canonicalManual}`
              : "kanonis otomatis",
          ].join(", ");
    changes.push({
      category: "Indeks Artikel Blog",
      label: next?.title || slug,
      before: describe(prev),
      after: describe(next),
    });
  }

  for (const key of findPageIndexingChanges(before, after)) {
    const describe = (c: LandingContent) => {
      const e = c.pageSeo[key];
      return [
        e.noIndex ? "tidak tampil di Google" : "tampil di Google",
        e.followLinks === false ? "tautan tidak diikuti" : "tautan diikuti",
        e.canonicalManual ? `kanonis manual ${e.canonicalManual}` : "kanonis otomatis",
      ].join(", ");
    };
    changes.push({
      category: "Indeks Halaman Website",
      label: after.pageSeo[key].canonicalPath,
      before: describe(before),
      after: describe(after),
    });
  }

  for (const slug of findAdatIndexingChanges(before, after)) {
    const prev = before.adatPages.find((a) => a.slug === slug);
    const next = after.adatPages.find((a) => a.slug === slug);
    const describe = (a: typeof prev) =>
      !a
        ? "(Belum ada)"
        : [
            a.showInSearch === false ? "tidak tampil di Google" : "tampil di Google",
            a.followLinks === false ? "tautan tidak diikuti" : "tautan diikuti",
            a.canonicalManual
              ? `kanonis manual ${a.canonicalManual} (keluar sitemap)`
              : "kanonis otomatis",
          ].join(", ");
    changes.push({
      category: "Indeks Halaman Adat",
      label: next?.title || slug,
      before: describe(prev),
      after: describe(next),
    });
  }

  return changes;
}

const SECTION_LABELS: Array<{ key: keyof LandingContent; label: string }> = [
  { key: "catalogPrices", label: "Harga Katalog" },
  { key: "packages", label: "Paket lama (arsip)" },
  { key: "faqs", label: "FAQ Beranda" },
  { key: "homepageFaq", label: "Judul FAQ Beranda" },
  { key: "templates", label: "Katalog Template" },
  { key: "demoMedia", label: "Media Demo" },
  { key: "pricingPage", label: "Halaman /harga" },
  { key: "examplesPage", label: "Halaman /contoh" },
  { key: "adatPages", label: "Halaman Adat" },
  { key: "partner", label: "Halaman Vendor" },
  { key: "blog", label: "Artikel Blog" },
  { key: "about", label: "About Us" },
  { key: "contactPage", label: "Contact Us" },
  { key: "contact", label: "Kontak & Sosmed" },
  { key: "cta", label: "CTA Banner" },
  { key: "pageSeo", label: "Meta & Google SEO" },
];

export function summarizeLandingChanges(
  before: LandingContent,
  after: LandingContent
): string {
  const changed: string[] = [];
  for (const item of SECTION_LABELS) {
    if (JSON.stringify(before[item.key]) !== JSON.stringify(after[item.key])) {
      changed.push(item.label);
    }
  }
  if (changed.length === 0) return "Simpan ulang konten website";
  if (changed.length <= 4) return changed.join(", ");
  return `${changed.slice(0, 3).join(", ")}, +${changed.length - 3} bagian lain`;
}

/**
 * Validasi path pratinjau internal agar bebas open-redirect dan tidak pernah
 * mengizinkan pratinjau mengarah ke domain luar maupun `/admin`.
 */
export function normalizePreviewPath(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }
  if (trimmed.startsWith("/admin") || trimmed.startsWith("/api") || trimmed.startsWith("/dashboard")) {
    return "/";
  }
  const [pathname] = trimmed.split(/[?#]/);
  if (!/^\/[a-z0-9\-/]*$/i.test(pathname)) return "/";
  return pathname || "/";
}
