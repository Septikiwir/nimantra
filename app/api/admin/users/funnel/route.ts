import { NextResponse } from "next/server";
import { funnelRates, type FunnelCounts } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";

/**
 * Corong konversi admin utama: daftar -> onboarding -> trial -> upgrade.
 * Menggunakan RPC `admin_funnel_summary` (1 query agregasi SQL) dengan
 * fallback paralel jika migrasi `supabase/perf_optimization.sql` belum dijalankan.
 */
export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const supabase = auth.supabase;
  const now = new Date();
  const nowIso = now.toISOString();
  const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
  const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const accounts = () =>
    supabase.from("accounts").select("user_id", { count: "exact", head: true });

  async function count(
    build: () => PromiseLike<{ count: number | null; error: { message: string } | null }>
  ): Promise<number> {
    const result = await build();
    if (result.error) throw new Error(result.error.message);
    return result.count ?? 0;
  }

  try {
    type FunnelRpcRow = {
      registered: number;
      onboarding_completed: number;
      trial_started: number;
      trial_active: number;
      trial_expired_not_upgraded: number;
      upgraded: number;
      paid_orders: number;
      pending_orders: number;
      suspended: number;
      registered_30d: number;
      personal_registered: number;
      personal_upgraded: number;
      vendor_registered: number;
      vendor_upgraded: number;
    };

    const [rpcSummary, expiredList, expiringList] = await Promise.all([
      supabase.rpc("admin_funnel_summary").maybeSingle() as unknown as Promise<{
        data: FunnelRpcRow | null;
        error: { code?: string; message?: string } | null;
      }>,
      supabase
        .from("invitations")
        .select("id, slug, owner_id, expires_at")
        .eq("entitlement_type", "trial")
        .is("deleted_at", null)
        .lte("expires_at", nowIso)
        .order("expires_at", { ascending: false })
        .limit(20),
      supabase
        .from("invitations")
        .select("id, slug, owner_id, expires_at")
        .eq("entitlement_type", "trial")
        .is("deleted_at", null)
        .gt("expires_at", nowIso)
        .lte("expires_at", in48h)
        .order("expires_at", { ascending: true })
        .limit(20),
    ]);
    if (expiredList.error) throw new Error(expiredList.error.message);
    if (expiringList.error) throw new Error(expiringList.error.message);

    type TrialRow = {
      id: string;
      slug: string;
      owner_id: string | null;
      expires_at: string | null;
    };
    const expiredRows = (expiredList.data || []) as TrialRow[];
    const expiringRows = (expiringList.data || []) as TrialRow[];
    const ownerIds = [
      ...new Set(
        [...expiredRows, ...expiringRows]
          .map((row) => row.owner_id)
          .filter((value): value is string => Boolean(value))
      ),
    ];

    const ownersPromise =
      ownerIds.length > 0
        ? supabase
            .from("accounts")
            .select("user_id, email, display_name, business_name, account_kind, whatsapp")
            .in("user_id", ownerIds)
        : Promise.resolve({ data: [], error: null });

    let counts: FunnelCounts;
    let registered30d: number;
    let byKind: { kind: "personal" | "vendor"; registered: number; upgraded: number }[];
    let ownersRes: { data: Record<string, unknown>[] | null; error: { message: string } | null };

    if (!rpcSummary.error && rpcSummary.data) {
      const r = rpcSummary.data;
      counts = {
        registered: Number(r.registered) || 0,
        onboardingCompleted: Number(r.onboarding_completed) || 0,
        trialStarted: Number(r.trial_started) || 0,
        trialActive: Number(r.trial_active) || 0,
        trialExpiredNotUpgraded: Number(r.trial_expired_not_upgraded) || 0,
        upgraded: Number(r.upgraded) || 0,
        paidOrders: Number(r.paid_orders) || 0,
        pendingOrders: Number(r.pending_orders) || 0,
        suspended: Number(r.suspended) || 0,
      };
      registered30d = Number(r.registered_30d) || 0;
      byKind = [
        {
          kind: "personal",
          registered: Number(r.personal_registered) || 0,
          upgraded: Number(r.personal_upgraded) || 0,
        },
        {
          kind: "vendor",
          registered: Number(r.vendor_registered) || 0,
          upgraded: Number(r.vendor_upgraded) || 0,
        },
      ];
      ownersRes = (await ownersPromise) as typeof ownersRes;
    } else {
      const [
        registered,
        suspended,
        reg30d,
        pendingOrders,
        paidOrders,
        trialExpiredCount,
        trialActiveCount,
        trialOwners,
        upgradedState,
        paidOrderRows,
        personalRegistered,
        personalUpgraded,
        vendorRegistered,
        vendorUpgraded,
        onboardingRes,
        ownersFetched,
      ] = await Promise.all([
        count(() => accounts().eq("role", "member")),
        count(() => accounts().eq("status", "suspended")),
        count(() => accounts().eq("role", "member").gte("created_at", since30d)),
        count(() =>
          supabase
            .from("orders")
            .select("id", { count: "exact", head: true })
            .eq("payment_status", "pending")
        ),
        count(() =>
          supabase
            .from("orders")
            .select("id", { count: "exact", head: true })
            .eq("payment_status", "paid")
            .gt("amount_idr", 0)
        ),
        count(() =>
          supabase
            .from("invitations")
            .select("id", { count: "exact", head: true })
            .eq("entitlement_type", "trial")
            .is("deleted_at", null)
            .lte("expires_at", nowIso)
        ),
        count(() =>
          supabase
            .from("invitations")
            .select("id", { count: "exact", head: true })
            .eq("entitlement_type", "trial")
            .is("deleted_at", null)
            .gt("expires_at", nowIso)
        ),
        supabase
          .from("invitations")
          .select("owner_id")
          .eq("entitlement_type", "trial")
          .not("owner_id", "is", null)
          .limit(10000),
        supabase
          .from("accounts")
          .select("user_id")
          .eq("role", "member")
          .eq("trial_state", "upgraded")
          .limit(10000),
        supabase
          .from("orders")
          .select("account_id")
          .eq("payment_status", "paid")
          .gt("amount_idr", 0)
          .limit(10000),
        count(() => accounts().eq("role", "member").eq("account_kind", "personal")),
        count(() =>
          accounts()
            .eq("role", "member")
            .eq("account_kind", "personal")
            .eq("trial_state", "upgraded")
        ),
        count(() => accounts().eq("role", "member").eq("account_kind", "vendor")),
        count(() =>
          accounts()
            .eq("role", "member")
            .eq("account_kind", "vendor")
            .eq("trial_state", "upgraded")
        ),
        accounts().eq("role", "member").not("onboarding_completed_at", "is", null),
        ownersPromise,
      ]);

      for (const result of [trialOwners, upgradedState, paidOrderRows]) {
        if (result.error) throw new Error(result.error.message);
      }

      let onboardingCompleted: number;
      if (!onboardingRes.error) {
        onboardingCompleted = onboardingRes.count ?? 0;
      } else {
        onboardingCompleted = await count(() =>
          accounts()
            .eq("role", "member")
            .in("status", ["active", "pending_payment"])
        );
      }

      const trialStartedIds = new Set<string>([
        ...(trialOwners.data || []).map((row) => String(row.owner_id)),
        ...(upgradedState.data || []).map((row) => String(row.user_id)),
      ]);
      const upgradedIds = new Set<string>([
        ...(upgradedState.data || []).map((row) => String(row.user_id)),
        ...(paidOrderRows.data || []).map((row) => String(row.account_id)),
      ]);

      counts = {
        registered,
        onboardingCompleted,
        trialStarted: trialStartedIds.size,
        trialActive: trialActiveCount,
        trialExpiredNotUpgraded: trialExpiredCount,
        upgraded: upgradedIds.size,
        paidOrders,
        pendingOrders,
        suspended,
      };
      registered30d = reg30d;
      byKind = [
        { kind: "personal", registered: personalRegistered, upgraded: personalUpgraded },
        { kind: "vendor", registered: vendorRegistered, upgraded: vendorUpgraded },
      ];
      ownersRes = ownersFetched as typeof ownersRes;
    }

    if (ownersRes.error) throw new Error(ownersRes.error.message);
    const owners = new Map<string, Record<string, unknown>>();
    for (const row of ownersRes.data || []) {
      owners.set(String(row.user_id), row as Record<string, unknown>);
    }

    const decorate = (row: TrialRow) => ({
      invitationId: row.id,
      slug: row.slug,
      expiresAt: row.expires_at,
      ownerId: row.owner_id,
      ownerEmail: row.owner_id ? owners.get(row.owner_id)?.email ?? null : null,
      ownerName: row.owner_id
        ? owners.get(row.owner_id)?.business_name ||
          owners.get(row.owner_id)?.display_name ||
          null
        : null,
      accountKind: row.owner_id ? owners.get(row.owner_id)?.account_kind ?? null : null,
      whatsapp: row.owner_id ? owners.get(row.owner_id)?.whatsapp ?? null : null,
    });

    return NextResponse.json({
      counts,
      rates: funnelRates(counts),
      registered30d,
      byKind,
      trialExpiringSoon: expiringRows.map(decorate),
      trialExpiredNotUpgraded: expiredRows.map(decorate),
    });
  } catch (error) {
    console.error(
      "[admin-users] funnel failed:",
      error instanceof Error ? error.message : error
    );
    return NextResponse.json(
      { error: "Gagal memuat corong konversi" },
      { status: 500 }
    );
  }
}
