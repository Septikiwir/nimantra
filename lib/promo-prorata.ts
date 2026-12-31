import {
  PERSONAL_PACKAGES,
  VENDOR_PLANS,
  isPersonalPackageCode,
  isVendorPlanCode,
  type PersonalPackageCode,
  type VendorPlanCode,
} from "./plans.ts";

/**
 * Aturan murni Batch 4 Tahap 7: kupon promo + prorata upgrade.
 *
 * Semua uang integer IDR. Pembulatan selalu ke bawah (floor) untuk nilai
 * sisa prorata dan diskon persen, sehingga total tidak pernah negatif
 * dan tidak ada pecahan rupiah. Urutan hitung yang sama di UI, quote
 * server, dan RPC database:
 *
 *   subtotal (harga snapshot server)
 *   - kredit prorata (nilai sisa paket/lot lama, dibatasi subtotal)
 *   = sisa bayar
 *   - diskon kupon (persen/fixed atas sisa bayar, dibatasi sisa bayar)
 *   = total bayar (>= 0)
 *
 * Kupon tidak bisa ditumpuk (satu kode per order), tidak berlaku bila
 * sisa bayar sudah Rp0 (prorata menutup penuh / order Rp0 / pemberian
 * manual admin tidak melewati checkout sama sekali).
 */

export const PROMO_SCOPES = ["all", "personal", "vendor"] as const;
export type PromoScope = (typeof PROMO_SCOPES)[number];
export const PROMO_TYPES = ["percent", "fixed"] as const;
export type PromoType = (typeof PROMO_TYPES)[number];

export const PERSONAL_PRODUCT_CODES = Object.keys(
  PERSONAL_PACKAGES
) as PersonalPackageCode[];
export const VENDOR_PRODUCT_CODES = Object.keys(
  VENDOR_PLANS
) as VendorPlanCode[];

/** Kode kupon dinormalisasi: trim + huruf besar, 3-32 karakter aman. */
const COUPON_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/;

export function normalizeCouponCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return COUPON_CODE_PATTERN.test(code) ? code : null;
}

export type CouponDefinition = {
  code: string;
  discountType: PromoType;
  /** Persen 1-100 untuk type percent, nominal IDR untuk type fixed. */
  discountValue: number;
  scope: PromoScope;
  /** Kosong = semua produk dalam scope. */
  productCodes: string[];
  minSpendIdr: number;
  maxDiscountIdr: number | null;
  startsAt: string | null;
  endsAt: string | null;
  totalQuota: number | null;
  perAccountQuota: number | null;
  isActive: boolean;
  internalNote: string | null;
};

function optionalPositiveInt(
  value: unknown,
  label: string,
  max: number
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === null || value === undefined || value === "") {
    return { ok: true, value: null };
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value <= 0 ||
    value > max
  ) {
    return { ok: false, error: `${label} harus bilangan bulat 1-${max}` };
  }
  return { ok: true, value };
}

function optionalIsoDate(
  value: unknown,
  label: string
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === null || value === undefined || value === "") {
    return { ok: true, value: null };
  }
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    return { ok: false, error: `${label} tidak valid` };
  }
  return { ok: true, value: new Date(value).toISOString() };
}

/**
 * Validasi definisi kupon dari admin utama. Browser tidak dipercaya:
 * route admin dan constraint SQL memeriksa hal yang sama.
 */
