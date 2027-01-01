/**
 * Media demo per tema (tab Media Demo di CMS Konten Website).
 *
 * Dokumen CMS `LandingContent` menyimpan peta opsional `demoMedia`:
 * versi tema -> slot media yang diganti admin. Slot kosong berarti
 * demo memakai media bawaan di kode (`app/CatalogPreview.tsx`), jadi
 * media bisa diganti bertahap per tema tanpa SQL dan rollback cukup
 * dengan mengosongkan slot. Nama, teks, tanggal, dan bank demo tetap
 * dari kode; yang bisa diedit hanya foto/video/musik.
 *
 * Keputusan pemilik 2027-01-01: V1/V4 ikut bisa diedit (mengubah
 * keputusan lama "aset demo jangan diubah"), Monogram Sakinah &
 * Ilustrasi Berdua hanya musik (tanpa foto), video hanya kategori
 * Sinematik Video.
 *
 * Modul ini murni (tanpa secret/jaringan) agar normalisasi, validator
 * URL, penerapan override, dan aturan pemilih undangan aktif bisa
 * dites unit dan dipakai server maupun klien.
 */

import type { InvitationData } from "./invitation-data.ts";
import { DEFAULT_ASSETS_URL, SUPABASE_MEDIA_MARKER } from "./media-url.ts";
import { getTemplateMeta, isTemplateId } from "./templates.ts";
import { invitationExpired } from "./trial.ts";

export type DemoMediaSlotKey =
  | "openingPhoto"
  | "bridePhoto"
  | "groomPhoto"
  | "quoteBackground"
  | "gallery"
  | "story"
  | "heroVideo"
  | "galleryVideo"
  | "music";

export type DemoMediaKind = "image" | "video" | "audio";

export interface DemoGalleryItem {
  src: string;
  isLandscape: boolean;
}

/**
 * Jejak audit salinan dari undangan aktif. Hanya hidup di draf CMS
 * dan snapshot riwayat versi: saat diterbitkan server membuangnya
 * dari dokumen publik (`stripDemoMediaSource`) agar slug pelanggan
 * sumber tidak ikut terbaca publik lewat dokumen CMS.
 */
export interface DemoMediaSource {
  slug: string;
  copiedAt: string;
  copiedBy: string;
  slots: DemoMediaSlotKey[];
}

export interface DemoMediaEntry {
  openingPhoto?: string;
  bridePhoto?: string;
  groomPhoto?: string;
  quoteBackground?: string;
  gallery?: DemoGalleryItem[];
  /** Foto kisah per bab; string kosong = bab itu tetap foto bawaan. */
  story?: string[];
  heroVideo?: string;
  galleryVideo?: string;
  music?: string;
  source?: DemoMediaSource;
}

export type DemoMediaMap = Record<string, DemoMediaEntry>;

/** Tema tanpa foto: hanya musik yang boleh diganti. */
export const NO_PHOTO_DEMO_THEMES = new Set([
  "monogram-sakinah",
  "ilustrasi-berdua",
]);

export const DEMO_GALLERY_MAX = 30;

export const DEMO_MEDIA_CONSENT_TEXT =
  "Saya sudah mendapat izin pemilik undangan untuk menampilkan media ini di demo publik Ulemika.";

export interface DemoMediaSlotMeta {
  key: DemoMediaSlotKey;
  label: string;
  kind: DemoMediaKind;
  /** Nama field untuk preset kompresi upload (segmen ketiga path). */
  hint: string;
  accept: string;
}

export const DEMO_MEDIA_SLOTS: DemoMediaSlotMeta[] = [
  { key: "openingPhoto", label: "Foto sampul / pembuka", kind: "image", hint: "openingPhoto", accept: "image/jpeg,image/png,image/webp,image/avif" },
  { key: "bridePhoto", label: "Foto mempelai wanita", kind: "image", hint: "bridePhoto", accept: "image/jpeg,image/png,image/webp,image/avif" },
  { key: "groomPhoto", label: "Foto mempelai pria", kind: "image", hint: "groomPhoto", accept: "image/jpeg,image/png,image/webp,image/avif" },
  { key: "quoteBackground", label: "Foto latar doa", kind: "image", hint: "quoteBackground", accept: "image/jpeg,image/png,image/webp,image/avif" },
  { key: "gallery", label: "Galeri foto", kind: "image", hint: "gallery", accept: "image/jpeg,image/png,image/webp,image/avif" },
  { key: "story", label: "Foto kisah", kind: "image", hint: "story", accept: "image/jpeg,image/png,image/webp,image/avif" },
  { key: "heroVideo", label: "Video hero / latar", kind: "video", hint: "heroVideo", accept: "video/mp4,video/webm,video/quicktime" },
  { key: "galleryVideo", label: "Video galeri", kind: "video", hint: "galleryVideo", accept: "video/mp4,video/webm,video/quicktime" },
  { key: "music", label: "Musik", kind: "audio", hint: "music", accept: "audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav" },
];

