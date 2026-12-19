import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseManualPaymentConfig,
  type ManualPaymentInstructions,
} from "./manual-payment.ts";

/** Instruksi manual hanya dibaca server; nilai env tidak masuk bundle publik. */
export function readManualPaymentInstructions(): ManualPaymentInstructions {
  return parseManualPaymentConfig(process.env);
}

export const MANUAL_PAYMENT_SQL_HINT =
  "Kedaluwarsa order manual belum diaktifkan. Jalankan supabase/batch3_manual_payment_expiry.sql di Supabase SQL Editor.";

/**
 * Sweep order pending yang melewati deadline (Batch 3). Idempoten;
 * bila SQL belum dijalankan, diam-diam dilewati agar daftar order tetap
 * jalan seperti sebelumnya.
 */
export async function sweepExpiredOrders(
  supabase: SupabaseClient,
  accountId: string | null,
  limit = 100
): Promise<{ expired: number; schemaMissing: boolean }> {
  const { data, error } = await supabase.rpc("expire_pending_orders", {
    p_limit: limit,
    p_account_id: accountId,
  });
  if (error) {
    const missing =
      error.code === "42883" ||
      error.code === "PGRST202" ||
      /expire_pending_orders|manual_payment_claimed/i.test(error.message || "");
    if (!missing) console.error("[orders] expire sweep failed:", error.message);
    return { expired: 0, schemaMissing: missing };
  }
  const result = data as { expired?: number } | null;
  return { expired: Number(result?.expired || 0), schemaMissing: false };
}