export function validateCouponInput(
  body: unknown
): { ok: true; value: CouponDefinition } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Data kupon tidak valid" };
  }
  const input = body as Record<string, unknown>;
  const code = normalizeCouponCode(input.code);
  if (!code) {
    return {
      ok: false,
      error: "Kode kupon 3-32 karakter huruf/angka/strip/underscore",
    };
  }
  const discountType =
    input.discountType === "percent" || input.discountType === "fixed"
      ? input.discountType
      : null;
  if (!discountType) return { ok: false, error: "Tipe diskon tidak valid" };
  const discountValue = input.discountValue;
  if (
    typeof discountValue !== "number" ||
    !Number.isInteger(discountValue) ||
    discountValue <= 0 ||
    (discountType === "percent" && discountValue > 100) ||
    (discountType === "fixed" && discountValue > 100_000_000)
  ) {
    return {
      ok: false,
      error:
        discountType === "percent"
          ? "Diskon persen harus 1-100"
          : "Diskon nominal harus bilangan bulat positif",
    };
  }
  const scope = (PROMO_SCOPES as readonly string[]).includes(
    String(input.scope)
  )
    ? (input.scope as PromoScope)
    : null;
  if (!scope) return { ok: false, error: "Scope kupon tidak valid" };

  const rawCodes = Array.isArray(input.productCodes) ? input.productCodes : [];
  const productCodes: string[] = [];
  for (const raw of rawCodes) {
    const productCode = typeof raw === "string" ? raw.trim() : "";
    const validForScope =
      scope === "personal"
        ? isPersonalPackageCode(productCode)
        : scope === "vendor"
          ? isVendorPlanCode(productCode)
          : isPersonalPackageCode(productCode) || isVendorPlanCode(productCode);
    if (!validForScope) {
      return {
        ok: false,
        error: `Kode produk ${productCode || "(kosong)"} tidak cocok dengan scope kupon`,
      };
    }
    if (!productCodes.includes(productCode)) productCodes.push(productCode);
  }

  const minSpend = optionalPositiveInt(input.minSpendIdr, "Minimum belanja", 100_000_000);
  if (!minSpend.ok) return minSpend;
  const maxDiscount = optionalPositiveInt(
    input.maxDiscountIdr,
    "Maksimum diskon",
    100_000_000
  );
  if (!maxDiscount.ok) return maxDiscount;
  const totalQuota = optionalPositiveInt(input.totalQuota, "Kuota total", 1_000_000);
  if (!totalQuota.ok) return totalQuota;
  const perAccountQuota = optionalPositiveInt(
    input.perAccountQuota,
    "Kuota per akun",
    1_000_000
  );
  if (!perAccountQuota.ok) return perAccountQuota;
  if (
    totalQuota.value !== null &&
    perAccountQuota.value !== null &&
    perAccountQuota.value > totalQuota.value
  ) {
    return { ok: false, error: "Kuota per akun tidak boleh melebihi kuota total" };
  }
  const startsAt = optionalIsoDate(input.startsAt, "Tanggal mulai");
  if (!startsAt.ok) return startsAt;
  const endsAt = optionalIsoDate(input.endsAt, "Tanggal berakhir");
  if (!endsAt.ok) return endsAt;
  if (
    startsAt.value &&
    endsAt.value &&
    Date.parse(endsAt.value) <= Date.parse(startsAt.value)
  ) {
    return { ok: false, error: "Tanggal berakhir harus setelah tanggal mulai" };
  }
  const internalNote =
    typeof input.internalNote === "string"
      ? input.internalNote.trim().slice(0, 500) || null
      : null;
  return {
    ok: true,
    value: {
      code,
      discountType,
      discountValue,
      scope,
      productCodes,
      minSpendIdr: minSpend.value ?? 0,
      maxDiscountIdr: maxDiscount.value,
      startsAt: startsAt.value,
      endsAt: endsAt.value,
      totalQuota: totalQuota.value,
      perAccountQuota: perAccountQuota.value,
      isActive: input.isActive !== false,
      internalNote,
    },
  };
}

/** Pesan generik anti-enumerasi untuk kupon yang tidak bisa dipakai. */
export const COUPON_GENERIC_ERROR =
  "Kode promo tidak dapat digunakan untuk order ini.";

export type CouponCheck =
  | { ok: true; discountIdr: number }
  | { ok: false; code: string; error: string };

/**
 * Periksa kupon terhadap konteks checkout dan hitung diskonnya.
 * Keberadaan/status/masa berlaku/scope/produk sengaja memakai pesan
 * generik yang sama agar kode tidak bisa dienumerasi; hanya batas yang
 * memang perlu diketahui pembeli (minimum belanja, kuota habis, batas
 * per akun, sisa bayar Rp0) yang spesifik.
 */
