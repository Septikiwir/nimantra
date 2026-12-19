import type { SupabaseClient } from "@supabase/supabase-js";
import {
  evaluateNotifications,
  type NotificationDraft,
  type NotificationSnapshot,
} from "./notifications.ts";
import { isMissingStage7Schema } from "./server-whatsapp.ts";
import { summarizeCredits, type CreditLot } from "./vendor-credit.ts";

/**
 * Generator notifikasi in-app: membaca snapshot akun, mengevaluasi
 * ambang murni (lib/notifications), lalu upsert dengan dedupe_key
 * unik per akun. Idempoten — dijalankan oportunistik saat dashboard
 * dibuka (dibatasi rate limit) dan berkala oleh cron secret.
 * Tidak mengirim email/WhatsApp apa pun.
 */

type AccountRow = {
  user_id: string;
  account_kind: string | null;
  role: string;
  status: string;
  current_plan_code: string | null;
};

async function buildSnapshots(
  supabase: SupabaseClient,
  accounts: AccountRow[]
): Promise<Map<string, NotificationSnapshot>> {
  const snapshots = new Map<string, NotificationSnapshot>();
  const ids = accounts.map((a) => a.user_id);
  for (const account of accounts) {
    snapshots.set(account.user_id, {
      accountKind:
        account.account_kind === "vendor"
          ? "vendor"
          : account.account_kind === "personal"
            ? "personal"
            : null,
      trialInvitation: null,
      hasPaidEntitlement: Boolean(account.current_plan_code),
      credit: null,
      paidInvitations: [],
      pendingOrders: [],
    });
  }
  if (ids.length === 0) return snapshots;

  const [invitations, lots, orders] = await Promise.all([
    supabase
      .from("invitations")
      .select("id, owner_id, slug, entitlement_type, expires_at")
      .in("owner_id", ids)
      .in("entitlement_type", ["trial", "personal_package", "vendor_plan"])
      .is("deleted_at", null)
      .limit(5000),
    supabase
      .from("vendor_credit_lots")
      .select("id, account_id, plan_code, source, credits_total, credits_remaining, price_idr, expires_at, created_at")
      .in("account_id", ids)
      .limit(5000),
    supabase
      .from("orders")
      .select("id, account_id, product_type, product_code, payment_status, expires_at, created_at, consumed_at, invitation_id")
      .in("account_id", ids)
      .in("payment_status", ["pending", "paid"])
      .order("created_at", { ascending: false })
      .limit(5000),
  ]);
  if (invitations.error) throw new Error(invitations.error.message);

  for (const row of invitations.data || []) {
    const snapshot = snapshots.get(String(row.owner_id));
    if (!snapshot) continue;
    if (row.entitlement_type === "trial") {
      snapshot.trialInvitation = {
        id: String(row.id),
        slug: String(row.slug),
        expiresAt: row.expires_at ?? null,
      };
    } else {
      snapshot.hasPaidEntitlement = true;
      snapshot.paidInvitations.push({
        id: String(row.id),
        slug: String(row.slug),
        expiresAt: row.expires_at ?? null,
      });
    }
  }

  const lotsByAccount = new Map<string, CreditLot[]>();
  if (!lots.error) {
    for (const lot of lots.data || []) {
      const key = String((lot as { account_id: string }).account_id);
      lotsByAccount.set(key, [...(lotsByAccount.get(key) || []), lot as CreditLot]);
    }
  }
  for (const account of accounts) {
    if (account.account_kind !== "vendor") continue;
    const accountLots = lotsByAccount.get(account.user_id) || [];
    const summary = summarizeCredits(accountLots);
    const snapshot = snapshots.get(account.user_id);
    if (!snapshot) continue;
    if (accountLots.length > 0) snapshot.hasPaidEntitlement = true;
    snapshot.credit = {
      available: summary.available,
      hasHistory: accountLots.length > 0,
      lots: accountLots.map((lot) => ({
        id: lot.id,
        creditsRemaining: lot.credits_remaining,
        expiresAt: lot.expires_at,
      })),
    };
  }

  if (!orders.error) {
    for (const row of orders.data || []) {
      const snapshot = snapshots.get(String(row.account_id));
      if (!snapshot) continue;
      if (row.payment_status === "paid") {
        snapshot.hasPaidEntitlement = true;
      } else if (row.payment_status === "pending") {
        snapshot.pendingOrders.push({
          id: String(row.id),
          createdAt: String(row.created_at),
          expiresAt: row.expires_at ?? null,
          productCode: row.product_code ? String(row.product_code) : null,
          productType: row.product_type ? String(row.product_type) : null,
        });
      }
    }
  }

  return snapshots;
}

