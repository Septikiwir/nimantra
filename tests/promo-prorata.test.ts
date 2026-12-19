import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildBreakdown,
  breakdownIsConsistent,
  checkCoupon,
  couponDiscountIdr,
  isVendorUpgradeConversion,
  normalizeCouponCode,
  personalProrata,
  validateCheckoutExtras,
  validateCouponInput,
  vendorProrata,
  type CouponDefinition,
} from "../lib/promo-prorata.ts";
import { validatePersonalOrderInput } from "../lib/personal-package.ts";
import { validateOrderInput } from "../lib/vendor-credit.ts";
import {
  OPERATOR_DENIED,
  operatorCan,
  operatorCanSeePath,
  teamCan,
} from "../lib/workspace-access.ts";

const sql = readFileSync(
  new URL("../supabase/stage7_promo_prorata.sql", import.meta.url),
  "utf8"
);

function coupon(overrides: Partial<CouponDefinition> = {}): CouponDefinition {
  return {
    code: "HEMAT10",
    discountType: "percent",
    discountValue: 10,
    scope: "all",
    productCodes: [],
    minSpendIdr: 0,
    maxDiscountIdr: null,
    startsAt: null,
    endsAt: null,
    totalQuota: null,
    perAccountQuota: null,
    isActive: true,
    internalNote: null,
    ...overrides,
  };
}

test("kode kupon dinormalisasi case-insensitive dan format dijaga", () => {
  assert.equal(normalizeCouponCode("  hemat10 "), "HEMAT10");
  assert.equal(normalizeCouponCode("vendor-2026_x"), "VENDOR-2026_X");
  assert.equal(normalizeCouponCode("ab"), null);
  assert.equal(normalizeCouponCode("kode promo!"), null);
  assert.equal(normalizeCouponCode(123), null);
});

test("validasi definisi kupon admin: persen, scope produk, kuota, masa berlaku", () => {
  const ok = validateCouponInput({
    code: "hemat10",
    discountType: "percent",
    discountValue: 10,
    scope: "personal",
    productCodes: ["favorit", "favorit"],
    minSpendIdr: 100_000,
    maxDiscountIdr: 25_000,
    startsAt: "2026-12-19T00:00:00+07:00",
    endsAt: "2026-12-31T23:59:00+07:00",
    totalQuota: 100,
    perAccountQuota: 1,
    internalNote: "kampanye",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.code, "HEMAT10");
    assert.deepEqual(ok.value.productCodes, ["favorit"]);
  }
  assert.equal(
    validateCouponInput({ code: "X1A", discountType: "percent", discountValue: 101, scope: "all" }).ok,
    false
  );
  assert.equal(
    validateCouponInput({
      code: "X1A", discountType: "fixed", discountValue: 10_000,
      scope: "personal", productCodes: ["gold"],
    }).ok,
    false
  );
  assert.equal(
    validateCouponInput({
      code: "X1A", discountType: "fixed", discountValue: 10_000, scope: "all",
      totalQuota: 5, perAccountQuota: 6,
    }).ok,
    false
  );
  assert.equal(
    validateCouponInput({
      code: "X1A", discountType: "fixed", discountValue: 10_000, scope: "all",
      startsAt: "2026-12-31T00:00:00+07:00", endsAt: "2026-12-19T00:00:00+07:00",
    }).ok,
    false
  );
});

test("diskon persen floor IDR, dibatasi maksimum dan sisa bayar", () => {
  assert.equal(couponDiscountIdr(coupon(), 99_227), 9_922);
  assert.equal(couponDiscountIdr(coupon({ maxDiscountIdr: 5_000 }), 99_227), 5_000);
  assert.equal(
    couponDiscountIdr(coupon({ discountType: "fixed", discountValue: 200_000 }), 99_000),
    99_000
  );
  assert.equal(couponDiscountIdr(coupon(), 0), 0);
});

