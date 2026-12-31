import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isMissingCreditSchema,
  summarizeCredits,
  type CreditLot,
  type CreditSummary,
} from "./vendor-credit.ts";

/**
 * Pembacaan kredit/order untuk route server. Mutasi selalu lewat RPC
 * transaksional di supabase/vendor_credits.sql; file ini hanya membaca
 * dan membentuk payload yang aman untuk browser pemilik/admin utama.
 */

export const ORDER_COLUMNS =
  "id, account_id, product_type, product_code, credits, amount_idr, invitation_id, payment_method, payment_status, payment_reference, confirmed_at, rejected_at, decision_note, expires_at, created_at, updated_at, package_active_months, package_gallery_max, package_background_video, previous_package_code, consumed_at, consumed_invitation_id";

/** Kolom gateway Xendit (supabase/xendit_gateway.sql); dicoba lebih dulu
 *  di route order dan jatuh ke ORDER_COLUMNS bila SQL belum dijalankan. */
export const ORDER_COLUMNS_GATEWAY =
  "id, account_id, product_type, product_code, credits, amount_idr, invitation_id, payment_method, payment_status, payment_reference, confirmed_at, rejected_at, decision_note, expires_at, created_at, updated_at, package_active_months, package_gallery_max, package_background_video, previous_package_code, consumed_at, consumed_invitation_id, gateway, gateway_invoice_id, gateway_external_id, gateway_invoice_url, gateway_status, gateway_paid_amount_idr, gateway_payment_method, gateway_payment_channel, gateway_expires_at, refunded_at, refund_amount_idr";

/** Kolom breakdown promo/prorata (supabase/stage7_promo_prorata.sql);
 *  dicoba lebih dulu, jatuh ke kolom gateway bila SQL belum dijalankan. */
export const ORDER_COLUMNS_PROMO =
  ORDER_COLUMNS_GATEWAY +
  ", subtotal_idr, prorata_credit_idr, discount_idr, coupon_id, coupon_code_snapshot, value_basis_idr, quote_snapshot, conversion_snapshot, refund_review_required";

/** Kolom klaim transfer manual (supabase/batch3_manual_payment_expiry.sql). */
export const ORDER_COLUMNS_BATCH3 =
  ORDER_COLUMNS_PROMO + ", manual_payment_claimed_at, manual_payment_claim_note";

export const ORDER_COLUMNS_LEGACY =
  "id, account_id, product_type, product_code, credits, amount_idr, invitation_id, payment_method, payment_status, payment_reference, confirmed_at, rejected_at, decision_note, expires_at, created_at, updated_at";

export const LOT_COLUMNS =
  "id, account_id, plan_code, source, order_id, credits_total, credits_remaining, price_idr, expires_at, created_at";

export type OrderRow = Record<string, unknown> & {
  id: string;
  account_id: string;
  payment_status: string;
};

