import {
  TEMPLATE_TIER_LABEL,
  TEMPLATE_TIER_MINIMUM_PLAN,
  isTemplateId,
  templateTier,
  type TemplateTier,
} from "./templates.ts";
import { DEFAULT_ASSETS_URL, SUPABASE_MEDIA_MARKER } from "./media-url.ts";

/**
 * Aturan Tahap 7 Batch 2 sebagai fungsi murni: tier template,
 * watermark, branding vendor, dan kuota storage per akun.
 *
 * Keputusan default yang ditegakkan konsisten di server, form,
 * katalog, shell tamu, dan trigger/RPC SQL
 * (supabase/stage7_template_branding_storage.sql):
 *
 * - Tier: trial + Sederhana = Standard; Favorit = Standard+Premium;
 *   Premium = semua. Vendor Starter/Bronze = Standard+Premium,
 *   Silver/Gold = semua. Super admin/internal/legacy = semua.
 *   Vendor "manual" (kredit pemberian admin tanpa plan berbayar)
 *   diperlakukan setara Bronze untuk tier/watermark/branding/storage.
 * - Grandfather: undangan lama yang sudah memakai template di atas
 *   haknya tetap tampil (termasuk lewat URL template tersimpannya)
 *   dan tetap bisa diedit kontennya; hanya GANTI ke template terkunci
 *   lain yang ditolak.
 * - Watermark: trial memakai tanda trial yang sudah ada; Sederhana
 *   dan vendor Starter/Bronze/manual menampilkan kredit kecil
 *   "Dibuat dengan Ulemika" di shell tamu; Favorit/Premium dan
 *   Silver/Gold tanpa watermark.
 * - Branding: hanya vendor berbayar. Starter/Bronze/manual boleh
 *   logo+nama tetapi kredit Ulemika tetap tampil; Silver/Gold
 *   white-label penuh menggantikan watermark. Personal tidak
 *   white-label. Snapshot branding dibekukan di undangan saat
 *   dibuat/dipilih; mengubah profil tidak mengubah undangan lama.
 * - Storage: kuota per akun (bukan per undangan), dihitung dari file
 *   aktual yang tersimpan setelah konversi WebP/kompresi. Media lama
 *   tanpa metadata = legacy/unmetered, tidak memblokir.
 */

export type PlanKey =
  | "trial"
  | "sederhana"
  | "favorit"
  | "premium"
  | "starter"
  | "bronze"
  | "silver"
  | "gold"
  | "manual"
  | "internal"
  | "legacy";

const PLAN_KEYS: PlanKey[] = [
  "trial", "sederhana", "favorit", "premium",
  "starter", "bronze", "silver", "gold", "manual",
  "internal", "legacy",
];

export function isPlanKey(value: unknown): value is PlanKey {
  return typeof value === "string" && (PLAN_KEYS as string[]).includes(value);
}

/**
 * Plan efektif dari baris undangan. Entitlement menentukan keluarga
 * paket; package_code menentukan tingkatnya. Undangan lama tanpa
 * entitlement yang dikenal = legacy (tidak tiba-tiba dikunci).
 */
export function planKeyForInvitation(
  entitlementType: string | null | undefined,
  packageCode: string | null | undefined
): PlanKey {
  if (entitlementType === "trial") return "trial";
  if (entitlementType === "internal") return "internal";
  if (entitlementType === "personal_package") {
    return packageCode === "favorit" || packageCode === "premium"
      ? packageCode
      : "sederhana";
  }
  if (entitlementType === "vendor_plan") {
    return packageCode === "starter" ||
      packageCode === "silver" ||
      packageCode === "gold" ||
      packageCode === "manual"
      ? packageCode
      : "bronze";
  }
  return "legacy";
}

/**
 * Plan efektif akun untuk undangan BARU / kuota storage.
 * personalEntitlementCode = hak paket lunas tertua yang belum dipakai
 * (menentukan undangan berikutnya); tanpa itu current_plan_code;
 * tanpa keduanya trial.
 */
export function planKeyForAccount(account: {
  role: string;
  account_kind: string | null;
  current_plan_code: string | null;
  personalEntitlementCode?: string | null;
}): PlanKey {
  if (account.role === "super_admin" || account.role === "website_admin") {
    return "internal";
  }
  if (account.account_kind === "vendor") {
    const code = account.current_plan_code;
    if (
      code === "starter" || code === "bronze" || code === "silver" ||
      code === "gold" || code === "manual"
    ) {
      return code;
    }
    return "trial";
  }
  const personal = account.personalEntitlementCode || account.current_plan_code;
  if (personal === "sederhana" || personal === "favorit" || personal === "premium") {
    return personal;
  }
  return "trial";
}

