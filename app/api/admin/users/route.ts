import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isMissingCreditSchema, summarizeCredits, type CreditLot } from "@/lib/vendor-credit";

const USER_COLUMNS =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, whatsapp, business_name, service_city, signup_intent, created_at, updated_at";

export function userPayload(row: Record<string, unknown>) {
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    accountKind: row.account_kind ?? null,
    role: row.role,
    status: row.status,
    trialState: row.trial_state,
    currentPlanCode: row.current_plan_code ?? null,
    planExpiresAt: row.plan_expires_at ?? null,
    whatsapp: row.whatsapp ?? null,
    businessName: row.business_name ?? null,
    serviceCity: row.service_city ?? null,
    signupIntent: row.signup_intent ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Daftar akun untuk admin utama: pencarian, filter jenis/status/role,
 * saldo kredit tersedia, dan jumlah undangan per akun.
 */
export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const url = new URL(request.url);
  const search = (url.searchParams.get("q") || "").trim().slice(0, 80);
  const kind = url.searchParams.get("kind") || "all";
  const status = url.searchParams.get("status") || "all";
  const role = url.searchParams.get("role") || "all";
  if (!["all", "personal", "vendor"].includes(kind)) {
    return NextResponse.json({ error: "Filter jenis tidak valid" }, { status: 400 });
  }
  if (
    !["all", "pending_onboarding", "pending_payment", "active", "suspended"].includes(
      status
    )
  ) {
    return NextResponse.json({ error: "Filter status tidak valid" }, { status: 400 });
  }
  if (!["all", "super_admin", "member"].includes(role)) {
    return NextResponse.json({ error: "Filter role tidak valid" }, { status: 400 });
  }

  let query = auth.supabase
    .from("accounts")
    .select(USER_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(200);
  if (kind !== "all") query = query.eq("account_kind", kind);
  if (status !== "all") query = query.eq("status", status);
  if (role !== "all") query = query.eq("role", role);
  if (search) {
    const escaped = search.replace(/[%_\\]/g, "\\$&").replace(/,/g, " ");
    query = query.or(
      `email.ilike.%${escaped}%,display_name.ilike.%${escaped}%,business_name.ilike.%${escaped}%`
    );
  }
  const { data, error } = await query;
  if (error) {
    console.error("[admin-users] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat daftar akun" }, { status: 500 });
  }
  const rows = (data || []) as Record<string, unknown>[];
  const ids = rows.map((r) => String(r.user_id));

  // Saldo kredit dan jumlah undangan dihitung server, bukan browser.
  const balances = new Map<string, number>();
  const invitationCounts = new Map<string, number>();
  let creditSchemaMissing = false;
  if (ids.length > 0) {
    const lots = await auth.supabase
      .from("vendor_credit_lots")
      .select("id, account_id, plan_code, source, credits_total, credits_remaining, price_idr, expires_at, created_at")
      .in("account_id", ids)
      .gt("credits_remaining", 0)
      .limit(2000);
    if (lots.error) {
      creditSchemaMissing = isMissingCreditSchema(lots.error);
      if (!creditSchemaMissing) {
        console.error("[admin-users] lots failed:", lots.error.message);
      }
    } else {
      const byAccount = new Map<string, CreditLot[]>();
      for (const lot of lots.data || []) {
        const key = String((lot as { account_id: string }).account_id);
        byAccount.set(key, [...(byAccount.get(key) || []), lot as CreditLot]);
      }
      for (const [accountId, accountLots] of byAccount) {
        balances.set(accountId, summarizeCredits(accountLots).available);
      }
    }

    const invitations = await auth.supabase
      .from("invitations")
      .select("owner_id")
      .in("owner_id", ids)
      .is("deleted_at", null)
      .limit(5000);
    if (!invitations.error) {
      for (const inv of invitations.data || []) {
        const key = String((inv as { owner_id: string }).owner_id);
        invitationCounts.set(key, (invitationCounts.get(key) || 0) + 1);
      }
    }
  }

  return NextResponse.json({
    users: rows.map((row) => ({
      ...userPayload(row),
      creditBalance: balances.get(String(row.user_id)) ?? 0,
      invitationCount: invitationCounts.get(String(row.user_id)) ?? 0,
    })),
    creditSchemaMissing,
  });
}