export function orderPayload(row: Record<string, unknown>) {
  return {
    id: row.id,
    accountId: row.account_id,
    productType: row.product_type ?? "vendor_credit",
    productCode: row.product_code,
    credits: row.credits,
    amountIdr: row.amount_idr,
    invitationId: row.invitation_id ?? null,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paymentReference: row.payment_reference ?? null,
    confirmedAt: row.confirmed_at ?? null,
    rejectedAt: row.rejected_at ?? null,
    decisionNote: row.decision_note ?? null,
    expiresAt: row.expires_at ?? null,
    packageActiveMonths: row.package_active_months ?? null,
    packageGalleryMax: row.package_gallery_max ?? null,
    packageBackgroundVideo: row.package_background_video ?? null,
    previousPackageCode: row.previous_package_code ?? null,
    gateway: row.gateway ?? null,
    gatewayInvoiceId: row.gateway_invoice_id ?? null,
    gatewayInvoiceUrl: row.gateway_invoice_url ?? null,
    gatewayStatus: row.gateway_status ?? null,
    gatewayPaidAmountIdr: row.gateway_paid_amount_idr ?? null,
    gatewayPaymentMethod: row.gateway_payment_method ?? null,
    gatewayPaymentChannel: row.gateway_payment_channel ?? null,
    gatewayExpiresAt: row.gateway_expires_at ?? null,
    refundedAt: row.refunded_at ?? null,
    refundAmountIdr: row.refund_amount_idr ?? null,
    subtotalIdr: row.subtotal_idr ?? row.amount_idr ?? null,
    prorataCreditIdr: row.prorata_credit_idr ?? 0,
    discountIdr: row.discount_idr ?? 0,
    couponCode: row.coupon_code_snapshot ?? null,
    quoteSnapshot: row.quote_snapshot ?? null,
    conversionSnapshot: row.conversion_snapshot ?? null,
    refundReviewRequired: row.refund_review_required ?? false,
    manualPaymentClaimedAt: row.manual_payment_claimed_at ?? null,
    consumedAt: row.consumed_at ?? null,
    consumedInvitationId: row.consumed_invitation_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function lotPayload(row: Record<string, unknown>) {
  return {
    id: row.id,
    planCode: row.plan_code,
    source: row.source,
    creditsTotal: row.credits_total,
    creditsRemaining: row.credits_remaining,
    priceIdr: row.price_idr,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

export async function fetchCreditSummary(
  supabase: SupabaseClient,
  accountId: string
): Promise<
  | { ok: true; summary: CreditSummary }
  | { ok: false; missingSchema: boolean; error: string }
> {
  const { data, error } = await supabase
    .from("vendor_credit_lots")
    .select(LOT_COLUMNS)
    .eq("account_id", accountId)
    .order("expires_at", { ascending: true, nullsFirst: false })
    .limit(200);
  if (error) {
    return {
      ok: false,
      missingSchema: isMissingCreditSchema(error),
      error: error.message,
    };
  }
  return { ok: true, summary: summarizeCredits((data || []) as CreditLot[]) };
}

export function creditSummaryPayload(summary: CreditSummary) {
  return {
    available: summary.available,
    expired: summary.expired,
    nextExpiryAt: summary.nextExpiryAt,
    nextExpiryCredits: summary.nextExpiryCredits,
    lots: summary.lots.map((lot) =>
      lotPayload(lot as unknown as Record<string, unknown>)
    ),
  };
}

export type PersonalEntitlement = {
  orderId: string;
  packageCode: string;
  activeMonths: number | null;
  galleryMax: number | null;
  backgroundVideo: boolean | null;
  confirmedAt: string | null;
};

/**
 * Hak paket pribadi yang sudah lunas dan belum dipakai membuat
 * undangan. Dashboard memakainya untuk menampilkan paket siap pakai;
 * konsumsi sebenarnya atomik di RPC create_personal_invitation.
 */
export async function fetchPersonalEntitlements(
  supabase: SupabaseClient,
  accountId: string
): Promise<
  | { ok: true; entitlements: PersonalEntitlement[] }
  | { ok: false; missingSchema: boolean; error: string }
> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, product_code, package_active_months, package_gallery_max, package_background_video, confirmed_at"
    )
    .eq("account_id", accountId)
    .eq("product_type", "personal_package")
    .eq("payment_status", "paid")
    .is("invitation_id", null)
    .is("consumed_at", null)
    .order("created_at", { ascending: true })
    .limit(50);
  if (error) {
    return {
      ok: false,
      missingSchema: isMissingCreditSchema(error),
      error: error.message,
    };
  }
  return {
    ok: true,
    entitlements: (data || []).map((row) => ({
      orderId: String(row.id),
      packageCode: String(row.product_code),
      activeMonths: row.package_active_months ?? null,
      galleryMax: row.package_gallery_max ?? null,
      backgroundVideo: row.package_background_video ?? null,
      confirmedAt: row.confirmed_at ?? null,
    })),
  };
}
