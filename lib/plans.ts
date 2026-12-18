/**
 * Definisi produk role/plan/trial (Tahap fondasi).
 *
 * Konstanta ini adalah sumber kebenaran server untuk harga, kuota, dan
 * masa aktif pada tahap berikutnya (trial, checkout, kuota vendor).
 * Tahap fondasi ini belum membuka pendaftaran publik, trial, atau
 * checkout; definisi disiapkan agar API dan halaman admin utama memakai
 * angka yang sama sejak awal. Harga tampil di CMS landing adalah
 * copywriting; nominal order nanti tidak boleh diambil dari browser.
 */

export const ACCOUNT_ROLES = ["super_admin", "member"] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const ACCOUNT_KINDS = ["personal", "vendor"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const ACCOUNT_STATUSES = [
  "pending_onboarding",
  "pending_payment",
  "active",
  "suspended",
] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const PERSONAL_PACKAGES = {
  sederhana: {
    code: "sederhana",
    name: "Paket Sederhana",
    priceIdr: 99_000,
    activeMonths: 6,
    galleryMax: 10,
    guestSubmissionsEnabled: true,
    // Opsi A (riset kompetitor top): fitur dasar lengkap sejak paket
    // pertama; pembeda paket adalah masa aktif, galeri, dan video.
    digitalEnvelope: true,
    backgroundMusic: true,
    guestNameOnCover: true,
    backgroundVideo: false,
  },
  favorit: {
    code: "favorit",
    name: "Paket Favorit",
    priceIdr: 149_000,
    activeMonths: 12,
    galleryMax: 30,
    guestSubmissionsEnabled: true,
    digitalEnvelope: true,
    backgroundMusic: true,
    guestNameOnCover: true,
    backgroundVideo: false,
  },
  premium: {
    code: "premium",
    name: "Paket Premium",
    priceIdr: 249_000,
    activeMonths: 24,
    galleryMax: 60,
    guestSubmissionsEnabled: true,
    digitalEnvelope: true,
    backgroundMusic: true,
    guestNameOnCover: true,
    backgroundVideo: true,
  },
} as const;
export type PersonalPackageCode = keyof typeof PERSONAL_PACKAGES;

export const VENDOR_PLANS = {
  bronze: {
    code: "bronze",
    name: "Bronze",
    monthlyQuota: 15,
    priceIdr: 449_000,
    activeMonths: 12,
    galleryMax: 50,
  },
  silver: {
    code: "silver",
    name: "Silver",
    monthlyQuota: 30,
    priceIdr: 799_000,
    activeMonths: 12,
    galleryMax: 50,
  },
  gold: {
    code: "gold",
    name: "Gold",
    monthlyQuota: 50,
    priceIdr: 1_199_000,
    activeMonths: 12,
    galleryMax: 50,
  },
} as const;
export type VendorPlanCode = keyof typeof VENDOR_PLANS;

export const VENDOR_TOP_UP_PRICE_IDR = 39_000;
export const REFERRAL_COMMISSION_RATE = 0.2;

export const TRIAL = {
  invitationLimit: 1,
  activeDays: 7,
  galleryMax: 10,
  guestSubmissionsEnabled: false,
  digitalEnvelope: true,
  backgroundMusic: false,
  guestNameOnCover: false,
  backgroundVideo: false,
} as const;

export function isAccountRole(value: unknown): value is AccountRole {
  return value === "super_admin" || value === "member";
}

export function isVendorPlanCode(value: unknown): value is VendorPlanCode {
  return value === "bronze" || value === "silver" || value === "gold";
}

export function vendorMonthlyQuota(
  planCode: unknown,
  quotaOverride?: number | null
): number | null {
  if (typeof quotaOverride === "number" && quotaOverride >= 0) {
    return quotaOverride;
  }
  return isVendorPlanCode(planCode) ? VENDOR_PLANS[planCode].monthlyQuota : null;
}
