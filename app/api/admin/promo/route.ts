import { NextResponse } from "next/server";
import { isWebsiteAdmin } from "@/lib/account-access";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import { WEBSITE_ADMIN_SQL_HINT } from "@/lib/server-invite";
import { validateCouponInput } from "@/lib/promo-prorata";
import {
  PROMO_SQL_HINT,
  couponPayload,
  isMissingPromoSchema,
} from "@/lib/server-promo";
import { mapRpcError } from "@/lib/vendor-credit";

/**
 * Kelola kupon promo: untuk admin utama dan admin website
 * (operator/staf/member/impersonasi ditolak requireWebsiteOrSuperAdmin).
 * GET mengembalikan kupon + ringkasan redemption + audit promo terakhir;
 * POST membuat kupon baru lewat RPC atomik admin_upsert_promo_coupon.
 * Tidak ada kupon dummy: daftar kosong sampai admin membuat sendiri.
 */
export async function GET(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { data: coupons, error } = await auth.supabase
    .from("promo_coupons")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    if (isMissingPromoSchema(error)) {
      return NextResponse.json({ coupons: [], redemptions: [], audit: [], promoSchemaMissing: true, hint: PROMO_SQL_HINT });
    }
    console.error("[admin-promo] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat kupon" }, { status: 500 });
  }

  const [redemptionsRes, auditRes] = await Promise.all([
    auth.supabase
      .from("promo_redemptions")
      .select("id, coupon_id, order_id, account_id, status, discount_idr, reserved_at, consumed_at, released_at, refunded_at, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    auth.supabase
      .from("promo_audit_log")
      .select("id, coupon_id, actor_id, action, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const redemptionRows = (redemptionsRes.data || []) as Record<string, unknown>[];
  const counts = new Map<string, Record<string, number>>();
  for (const row of redemptionRows) {
    const key = String(row.coupon_id);
    const entry = counts.get(key) || {};
    entry[String(row.status)] = (entry[String(row.status)] || 0) + 1;
    counts.set(key, entry);
  }
  // Hitungan kuota persis per kupon (bukan hanya 100 redemption terakhir).
  const quotaUsed = new Map<string, number>();
  await Promise.all(
    (coupons || []).map(async (coupon) => {
      const { count } = await auth.supabase
        .from("promo_redemptions")
        .select("id", { count: "exact", head: true })
        .eq("coupon_id", coupon.id)
        .in("status", ["reserved", "consumed", "refunded"]);
      quotaUsed.set(String(coupon.id), count || 0);
    })
  );

  const accountIds = [...new Set(redemptionRows.map((r) => String(r.account_id)))];
  const buyers = new Map<string, string>();
  if (accountIds.length > 0) {
    const { data: accounts } = await auth.supabase
      .from("accounts")
      .select("user_id, email, business_name")
      .in("user_id", accountIds);
    for (const account of accounts || []) {
      buyers.set(String(account.user_id), account.business_name || account.email || "");
    }
  }
  const couponCodes = new Map(
    (coupons || []).map((c) => [String(c.id), String(c.code)])
  );

  return NextResponse.json({
    coupons: (coupons || []).map((row) => ({
      ...couponPayload(row as Record<string, unknown>),
      quotaUsed: quotaUsed.get(String(row.id)) || 0,
      redemptionCounts: counts.get(String(row.id)) || {},
    })),
    redemptions: redemptionRows.map((row) => ({
      id: row.id,
      couponCode: couponCodes.get(String(row.coupon_id)) || null,
      orderId: row.order_id,
      buyer: buyers.get(String(row.account_id)) || null,
      status: row.status,
      discountIdr: row.discount_idr,
      createdAt: row.created_at,
      consumedAt: row.consumed_at,
      releasedAt: row.released_at,
      refundedAt: row.refunded_at,
    })),
    audit: (auditRes.data || []).map((row) => ({
      id: row.id,
      couponCode: couponCodes.get(String(row.coupon_id)) || null,
      action: row.action,
      createdAt: row.created_at,
    })),
    promoSchemaMissing: false,
  });
}

export async function POST(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = await request.json().catch(() => null);
  const validated = validateCouponInput(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.supabase.rpc("admin_upsert_promo_coupon", {
    p_actor_id: auth.userId,
    p_coupon_id: null,
    p_definition: validated.value,
  });
  if (error) {
    if (isMissingPromoSchema(error)) {
      return NextResponse.json({ error: PROMO_SQL_HINT }, { status: 503 });
    }
    if (
      isWebsiteAdmin(auth.account) &&
      (error.message || "").startsWith("NOT_SUPER_ADMIN")
    ) {
      return NextResponse.json({ error: WEBSITE_ADMIN_SQL_HINT }, { status: 503 });
    }
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) console.error("[admin-promo] create failed:", error.message);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const result = data as { coupon: Record<string, unknown>; action: string };
  return NextResponse.json(
    { coupon: couponPayload(result.coupon), action: result.action },
    { status: 201 }
  );
}
