/**
 * Google Analytics 4 (GA4) untuk halaman marketing Ulemika.
 *
 * Measurement ID diisi pemilik/admin website lewat CMS Konten Website
 * (tab Umum → Kontak & Media Sosial). Kosong = tag tidak dimuat sama
 * sekali, jadi situs berperilaku persis seperti sebelum GA dipasang.
 *
 * Batas permukaan: tag HANYA untuk halaman marketing publik (beranda,
 * katalog, harga, contoh, vendor, blog, tentang, kontak, halaman adat,
 * dan demo). Undangan live customer (/<slug>/<template>, /fizah-hanif),
 * Portal Pengantin (/tamu), admin, dashboard, login, dan onboarding
 * tidak pernah diukur GA — data tamu customer bukan data marketing.
 */

const GA_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

/** Normalisasi Measurement ID: trim + huruf besar; tidak valid → "". */
export function normalizeGoogleAnalyticsId(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const value = raw.trim().toUpperCase();
  return GA_ID_PATTERN.test(value) ? value : "";
}

export function isValidGoogleAnalyticsId(raw: unknown): boolean {
  return normalizeGoogleAnalyticsId(raw) !== "";
}

/**
 * Pesan error server bila field GA ID diisi tetapi formatnya salah.
 * Kosong selalu boleh (GA nonaktif). Mengembalikan null bila aman.
 */
export function googleAnalyticsIdError(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const contact = (body as Record<string, unknown>).contact;
  if (!contact || typeof contact !== "object" || Array.isArray(contact)) {
    return null;
  }
  const raw = (contact as Record<string, unknown>).googleAnalyticsId;
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== "string") {
    return "Google Analytics ID harus berupa teks Measurement ID (contoh G-XXXXXXXXXX).";
  }
  if (raw.trim() === "") return null;
  if (!isValidGoogleAnalyticsId(raw)) {
    return "Format Google Analytics ID tidak valid. Isi Measurement ID dari Google Analytics, contoh G-XXXXXXXXXX, atau kosongkan untuk menonaktifkan.";
  }
  return null;
}

const PRIVATE_PREFIXES = [
  "/admin",
  "/dashboard",
  "/login",
  "/onboarding",
  "/auth",
  "/api",
  "/tamu",
];

/**
 * Apakah pathname adalah halaman marketing publik yang boleh diukur GA.
 * Undangan live berbentuk /<slug>/<template> (dua segmen) dan
 * /fizah-hanif tidak diukur; demo /demo/<template> dan artikel
 * /blog/<slug> adalah marketing sehingga diukur.
 */
export function isGaPublicPath(pathname: string): boolean {
  const path = (pathname || "/").split(/[?#]/, 1)[0] || "/";
  if (path === "/fizah-hanif") return false;
  for (const prefix of PRIVATE_PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return false;
  }
  const segments = path.split("/").filter(Boolean);
  if (segments.length >= 2) {
    // Dua segmen ke atas hanya marketing untuk demo dan blog;
    // selain itu itu undangan live customer.
    return segments[0] === "demo" || segments[0] === "blog";
  }
  return true;
}
