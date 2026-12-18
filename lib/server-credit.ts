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
    .order("expires_at", { ascending: true })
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