export function checkCoupon(input: {
  coupon: CouponDefinition | null;
  productType: "personal_package" | "vendor_credit";
  productCode: string;
  /** Sisa bayar setelah prorata, sebelum diskon. */
  payableIdr: number;
  totalUsed: number;
  accountUsed: number;
  now?: Date;
}): CouponCheck {
  const now = input.now ?? new Date();
  const coupon = input.coupon;
  if (
    !coupon ||
    !coupon.isActive ||
    (coupon.startsAt && Date.parse(coupon.startsAt) > now.getTime()) ||
    (coupon.endsAt && Date.parse(coupon.endsAt) <= now.getTime())
  ) {
    return { ok: false, code: "COUPON_UNUSABLE", error: COUPON_GENERIC_ERROR };
  }
  const scopeMatches =
    coupon.scope === "all" ||
    (coupon.scope === "personal" && input.productType === "personal_package") ||
    (coupon.scope === "vendor" && input.productType === "vendor_credit");
  if (
    !scopeMatches ||
    (coupon.productCodes.length > 0 &&
      !coupon.productCodes.includes(input.productCode))
  ) {
    return { ok: false, code: "COUPON_UNUSABLE", error: COUPON_GENERIC_ERROR };
  }
  if (input.payableIdr <= 0) {
    return {
      ok: false,
      code: "COUPON_ZERO_PAYABLE",
      error:
        "Sisa bayar sudah Rp0 karena nilai prorata menutup harga paket, jadi kode promo tidak diperlukan.",
    };
  }
  if (input.payableIdr < coupon.minSpendIdr) {
    return {
      ok: false,
      code: "COUPON_MIN_SPEND",
      error: `Kode promo berlaku untuk sisa bayar minimal Rp ${coupon.minSpendIdr.toLocaleString("id-ID")}.`,
    };
  }
  if (coupon.totalQuota !== null && input.totalUsed >= coupon.totalQuota) {
    return {
      ok: false,
      code: "COUPON_QUOTA_EXHAUSTED",
      error: "Kuota kode promo ini sudah habis.",
    };
  }
  if (
    coupon.perAccountQuota !== null &&
    input.accountUsed >= coupon.perAccountQuota
  ) {
    return {
      ok: false,
      code: "COUPON_ACCOUNT_LIMIT",
      error: "Kode promo ini sudah mencapai batas pemakaian untuk akunmu.",
    };
  }
  return { ok: true, discountIdr: couponDiscountIdr(coupon, input.payableIdr) };
}

export function couponDiscountIdr(
  coupon: Pick<CouponDefinition, "discountType" | "discountValue" | "maxDiscountIdr">,
  payableIdr: number
): number {
  if (payableIdr <= 0) return 0;
  let discount =
    coupon.discountType === "percent"
      ? Math.floor((payableIdr * coupon.discountValue) / 100)
      : coupon.discountValue;
  if (coupon.maxDiscountIdr !== null) {
    discount = Math.min(discount, coupon.maxDiscountIdr);
  }
  return Math.max(0, Math.min(discount, payableIdr));
}

// ---------------------------------------------------------------------
// Prorata paket pribadi
// ---------------------------------------------------------------------

export type PersonalProrata = {
  previousPackageCode: PersonalPackageCode;
  /** Basis nilai paket lama: subtotal snapshot dikurangi diskon kupon saat itu. */
  basisIdr: number;
  startedAt: string;
  expiresAt: string;
  totalDays: number;
  remainingDays: number;
  /** Nilai sisa sebelum dibatasi harga paket baru. */
  remainingValueIdr: number;
  /** Kredit prorata yang benar-benar mengurangi harga baru. */
  creditIdr: number;
  /** Kelebihan nilai sisa di atas harga baru (tidak dikembalikan tunai). */
  forfeitedIdr: number;
};

/**
 * Nilai sisa paket lama = sisa masa aktif / total masa aktif x basis
 * harga snapshot paket lama, dibulatkan ke bawah, dibatasi harga paket
 * baru. Paket yang sudah kedaluwarsa bernilai 0. Upgrade dari trial
 * tidak memakai fungsi ini (harga penuh, kupon tetap boleh).
 */
export function personalProrata(input: {
  previousPackageCode: PersonalPackageCode;
  basisIdr: number;
  startedAt: Date;
  expiresAt: Date;
  newPriceIdr: number;
  now?: Date;
}): PersonalProrata {
  const now = input.now ?? new Date();
  const totalMs = Math.max(0, input.expiresAt.getTime() - input.startedAt.getTime());
  const remainingMs = Math.max(
    0,
    Math.min(totalMs, input.expiresAt.getTime() - now.getTime())
  );
  const remainingValueIdr =
    totalMs > 0
      ? Math.floor((Math.max(0, input.basisIdr) * remainingMs) / totalMs)
      : 0;
  const creditIdr = Math.min(remainingValueIdr, Math.max(0, input.newPriceIdr));
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    previousPackageCode: input.previousPackageCode,
    basisIdr: Math.max(0, input.basisIdr),
    startedAt: input.startedAt.toISOString(),
    expiresAt: input.expiresAt.toISOString(),
    totalDays: Math.round((totalMs / dayMs) * 10) / 10,
    remainingDays: Math.round((remainingMs / dayMs) * 10) / 10,
    remainingValueIdr,
    creditIdr,
    forfeitedIdr: remainingValueIdr - creditIdr,
  };
}

