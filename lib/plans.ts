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

export const ACCOUNT_ROLES = [
  "super_admin",
  "operator",
  "website_admin",
  "member",
] as const;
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
    galleryMax: 50,
    guestSubmissionsEnabled: true,
    digitalEnvelope: true,
    backgroundMusic: true,
    guestNameOnCover: true,
    backgroundVideo: true,
  },
} as const;
export type PersonalPackageCode = keyof typeof PERSONAL_PACKAGES;

/**
 * Kredit vendor prabayar: kredit berlaku selamanya dan tidak hangus
 * bulanan (lot FIFO di database, expires_at null = selamanya selama
 * Ulemika beroperasi), undangan klien aktif selamanya di semua level,
 * galeri 50 foto. Keputusan pemilik 2027-01-01.
 */
export const VENDOR_PLANS = {
  starter: {
    code: "starter",
    name: "Starter",
    credits: 5,
    priceIdr: 199_000,
    creditValidityMonths: null,
    invitationActiveMonths: null,
    galleryMax: 50,
  },
  bronze: {
    code: "bronze",
    name: "Bronze",
    credits: 15,
    priceIdr: 449_000,
    creditValidityMonths: null,
    invitationActiveMonths: null,
    galleryMax: 50,
  },
  silver: {
    code: "silver",
    name: "Silver",
    credits: 30,
    priceIdr: 799_000,
    creditValidityMonths: null,
    invitationActiveMonths: null,
    galleryMax: 50,
  },
  gold: {
    code: "gold",
    name: "Gold",
    credits: 50,
    priceIdr: 1_199_000,
    creditValidityMonths: null,
    invitationActiveMonths: null,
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
  return (
    value === "super_admin" ||
    value === "operator" ||
    value === "website_admin" ||
    value === "member"
  );
}

export function isPersonalPackageCode(
  value: unknown
): value is PersonalPackageCode {
  return value === "sederhana" || value === "favorit" || value === "premium";
}

/** Urutan tingkat paket pribadi untuk upgrade antar paket berbayar. */
export const PERSONAL_PACKAGE_RANK: Record<PersonalPackageCode, number> = {
  sederhana: 1,
  favorit: 2,
  premium: 3,
};

export function isVendorPlanCode(value: unknown): value is VendorPlanCode {
  return (
    value === "starter" ||
    value === "bronze" ||
    value === "silver" ||
    value === "gold"
  );
}
