import type { SupabaseClient } from "@supabase/supabase-js";
import {
  PERSONAL_PACKAGES,
  VENDOR_PLANS,
  isPersonalPackageCode,
  type PersonalPackageCode,
  type VendorPlanCode,
} from "./plans.ts";
import {
  buildBreakdown,
  checkCoupon,
  isVendorUpgradeConversion,
  personalProrata,
  vendorProrata,
  type CheckoutBreakdown,
  type CouponDefinition,
} from "./promo-prorata.ts";
import { canUpgradeToPackage } from "./personal-package.ts";
import { isMissingCreditSchema } from "./vendor-credit.ts";

/**
 * Quote checkout server Batch 4: satu-satunya jalur menghitung subtotal,
 * prorata, diskon kupon, dan total sebelum order dibuat. RPC
 * create_checkout_order menghitung ulang hal yang sama secara atomik
 * dari database; file ini untuk quote/preview dan penjaga quote basi.
 * Harga tidak pernah diterima dari browser.
 */

export const PROMO_SQL_HINT =
  "Fitur promo & prorata belum diaktifkan. Jalankan supabase/stage7_promo_prorata.sql di Supabase SQL Editor; checkout tanpa kupon/prorata tetap tersedia.";

export function isMissingPromoSchema(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST202" ||
    error.code === "PGRST205" ||
    error.code === "42703" ||
    error.code === "PGRST204" ||
    (/(promo_|create_checkout_order|subtotal_idr|prorata_credit|coupon_|quote_snapshot|conversion_snapshot)/.test(
      error.message || ""
    ) &&
      /(does not exist|schema cache|function|relation|column)/i.test(
        error.message || ""
      ))
  );
}

export async function promoSchemaAvailable(
  supabase: SupabaseClient
): Promise<boolean> {
  const { error } = await supabase
    .from("promo_coupons")
    .select("id")
    .limit(1);
  if (!error) return true;
  if (isMissingPromoSchema(error) || isMissingCreditSchema(error)) return false;
  console.error("[promo] schema probe failed:", error.message);
  return false;
}

/**
 * Rate limit percobaan kode promo per akun (quote + checkout), memakai
 * RPC consume_rate_limit Batch 1. Percobaan ditolak tetap dihitung agar
 * probing/enumerasi kode tidak gratis. Bila RPC rate limit belum ada
 * (SQL Batch 1 belum dijalankan) checkout kupon gagal tertutup 503,
 * karena skema promo sendiri mensyaratkan tahap sebelumnya.
 */
