/**
 * Helper murni (aman di browser, server, dan unit test Node) untuk Portal
 * Pengantin (`tamu.<domain>/?id=<slug>`).
 */

const MONTHS_ID: Record<string, number> = {
  januari: 1,
  februari: 2,
  maret: 3,
  april: 4,
  mei: 5,
  juni: 6,
  juli: 7,
  agustus: 8,
  september: 9,
  oktober: 10,
  november: 11,
  desember: 12,
};

function parseIsoCalendarDate(
  value?: string | null
): { year: number; month: number; day: number; iso: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(
    String(value ?? "").trim()
  );
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return {
    year,
    month,
    day,
    iso: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

/**
 * Normalisasi input tanggal undangan ke format `YYYY-MM-DD` agar
 * `<input type="date">` pada halaman Admin Buat & Edit selalu bekerja,
 * termasuk bila data lama menyimpan ISO lengkap (`2026-09-26T...`) atau
 * teks Indonesia (`17 April 2027`).
 */
export function normalizeIsoDateInput(
  dateValue?: string | null,
  displayDate?: string | null
): string {
  const direct = parseIsoCalendarDate(dateValue);
  if (direct) return direct.iso;

  const text = String(displayDate ?? "").trim().toLowerCase();
  const textMatch = text.match(
    /(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})/
  );
  if (!textMatch) return "";
  const day = Number(textMatch[1]);
  const month = MONTHS_ID[textMatch[2]];
  const year = Number(textMatch[3]);
  const candidate = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return parseIsoCalendarDate(candidate)?.iso || "";
}

/**
 * Bentuk PIN 6 digit otomatis (`DDMMYY`) dari Tanggal Acara (`YYYY-MM-DD`).
 * Contoh: `"2027-04-17"` (17 April 2027) -> `"170427"`.
 */
export function deriveWeddingPinFromDate(dateValue?: string | null): string | null {
  const parsed = parseIsoCalendarDate(dateValue);
  if (!parsed) return null;
  const dd = String(parsed.day).padStart(2, "0");
  const mm = String(parsed.month).padStart(2, "0");
  const yy = String(parsed.year).slice(-2);
  return `${dd}${mm}${yy}`;
}

export function cleanPortalSlug(value?: string | null): string {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
}

/**
 * Menghapus prefiks `tamu.` bila halaman dibuka lewat subdomain
 * `tamu.<domain>` sehingga tautan undangan untuk tamu tetap memakai
 * domain induk (`https://<domain>/<slug>/<template>?to=...`).
 */
export function mainOriginFromOrigin(origin: string): string {
  try {
    const url = new URL(origin);
    url.hostname = url.hostname.replace(/^tamu\./i, "");
    return url.origin;
  } catch {
    return origin.replace(/\/$/, "");
  }
}

/**
 * Menghasilkan URL Portal Pengantin (subdomain `tamu.*` sekaligus fallback
 * path `/tamu` pada domain utama) mengikuti origin saat ini secara dinamis,
 * sehingga otomatis beradaptasi saat domain berganti.
 */
export function portalUrlsForInvitation(
  currentOrigin: string,
  slug: string
): { subdomainUrl: string; directUrl: string } {
  const cleanSlug = encodeURIComponent(slug.trim());
  const mainOrigin = mainOriginFromOrigin(currentOrigin);
  try {
    const subUrl = new URL(mainOrigin);
    subUrl.hostname = `tamu.${subUrl.hostname}`;
    subUrl.pathname = "/";
    subUrl.search = cleanSlug ? `?id=${cleanSlug}` : "";
    subUrl.hash = "";
    const directUrl = `${mainOrigin}/tamu${cleanSlug ? `?id=${cleanSlug}` : ""}`;
    return { subdomainUrl: subUrl.toString(), directUrl };
  } catch {
    return {
      subdomainUrl: `https://tamu.nimantra.vercel.app/${cleanSlug ? `?id=${cleanSlug}` : ""}`,
      directUrl: `${mainOrigin}/tamu${cleanSlug ? `?id=${cleanSlug}` : ""}`,
    };
  }
}