// ---------------------------------------------------------------------
// Prorata / konversi kredit vendor
// ---------------------------------------------------------------------

export const VENDOR_PLAN_RANK: Record<VendorPlanCode, number> = {
  starter: 1,
  bronze: 2,
  silver: 3,
  gold: 4,
};

export type VendorLotForProrata = {
  id: string;
  planCode: string;
  source: string;
  creditsTotal: number;
  creditsRemaining: number;
  /** Basis nilai lot (subtotal snapshot - diskon kupon saat pembelian). */
  priceIdr: number;
  /** null = kredit berlaku selamanya. */
  expiresAt: string | null;
  createdAt: string;
};

export type VendorConversionLot = {
  lotId: string;
  planCode: string;
  creditsConverted: number;
  creditsTotal: number;
  basisIdr: number;
  valueIdr: number;
  expiresAt: string | null;
};

export type VendorProrata = {
  /** Plan terbesar dari lot order aktif; null bila tidak ada. */
  currentPlanCode: VendorPlanCode | null;
  lots: VendorConversionLot[];
  creditsConverted: number;
  remainingValueIdr: number;
  creditIdr: number;
  forfeitedIdr: number;
};

/**
 * Lot yang ikut konversi: lot hasil order berbayar (bukan pemberian /
 * penyesuaian manual admin) yang belum kedaluwarsa dan masih punya
 * saldo (lot selamanya expiresAt null ikut). Nilai per lot = basis harga lot x sisa kredit / total kredit
 * lot, floor per lot (FIFO hanya urutan tampil; semua lot aktif ikut
 * dikonversi agar tidak ada double-count).
 */
export function vendorProrata(input: {
  lots: VendorLotForProrata[];
  newPriceIdr: number;
  now?: Date;
}): VendorProrata {
  const now = input.now ?? new Date();
  const eligible = input.lots
    .filter(
      (lot) =>
        lot.source === "order" &&
        lot.creditsRemaining > 0 &&
        lot.creditsTotal > 0 &&
        (!lot.expiresAt || Date.parse(lot.expiresAt) > now.getTime())
    )
    .sort(
      (a, b) =>
        (a.expiresAt ? Date.parse(a.expiresAt) : Number.POSITIVE_INFINITY) -
          (b.expiresAt ? Date.parse(b.expiresAt) : Number.POSITIVE_INFINITY) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );
  let currentPlanCode: VendorPlanCode | null = null;
  for (const lot of eligible) {
    if (
      isVendorPlanCode(lot.planCode) &&
      (currentPlanCode === null ||
        VENDOR_PLAN_RANK[lot.planCode] > VENDOR_PLAN_RANK[currentPlanCode])
    ) {
      currentPlanCode = lot.planCode;
    }
  }
  const lots: VendorConversionLot[] = eligible.map((lot) => ({
    lotId: lot.id,
    planCode: lot.planCode,
    creditsConverted: lot.creditsRemaining,
    creditsTotal: lot.creditsTotal,
    basisIdr: Math.max(0, lot.priceIdr),
    valueIdr: Math.floor(
      (Math.max(0, lot.priceIdr) * lot.creditsRemaining) / lot.creditsTotal
    ),
    expiresAt: lot.expiresAt,
  }));
  const remainingValueIdr = lots.reduce((sum, lot) => sum + lot.valueIdr, 0);
  const creditIdr = Math.min(remainingValueIdr, Math.max(0, input.newPriceIdr));
  return {
    currentPlanCode,
    lots,
    creditsConverted: lots.reduce((sum, lot) => sum + lot.creditsConverted, 0),
    remainingValueIdr,
    creditIdr,
    forfeitedIdr: remainingValueIdr - creditIdr,
  };
}

/**
 * Konversi hanya untuk upgrade ke bundle yang lebih besar dari plan
 * lot aktif terbesar. Plan sama/lebih kecil = top-up biasa tanpa
 * konversi. Mode topup eksplisit dari pembeli juga tanpa konversi.
 */
export function isVendorUpgradeConversion(input: {
  targetPlanCode: VendorPlanCode;
  currentPlanCode: VendorPlanCode | null;
  mode: "upgrade" | "topup";
}): boolean {
  if (input.mode !== "upgrade" || !input.currentPlanCode) return false;
  return (
    VENDOR_PLAN_RANK[input.targetPlanCode] >
    VENDOR_PLAN_RANK[input.currentPlanCode]
  );
}

