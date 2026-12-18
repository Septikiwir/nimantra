import {
  PERSONAL_PACKAGES,
  TRIAL,
  VENDOR_PLANS,
  isPersonalPackageCode,
  isVendorPlanCode,
} from "./plans.ts";

/**
 * Aturan trial Tahap 3 (Opsi A) sebagai fungsi murni agar bisa dites
 * tanpa database dan dipakai bersama oleh API, halaman tamu, dan
 * dashboard.
 *
 * Trial: 1 undangan per akun, aktif 7 hari sejak dibuat, galeri maks
 * 10 foto, tanpa video (hero maupun galeri 1 slot terpisah), tanpa
 * musik, tanpa nama tamu di opening, RSVP & ucapan tidak bisa dikirim,
 * dan ada tanda trial di halaman tamu.
 */

export type EntitlementType =
  | "trial"
  | "personal_package"
  | "vendor_plan"
  | "internal"
  | "legacy";

export function trialExpiresAt(start: Date = new Date()): string {
  return new Date(start.getTime() + TRIAL.activeDays * 24 * 60 * 60 * 1000).toISOString();
}

/** Undangan tanpa expires_at (berbayar lama/legacy/internal) tidak kedaluwarsa. */
export function invitationExpired(
  expiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!expiresAt) return false;
  const expiry = Date.parse(expiresAt);
  return Number.isFinite(expiry) && expiry <= now.getTime();
}

type MediaShape = {
  music?: unknown;
  heroVideo?: unknown;
  galleryVideo?: unknown;
  gallery?: unknown;
  [key: string]: unknown;
};

function mediaOf(content: Record<string, unknown>): MediaShape {
  const media = content.media;
  return media && typeof media === "object" && !Array.isArray(media)
    ? (media as MediaShape)
    : {};
}

function galleryCount(content: Record<string, unknown>): number {
  const gallery = mediaOf(content).gallery;
  return Array.isArray(gallery) ? gallery.length : 0;
}

function hasValue(value: unknown): boolean {
  return typeof value === "string" ? value.trim() !== "" : Boolean(value);
}

/**
 * Validasi isi undangan trial saat simpan (buat/edit). Server menolak,
 * bukan diam-diam membuang, agar pemilik tahu batasnya.
 */
export function validateTrialContent(
  content: Record<string, unknown>
): { ok: true } | { ok: false; error: string } {
  const media = mediaOf(content);
  if (galleryCount(content) > TRIAL.galleryMax) {
    return {
      ok: false,
      error: `Galeri trial maksimal ${TRIAL.galleryMax} foto. Upgrade untuk menambah foto.`,
    };
  }
  if (hasValue(media.heroVideo) || hasValue(media.galleryVideo)) {
    return {
      ok: false,
      error: "Video tidak tersedia pada trial. Upgrade untuk memakai video.",
    };
  }
  if (hasValue(media.music)) {
    return {
      ok: false,
      error: "Musik latar tidak tersedia pada trial. Upgrade untuk memakai musik.",
    };
  }
  return { ok: true };
}

/** Batas galeri vendor self-serve: 50 foto per undangan (Opsi A). */
export function validateVendorContent(
  content: Record<string, unknown>,
  planCode: unknown
): { ok: true } | { ok: false; error: string } {
  const max = isVendorPlanCode(planCode) ? VENDOR_PLANS[planCode].galleryMax : 50;
  if (galleryCount(content) > max) {
    return { ok: false, error: `Galeri maksimal ${max} foto per undangan.` };
  }
  return { ok: true };
}

/**
 * Batas paket pribadi saat simpan (buat/edit): galeri 10/30/50 foto
 * (hanya media.gallery yang dihitung), video hero maupun video galeri
 * 1 slot hanya untuk Premium. Musik, nama tamu, dan QRIS terbuka di
 * semua paket berbayar (Opsi A).
 */
export function validatePersonalContent(
  content: Record<string, unknown>,
  packageCode: unknown
): { ok: true } | { ok: false; error: string } {
  if (!isPersonalPackageCode(packageCode)) {
    return { ok: false, error: "Paket pribadi tidak valid" };
  }
  const plan = PERSONAL_PACKAGES[packageCode];
  if (galleryCount(content) > plan.galleryMax) {
    return {
      ok: false,
      error: `Galeri ${plan.name} maksimal ${plan.galleryMax} foto. Upgrade paket untuk menambah foto.`,
    };
  }
  const media = mediaOf(content);
  if (!plan.backgroundVideo && (hasValue(media.heroVideo) || hasValue(media.galleryVideo))) {
    return {
      ok: false,
      error: `Video hanya tersedia di Paket Premium. ${plan.name} tidak memakai video.`,
    };
  }
  return { ok: true };
}

/**
 * Isi yang benar-benar dikirim ke tamu untuk undangan trial: musik dan
 * video dibuang di server (pertahanan berlapis bila data lama lolos),
 * galeri dipotong ke batas trial. Nama tamu di opening ditangani
 * TrialGuestShell karena template membacanya dari URL.
 */
export function guestContentForEntitlement<T extends Record<string, unknown>>(
  content: T,
  entitlementType: string | null | undefined,
  packageCode?: string | null
): T {
  const media = mediaOf(content);
  if (entitlementType === "trial") {
    const gallery = Array.isArray(media.gallery)
      ? media.gallery.slice(0, TRIAL.galleryMax)
      : media.gallery;
    return {
      ...content,
      media: { ...media, music: "", heroVideo: "", galleryVideo: "", gallery },
    } as unknown as T;
  }
  if (entitlementType === "personal_package" && isPersonalPackageCode(packageCode)) {
    // Pertahanan berlapis: data lama yang lolos sebelum batas ditegakkan
    // tetap tidak menampilkan video di paket tanpa video, dan galeri
    // dipotong ke batas paket (10/30/50).
    const plan = PERSONAL_PACKAGES[packageCode];
    const gallery = Array.isArray(media.gallery)
      ? media.gallery.slice(0, plan.galleryMax)
      : media.gallery;
    return {
      ...content,
      media: {
        ...media,
        heroVideo: plan.backgroundVideo ? media.heroVideo : "",
        galleryVideo: plan.backgroundVideo ? media.galleryVideo : "",
        gallery,
      },
    } as unknown as T;
  }
  return content;
}

/** Akun member tanpa plan berbayar hanya bisa membuat undangan trial. */
export function isTrialAccount(account: {
  role: string;
  current_plan_code: string | null;
}): boolean {
  return account.role === "member" && !account.current_plan_code;
}

/** Sisa masa trial untuk dashboard, mis. "6 hari 23 jam" / "kedaluwarsa". */
export function trialRemainingLabel(
  expiresAt: string | null | undefined,
  now: Date = new Date()
): string {
  if (!expiresAt) return "";
  const ms = Date.parse(expiresAt) - now.getTime();
  if (!Number.isFinite(ms)) return "";
  if (ms <= 0) return "sudah kedaluwarsa";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days} hari ${hours} jam lagi`;
  if (hours > 0) return `${hours} jam ${minutes} menit lagi`;
  return `${minutes} menit lagi`;
}