export const PLAN_LABEL: Record<PlanKey, string> = {
  trial: "Trial",
  sederhana: "Paket Sederhana",
  favorit: "Paket Favorit",
  premium: "Paket Premium",
  starter: "Vendor Starter",
  bronze: "Vendor Bronze",
  silver: "Vendor Silver",
  gold: "Vendor Gold",
  manual: "Vendor Manual",
  internal: "Internal Ulemika",
  legacy: "Undangan Lama",
};

const TIER_RANK: Record<TemplateTier, number> = {
  standard: 1,
  premium: 2,
  signature: 3,
};

const PLAN_MAX_TIER_RANK: Record<PlanKey, number> = {
  trial: 1,
  sederhana: 1,
  favorit: 2,
  premium: 3,
  starter: 2,
  bronze: 2,
  silver: 3,
  gold: 3,
  manual: 2,
  internal: 3,
  legacy: 3,
};

export type TemplateAccess = {
  allowed: boolean;
  tier: TemplateTier;
  tierLabel: string;
  minimumPlan: string;
  /** Alasan terkunci + jalan upgrade; kosong bila boleh. */
  message: string;
};

export function templateAccess(plan: PlanKey, templateId: string): TemplateAccess {
  const tier = templateTier(templateId);
  const allowed = TIER_RANK[tier] <= PLAN_MAX_TIER_RANK[plan];
  return {
    allowed,
    tier,
    tierLabel: TEMPLATE_TIER_LABEL[tier],
    minimumPlan: TEMPLATE_TIER_MINIMUM_PLAN[tier],
    message: allowed
      ? ""
      : `Template ${TEMPLATE_TIER_LABEL[tier]} terkunci untuk ${PLAN_LABEL[plan]}. ` +
        `Upgrade ke ${TEMPLATE_TIER_MINIMUM_PLAN[tier]} untuk memakainya.`,
  };
}

/**
 * Ganti template: tetap di template yang sama selalu boleh
 * (grandfather — edit konten undangan lama tidak pernah terblokir
 * tier); pindah ke template lain harus sesuai hak plan.
 */
export function canChangeTemplate(
  plan: PlanKey,
  currentTemplateId: string | null | undefined,
  nextTemplateId: string
): TemplateAccess {
  if (currentTemplateId && currentTemplateId === nextTemplateId) {
    const tier = templateTier(nextTemplateId);
    return {
      allowed: true,
      tier,
      tierLabel: TEMPLATE_TIER_LABEL[tier],
      minimumPlan: TEMPLATE_TIER_MINIMUM_PLAN[tier],
      message: "",
    };
  }
  return templateAccess(plan, nextTemplateId);
}

/**
 * Keputusan route tamu: URL template yang sama dengan template
 * tersimpan selalu dirender (grandfather). URL template lain hanya
 * dirender bila tier-nya sesuai hak — mengganti segmen URL tidak
 * bisa menembus tier; tamu diarahkan ke template tersimpan.
 */
export function guestTemplateDecision(
  plan: PlanKey,
  storedTemplateId: string | null | undefined,
  requestedTemplateId: string
): { render: string; redirect: boolean } {
  // Template tersimpan yang sudah dihapus dari registry (v2/v3) tidak
  // boleh jadi tujuan redirect (404); render yang diminta tamu.
  if (
    !storedTemplateId ||
    !isTemplateId(storedTemplateId) ||
    storedTemplateId === requestedTemplateId
  ) {
    return { render: requestedTemplateId, redirect: false };
  }
  if (templateAccess(plan, requestedTemplateId).allowed) {
    return { render: requestedTemplateId, redirect: false };
  }
  return { render: storedTemplateId, redirect: true };
}

// ---------------------------------------------------------------------
// Watermark + branding
// ---------------------------------------------------------------------

export type BrandingRight = "none" | "branded" | "white_label";

/** Hak branding vendor per plan. Personal/trial/internal: tidak ada. */
export function brandingRight(plan: PlanKey): BrandingRight {
  if (plan === "silver" || plan === "gold") return "white_label";
  if (plan === "starter" || plan === "bronze" || plan === "manual") {
    return "branded";
  }
  return "none";
}

export type WatermarkKind = "trial" | "nimantra_credit" | "none";

/**
 * Watermark shell tamu. Snapshot branding white-label yang sah
 * (Silver/Gold) menggantikan kredit Ulemika; branding Starter/
 * Bronze tampil BERDAMPINGAN dengan kredit, tidak menghapusnya.
 * Snapshot tidak dipercaya begitu saja: white-label hanya berlaku
 * bila plan undangan memang Silver/Gold.
 */