export function demoMediaSlotMeta(key: DemoMediaSlotKey): DemoMediaSlotMeta {
  return DEMO_MEDIA_SLOTS.find((slot) => slot.key === key) ?? DEMO_MEDIA_SLOTS[0];
}

export function isNoPhotoDemoTheme(theme: string): boolean {
  return NO_PHOTO_DEMO_THEMES.has(theme.toLowerCase());
}

export function isSinematikDemoTheme(theme: string): boolean {
  return getTemplateMeta(theme.toLowerCase())?.category === "Sinematik Video";
}

/** Jumlah bab kisah demo bawaan: V4 delapan bab, tema lain empat. */
export function demoStorySlotCount(theme: string): number {
  return theme.toLowerCase() === "v4" ? 8 : 4;
}

/** Slot yang boleh diedit untuk tema ini; tema tak dikenal kosong. */
export function applicableDemoMediaSlots(theme: string): DemoMediaSlotKey[] {
  const version = theme.toLowerCase();
  if (!isTemplateId(version)) return [];
  if (isNoPhotoDemoTheme(version)) return ["music"];
  const sinematik = isSinematikDemoTheme(version);
  return DEMO_MEDIA_SLOTS.map((slot) => slot.key).filter(
    (key) => sinematik || (key !== "heroVideo" && key !== "galleryVideo")
  );
}

const KIND_EXTENSIONS: Record<DemoMediaKind, string> = {
  image: "jpe?g|png|webp|avif",
  video: "mp4|webm|mov",
  audio: "mp3|m4a|ogg|wav",
};

function envValue(name: string): string {
  if (typeof process === "undefined" || !process.env) return "";
  return process.env[name] || "";
}

function originOf(value: string): string {
  try {
    return value ? new URL(value).origin : "";
  } catch {
    return "";
  }
}

/**
 * URL media demo hanya boleh berkas di folder demo khusus admin
 * (`account-<uuid>/demo/...`) pada host aset sendiri: R2
 * `assets.ulemika.id` atau Supabase Storage proyek ini (origin dari
 * NEXT_PUBLIC_SUPABASE_URL). URL asing, folder undangan pelanggan,
 * dan folder blog ditolak agar dokumen CMS tidak bisa menanam media
 * pihak ketiga atau menunjuk langsung berkas pelanggan (salinan dari
 * undangan aktif selalu disalin dulu ke folder demo).
 */
export function isAllowedDemoMediaUrl(
  value: unknown,
  kind: DemoMediaKind
): boolean {
  if (typeof value !== "string") return false;
  const url = value.trim();
  if (!url || url.length > 500) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || parsed.search || parsed.hash) {
    return false;
  }
  const filePattern = new RegExp(
    `^/account-[0-9a-f-]{36}/demo/[A-Za-z0-9._-]+\\.(?:${KIND_EXTENSIONS[kind]})$`,
    "i"
  );
  const assetsOrigins = new Set(
    [DEFAULT_ASSETS_URL, envValue("NEXT_PUBLIC_ASSETS_URL")]
      .map(originOf)
      .filter(Boolean)
  );
  if (assetsOrigins.has(parsed.origin)) {
    return filePattern.test(parsed.pathname);
  }
  const supabaseOrigin = originOf(envValue("NEXT_PUBLIC_SUPABASE_URL"));
  if (supabaseOrigin && parsed.origin === supabaseOrigin) {
    const marker = `/storage/v1/object/public/invitations`;
    return (
      parsed.pathname.startsWith(marker) &&
      filePattern.test(parsed.pathname.slice(marker.length))
    );
  }
  return false;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanSlotUrl(value: unknown, kind: DemoMediaKind): string {
  return isAllowedDemoMediaUrl(value, kind) ? (value as string).trim() : "";
}

