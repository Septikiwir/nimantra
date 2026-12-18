import { NextResponse } from "next/server";
import { funnelRates, type FunnelCounts } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";

/**
 * Corong konversi admin utama: daftar -> onboarding -> trial -> upgrade.
 * Definisi eksplisit agar angkanya bisa dipercaya:
 * - onboarding selesai: onboarding_completed_at terisi (fallback status
 *   active/pending_payment bila SQL onboarding belum jalan);
 * - trial dimulai: akun yang pernah punya undangan trial atau sudah
 *   upgrade dari trial;
 * - trial aktif: undangan trial belum kedaluwarsa;
 * - upgrade: akun dengan order lunas bernilai > 0 (pemberian manual Rp0
 *   tidak dihitung sebagai konversi berbayar) atau trial_state upgraded.
 * Query yang gagal mengembalikan 500, bukan angka 0 yang menyesatkan.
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
    const [
      registered,
      suspended,
      registered30d,
      pendingOrders,
      trialExpiredCount,
      trialActiveCount,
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
    ]);

    let onboardingCompleted: number;
    try {
      onboardingCompleted = await count(() =>
        accounts().eq("role", "member").not("onboarding_completed_at", "is", null)
      );
    } catch {
      onboardingCompleted = await count(() =>
        accounts()
          .eq("role", "member")
          .in("status", ["active", "pending_payment"])
      );
    }

    // Akun trial dimulai + upgrade dari order lunas bernilai > 0.
    const [trialOwners, upgradedState, paidOrderRows] = await Promise.all([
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
    ]);
    for (const result of [trialOwners, upgradedState, paidOrderRows]) {
      if (result.error) throw new Error(result.error.message);
    }
    const trialStartedIds = new Set<string>([
      ...(trialOwners.data || []).map((row) => String(row.owner_id)),
      ...(upgradedState.data || []).map((row) => String(row.user_id)),
    ]);
    const upgradedIds = new Set<string>([
      ...(upgradedState.data || []).map((row) => String(row.user_id)),
      ...(paidOrderRows.data || []).map((row) => String(row.account_id)),
    ]);
    const paidOrders = await count(() =>
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("payment_status", "paid")
        .gt("amount_idr", 0)
    );

    const [expiredList, expiringList] = await Promise.all([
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
    const owners = new Map<string, Record<string, unknown>>();
    if (ownerIds.length > 0) {
      const { data, error } = await supabase
        .from("accounts")
        .select("user_id, email, display_name, business_name, account_kind, whatsapp")
        .in("user_id", ownerIds);
      if (error) throw new Error(error.message);
      for (const row of data || []) {
        owners.set(String(row.user_id), row as Record<string, unknown>);
      }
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

    const counts: FunnelCounts = {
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

    const byKind = await Promise.all(
      (["personal", "vendor"] as const).map(async (kind) => ({
        kind,
        registered: await count(() =>
          accounts().eq("role", "member").eq("account_kind", kind)
        ),
        upgraded: await count(() =>
          accounts()
            .eq("role", "member")
            .eq("account_kind", kind)
            .eq("trial_state", "upgraded")
        ),
      }))
    );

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