test("cek kupon: scope/produk/status generik anti-enumerasi, batas spesifik", () => {
  const base = {
    productType: "personal_package" as const,
    productCode: "favorit",
    payableIdr: 149_000,
    totalUsed: 0,
    accountUsed: 0,
  };
  const generic = "Kode promo tidak dapat digunakan untuk order ini.";
  for (const candidate of [
    null,
    coupon({ isActive: false }),
    coupon({ scope: "vendor" }),
    coupon({ productCodes: ["premium"] }),
    coupon({ endsAt: "2020-01-01T00:00:00Z" }),
    coupon({ startsAt: "2999-01-01T00:00:00Z" }),
  ]) {
    const result = checkCoupon({ ...base, coupon: candidate });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, generic);
  }
  const minSpend = checkCoupon({ ...base, coupon: coupon({ minSpendIdr: 200_000 }) });
  assert.equal(minSpend.ok, false);
  if (!minSpend.ok) assert.equal(minSpend.code, "COUPON_MIN_SPEND");
  const quota = checkCoupon({ ...base, coupon: coupon({ totalQuota: 3 }), totalUsed: 3 });
  assert.equal(quota.ok, false);
  if (!quota.ok) assert.equal(quota.code, "COUPON_QUOTA_EXHAUSTED");
  const perAccount = checkCoupon({
    ...base, coupon: coupon({ perAccountQuota: 1 }), accountUsed: 1,
  });
  assert.equal(perAccount.ok, false);
  if (!perAccount.ok) assert.equal(perAccount.code, "COUPON_ACCOUNT_LIMIT");
  const zero = checkCoupon({ ...base, coupon: coupon(), payableIdr: 0 });
  assert.equal(zero.ok, false);
  if (!zero.ok) assert.equal(zero.code, "COUPON_ZERO_PAYABLE");
  const ok = checkCoupon({ ...base, coupon: coupon({ productCodes: ["favorit"] }) });
  assert.deepEqual(ok, { ok: true, discountIdr: 14_900 });
});

test("prorata pribadi contoh tanggal: sisa masa x basis snapshot, floor", () => {
  // Sederhana 6 bulan: 1 Jan-1 Jul 2026 = 181 hari, sisa 91 hari pada 1 Apr.
  const result = personalProrata({
    previousPackageCode: "sederhana",
    basisIdr: 99_000,
    startedAt: new Date("2026-01-01T00:00:00Z"),
    expiresAt: new Date("2026-07-01T00:00:00Z"),
    newPriceIdr: 149_000,
    now: new Date("2026-04-01T00:00:00Z"),
  });
  assert.equal(result.totalDays, 181);
  assert.equal(result.remainingDays, 91);
  assert.equal(result.remainingValueIdr, 49_773);
  assert.equal(result.creditIdr, 49_773);
  assert.equal(149_000 - result.creditIdr, 99_227);

  // Favorit -> Premium di tengah masa: sisa 184/365 hari.
  const premium = personalProrata({
    previousPackageCode: "favorit",
    basisIdr: 149_000,
    startedAt: new Date("2026-01-15T00:00:00Z"),
    expiresAt: new Date("2027-01-15T00:00:00Z"),
    newPriceIdr: 249_000,
    now: new Date("2026-07-15T00:00:00Z"),
  });
  assert.equal(premium.remainingValueIdr, 75_112);
  assert.equal(249_000 - premium.creditIdr, 173_888);
});

test("prorata pribadi: kedaluwarsa nol, nilai sisa dibatasi harga baru", () => {
  const expired = personalProrata({
    previousPackageCode: "sederhana",
    basisIdr: 99_000,
    startedAt: new Date("2025-01-01T00:00:00Z"),
    expiresAt: new Date("2025-07-01T00:00:00Z"),
    newPriceIdr: 149_000,
    now: new Date("2026-01-01T00:00:00Z"),
  });
  assert.equal(expired.creditIdr, 0);
  const capped = personalProrata({
    previousPackageCode: "premium",
    basisIdr: 249_000,
    startedAt: new Date("2026-01-01T00:00:00Z"),
    expiresAt: new Date("2028-01-01T00:00:00Z"),
    newPriceIdr: 149_000,
    now: new Date("2026-01-02T00:00:00Z"),
  });
  assert.equal(capped.creditIdr, 149_000);
  assert.ok(capped.forfeitedIdr > 0);
});

test("prorata vendor: nilai lot belum terpakai, lot manual/kedaluwarsa dikecualikan", () => {
  const result = vendorProrata({
    lots: [
      {
        id: "lot-bronze", planCode: "bronze", source: "order",
        creditsTotal: 15, creditsRemaining: 9, priceIdr: 449_000,
        expiresAt: "2027-06-01T00:00:00Z", createdAt: "2026-06-01T00:00:00Z",
      },
      {
        id: "lot-manual", planCode: "manual", source: "manual_grant",
        creditsTotal: 10, creditsRemaining: 10, priceIdr: 0,
        expiresAt: "2027-06-01T00:00:00Z", createdAt: "2026-06-01T00:00:00Z",
      },
      {
        id: "lot-expired", planCode: "silver", source: "order",
        creditsTotal: 30, creditsRemaining: 30, priceIdr: 799_000,
        expiresAt: "2026-01-01T00:00:00Z", createdAt: "2025-01-01T00:00:00Z",
      },
    ],
    newPriceIdr: 799_000,
    now: new Date("2026-12-19T00:00:00Z"),
  });
  assert.equal(result.currentPlanCode, "bronze");
  assert.equal(result.creditsConverted, 9);
  assert.equal(result.remainingValueIdr, 269_400);
  assert.equal(799_000 - result.creditIdr, 529_600);
  assert.equal(result.lots.length, 1);
});

