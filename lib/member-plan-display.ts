import {
  PERSONAL_PACKAGES,
  VENDOR_PLANS,
  type PersonalPackageCode,
  type VendorPlanCode,
} from "./plans.ts";
import { STORAGE_QUOTA_BYTES, formatBytes } from "./entitlements.ts";
import { TEAM_SEAT_LIMITS } from "./workspace-access.ts";

/**
 * Label tampilan kartu harga member (Tahap E revamp dashboard).
 * Fungsi murni dari konstanta lib/plans.ts + aturan entitlements yang
 * sudah ditegakkan server — bukan sumber harga/kuota baru.
 */

export function formatRupiahDisplay(value: number): string {
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
}

/**
 * Nama tampilan paket/plan dari kode mentah database ("favorit" ->
 * "Paket Favorit", "silver" -> "Silver") agar kode internal tidak
 * tampil ke pengguna. Kode tak dikenal dirapikan seperlunya.
 */
export function planDisplayName(code: string | null | undefined): string {
  if (!code) return "—";
  const personal = PERSONAL_PACKAGES[code as PersonalPackageCode];
  if (personal) return personal.name;
  const vendor = VENDOR_PLANS[code as VendorPlanCode];
  if (vendor) return vendor.name;
  if (code === "trial") return "Trial";
  if (code === "manual") return "Manual";
  return code.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const PERSONAL_TIER: Record<PersonalPackageCode, string> = {
  sederhana: "Template Standard",
  favorit: "Template Standard + Premium",
  premium: "Semua template (Standard, Premium, Signature)",
};

export function personalPackageFeatures(code: PersonalPackageCode): string[] {
  const plan = PERSONAL_PACKAGES[code];
  const storage = STORAGE_QUOTA_BYTES[code];
  return [
    `Masa aktif undangan ${plan.activeMonths} bulan`,
    `Galeri ${plan.galleryMax} foto`,
    plan.backgroundVideo
      ? "Video hero + 1 video galeri"
      : "Tanpa video hero/galeri",
    PERSONAL_TIER[code],
    code === "sederhana"
      ? "Kredit kecil “Dibuat dengan Nimantra” tampil"
      : "Tanpa watermark Nimantra",
    storage ? `Storage akun ${formatBytes(storage)}` : "Storage tanpa batas",
    "Musik latar, nama tamu di cover, amplop digital/QRIS",
    "RSVP & ucapan tamu terbuka",
  ];
}

const VENDOR_TIER: Record<VendorPlanCode, string> = {
  starter: "Template Standard + Premium",
  bronze: "Template Standard + Premium",
  silver: "Semua template (Standard, Premium, Signature)",
  gold: "Semua template (Standard, Premium, Signature)",
};

export function vendorPlanFeatures(code: VendorPlanCode): string[] {
  const plan = VENDOR_PLANS[code];
  const storage = STORAGE_QUOTA_BYTES[code];
  const perCredit = Math.round(plan.priceIdr / plan.credits);
  const whiteLabel = code === "silver" || code === "gold";
  return [
    `${plan.credits} kredit undangan (berlaku ${plan.creditValidityMonths} bulan)`,
    `± ${formatRupiahDisplay(perCredit)} per kredit`,
    `Undangan klien aktif ${plan.invitationActiveMonths} bulan, galeri ${plan.galleryMax} foto`,
    VENDOR_TIER[code],
    whiteLabel
      ? "White-label penuh, tanpa watermark Nimantra"
      : "Branding berdampingan kredit kecil Nimantra",
    `Seat tim ${TEAM_SEAT_LIMITS[code]} termasuk pemilik`,
    storage ? `Storage akun ${formatBytes(storage)}` : "Storage tanpa batas",
  ];
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu pembayaran",
  paid: "Lunas",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
  refunded: "Dikembalikan (refund)",
};

export function orderStatusLabel(status: string): string {
  return ORDER_STATUS_LABEL[status] || status;
}

/** Kelas chip status order member; status tak dikenal tetap netral. */
export function orderStatusChipClass(status: string): string {
  switch (status) {
    case "paid":
      return "member-order-chip member-order-chip-paid";
    case "pending":
      return "member-order-chip member-order-chip-pending";
    case "rejected":
    case "expired":
      return "member-order-chip member-order-chip-bad";
    case "cancelled":
    case "refunded":
      return "member-order-chip member-order-chip-muted";
    default:
      return "member-order-chip";
  }
}

/** Tingkat peringatan storage: 0 aman, 1 >=80%, 2 >=95%. */
export function storageWarningLevel(percent: number): 0 | 1 | 2 {
  if (percent >= 95) return 2;
  if (percent >= 80) return 1;
  return 0;
}

/**
 * Validasi klien sederhana nomor WhatsApp Indonesia untuk warning
 * bawah field saja; aturan server tetap penentu akhir.
 */
export function isLikelyWhatsappNumber(value: string): boolean {
  const digits = value.replace(/[\s().-]/g, "").replace(/^\+/, "");
  return /^(0|62)8\d{7,12}$/.test(digits);
}

export function isLikelyEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
