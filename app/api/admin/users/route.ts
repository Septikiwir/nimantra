import { NextResponse } from "next/server";
import { parseAdminListFilters, paginationMeta, searchOrFilter } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isMissingCreditSchema, summarizeCredits, type CreditLot } from "@/lib/vendor-credit";
import { maskWhatsapp } from "@/lib/whatsapp-claim";

export const USER_COLUMNS =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, whatsapp, business_name, service_city, signup_intent, onboarding_completed_at, trial_started_at, trial_invitation_id, source_lead_id, invited_at, created_at, updated_at";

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
    // Nomor tersamar untuk admin utama: 4 digit terakhir saja.
    whatsapp: maskWhatsapp(row.whatsapp),
    hasWhatsapp: Boolean(row.whatsapp),
    businessName: row.business_name ?? null,
    serviceCity: row.service_city ?? null,
    signupIntent: row.signup_intent ?? null,
    onboardingCompletedAt: row.onboarding_completed_at ?? null,
    trialStartedAt: row.trial_started_at ?? null,
    trialInvitationId: row.trial_invitation_id ?? null,
    sourceLeadId: row.source_lead_id ?? null,
    invitedAt: row.invited_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Daftar akun untuk admin utama (Tahap 6): pencarian, filter
 * jenis/status/role/trial, pagination server, saldo kredit tersedia,
 * dan jumlah undangan per akun pada halaman yang ditampilkan.
 */
export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const parsed = parseAdminListFilters(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { search, kind, status, role, trial, page, pageSize } = parsed.value;

  const applyFilters = <T,>(query: T): T => {
    const q = query as ReturnType<typeof auth.supabase.from>;
    // Filter diterapkan sama untuk hitung total dan ambil halaman.
    const builder = q as unknown as {
      eq: (c: string, v: string) => typeof builder;
      or: (f: string) => typeof builder;
    };
    let result = builder;
    if (kind !== "all") result = result.eq("account_kind", kind);
    if (status !== "all") result = result.eq("status", status);
    if (role !== "all") result = result.eq("role", role);
    if (trial !== "all") result = result.eq("trial_state", trial);
    if (search) {
      result = result.or(
        searchOrFilter(search, ["email", "display_name", "business_name", "whatsapp"])
      );
    }
    return result as unknown as T;
  };

  // Hitung total dulu agar halaman melewati akhir dijepit sebelum range
  // (menghindari halaman kosong / 416 PostgREST).
  const countResult = await applyFilters(
    auth.supabase.from("accounts").select("user_id", { count: "exact", head: true })
  );
  if (countResult.error) {
    console.error("[admin-users] count failed:", countResult.error.message);
    return NextResponse.json({ error: "Gagal memuat daftar akun" }, { status: 500 });
  }
  const total = countResult.count ?? 0;
  const meta = paginationMeta(total, page, pageSize);
  const from = (meta.page - 1) * pageSize;
  const to = from + pageSize - 1;

  const buildQuery = (columns: string) =>
    applyFilters(
      auth.supabase
        .from("accounts")
        .select(columns)
        .order("created_at", { ascending: false })
        .order("user_id", { ascending: true })
        .range(from, to)
    );

  let { data, error } = await buildQuery(USER_COLUMNS);
  if (
    error &&
    /(onboarding_completed_at|trial_started_at|source_lead_id|invited_at)/.test(error.message || "")
  ) {
    // SQL Tahap 6 belum dijalankan: daftar tetap jalan dengan kolom lama.
    ({ data, error } = await buildQuery(
      "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, whatsapp, business_name, service_city, signup_intent, created_at, updated_at"
    ));
  }
  if (error) {
    console.error("[admin-users] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat daftar akun" }, { status: 500 });
  }
  const rows = (data || []) as unknown as Record<string, unknown>[];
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
    pagination: meta,
    creditSchemaMissing,
  });
}