test("konversi vendor hanya upgrade bundle lebih besar, top-up biasa selain itu", () => {
  assert.equal(isVendorUpgradeConversion({ targetPlanCode: "silver", currentPlanCode: "bronze", mode: "upgrade" }), true);
  assert.equal(isVendorUpgradeConversion({ targetPlanCode: "bronze", currentPlanCode: "bronze", mode: "upgrade" }), false);
  assert.equal(isVendorUpgradeConversion({ targetPlanCode: "starter", currentPlanCode: "gold", mode: "upgrade" }), false);
  assert.equal(isVendorUpgradeConversion({ targetPlanCode: "gold", currentPlanCode: "bronze", mode: "topup" }), false);
  assert.equal(isVendorUpgradeConversion({ targetPlanCode: "gold", currentPlanCode: null, mode: "upgrade" }), false);
});

test("breakdown: subtotal - prorata - kupon = total, tidak pernah negatif", () => {
  const breakdown = buildBreakdown({
    productType: "personal_package",
    productCode: "favorit",
    subtotalIdr: 149_000,
    prorataCreditIdr: 49_773,
    discountIdr: 9_922,
    couponCode: "HEMAT10",
    now: new Date("2026-04-01T00:00:00Z"),
  });
  assert.equal(breakdown.payableBeforeDiscountIdr, 99_227);
  assert.equal(breakdown.totalIdr, 89_305);
  assert.equal(breakdownIsConsistent(breakdown), true);
  const zero = buildBreakdown({
    productType: "vendor_credit",
    productCode: "silver",
    subtotalIdr: 799_000,
    prorataCreditIdr: 900_000,
    discountIdr: 50_000,
    couponCode: null,
  });
  assert.equal(zero.prorataCreditIdr, 799_000);
  assert.equal(zero.discountIdr, 0);
  assert.equal(zero.totalIdr, 0);
  assert.equal(
    breakdownIsConsistent({ subtotalIdr: 100, prorataCreditIdr: 60, discountIdr: 50, totalIdr: 0 }),
    false
  );
});

test("input checkout: kupon dinormalisasi, nominal browser hanya penjaga basi", () => {
  const personal = validatePersonalOrderInput({
    packageCode: "favorit",
    idempotencyKey: "checkout-12345678",
    couponCode: " hemat10 ",
    expectedTotalIdr: 89_305,
    amountIdr: 1,
  });
  assert.equal(personal.ok, true);
  if (personal.ok) {
    assert.equal(personal.value.couponCode, "HEMAT10");
    assert.equal(personal.value.expectedTotalIdr, 89_305);
  }
  const vendor = validateOrderInput({
    planCode: "silver",
    idempotencyKey: "checkout-12345678",
    vendorMode: "topup",
  });
  assert.equal(vendor.ok, true);
  if (vendor.ok) assert.equal(vendor.value.vendorMode, "topup");
  assert.equal(validateCheckoutExtras({ couponCode: "x" }).ok, false);
  assert.equal(validateCheckoutExtras({ expectedTotalIdr: -1 }).ok, false);
  assert.equal(validateCheckoutExtras({ expectedTotalIdr: 1.5 }).ok, false);
});

test("izin: checkout hanya owner, operator tidak promo admin/checkout", () => {
  assert.equal(teamCan("owner", "checkout"), true);
  assert.equal(teamCan("admin", "checkout"), false);
  assert.equal(teamCan("editor", "checkout"), false);
  assert.equal(teamCan("viewer", "checkout"), false);
  assert.equal(operatorCan("promo_admin"), false);
  assert.equal(operatorCan("checkout"), false);
  assert.ok((OPERATOR_DENIED as readonly string[]).includes("promo_admin"));
  assert.equal(operatorCanSeePath("/admin/promo"), false);
});