async function upsertDrafts(
  supabase: SupabaseClient,
  accountId: string,
  drafts: NotificationDraft[]
): Promise<number> {
  if (drafts.length === 0) return 0;
  const rows = drafts.map((draft) => ({
    account_id: accountId,
    kind: draft.kind,
    severity: draft.severity,
    title: draft.title,
    body: draft.body,
    href: draft.href,
    dedupe_key: draft.dedupeKey,
  }));
  const { data, error } = await supabase
    .from("account_notifications")
    .upsert(rows, { onConflict: "account_id,dedupe_key", ignoreDuplicates: true })
    .select("id");
  if (error) throw error;
  return data?.length || 0;
}

export type GenerateResult =
  | { ok: true; accounts: number; inserted: number; truncated: boolean }
  | { ok: false; missingSchema: boolean; error: string };

/** Generate untuk satu akun (oportunistik dari dashboard pemiliknya). */
export async function generateNotificationsForAccount(
  supabase: SupabaseClient,
  account: AccountRow,
  now: Date = new Date()
): Promise<GenerateResult> {
  try {
    const snapshots = await buildSnapshots(supabase, [account]);
    const snapshot = snapshots.get(account.user_id);
    const drafts = snapshot ? evaluateNotifications(snapshot, now) : [];
    const inserted = await upsertDrafts(supabase, account.user_id, drafts);
    return { ok: true, accounts: 1, inserted, truncated: false };
  } catch (error) {
    const err = error as { code?: string; message?: string };
    return {
      ok: false,
      missingSchema: isMissingStage7Schema(err),
      error: err.message || "Gagal membuat notifikasi",
    };
  }
}

/**
 * Generate untuk semua member aktif/menunggu pembayaran (cron).
 * Dibatasi per jalan agar satu invocation tidak tak terbatas; sisa
 * akun tertangani jalan berikutnya/oportunistik saat mereka login.
 */
export async function generateNotificationsForAll(
  supabase: SupabaseClient,
  limit = 500,
  now: Date = new Date()
): Promise<GenerateResult> {
  const { data, error } = await supabase
    .from("accounts")
    .select("user_id, account_kind, role, status, current_plan_code")
    .eq("role", "member")
    .in("status", ["active", "pending_payment"])
    .order("updated_at", { ascending: false })
    .limit(limit + 1);
  if (error) {
    return {
      ok: false,
      missingSchema: isMissingStage7Schema(error),
      error: error.message,
    };
  }
  const accounts = (data || []) as AccountRow[];
  const truncated = accounts.length > limit;
  const batch = accounts.slice(0, limit);
  try {
    const snapshots = await buildSnapshots(supabase, batch);
    let inserted = 0;
    for (const account of batch) {
      const snapshot = snapshots.get(account.user_id);
      if (!snapshot) continue;
      inserted += await upsertDrafts(
        supabase,
        account.user_id,
        evaluateNotifications(snapshot, now)
      );
    }
    return { ok: true, accounts: batch.length, inserted, truncated };
  } catch (err) {
    const error = err as { code?: string; message?: string };
    return {
      ok: false,
      missingSchema: isMissingStage7Schema(error),
      error: error.message || "Gagal membuat notifikasi",
    };
  }
}