export function watermarkFor(
  plan: PlanKey,
  branding: { whiteLabel?: boolean } | null | undefined
): WatermarkKind {
  if (plan === "trial") return "trial";
  if (branding?.whiteLabel && brandingRight(plan) === "white_label") {
    return "none";
  }
  if (
    plan === "sederhana" || plan === "starter" ||
    plan === "bronze" || plan === "manual"
  ) {
    return "nimantra_credit";
  }
  return "none";
}

export interface BrandingSnapshot {
  brandName: string;
  logoUrl: string;
  accentColor: string;
  linkUrl: string;
  whiteLabel: boolean;
  capturedAt: string;
}

export interface BrandingProfileInput {
  brandName: string;
  logoUrl: string;
  accentColor: string;
  linkUrl: string;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/;

/** Luminansi relatif WCAG untuk validasi kontras warna aksen. */
export function relativeLuminance(hex: string): number | null {
  if (!HEX_COLOR.test(hex)) return null;
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Rasio kontras warna aksen terhadap putih (latar footer branding). */
export function contrastOnWhite(hex: string): number | null {
  const luminance = relativeLuminance(hex);
  if (luminance === null) return null;
  return 1.05 / (luminance + 0.05);
}

/**
 * Tautan branding aman: https saja, tanpa kredensial tertanam,
 * host publik berdomain. Menolak javascript:/data:/http dan
 * host lokal/privat agar footer tamu tidak jadi vektor XSS/phishing
 * internal.
 */
export function sanitizeBrandingLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length > 300) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host === "localhost" || host.endsWith(".local")) {
    return null;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return null;
  return url.toString();
}

export function sanitizeBrandName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/[<>]/.test(value)) return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length < 2 || cleaned.length > 60) return null;
  return cleaned;
}

/**
 * Validasi profil branding dari browser. Logo URL hanya diperiksa
 * bentuknya di sini; kepemilikan file (harus upload branding milik
 * akun itu sendiri) ditegakkan server sebelum snapshot dibekukan.
 */
export function validateBrandingProfile(
  input: unknown
): { ok: true; value: BrandingProfileInput } | { ok: false; error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Data branding tidak valid" };
  }
  const body = input as Record<string, unknown>;
  const brandName = sanitizeBrandName(body.brandName);
  if (!brandName) {
    return { ok: false, error: "Nama brand wajib 2–60 karakter tanpa tanda < >." };
  }
  const accentRaw =
    typeof body.accentColor === "string" ? body.accentColor.trim().toLowerCase() : "";
  const accentColor = accentRaw || "#0156fc";
  if (!HEX_COLOR.test(accentColor)) {
    return { ok: false, error: "Warna aksen harus format hex #rrggbb, mis. #0156fc." };
  }
  const contrast = contrastOnWhite(accentColor);
  if (contrast === null || contrast < 4.5) {
    return {
      ok: false,
      error:
        `Warna aksen ${accentColor} terlalu terang di latar putih ` +
        `(kontras ${contrast ? contrast.toFixed(1) : "?"}:1, minimal 4.5:1). ` +
        "Pilih warna yang lebih gelap agar nama brand terbaca tamu.",
    };
  }
  const linkUrl = sanitizeBrandingLink(body.linkUrl ?? "");
  if (linkUrl === null) {
    return {
      ok: false,
      error: "Tautan brand harus https:// dengan domain publik, tanpa kata sandi tertanam.",
    };
  }
  const logoUrl = typeof body.logoUrl === "string" ? body.logoUrl.trim() : "";
  if (logoUrl.length > 500 || (logoUrl && !/^https:\/\//i.test(logoUrl))) {
    return { ok: false, error: "Logo harus hasil unggahan Ulemika (https)." };
  }
  return { ok: true, value: { brandName, logoUrl, accentColor, linkUrl } };
}

/**
 * Baca snapshot branding dari content undangan untuk shell tamu.
 * Semua field disanitasi ulang; snapshot rusak/palsu dibuang, bukan
 * dirender. whiteLabel dihitung dari plan, bukan dipercaya mentah.
 */
export function parseBrandingSnapshot(
  value: unknown,
  plan: PlanKey
): BrandingSnapshot | null {
  if (brandingRight(plan) === "none") return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const brandName = sanitizeBrandName(raw.brandName);
  if (!brandName) return null;
  const accentRaw =
    typeof raw.accentColor === "string" ? raw.accentColor.trim().toLowerCase() : "";
  const accentColor =
    HEX_COLOR.test(accentRaw) && (contrastOnWhite(accentRaw) ?? 0) >= 4.5
      ? accentRaw
      : "#0156fc";
  const linkUrl = sanitizeBrandingLink(raw.linkUrl ?? "") ?? "";
  const logoUrl =
    typeof raw.logoUrl === "string" && /^https:\/\//i.test(raw.logoUrl.trim()) &&
    raw.logoUrl.trim().length <= 500
      ? raw.logoUrl.trim()
      : "";
  return {
    brandName,
    logoUrl,
    accentColor,
    linkUrl,
    whiteLabel: brandingRight(plan) === "white_label",
    capturedAt: typeof raw.capturedAt === "string" ? raw.capturedAt : "",
  };
}

