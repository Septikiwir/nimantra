import { VENDOR_PLANS, isVendorPlanCode, type VendorPlanCode } from "./plans.ts";
import { validateCheckoutExtras } from "./promo-prorata.ts";

/**
 * Aturan kredit vendor Tahap 4 sebagai fungsi murni: validasi order,
 * ringkasan saldo dari lot, dan pemetaan kode error RPC ke HTTP.
 * Penegakan sebenarnya (atomik, anti-balapan) ada di fungsi database
 * supabase/vendor_credits.sql; file ini menjaga route tetap jujur dan
 * bisa dites tanpa database.
 */

export type CreditLot = {
  id: string;
  plan_code: string;
  source: string;
  credits_total: number;
  credits_remaining: number;
  price_idr: number;
  /** null = berlaku selamanya (keputusan 2027-01-01). */
  expires_at: string | null;
  created_at: string;
};

export type CreditSummary = {
  /** Kredit yang bisa dipakai sekarang (lot belum kedaluwarsa). */
  available: number;
  /** Kredit di lot kedaluwarsa yang tidak bisa dipakai lagi. */
  expired: number;
  /** Kedaluwarsa lot terdekat yang masih punya saldo, untuk peringatan. */
  nextExpiryAt: string | null;
  nextExpiryCredits: number;
  lots: CreditLot[];
};

export function summarizeCredits(
  lots: CreditLot[],
  now: Date = new Date()
): CreditSummary {
  // FIFO: lot bertanggal (data lama sebelum SQL selamanya) lebih dulu,
  // lot selamanya (expires_at null) terakhir, urut waktu dibuat.
  const expiryTime = (lot: CreditLot) =>
    lot.expires_at ? Date.parse(lot.expires_at) : Number.POSITIVE_INFINITY;
  const sorted = [...lots].sort(
    (a, b) =>
      expiryTime(a) - expiryTime(b) ||
      Date.parse(a.created_at) - Date.parse(b.created_at)
  );
  let available = 0;
  let expired = 0;
  let nextExpiryAt: string | null = null;
  let nextExpiryCredits = 0;
  for (const lot of sorted) {
    const remaining = Math.max(0, lot.credits_remaining || 0);
    if (!lot.expires_at || Date.parse(lot.expires_at) > now.getTime()) {
      available += remaining;
      if (remaining > 0 && lot.expires_at && nextExpiryAt === null) {
        nextExpiryAt = lot.expires_at;
        nextExpiryCredits = remaining;
      }
    } else {
      expired += remaining;
    }
  }
  return { available, expired, nextExpiryAt, nextExpiryCredits, lots: sorted };
}

const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$/;

export function isIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && IDEMPOTENCY_PATTERN.test(value);
}

export type OrderInput = {
  planCode: VendorPlanCode;
  paymentMethod: "manual_transfer" | "qris_manual" | "xendit";
  paymentReference: string | null;
  invitationId: string | null;
  idempotencyKey: string;
  couponCode: string | null;
  expectedTotalIdr: number | null;
  vendorMode: "upgrade" | "topup";
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

/**
 * Validasi checkout kredit. Harga dan jumlah kredit TIDAK pernah
 * diterima dari browser; route mengambil snapshot dari VENDOR_PLANS.
 */
export function validateOrderInput(
  body: unknown
): { ok: true; value: OrderInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Data order tidak valid" };
  }
  const input = body as Record<string, unknown>;
  if (!isVendorPlanCode(input.planCode)) {
    return { ok: false, error: "Pilih paket kredit terlebih dahulu" };
  }
  const paymentMethod =
    input.paymentMethod === "xendit"
      ? "xendit"
      : input.paymentMethod === "qris_manual"
        ? "qris_manual"
        : "manual_transfer";
  const paymentReference =
    typeof input.paymentReference === "string"
      ? input.paymentReference.trim().slice(0, 120) || null
      : null;
  let invitationId: string | null = null;
  if (input.invitationId != null && input.invitationId !== "") {
    if (!isUuid(input.invitationId)) {
      return { ok: false, error: "Undangan target tidak valid" };
    }
    invitationId = input.invitationId;
  }
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return { ok: false, error: "Kunci idempotensi order tidak valid" };
  }
  const extras = validateCheckoutExtras(input);
  if (!extras.ok) return extras;
  return {
    ok: true,
    value: {
      planCode: input.planCode,
      paymentMethod,
      paymentReference,
      invitationId,
      idempotencyKey: input.idempotencyKey,
      couponCode: extras.couponCode,
      expectedTotalIdr: extras.expectedTotalIdr,
      vendorMode: extras.vendorMode,
    },
  };
}

