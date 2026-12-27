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
    "Kepada Yth. Bapak/Ibu/Saudara/i [tamu]\n\n" +
    `${opts.openingLine} kami mengundang Bapak/Ibu/Saudara/i ` +
    "untuk menghadiri acara pernikahan kami, [mempelai_1] & [mempelai_2].\n\n" +
    "Undangan digital kami dapat dibuka melalui tautan berikut:\n[link]\n\n" +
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

export interface ShareMessagePresetOption {
  key: string;
  labelId: string;
  labelEn: string;
  template: string;
}

export const FORMAL_SHARE_TEMPLATE = buildShareTemplate({
  greeting: "Salam Sejahtera.",
  openingLine: "Dengan penuh rasa hormat dan syukur,",
  closingGreeting: "Atas perhatian dan kehadirannya, kami ucapkan terima kasih.",
});

export const ENGLISH_SHARE_TEMPLATE =
  "Dear [tamu],\n\n" +
  "With joyful hearts, we warmly invite you to celebrate the wedding of [mempelai_1] & [mempelai_2].\n\n" +
  "Please open your personalized digital invitation via the link below:\n[link]\n\n" +
  "Your presence and warm wishes would truly mean the world to us.\n\n" +
  "With love,\n[mempelai_1] & [mempelai_2]";

export function sharePresetOptions(
  invitationReligion?: string | null
): ShareMessagePresetOption[] {
  const defaultTemplate = defaultShareTemplateForReligion(invitationReligion);
  const relLabel = getReligionPreset(invitationReligion)?.label;
  return [
    {
      key: "default",
      labelId: relLabel ? `Default (${relLabel})` : "Default",
      labelEn: relLabel ? `Default (${relLabel})` : "Default",
      template: defaultTemplate,
    },
    {
      key: "islam",
      labelId: "Islam (Muslim)",
      labelEn: "Islam (Muslim)",
      template: defaultShareTemplateForReligion("islam"),
    },
    {
      key: "kristen",
      labelId: "Kristen Protestan",
      labelEn: "Protestant Christian",
      template: defaultShareTemplateForReligion("kristen"),
    },
    {
      key: "katolik",
      labelId: "Katolik",
      labelEn: "Catholic",
      template: defaultShareTemplateForReligion("katolik"),
    },
    {
      key: "hindu",
      labelId: "Hindu",
      labelEn: "Hindu",
      template: defaultShareTemplateForReligion("hindu"),
    },
    {
      key: "buddha",
      labelId: "Buddha",
      labelEn: "Buddhist",
      template: defaultShareTemplateForReligion("buddha"),
    },
    {
      key: "khonghucu",
      labelId: "Konghucu",
      labelEn: "Confucian",
      template: defaultShareTemplateForReligion("khonghucu"),
    },
    {
      key: "formal",
      labelId: "Formal (Netral Indonesia)",
      labelEn: "Formal (Indonesian)",
      template: FORMAL_SHARE_TEMPLATE,
    },
    {
      key: "english",
      labelId: "English",
      labelEn: "English",
      template: ENGLISH_SHARE_TEMPLATE,
    },
  ];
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
function splitCoupleNames(coupleNames: string): [string, string] {
  const parts = coupleNames
    .split(/\s*(?:&|dan)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  return [parts[0] || coupleNames, parts[1] || parts[0] || coupleNames];
}

/**
 * Teks kiriman dari template member/pengantin. Mendukung placeholder
 * `[tamu]` / `{nama}`, `[mempelai_1]`, `[mempelai_2]`, `[mempelai]` /
 * `{mempelai}`, serta `[link]` / `{link}`. Bila belum memuat tautan,
 * link tetap ditambahkan di akhir.
 */
export function renderShareMessage(
  template: string,
  values: {
    nama: string;
    link: string;
    mempelai: string;
    mempelai1?: string;
    mempelai2?: string;
  },
  religion?: string | null
): string {
  const source = (template || defaultShareTemplateForReligion(religion)).slice(
    0,
    SHARE_TEMPLATE_MAX
  );
  const [fallback1, fallback2] = splitCoupleNames(values.mempelai);
  const m1 = (values.mempelai1 || "").trim() || fallback1;
  const m2 = (values.mempelai2 || "").trim() || fallback2;
  let message = source
    .replaceAll("{nama}", values.nama)
    .replaceAll("[tamu]", values.nama)
    .replaceAll("{mempelai_1}", m1)
    .replaceAll("[mempelai_1]", m1)
    .replaceAll("{mempelai_2}", m2)
    .replaceAll("[mempelai_2]", m2)
    .replaceAll("{mempelai}", values.mempelai)
    .replaceAll("[mempelai]", values.mempelai)
    .replaceAll("{link}", values.link)
    .replaceAll("[link]", values.link);
  if (!source.includes("{link}") && !source.includes("[link]")) {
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