// ---------------------------------------------------------------------
// Storage per akun
// ---------------------------------------------------------------------

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

/** Kuota storage default per plan; null = tanpa batas praktis. */
export const STORAGE_QUOTA_BYTES: Record<PlanKey, number | null> = {
  trial: 100 * MIB,
  sederhana: 250 * MIB,
  favorit: 750 * MIB,
  premium: 2 * GIB,
  starter: 2 * GIB,
  bronze: 5 * GIB,
  silver: 10 * GIB,
  gold: 20 * GIB,
  manual: 5 * GIB,
  internal: null,
  legacy: null,
};

export function storageQuotaBytes(
  plan: PlanKey,
  overrideBytes: number | null | undefined
): number | null {
  if (plan === "internal") return null;
  if (typeof overrideBytes === "number" && Number.isFinite(overrideBytes) && overrideBytes >= 0) {
    return Math.floor(overrideBytes);
  }
  return STORAGE_QUOTA_BYTES[plan];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < MIB) return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
  if (bytes < GIB) return `${(bytes / MIB).toFixed(1).replace(".", ",")} MB`;
  return `${(bytes / GIB).toFixed(2).replace(".", ",")} GB`;
}

/**
 * Keputusan reservasi murni (cermin RPC reserve_storage): pemakaian
 * terkonfirmasi + reservasi aktif + file baru tidak boleh melewati
 * kuota. Inilah yang membuat upload bersamaan tidak menembus kuota —
 * reservasi dihitung sejak sebelum file naik ke storage.
 */
export function canReserveStorage(input: {
  committedBytes: number;
  reservedBytes: number;
  newBytes: number;
  quotaBytes: number | null;
}): { ok: true } | { ok: false; error: string } {
  const { committedBytes, reservedBytes, newBytes, quotaBytes } = input;
  if (!Number.isFinite(newBytes) || newBytes <= 0) {
    return { ok: false, error: "Ukuran file tidak valid." };
  }
  if (quotaBytes === null) return { ok: true };
  const used = committedBytes + reservedBytes;
  if (used + newBytes <= quotaBytes) return { ok: true };
  const remaining = Math.max(0, quotaBytes - used);
  return {
    ok: false,
    error:
      `Storage penuh: terpakai ${formatBytes(used)} dari ${formatBytes(quotaBytes)}, ` +
      `sisa ${formatBytes(remaining)}, file ini ${formatBytes(newBytes)} setelah kompresi. ` +
      "Hapus media lama atau upgrade paket untuk menambah ruang.",
  };
}

/**
 * Ekstrak path storage Ulemika dari URL publik bucket invitations.
 * URL eksternal mengembalikan null: tidak dihitung kuota dan tidak
 * bisa dipakai menyamar sebagai file Ulemika.
 */
export function extractInvitationStoragePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const marker = SUPABASE_MEDIA_MARKER;
  const index = value.indexOf(marker);
  // Tahap 3 R2: URL assets.ulemika.id/<path> adalah file yang sama
  // dengan path yang sama; hapus/kuota harus mengenalinya juga.
  const assetsPrefix = `${DEFAULT_ASSETS_URL}/`;
  const raw =
    index !== -1
      ? value.slice(index + marker.length).split(/[?#]/)[0]
      : value.startsWith(assetsPrefix)
        ? value.slice(assetsPrefix.length).split(/[?#]/)[0]
        : null;
  if (raw === null) return null;
  let path: string;
  try {
    path = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (
    !path || path.length > 300 || path.includes("..") ||
    path.includes("\\") || path.startsWith("/") ||
    !/^[a-z0-9][a-z0-9\-_/]*\.[a-z0-9]{2,5}$/i.test(path)
  ) {
    return null;
  }
  return path;
}

/** Semua string URL di dalam content undangan (rekursif, terbatas). */
export function collectContentStrings(value: unknown, limit = 400): string[] {
  const found: string[] = [];
  const walk = (node: unknown, depth: number) => {
    if (found.length >= limit || depth > 8) return;
    if (typeof node === "string") {
      if (
        node.includes(SUPABASE_MEDIA_MARKER) ||
        node.startsWith(`${DEFAULT_ASSETS_URL}/`)
      ) {
        found.push(node);
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    if (node && typeof node === "object") {
      for (const item of Object.values(node as Record<string, unknown>)) {
        walk(item, depth + 1);
      }
    }
  };
  walk(value, 0);
  return found;
}