/** Snapshot order dari definisi server. */
export function orderSnapshot(planCode: VendorPlanCode) {
  const plan = VENDOR_PLANS[planCode];
  return { credits: plan.credits, amountIdr: plan.priceIdr };
}

export function validateCreditAdjustment(
  body: unknown
):
  | { ok: true; value: { delta: number; reason: string; idempotencyKey: string } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Data penyesuaian tidak valid" };
  }
  const input = body as Record<string, unknown>;
  const delta = input.delta;
  if (
    typeof delta !== "number" ||
    !Number.isInteger(delta) ||
    delta === 0 ||
    Math.abs(delta) > 1000
  ) {
    return { ok: false, error: "Penyesuaian harus bilangan 1..1000 atau -1..-1000" };
  }
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length < 3 || reason.length > 500) {
    return { ok: false, error: "Alasan penyesuaian wajib diisi (3-500 karakter)" };
  }
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return { ok: false, error: "Kunci idempotensi tidak valid" };
  }
  return { ok: true, value: { delta, reason, idempotencyKey: input.idempotencyKey } };
}

export function validateReason(
  body: unknown,
  required = false
): { ok: true; reason: string } | { ok: false; error: string } {
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (required && reason.length < 3) {
    return { ok: false, error: "Alasan wajib diisi" };
  }
  if (reason.length > 500) return { ok: false, error: "Alasan terlalu panjang" };
  return { ok: true, reason };
}