// ---------------------------------------------------------------------
// Quote checkout
// ---------------------------------------------------------------------

export const QUOTE_TTL_SECONDS = 15 * 60;

export type CheckoutBreakdown = {
  productType: "personal_package" | "vendor_credit";
  productCode: string;
  subtotalIdr: number;
  prorataCreditIdr: number;
  payableBeforeDiscountIdr: number;
  discountIdr: number;
  totalIdr: number;
  couponCode: string | null;
  personalProrata: PersonalProrata | null;
  vendorProrata: VendorProrata | null;
  vendorConversion: boolean;
  quoteExpiresAt: string;
};

export function buildBreakdown(input: {
  productType: "personal_package" | "vendor_credit";
  productCode: string;
  subtotalIdr: number;
  prorataCreditIdr: number;
  discountIdr: number;
  couponCode: string | null;
  personalProrata?: PersonalProrata | null;
  vendorProrata?: VendorProrata | null;
  vendorConversion?: boolean;
  now?: Date;
}): CheckoutBreakdown {
  const now = input.now ?? new Date();
  const subtotalIdr = Math.max(0, Math.floor(input.subtotalIdr));
  const prorataCreditIdr = Math.max(
    0,
    Math.min(Math.floor(input.prorataCreditIdr), subtotalIdr)
  );
  const payableBeforeDiscountIdr = subtotalIdr - prorataCreditIdr;
  const discountIdr = Math.max(
    0,
    Math.min(Math.floor(input.discountIdr), payableBeforeDiscountIdr)
  );
  return {
    productType: input.productType,
    productCode: input.productCode,
    subtotalIdr,
    prorataCreditIdr,
    payableBeforeDiscountIdr,
    discountIdr,
    totalIdr: payableBeforeDiscountIdr - discountIdr,
    couponCode: input.couponCode,
    personalProrata: input.personalProrata ?? null,
    vendorProrata: input.vendorProrata ?? null,
    vendorConversion: Boolean(input.vendorConversion),
    quoteExpiresAt: new Date(
      now.getTime() + QUOTE_TTL_SECONDS * 1000
    ).toISOString(),
  };
}

/** Invarian breakdown yang juga dijaga constraint SQL pada orders. */
export function breakdownIsConsistent(b: {
  subtotalIdr: number;
  prorataCreditIdr: number;
  discountIdr: number;
  totalIdr: number;
}): boolean {
  return (
    [b.subtotalIdr, b.prorataCreditIdr, b.discountIdr, b.totalIdr].every(
      (value) => Number.isInteger(value) && value >= 0
    ) &&
    b.prorataCreditIdr <= b.subtotalIdr &&
    b.discountIdr <= b.subtotalIdr - b.prorataCreditIdr &&
    b.totalIdr === b.subtotalIdr - b.prorataCreditIdr - b.discountIdr
  );
}

/**
 * Input checkout tambahan Batch 4 yang diterima dari browser. Nominal
 * tidak pernah diterima sebagai kebenaran: expectedTotalIdr hanya
 * penjaga quote basi (server menolak bila hitung ulangnya berbeda).
 */
export function validateCheckoutExtras(body: unknown):
  | {
      ok: true;
      couponCode: string | null;
      expectedTotalIdr: number | null;
      vendorMode: "upgrade" | "topup";
    }
  | { ok: false; error: string } {
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  let couponCode: string | null = null;
  if (input.couponCode !== null && input.couponCode !== undefined && input.couponCode !== "") {
    couponCode = normalizeCouponCode(input.couponCode);
    if (!couponCode) {
      // Format salah memakai pesan generik yang sama (anti-enumerasi).
      return { ok: false, error: COUPON_GENERIC_ERROR };
    }
  }
  let expectedTotalIdr: number | null = null;
  if (input.expectedTotalIdr !== null && input.expectedTotalIdr !== undefined) {
    if (
      typeof input.expectedTotalIdr !== "number" ||
      !Number.isInteger(input.expectedTotalIdr) ||
      input.expectedTotalIdr < 0
    ) {
      return { ok: false, error: "Total quote tidak valid" };
    }
    expectedTotalIdr = input.expectedTotalIdr;
  }
  const vendorMode = input.vendorMode === "topup" ? "topup" : "upgrade";
  return { ok: true, couponCode, expectedTotalIdr, vendorMode };
}