export async function consumeCouponAttempt(
  supabase: SupabaseClient,
  accountId: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_bucket_key: `promo-code:${accountId}`,
    p_limit: 20,
    p_window_seconds: 600,
  });
  if (error) {
    console.error("[promo] rate limit failed:", error.message);
    return { ok: false, status: 503, error: PROMO_SQL_HINT };
  }
  const result = data as { allowed?: boolean; retry_after_seconds?: number };
  if (!result.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Terlalu banyak percobaan kode promo. Coba lagi dalam ${result.retry_after_seconds || 60} detik.`,
    };
  }
  return { ok: true };
}

export type CouponRow = Record<string, unknown> & { id: string; code: string };

export function couponFromRow(row: Record<string, unknown>): CouponDefinition {
  return {
    code: String(row.code),
    discountType: row.discount_type === "fixed" ? "fixed" : "percent",
    discountValue: Number(row.discount_value),
    scope:
      row.scope === "personal" || row.scope === "vendor" ? row.scope : "all",
    productCodes: Array.isArray(row.product_codes)
      ? row.product_codes.map(String)
      : [],
    minSpendIdr: Number(row.min_spend_idr || 0),
    maxDiscountIdr:
      row.max_discount_idr === null || row.max_discount_idr === undefined
        ? null
        : Number(row.max_discount_idr),
    startsAt: (row.starts_at as string) || null,
    endsAt: (row.ends_at as string) || null,
    totalQuota:
      row.total_quota === null || row.total_quota === undefined
        ? null
        : Number(row.total_quota),
    perAccountQuota:
      row.per_account_quota === null || row.per_account_quota === undefined
        ? null
        : Number(row.per_account_quota),
    isActive: row.is_active !== false,
    internalNote: (row.internal_note as string) || null,
  };
}

export function couponPayload(row: Record<string, unknown>) {
  const coupon = couponFromRow(row);
  return {
    id: row.id,
    ...coupon,
    createdBy: row.created_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Status redemption yang menghabiskan kuota (refund penuh tetap dihitung). */
export const QUOTA_COUNTED_STATUSES = ["reserved", "consumed", "refunded"];

export type QuoteInput = {
  accountId: string;
  accountKind: string | null;
  productCode: string;
  invitationId: string | null;
  couponCode: string | null;
  vendorMode: "upgrade" | "topup";
};

export type QuoteResult =
  | {
      ok: true;
      breakdown: CheckoutBreakdown;
      credits: number;
      invitation: Record<string, unknown> | null;
      previousPackageCode: string | null;
      promoSchemaMissing: boolean;
    }
  | { ok: false; status: number; error: string; code?: string };

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

/**
 * Hitung quote dari data server. Target undangan, basis paket lama, lot
 * vendor, kupon, dan pemakaian kuota semuanya dibaca dari database;
 * browser hanya memilih produk, target, mode vendor, dan kode kupon.
 */
export async function buildCheckoutQuote(
  supabase: SupabaseClient,
  input: QuoteInput
): Promise<QuoteResult> {
  const now = new Date();
  const isPersonal = input.accountKind === "personal";
  const isVendor = input.accountKind === "vendor";
  if (!isPersonal && !isVendor) {
    return { ok: false, status: 403, error: "Jenis akun belum ditentukan" };
  }
  const promoAvailable = await promoSchemaAvailable(supabase);
  if (input.couponCode && !promoAvailable) {
    return { ok: false, status: 503, error: PROMO_SQL_HINT };
  }

  let invitation: Record<string, unknown> | null = null;
  if (input.invitationId) {
    const { data, error } = await supabase
      .from("invitations")
      .select("id, owner_id, entitlement_type, package_code, expires_at, deleted_at")
      .eq("id", input.invitationId)
      .maybeSingle();
    if (error) {
      console.error("[promo] invitation lookup failed:", error.message);
      return { ok: false, status: 500, error: "Gagal memeriksa undangan" };
    }
    if (!data || data.deleted_at || data.owner_id !== input.accountId) {
      return { ok: false, status: 404, error: "Undangan tidak ditemukan" };
    }
    invitation = data as Record<string, unknown>;
  }

  let subtotalIdr: number;
  let credits = 0;
  let prorataCreditIdr = 0;
  let personal: ReturnType<typeof personalProrata> | null = null;
  let vendor: ReturnType<typeof vendorProrata> | null = null;
  let vendorConversion = false;
  let previousPackageCode: string | null = null;

  if (isPersonal) {
    const packageCode = input.productCode as PersonalPackageCode;
    const plan = PERSONAL_PACKAGES[packageCode];
    if (!plan) return { ok: false, status: 400, error: "Pilih paket pribadi terlebih dahulu" };
    subtotalIdr = plan.priceIdr;
    if (invitation) {
      if (
        !canUpgradeToPackage(
          invitation.entitlement_type,
          invitation.package_code,
          packageCode
        )
      ) {
        return {
          ok: false,
          status: 409,
          error:
            "Undangan ini tidak bisa di-upgrade ke paket tersebut. Pilih paket yang lebih tinggi (turun paket ditolak).",
        };
      }
      if (
        invitation.entitlement_type === "personal_package" &&
        isPersonalPackageCode(invitation.package_code)
      ) {
        previousPackageCode = invitation.package_code;
        const oldPlan = PERSONAL_PACKAGES[invitation.package_code];
        // Basis + awal masa aktif dari order yang mengaktifkan undangan
        // ini (snapshot subtotal - diskon kupon saat itu). Order lama
        // sebelum Batch 4 tidak punya breakdown: basis = harga daftar
        // paket lama, awal = kedaluwarsa - durasi paket lama.
        let basisIdr: number = oldPlan.priceIdr;
        let startedAt: Date | null = null;
        const activating = await supabase
          .from("orders")
          .select(
            promoAvailable
              ? "id, amount_idr, subtotal_idr, discount_idr, value_basis_idr, payment_method, confirmed_at, created_at"
              : "id, amount_idr, payment_method, confirmed_at, created_at"
          )
          .eq("account_id", input.accountId)
          .eq("product_type", "personal_package")
          .eq("payment_status", "paid")
          .eq("consumed_invitation_id", input.invitationId)
          .order("confirmed_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!activating.error && activating.data) {
          const row = activating.data as unknown as Record<string, unknown>;
          if (row.payment_method === "manual_grant") {
            // Pemberian admin tidak punya nilai bayar: basis prorata 0,
            // bukan harga daftar (anti arbitrase upgrade gratis).
            basisIdr = 0;
          } else if (typeof row.value_basis_idr === "number") {
            basisIdr = row.value_basis_idr;
          } else if (typeof row.subtotal_idr === "number") {
            basisIdr = row.subtotal_idr - Number(row.discount_idr || 0);
          }
          const confirmedAt = row.confirmed_at || row.created_at;
          if (typeof confirmedAt === "string") startedAt = new Date(confirmedAt);
        }
        const expiresAt = invitation.expires_at
          ? new Date(String(invitation.expires_at))
          : addMonths(now, oldPlan.activeMonths);
        if (!startedAt || startedAt.getTime() >= expiresAt.getTime()) {
          startedAt = addMonths(expiresAt, -oldPlan.activeMonths);
        }
        personal = personalProrata({
          previousPackageCode: invitation.package_code,
          basisIdr,
          startedAt,
          expiresAt,
          newPriceIdr: subtotalIdr,
          now,
        });
        prorataCreditIdr = personal.creditIdr;
      }
    }
  } else {
    const planCode = input.productCode as VendorPlanCode;
    const plan = VENDOR_PLANS[planCode];
    if (!plan) return { ok: false, status: 400, error: "Pilih paket kredit terlebih dahulu" };
    subtotalIdr = plan.priceIdr;
    credits = plan.credits;
    if (invitation && invitation.entitlement_type !== "trial") {
      return {
        ok: false,
        status: 409,
        error: "Hanya undangan trial yang bisa menjadi target upgrade",
      };
    }
    const { data: lots, error: lotsError } = await supabase
      .from("vendor_credit_lots")
      .select(
        "id, plan_code, source, credits_total, credits_remaining, price_idr, expires_at, created_at"
      )
      .eq("account_id", input.accountId)
      .gt("credits_remaining", 0)
      .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`)
      .order("expires_at", { ascending: true, nullsFirst: false })
      .limit(200);
    if (lotsError) {
      if (isMissingCreditSchema(lotsError)) {
        return {
          ok: false,
          status: 503,
          error:
            "Fitur kredit belum diaktifkan. Jalankan supabase/vendor_credits.sql di Supabase SQL Editor.",
        };
      }
      console.error("[promo] lot lookup failed:", lotsError.message);
      return { ok: false, status: 500, error: "Gagal memeriksa saldo kredit" };
    }
    vendor = vendorProrata({
      lots: (lots || []).map((lot) => ({
        id: String(lot.id),
        planCode: String(lot.plan_code),
        source: String(lot.source),
        creditsTotal: Number(lot.credits_total),
        creditsRemaining: Number(lot.credits_remaining),
        priceIdr: Number(lot.price_idr),
        expiresAt: lot.expires_at ? String(lot.expires_at) : null,
        createdAt: String(lot.created_at),
      })),
      newPriceIdr: subtotalIdr,
      now,
    });
    vendorConversion = isVendorUpgradeConversion({
      targetPlanCode: planCode,
      currentPlanCode: vendor.currentPlanCode,
      mode: input.vendorMode,
    });
    if (vendorConversion) {
      prorataCreditIdr = vendor.creditIdr;
    } else {
      // Top-up biasa: lot lama tidak disentuh, rincian konversi kosong.
      vendor = { ...vendor, lots: [], creditsConverted: 0, remainingValueIdr: 0, creditIdr: 0, forfeitedIdr: 0 };
    }
  }

  let discountIdr = 0;
  if (input.couponCode) {
    const payableIdr = subtotalIdr - prorataCreditIdr;
    const { data: couponRow, error: couponError } = await supabase
      .from("promo_coupons")
      .select("*")
      .eq("code", input.couponCode)
      .maybeSingle();
    if (couponError) {
      if (isMissingPromoSchema(couponError)) {
        return { ok: false, status: 503, error: PROMO_SQL_HINT };
      }
      console.error("[promo] coupon lookup failed:", couponError.message);
      return { ok: false, status: 500, error: "Gagal memeriksa kode promo" };
    }
    let totalUsed = 0;
    let accountUsed = 0;
    if (couponRow) {
      const [total, account] = await Promise.all([
        supabase
          .from("promo_redemptions")
          .select("id", { count: "exact", head: true })
          .eq("coupon_id", couponRow.id)
          .in("status", QUOTA_COUNTED_STATUSES),
        supabase
          .from("promo_redemptions")
          .select("id", { count: "exact", head: true })
          .eq("coupon_id", couponRow.id)
          .eq("account_id", input.accountId)
          .in("status", QUOTA_COUNTED_STATUSES),
      ]);
      totalUsed = total.count || 0;
      accountUsed = account.count || 0;
    }
    const checked = checkCoupon({
      coupon: couponRow ? couponFromRow(couponRow as Record<string, unknown>) : null,
      productType: isPersonal ? "personal_package" : "vendor_credit",
      productCode: input.productCode,
      payableIdr,
      totalUsed,
      accountUsed,
      now,
    });
    if (!checked.ok) {
      return { ok: false, status: 400, error: checked.error, code: checked.code };
    }
    discountIdr = checked.discountIdr;
  }

  return {
    ok: true,
    breakdown: buildBreakdown({
      productType: isPersonal ? "personal_package" : "vendor_credit",
      productCode: input.productCode,
      subtotalIdr,
      prorataCreditIdr,
      discountIdr,
      couponCode: input.couponCode,
      personalProrata: personal,
      vendorProrata: vendor,
      vendorConversion,
      now,
    }),
    credits,
    invitation,
    previousPackageCode,
    promoSchemaMissing: !promoAvailable,
  };
}
