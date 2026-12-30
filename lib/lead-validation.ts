// Pure validation for public lead submissions (order, partner, newsletter),
// split out so it can be unit-tested without Supabase/Next. Mirrors the
// guest RSVP/wishes pattern: allowlist fields, honeypot, length caps.
import { normalizeThemeCategory } from "./theme-category-options.ts";

export const LEAD_KINDS = ["order", "partner", "newsletter"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

export const LEAD_SOURCES: Record<LeadKind, readonly string[]> = {
  order: ["landing", "landing-cta", "about-us", "contact-us"],
  partner: ["vendor"],
  newsletter: ["footer"],
};

export const LEAD_OUTCOMES: Record<LeadKind, readonly string[]> = {
  order: ["won", "lost"],
  partner: ["vendor", "referal", "lost"],
  newsletter: ["lost"],
};

export const BUSINESS_TYPES = [
  "Wedding Organizer",
  "Fotografer / Videografer",
  "MUA",
  "Dekorasi / Catering / Venue",
  "Percetakan / Suvenir",
  "Reseller Undangan Digital",
  "Lainnya",
] as const;

const MAX = { name: 100, phone: 30, short: 120, note: 600 } as const;

export type LeadInput = {
  kind: LeadKind;
  name: string;
  whatsapp: string;
  source: string;
  payload: Record<string, string>;
};

type Result = { ok: true; value: LeadInput } | { ok: false; error: string };

function text(
  input: Record<string, unknown>,
  key: string,
  max: number,
  required: boolean
): { ok: true; value: string } | { ok: false; error: string } {
  const raw = input[key];
  if (raw === undefined || raw === null || raw === "") {
    return required
      ? { ok: false, error: `${key} wajib diisi` }
      : { ok: true, value: "" };
  }
  if (typeof raw !== "string") return { ok: false, error: `${key} tidak valid` };
  const value = raw.trim();
  if (required && !value) return { ok: false, error: `${key} wajib diisi` };
  if (value.length > max)
    return { ok: false, error: `${key} maksimal ${max} karakter` };
  return { ok: true, value };
}

function phoneDigits(value: string): string {
  let digits = value.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits;
}

const FIELDS: Record<LeadKind, { required: string[]; optional: string[] }> = {
  order: {
    required: ["name", "whatsapp"],
    optional: ["couple", "eventDate", "themeCategory", "packageName", "templateName", "note", "pagePath"],
  },
  partner: {
    required: ["name", "whatsapp", "businessName", "city", "businessType"],
    optional: ["monthlyClients", "partnerPath", "note", "pagePath"],
  },
  newsletter: {
    required: ["email"],
    optional: ["pagePath"],
  },
};

/** Tanggal hari ini menurut WIB (Asia/Jakarta) sebagai YYYY-MM-DD. */
export function todayInJakarta(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const PAST_EVENT_DATE_MESSAGE =
  "Tanggal acara tidak boleh sebelum hari ini. Pilih tanggal hari ini atau setelahnya.";

/** True bila value adalah tanggal kalender valid sebelum hari ini (WIB). */
export function isPastEventDate(value: string, today: string = todayInJakarta()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value < today;
}

function isRealCalendarDate(value: string): boolean {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return (
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d)
  );
}

export function validateLeadInput(
  input: Record<string, unknown>,
  today: string = todayInJakarta()
): Result {
  // Honeypot: real visitors never fill the hidden `website` field.
  if (typeof input.website === "string" && input.website.trim() !== "") {
    return { ok: false, error: "Submission rejected" };
  }
  if (
    typeof input.kind !== "string" ||
    !(LEAD_KINDS as readonly string[]).includes(input.kind)
  ) {
    return { ok: false, error: "kind tidak valid" };
  }
  const kind = input.kind as LeadKind;
  const spec = FIELDS[kind];
  const allowed = new Set(["kind", "source", "website", ...spec.required, ...spec.optional]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) return { ok: false, error: `Unexpected field: ${key}` };
  }

  const payload: Record<string, string> = {};
  let name = "";
  let whatsapp = "";
  for (const key of [...spec.required, ...spec.optional]) {
    const max = key === "note" ? MAX.note : key === "whatsapp" ? MAX.phone : MAX.short;
    const field = text(input, key, max, spec.required.includes(key));
    if (!field.ok) return field;
    if (key === "name") name = field.value;
    else if (key === "whatsapp") whatsapp = phoneDigits(field.value);
    else if (field.value) payload[key] = field.value;
  }
  if (kind === "newsletter") {
    const email = payload.email || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return { ok: false, error: "Alamat email tidak valid" };
    }
  } else if (whatsapp.length < 9 || whatsapp.length > 15) {
    return { ok: false, error: "Nomor WhatsApp tidak valid" };
  }
  if (kind === "partner" && !(BUSINESS_TYPES as readonly string[]).includes(payload.businessType)) {
    return { ok: false, error: "businessType tidak valid" };
  }
  if (payload.monthlyClients && !["1–5 klien", "6–10 klien", "11–20 klien", "Lebih dari 20 klien"].includes(payload.monthlyClients)) {
    return { ok: false, error: "monthlyClients tidak valid" };
  }
  if (payload.partnerPath && !["Belum tahu, minta dibantu memilih", "Mitra Referral — dibuatkan tim", "Vendor Self-Serve — buat sendiri"].includes(payload.partnerPath)) {
    return { ok: false, error: "partnerPath tidak valid" };
  }
  if (kind === "order") {
    // Form baru mengirim empat kategori katalog. Nilai gaya/paket lama
    // dari halaman yang masih terbuka dinormalkan ke kategori setara;
    // packageName tidak lagi disimpan sebagai data baru.
    const normalizedTheme =
      normalizeThemeCategory(payload.themeCategory) ??
      normalizeThemeCategory(payload.packageName);
    if ((payload.themeCategory || payload.packageName) && !normalizedTheme) {
      return { ok: false, error: "themeCategory tidak valid" };
    }
    if (normalizedTheme) payload.themeCategory = normalizedTheme;
    delete payload.packageName;
  }
  if (payload.pagePath && !/^\/[a-z0-9\/-]*$/i.test(payload.pagePath)) {
    return { ok: false, error: "pagePath tidak valid" };
  }
  if (kind === "newsletter" && payload.email) payload.email = payload.email.toLowerCase();
  if (payload.eventDate && !isRealCalendarDate(payload.eventDate)) {
    return { ok: false, error: "Tanggal acara tidak valid." };
  }
  if (payload.eventDate && isPastEventDate(payload.eventDate, today)) {
    return { ok: false, error: PAST_EVENT_DATE_MESSAGE };
  }
  const source = text(input, "source", 60, true);
  if (!source.ok) return source;
  if (!LEAD_SOURCES[kind].includes(source.value)) {
    return { ok: false, error: "source tidak sesuai jenis kiriman" };
  }
  return {
    ok: true,
    value: { kind, name, whatsapp, source: source.value, payload },
  };
}