function normalizeSource(
  value: unknown,
  applicable: DemoMediaSlotKey[]
): DemoMediaSource | undefined {
  const raw = asRecord(value);
  const slug =
    typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
    return undefined;
  }
  const copiedAt =
    typeof raw.copiedAt === "string" && !Number.isNaN(Date.parse(raw.copiedAt))
      ? new Date(raw.copiedAt).toISOString()
      : "";
  const copiedBy =
    typeof raw.copiedBy === "string"
      ? raw.copiedBy.trim().slice(0, 160)
      : "";
  if (!copiedAt || !copiedBy || /[\s<>]/.test(copiedBy)) return undefined;
  const slots = Array.isArray(raw.slots)
    ? [...new Set(raw.slots)].filter(
        (slot): slot is DemoMediaSlotKey =>
          typeof slot === "string" &&
          applicable.includes(slot as DemoMediaSlotKey)
      )
    : [];
  return { slug, copiedAt, copiedBy, slots };
}

/** True bila entri punya minimal satu slot terisi. */
export function hasDemoMedia(entry: DemoMediaEntry | undefined): boolean {
  if (!entry) return false;
  return Boolean(
    entry.openingPhoto ||
      entry.bridePhoto ||
      entry.groomPhoto ||
      entry.quoteBackground ||
      entry.heroVideo ||
      entry.galleryVideo ||
      entry.music ||
      (entry.gallery && entry.gallery.length > 0) ||
      (entry.story && entry.story.some(Boolean))
  );
}

/** Jumlah slot terisi (galeri/kisah dihitung satu slot). */
export function countDemoMediaSlots(
  entry: DemoMediaEntry | undefined
): number {
  if (!entry) return 0;
  let count = 0;
  for (const key of [
    "openingPhoto",
    "bridePhoto",
    "groomPhoto",
    "quoteBackground",
    "heroVideo",
    "galleryVideo",
    "music",
  ] as const) {
    if (entry[key]) count += 1;
  }
  if (entry.gallery && entry.gallery.length > 0) count += 1;
  if (entry.story && entry.story.some(Boolean)) count += 1;
  return count;
}

/**
 * Normalisasi peta demoMedia dari dokumen CMS tak tepercaya: tema
 * tak dikenal, slot yang tidak berlaku untuk tema (foto di tema
 * tanpa foto, video di luar Sinematik), dan URL di luar folder demo
 * host sendiri dibuang. V1/V4 diperlakukan sama seperti tema lain.
 */
export function normalizeDemoMediaMap(input: unknown): DemoMediaMap {
  const root = asRecord(input);
  const out: DemoMediaMap = {};
  for (const [rawTheme, rawEntry] of Object.entries(root)) {
    const theme = rawTheme.trim().toLowerCase();
    if (!isTemplateId(theme)) continue;
    const applicable = applicableDemoMediaSlots(theme);
    const raw = asRecord(rawEntry);
    const entry: DemoMediaEntry = {};

    for (const key of [
      "openingPhoto",
      "bridePhoto",
      "groomPhoto",
      "quoteBackground",
      "heroVideo",
      "galleryVideo",
      "music",
    ] as const) {
      if (!applicable.includes(key)) continue;
      const url = cleanSlotUrl(raw[key], demoMediaSlotMeta(key).kind);
      if (url) entry[key] = url;
    }

    if (applicable.includes("gallery") && Array.isArray(raw.gallery)) {
      const seen = new Set<string>();
      const gallery: DemoGalleryItem[] = [];
      for (const item of raw.gallery) {
        const record = asRecord(item);
        const src = cleanSlotUrl(
          typeof item === "string" ? item : record.src,
          "image"
        );
        if (!src || seen.has(src)) continue;
        seen.add(src);
        gallery.push({ src, isLandscape: record.isLandscape === true });
        if (gallery.length >= DEMO_GALLERY_MAX) break;
      }
      if (gallery.length > 0) entry.gallery = gallery;
    }

    if (applicable.includes("story") && Array.isArray(raw.story)) {
      const story = raw.story
        .slice(0, demoStorySlotCount(theme))
        .map((item) => {
          const record = asRecord(item);
          return cleanSlotUrl(
            typeof item === "string" ? item : record.src,
            "image"
          );
        });
      while (story.length > 0 && !story[story.length - 1]) story.pop();
      if (story.some(Boolean)) entry.story = story;
    }

    const source = normalizeSource(raw.source, applicable);
    if (source && hasDemoMedia(entry)) entry.source = source;
    if (hasDemoMedia(entry)) out[theme] = entry;
  }
  return out;
}

