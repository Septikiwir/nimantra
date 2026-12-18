import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  creditSummaryPayload,
  fetchCreditSummary,
  ORDER_COLUMNS,
  orderPayload,
} from "@/lib/server-credit";
import { isUuid } from "@/lib/vendor-credit";
import { userPayload } from "../route";

const USER_COLUMNS =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, whatsapp, business_name, service_city, signup_intent, notes, suspend_reason, created_at, updated_at";

/**
 * Detail satu akun untuk admin utama: profil, saldo + lot kredit,
 * order terakhir, undangan, ledger, dan audit log.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Akun tidak valid" }, { status: 400 });
  }

  const { data: account, error } = await auth.supabase
    .from("accounts")
    .select(USER_COLUMNS)
    .eq("user_id", id)
    .maybeSingle();
  if (error) {
    console.error("[admin-users] detail failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat akun" }, { status: 500 });
  }
  if (!account) {
    return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
  }

  const [credit, orders, invitations, ledger, audit] = await Promise.all([
    fetchCreditSummary(auth.supabase, id),
    auth.supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("account_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    auth.supabase
      .from("invitations")
      .select("id, slug, template_version, is_active, entitlement_type, package_code, expires_at, deleted_at, created_at")
      .eq("owner_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    auth.supabase
      .from("vendor_credit_ledger")
      .select("id, delta, source, reason, invitation_id, order_id, created_at")
      .eq("account_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
    auth.supabase
      .from("account_audit_log")
      .select("id, actor_id, action, before, after, reason, created_at")
      .eq("account_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  return NextResponse.json({
    user: {
      ...userPayload(account as Record<string, unknown>),
      notes: (account as Record<string, unknown>).notes ?? null,
      suspendReason: (account as Record<string, unknown>).suspend_reason ?? null,
    },
    credit: credit.ok ? creditSummaryPayload(credit.summary) : null,
    creditSchemaMissing: !credit.ok && credit.missingSchema,
    orders: (orders.data || []).map((row) =>
      orderPayload(row as Record<string, unknown>)
    ),
    invitations: (invitations.data || []).map((row) => ({
      id: row.id,
      slug: row.slug,
      templateVersion: row.template_version,
      isActive: row.is_active,
      entitlementType: row.entitlement_type,
      packageCode: row.package_code,
      expiresAt: row.expires_at,
      deletedAt: row.deleted_at,
      createdAt: row.created_at,
    })),
    ledger: (ledger.data || []).map((row) => ({
      id: row.id,
      delta: row.delta,
      source: row.source,
      reason: row.reason,
      invitationId: row.invitation_id,
      orderId: row.order_id,
      createdAt: row.created_at,
    })),
    audit: (audit.data || []).map((row) => ({
      id: row.id,
      actorId: row.actor_id,
      action: row.action,
      before: row.before,
      after: row.after,
      reason: row.reason,
      createdAt: row.created_at,
    })),
  });
}

/** Catatan internal admin utama pada akun (tercatat di audit). */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Akun tidak valid" }, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  const notes =
    body && typeof body === "object" && typeof body.notes === "string"
      ? body.notes.trim().slice(0, 2000)
      : null;
  if (notes === null) {
    return NextResponse.json({ error: "Catatan tidak valid" }, { status: 400 });
  }
  const { data, error } = await auth.supabase
    .from("accounts")
    .update({ notes: notes || null, updated_at: new Date().toISOString() })
    .eq("user_id", id)
    .select("user_id")
    .maybeSingle();
  if (error) {
    console.error("[admin-users] notes failed:", error.message);
    return NextResponse.json({ error: "Gagal menyimpan catatan" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
  }
  await auth.supabase.from("account_audit_log").insert([
    {
      actor_id: auth.userId,
      account_id: id,
      action: "account_notes_updated",
      after: { notes_length: notes.length },
    },
  ]);
  return NextResponse.json({ success: true });
}