/* Lead manual dari chat WhatsApp langsung, ditambah admin di Kiriman
   Masuk. Sumber "whatsapp" sengaja TIDAK masuk LEAD_SOURCES publik,
   jadi form publik tidak bisa memalsukan sumber ini. */
export const MANUAL_LEAD_ORIGINS = [
  { value: "/katalog", label: "Katalog" },
  { value: "/harga", label: "Harga" },
  { value: "/kontak", label: "Kontak" },
  { value: "/", label: "Homepage" },
  { value: "lainnya", label: "Lainnya" },
] as const;

export function validateManualLeadInput(
  input: Record<string, unknown>,
  today: string = todayInJakarta()
): Result {
  if (input.kind !== "order" && input.kind !== "partner") {
    return { ok: false, error: "Jenis lead manual hanya pesanan undangan atau kemitraan vendor" };
  }
  const kind = input.kind as LeadKind;
  const allowed = new Set([
    "kind", "name", "whatsapp", "themeCategory", "eventDate",
    "businessName", "city", "origin", "note",
  ]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) return { ok: false, error: `Unexpected field: ${key}` };
  }
  const name = text(input, "name", MAX.name, true);
  if (!name.ok) return name;
  const phone = text(input, "whatsapp", MAX.phone, true);
  if (!phone.ok) return phone;
  const whatsapp = phoneDigits(phone.value);
  if (whatsapp.length < 9 || whatsapp.length > 15) {
    return { ok: false, error: "Nomor WhatsApp tidak valid" };
  }
  const origin = text(input, "origin", 60, true);
  if (!origin.ok) return origin;
  const originOption = MANUAL_LEAD_ORIGINS.find((o) => o.value === origin.value);
  if (!originOption) return { ok: false, error: "Sumber halaman tidak valid" };

  const payload: Record<string, string> = { originLabel: originOption.label };
  const optional: [string, number][] = kind === "order"
    ? [["themeCategory", MAX.short], ["eventDate", MAX.short], ["note", MAX.note]]
    : [["businessName", MAX.short], ["city", MAX.short], ["note", MAX.note]];
  for (const [key, max] of optional) {
    const field = text(input, key, max, false);
    if (!field.ok) return field;
    if (field.value) payload[key] = field.value;
  }
  if (kind === "order" && payload.themeCategory) {
    const normalizedTheme = normalizeThemeCategory(payload.themeCategory);
    if (!normalizedTheme) return { ok: false, error: "themeCategory tidak valid" };
    payload.themeCategory = normalizedTheme;
  }
  if (payload.eventDate && !isRealCalendarDate(payload.eventDate)) {
    return { ok: false, error: "Tanggal acara tidak valid." };
  }
  if (payload.eventDate && isPastEventDate(payload.eventDate, today)) {
    return { ok: false, error: PAST_EVENT_DATE_MESSAGE };
  }
  return { ok: true, value: { kind, name: name.value, whatsapp, source: "whatsapp", payload } };
}

export const LEAD_STATUSES = ["baru", "dihubungi", "vendor", "referal", "won", "lost"] as const;