/** Kode error RPC (prefix sebelum ':') ke status HTTP + pesan aman. */
const RPC_ERRORS: Record<string, { status: number; error: string }> = {
  INSUFFICIENT_CREDIT: {
    status: 402,
    error: "Kredit undangan habis. Beli kredit untuk melanjutkan.",
  },
  SLUG_TAKEN: { status: 409, error: "Slug sudah dipakai. Pilih slug lain." },
  GALLERY_LIMIT: { status: 400, error: "Galeri melebihi batas paket." },
  VIDEO_NOT_ALLOWED: {
    status: 403,
    error: "Video hanya tersedia di Paket Premium.",
  },
  NOT_PERSONAL: { status: 403, error: "Hanya akun pribadi yang memakai paket pribadi" },
  NO_PERSONAL_ENTITLEMENT: {
    status: 402,
    error: "Belum ada paket lunas yang bisa dipakai. Beli paket untuk melanjutkan.",
  },
  TARGET_CHANGED: {
    status: 409,
    error: "Undangan target sudah berubah atau tidak bisa naik ke paket ini.",
  },
  ORDER_EXPIRED: {
    status: 409,
    error: "Order kedaluwarsa. Minta pembeli membuat order baru.",
  },
  ORDER_NOT_FOUND: { status: 404, error: "Order tidak ditemukan" },
  ORDER_NOT_PENDING: {
    status: 409,
    error: "Order ini sudah diputuskan. Buat order baru untuk membayar.",
  },
  ORDER_NOT_MANUAL: {
    status: 409,
    error: "Order ini bukan pembayaran manual.",
  },
  ACCOUNT_NOT_FOUND: { status: 404, error: "Akun tidak ditemukan" },
  ACCOUNT_SUSPENDED: { status: 403, error: "Akun dinonaktifkan" },
  ACCOUNT_NOT_ACTIVE: {
    status: 403,
    error: "Akun belum aktif. Selesaikan onboarding atau pembayaran terlebih dahulu.",
  },
  NOT_VENDOR: { status: 403, error: "Hanya akun vendor yang memakai kredit" },
  INVITATION_NOT_FOUND: { status: 404, error: "Undangan tidak ditemukan" },
  NOT_TRIAL: {
    status: 409,
    error: "Hanya undangan trial yang bisa di-upgrade dengan kredit",
  },
  REASON_REQUIRED: { status: 400, error: "Alasan wajib diisi" },
  INVALID_DELTA: { status: 400, error: "Penyesuaian kredit tidak valid" },
  INVALID_PLAN: { status: 400, error: "Plan tidak valid" },
  SELF_ACTION: { status: 403, error: "Tidak bisa mengubah akun sendiri seperti itu" },
  LAST_SUPER_ADMIN: {
    status: 409,
    error: "Admin utama terakhir tidak bisa diturunkan atau dinonaktifkan",
  },
  INVALID_ROLE: { status: 400, error: "Role tidak valid" },
  INVALID_KIND: { status: 400, error: "Jenis akun tidak valid" },
  INVALID_STATUS: { status: 400, error: "Status tidak valid" },
  INVALID_ACTION: { status: 400, error: "Aksi tidak valid" },
  INVALID_DAYS: { status: 400, error: "Jumlah hari tidak valid" },
  KIND_CHANGE_BLOCKED: {
    status: 409,
    error: "Jenis akun tidak bisa diubah selama kredit atau hak paket masih hidup",
  },
  TRIAL_NOT_FOUND: {
    status: 409,
    error: "Belum ada undangan trial yang bisa diperpanjang",
  },
  TRIAL_UPGRADED: {
    status: 409,
    error: "Akun sudah berbayar, trial tidak bisa diubah lagi",
  },
  TRIAL_TARGET_UNAVAILABLE: {
    status: 409,
    error: "Undangan trial hanya bisa dialihkan ke member yang trialnya masih tersedia",
  },
  NOT_MEMBER: { status: 403, error: "Hanya akun member yang memakai trial" },
  IDEMPOTENCY_CONFLICT: {
    status: 409,
    error: "Kunci idempotensi sudah dipakai untuk tindakan berbeda",
  },
  INVITATION_EXPIRED: {
    status: 409,
    error: "Undangan sudah kedaluwarsa. Perpanjang masa aktifnya terlebih dahulu.",
  },
  TRANSFER_KIND_MISMATCH: {
    status: 409,
    error: "Jenis akun tujuan tidak cocok dengan entitlement undangan ini",
  },
  COUPON_UNUSABLE: {
    status: 400,
    error: "Kode promo tidak dapat digunakan untuk order ini.",
  },
  COUPON_MIN_SPEND: { status: 400, error: "Sisa bayar belum mencapai minimum kode promo." },
  COUPON_QUOTA_EXHAUSTED: { status: 409, error: "Kuota kode promo ini sudah habis." },
  COUPON_ACCOUNT_LIMIT: {
    status: 409,
    error: "Kode promo ini sudah mencapai batas pemakaian untuk akunmu.",
  },
  COUPON_ZERO_PAYABLE: {
    status: 400,
    error: "Sisa bayar sudah Rp0, kode promo tidak diperlukan.",
  },
  QUOTE_STALE: {
    status: 409,
    error:
      "Harga, nilai prorata, atau saldo kredit berubah sejak quote dibuat. Muat ulang rincian lalu coba lagi.",
  },
  PRICE_MISMATCH: { status: 400, error: "Nominal order tidak cocok dengan harga server." },
  PENDING_CONVERSION_EXISTS: {
    status: 409,
    error:
      "Sudah ada order upgrade kredit menunggu pembayaran. Selesaikan atau batalkan dulu agar kredit lama tidak terkonversi dua kali.",
  },
  TOO_MANY_PENDING_ORDERS: {
    status: 429,
    error: "Terlalu banyak order menunggu pembayaran. Selesaikan atau batalkan order sebelumnya.",
  },
  TARGET_PENDING_EXISTS: {
    status: 409,
    error: "Sudah ada order menunggu pembayaran untuk undangan ini. Selesaikan atau batalkan dulu.",
  },
  COUPON_CODE_TAKEN: { status: 409, error: "Kode kupon sudah dipakai kupon lain." },
  NOT_SUPER_ADMIN: { status: 403, error: "Khusus admin utama" },
  NOT_PROMO_ADMIN: {
    status: 403,
    error: "Khusus admin utama atau admin website aktif",
  },
  INVALID_COUPON: { status: 400, error: "Definisi kupon tidak valid" },
  COUPON_NOT_FOUND: { status: 404, error: "Kupon tidak ditemukan" },
  NO_EXPIRY: {
    status: 409,
    error: "Undangan ini tidak punya masa kedaluwarsa",
  },
};

export function mapRpcError(error: { code?: string; message?: string } | null): {
  status: number;
  error: string;
} {
  const message = error?.message || "";
  const code = message.split(":")[0]?.trim() || "";
  if (RPC_ERRORS[code]) return RPC_ERRORS[code];
  if (
    error?.code === "42P01" ||
    error?.code === "PGRST202" ||
    error?.code === "42883" ||
    /vendor_credit|orders|account_audit_log|personal|invitation_share|admin_|lead_submissions|promo_|create_checkout_order|subtotal_idr|prorata|coupon/.test(message) &&
      /(does not exist|schema cache|function|relation)/i.test(message)
  ) {
    return {
      status: 503,
      error:
        "Fitur pembayaran belum diaktifkan. Jalankan SQL tahap terkait di Supabase SQL Editor.",
    };
  }
  return { status: 500, error: "Terjadi kesalahan. Coba lagi." };
}

export function isMissingCreditSchema(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) return false;
  return mapRpcError(error).status === 503;
}