test("SQL: kupon unik ternormalisasi, tanpa kupon dummy, RLS tertutup", () => {
  assert.match(sql, /create table if not exists public\.promo_coupons/);
  assert.match(sql, /code text not null unique/);
  assert.match(sql, /code = upper\(btrim\(code\)\)/);
  // Satu-satunya insert kupon adalah RPC CRUD admin, bukan seed dummy.
  assert.equal((sql.match(/insert into public\.promo_coupons/g) || []).length, 1);
  assert.doesNotMatch(sql, /'HEMAT|'PROMO10|'DISKON/);
  assert.match(sql, /alter table public\.promo_coupons enable row level security/);
  assert.match(sql, /revoke all on public\.promo_coupons, public\.promo_redemptions/);
  assert.match(sql, /grant all on public\.promo_coupons, public\.promo_redemptions/);
});

test("SQL: reservasi atomik, kuota race, replay tidak menggandakan", () => {
  assert.match(sql, /create or replace function public\.create_checkout_order/);
  assert.match(sql, /select \* into v_coupon from public\.promo_coupons\s+where code = p_coupon_code for update/);
  assert.match(sql, /status in \('reserved', 'consumed', 'refunded'\)/);
  assert.match(sql, /COUPON_QUOTA_EXHAUSTED/);
  assert.match(sql, /COUPON_ACCOUNT_LIMIT/);
  assert.match(sql, /order_id uuid not null unique references public\.orders/);
  assert.match(sql, /idempotent_replay/);
  assert.match(sql, /QUOTE_STALE: total berubah sejak quote dibuat/);
});

test("SQL: breakdown konsisten dan total Rp0 sah, harga server divalidasi", () => {
  assert.match(sql, /orders_breakdown_check/);
  assert.match(sql, /amount_idr = subtotal_idr - prorata_credit_idr - discount_idr/);
  assert.match(sql, /check \(amount_idr >= 0\)/);
  assert.match(sql, /when 'sederhana' then 99000/);
  assert.match(sql, /when 'gold' then 1199000/);
  assert.match(sql, /value_basis_idr/);
});

test("SQL: batal/tolak/kedaluwarsa melepas, lunas mengonsumsi redemption", () => {
  assert.match(sql, /nimantra_release_promo_redemption\(\s+p_order_id, 'order ditolak admin utama'\)/);
  assert.match(sql, /nimantra_release_promo_redemption\(\s+p_order_id, 'order dibatalkan pembeli'\)/);
  assert.match(sql, /nimantra_release_promo_redemption\(\s+v_order\.id, 'invoice Xendit kedaluwarsa'\)/);
  assert.match(sql, /nimantra_consume_promo_redemption/);
  assert.match(sql, /promo_over_quota_late_payment/);
});

test("SQL: konversi vendor anti double-count dan quote basi saat konfirmasi", () => {
  assert.match(sql, /PENDING_CONVERSION_EXISTS/);
  assert.match(sql, /'prorata_conversion'/);
  assert.match(sql, /vendor_prorata_converted/);
  assert.match(sql, /QUOTE_STALE: saldo kredit lama berubah/);
  assert.match(sql, /QUOTE_STALE: paket lama berubah/);
  assert.match(sql, /now\(\) \+ interval '12 months'/);
});

test("SQL: refund penuh redemption tetap kuota, konversi dibalik atau review", () => {
  assert.match(sql, /set status = 'refunded', refunded_at = now\(\)/);
  assert.match(sql, /'prorata_reversal'/);
  assert.match(sql, /vendor_prorata_reversed/);
  assert.match(sql, /vendor_prorata_refund_review/);
  assert.match(sql, /refund_review_required = true/);
  // Refund sebagian tidak melepas redemption/konversi.
  assert.match(sql, /Refund sebagian Xendit dicatat; hak, redemption kupon, dan konversi prorata tidak diubah otomatis/);
});

test("SQL: webhook nominal persis total akhir dan quote basi perlu admin", () => {
  assert.match(sql, /is distinct from v_order\.amount_idr/);
  assert.match(sql, /quote_stale_needs_admin/);
  assert.match(sql, /xendit_paid_quote_stale/);
  assert.match(sql, /public\.create_checkout_order\(uuid, text, text, uuid, text, text, text, text, text, integer\)/);
  assert.match(sql, /to service_role/);
});

test("SQL: pemberian manual admin basis prorata nol (anti arbitrase)", () => {
  assert.match(sql, /payment_method = 'manual_grant' then 0/);
});

test("SQL: CRUD kupon admin utama teraudit, operator ditolak RPC", () => {
  assert.match(sql, /create or replace function public\.admin_upsert_promo_coupon/);
  assert.match(sql, /v_actor\.role <> 'super_admin'/);
  assert.match(sql, /promo_created/);
  assert.match(sql, /promo_deactivated/);
  assert.match(sql, /insert into public\.promo_audit_log/);
  assert.match(sql, /COUPON_CODE_TAKEN/);
});