/**
 * Salinan peta tanpa metadata sumber, untuk dokumen CMS terbit yang
 * bisa dibaca publik. Draf dan snapshot riwayat mempertahankan
 * metadata agar salinan bisa diaudit/ditarik.
 */
export function stripDemoMediaSource(map: DemoMediaMap): DemoMediaMap {
  const out: DemoMediaMap = {};
  for (const [theme, entry] of Object.entries(map)) {
    const rest: DemoMediaEntry = { ...entry };
    delete rest.source;
    if (hasDemoMedia(rest)) out[theme] = rest;
  }
  return out;
}

/**
 * Terapkan override media demo ke data dummy bawaan. Slot kosong
 * tidak menyentuh bawaan; tema tanpa foto hanya musiknya yang bisa
 * berubah walau entri (mis. dari dokumen lama) memuat foto.
 */
export function applyDemoMedia(
  data: InvitationData,
  theme: string,
  entry: DemoMediaEntry | undefined
): InvitationData {
  if (!entry || !hasDemoMedia(entry)) return data;
  const version = theme.toLowerCase();
  if (isNoPhotoDemoTheme(version)) {
    if (!entry.music) return data;
    return { ...data, media: { ...data.media, music: entry.music } };
  }
  const sinematik = isSinematikDemoTheme(version);
  return {
    ...data,
    couple: {
      bride: {
        ...data.couple.bride,
        photo: entry.bridePhoto || data.couple.bride.photo,
      },
      groom: {
        ...data.couple.groom,
        photo: entry.groomPhoto || data.couple.groom.photo,
      },
    },
    media: {
      ...data.media,
      openingPhoto: entry.openingPhoto || data.media.openingPhoto,
      music: entry.music || data.media.music,
      heroVideo:
        sinematik && entry.heroVideo ? entry.heroVideo : data.media.heroVideo,
      galleryVideo:
        sinematik && entry.galleryVideo
          ? entry.galleryVideo
          : data.media.galleryVideo,
      quote:
        data.media.quote && entry.quoteBackground
          ? { ...data.media.quote, background: entry.quoteBackground }
          : data.media.quote,
      gallery:
        entry.gallery && entry.gallery.length > 0
          ? entry.gallery.map((item) => ({ ...item }))
          : data.media.gallery,
      story: data.media.story.map((item, index) => ({
        ...item,
        src: entry.story?.[index] || item.src,
      })),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Pemilih undangan aktif (khusus admin utama, ditegakkan server)      */
/* ------------------------------------------------------------------ */

export interface DemoSourceInvitationRow {
  slug: string;
  template_version?: string | null;
  is_active?: boolean | null;
  deleted_at?: string | null;
  entitlement_type?: string | null;
  expires_at?: string | null;
  bride_name?: string | null;
  groom_name?: string | null;
}

/**
 * Hanya undangan yang benar-benar aktif/terbit yang boleh jadi
 * sumber media demo: aktif, tidak terhapus, bukan trial, dan belum
 * kedaluwarsa.
 */
export function isEligibleDemoSourceInvitation(
  row: DemoSourceInvitationRow,
  now: Date = new Date()
): boolean {
  return (
    row.is_active === true &&
    !row.deleted_at &&
    row.entitlement_type !== "trial" &&
    !invitationExpired(row.expires_at, now)
  );
}

/**
 * Ringkasan undangan untuk daftar pemilih: whitelist ketat slug,
 * nama mempelai, tema, status. Nomor HP, bank, alamat, email, dan
 * data tamu/RSVP tidak pernah ikut terkirim ke browser.
 */
export function demoSourceInvitationSummary(row: DemoSourceInvitationRow) {
  return {
    slug: row.slug,
    brideName: (row.bride_name || "").trim().slice(0, 80),
    groomName: (row.groom_name || "").trim().slice(0, 80),
    templateVersion: (row.template_version || "").trim().toLowerCase(),
    status: "Aktif" as const,
  };
}

export interface ExtractedDemoSourceMedia {
  openingPhoto: string;
  bridePhoto: string;
  groomPhoto: string;
  quoteBackground: string;
  gallery: DemoGalleryItem[];
  story: string[];
  heroVideo: string;
  galleryVideo: string;
  music: string;
}

function cleanSourceUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const url = value.trim().slice(0, 500);
  return /^https:\/\//i.test(url) ? url : "";
}

/**
 * Ambil hanya slot media dari konten undangan sumber. Teks kisah,
 * nama, tanggal, bank, alamat, dan kontak tidak pernah dibaca di
 * sini, jadi tidak bisa bocor ke demo maupun respons API.
 */
export function extractInvitationDemoMedia(
  content: unknown
): ExtractedDemoSourceMedia {
  const root = asRecord(content);
  const couple = asRecord(root.couple);
  const bride = asRecord(couple.bride);
  const groom = asRecord(couple.groom);
  const media = asRecord(root.media);
  const quote = asRecord(media.quote);

  const gallery: DemoGalleryItem[] = [];
  if (Array.isArray(media.gallery)) {
    for (const item of media.gallery) {
      const record = asRecord(item);
      const src = cleanSourceUrl(
        typeof item === "string" ? item : record.src
      );
      if (src) gallery.push({ src, isLandscape: record.isLandscape === true });
      if (gallery.length >= DEMO_GALLERY_MAX) break;
    }
  }

  const story: string[] = [];
  if (Array.isArray(media.story)) {
    for (const item of media.story) {
      const record = asRecord(item);
      story.push(
        cleanSourceUrl(typeof item === "string" ? item : record.src)
      );
    }
    while (story.length > 0 && !story[story.length - 1]) story.pop();
  }

  return {
    openingPhoto: cleanSourceUrl(media.openingPhoto),
    bridePhoto: cleanSourceUrl(bride.photo),
    groomPhoto: cleanSourceUrl(groom.photo),
    quoteBackground: cleanSourceUrl(quote.background),
    gallery,
    story,
    heroVideo: cleanSourceUrl(media.heroVideo),
    galleryVideo: cleanSourceUrl(media.galleryVideo),
    music: cleanSourceUrl(media.music),
  };
}

/** Slot sumber yang terisi dan berlaku untuk tema tujuan. */
export function availableDemoSourceSlots(
  theme: string,
  media: ExtractedDemoSourceMedia
): DemoMediaSlotKey[] {
  return applicableDemoMediaSlots(theme).filter((key) => {
    if (key === "gallery") return media.gallery.length > 0;
    if (key === "story") return media.story.some(Boolean);
    return Boolean(media[key]);
  });
}

export type DemoMediaCopyRequest =
  | { ok: true; slug: string; theme: string; slots: DemoMediaSlotKey[] }
  | { ok: false; error: string };

/**
 * Validasi permintaan salin dari undangan aktif. Konfirmasi izin
 * pemilik wajib eksplisit `consent: true`; tanpa itu server menolak
 * walau UI dilewati.
 */
export function validateDemoMediaCopyRequest(
  body: unknown
): DemoMediaCopyRequest {
  const input = asRecord(body);
  if (input.consent !== true) {
    return {
      ok: false,
      error:
        "Konfirmasi izin pemilik undangan wajib dicentang sebelum media disalin ke demo publik.",
    };
  }
  const slug =
    typeof input.slug === "string" ? input.slug.trim().toLowerCase() : "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
    return { ok: false, error: "Undangan sumber tidak valid." };
  }
  const theme =
    typeof input.theme === "string" ? input.theme.trim().toLowerCase() : "";
  if (!isTemplateId(theme)) {
    return { ok: false, error: "Tema demo tujuan tidak valid." };
  }
  const applicable = applicableDemoMediaSlots(theme);
  const slots = Array.isArray(input.slots)
    ? [...new Set(input.slots)].filter(
        (slot): slot is DemoMediaSlotKey =>
          typeof slot === "string" &&
          applicable.includes(slot as DemoMediaSlotKey)
      )
    : [];
  if (slots.length === 0) {
    return {
      ok: false,
      error: "Pilih minimal satu slot media yang akan disalin.",
    };
  }
  return { ok: true, slug, theme, slots };
}

/**
 * Gabungkan hasil salinan berkas ke entri tema tujuan dan catat
 * metadata sumber terbaru untuk audit/penarikan.
 */
export function mergeCopiedDemoMedia(
  existing: DemoMediaEntry | undefined,
  copied: DemoMediaEntry,
  source: DemoMediaSource
): DemoMediaEntry {
  return { ...(existing ?? {}), ...copied, source };
}

/** True bila URL menunjuk berkas storage Ulemika yang bisa disalin. */
export function isCopyableDemoSourceUrl(value: string): boolean {
  return (
    value.includes(SUPABASE_MEDIA_MARKER) ||
    value.startsWith(`${DEFAULT_ASSETS_URL}/`)
  );
}
