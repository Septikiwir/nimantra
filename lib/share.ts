/**
 * Share undangan terpersonalisasi (Tahap 5) sebagai fungsi murni.
 *
 * Nama tamu berjalan lewat parameter ?to= yang sudah dikenal semua
 * template. Daftar nama TIDAK disimpan di content undangan (content
 * dikirim ke tamu) melainkan di tabel invitation_share_guests yang
 * hanya bisa dibaca pemilik lewat route server.
 */

import { getReligionPreset, RELIGIOUS_PRESET_MAP } from "./religious-presets.ts";

export const SHARE_NAME_MAX = 80;
export const SHARE_BULK_MAX = 500;
export const SHARE_TEMPLATE_MAX = 2000;

function buildShareTemplate(opts: {
  greeting: string;
  openingLine: string;
  closingGreeting: string;
}): string {
  return (
    `${opts.greeting}\n\n` +
    "Kepada Yth. Bapak/Ibu/Saudara/i {nama}\n\n" +
    `${opts.openingLine} kami mengundang Bapak/Ibu/Saudara/i ` +
    "untuk menghadiri acara pernikahan kami, {mempelai}.\n\n" +
    "Undangan digital kami dapat dibuka melalui tautan berikut:\n{link}\n\n" +
    "Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila " +
    "Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.\n\n" +
    opts.closingGreeting
  );
}

export const DEFAULT_SHARE_TEMPLATE = buildShareTemplate({
  greeting: `${RELIGIOUS_PRESET_MAP.islam.greeting}.`,
  openingLine: RELIGIOUS_PRESET_MAP.islam.shareOpeningLine,
  closingGreeting: RELIGIOUS_PRESET_MAP.islam.closingGreeting,
});

/** Template default WhatsApp menyesuaikan agama undangan bila tersedia. */
export function defaultShareTemplateForReligion(religion?: string | null): string {
  const preset = getReligionPreset(religion);
  if (!preset) return DEFAULT_SHARE_TEMPLATE;
  return buildShareTemplate({
    greeting: `${preset.greeting}.`,
    openingLine: preset.shareOpeningLine,
    closingGreeting: preset.closingGreeting,
  });
}

/** Nama tamu dibersihkan: spasi rapi, tanpa karakter kontrol, maks 80. */
export function cleanGuestName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SHARE_NAME_MAX)
    .trim();
}

/**
 * Tempel daftar tamu banyak baris (satu nama per baris). Baris kosong
 * dibuang, duplikat (tidak peka huruf besar/kecil) digabung, dan hasil
 * dibatasi SHARE_BULK_MAX agar satu request tidak membanjiri tabel.
 */
export function parseGuestNames(text: unknown): {
  names: string[];
  truncated: boolean;
} {
  if (typeof text !== "string") return { names: [], truncated: false };
  const seen = new Set<string>();
  const names: string[] = [];
  let truncated = false;
  for (const line of text.split(/\r?\n/)) {
    const name = cleanGuestName(line);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (names.length >= SHARE_BULK_MAX) {
      truncated = true;
      break;
    }
    names.push(name);
  }
  return { names, truncated };
}

/** Link undangan terpersonalisasi; nama di-encode aman untuk URL. */
export function personalizedLink(
  origin: string,
  slug: string,
  template: string,
  guestName: string
): string {
  const base = `${origin.replace(/\/$/, "")}/${slug}/${template}`;
  const name = cleanGuestName(guestName);
  return name ? `${base}?to=${encodeURIComponent(name)}` : base;
}

/**
 * Teks kiriman dari template member. Placeholder {nama}, {link},
 * {mempelai} diganti; bila template tidak memuat {link}, link tetap
 * ditambahkan di akhir agar kiriman tidak pernah kehilangan tautan.
 */
export function renderShareMessage(
  template: string,
  values: { nama: string; link: string; mempelai: string },
  religion?: string | null
): string {
  const source = (template || defaultShareTemplateForReligion(religion)).slice(
    0,
    SHARE_TEMPLATE_MAX
  );
  let message = source
    .replaceAll("{nama}", values.nama)
    .replaceAll("{mempelai}", values.mempelai)
    .replaceAll("{link}", values.link);
  if (!source.includes("{link}")) {
    message = `${message.trim()}\n\n${values.link}`;
  }
  return message;
}

/** Tautan WhatsApp tanpa nomor: membuka pemilih kontak WhatsApp. */
export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function validateShareTemplate(
  value: unknown
): { ok: true; template: string } | { ok: false; error: string } {
  if (typeof value !== "string") {
    return { ok: false, error: "Template teks tidak valid" };
  }
  const template = value.trim();
  if (template.length < 10) {
    return { ok: false, error: "Template teks terlalu pendek" };
  }
  if (template.length > SHARE_TEMPLATE_MAX) {
    return {
      ok: false,
      error: `Template teks maksimal ${SHARE_TEMPLATE_MAX} karakter`,
    };
  }
  return { ok: true, template };
}
