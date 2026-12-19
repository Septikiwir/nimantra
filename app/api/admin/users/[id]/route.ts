import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  creditSummaryPayload,
  fetchCreditSummary,
  ORDER_COLUMNS,
  orderPayload,
} from "@/lib/server-credit";
import { isUuid } from "@/lib/vendor-credit";
import { fetchOwnClaim } from "@/lib/server-whatsapp";
import { toAccountRecord } from "@/lib/server-auth";
import {
  fetchBrandingProfile,
  fetchStorageUsage,
  resolveAccountPlan,
} from "@/lib/server-entitlements";
import { PLAN_LABEL } from "@/lib/entitlements";
import { userPayload } from "../route";

const USER_COLUMNS =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, whatsapp, business_name, service_city, signup_intent, onboarding_completed_at, trial_started_at, trial_invitation_id, source_lead_id, invited_at, storage_quota_override_bytes, notes, suspend_reason, created_at, updated_at";
const USER_COLUMNS_LEGACY =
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

  let { data: account, error } = await auth.supabase
    .from("accounts")
    .select(USER_COLUMNS)
    .eq("user_id", id)
    .maybeSingle();
  if (
    error &&
    /(onboarding_completed_at|trial_started_at|source_lead_id|invited_at|storage_quota_override_bytes)/.test(error.message || "")
  ) {
    ({ data: account, error } = await auth.supabase
      .from("accounts")
      .select(USER_COLUMNS_LEGACY)
      .eq("user_id", id)
      .maybeSingle());
  }
  if (error) {
    console.error("[admin-users] detail failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat akun" }, { status: 500 });
  }
  if (!account) {
    return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
  }

  const [credit, orders, invitations, ledger, audit, trialQuery, entitlementQuery] = await Promise.all([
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
    auth.supabase
      .from("invitations")
      .select("id, slug, is_active, expires_at, deleted_at")
      .eq("owner_id", id)
      .eq("entitlement_type", "trial")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    auth.supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("account_id", id)
      .eq("product_type", "personal_package")
      .eq("payment_status", "paid")
      .is("invitation_id", null)
      .is("consumed_at", null)
      .order("created_at", { ascending: true })
      .limit(50),
  ]);

  const detailError =
    orders.error || invitations.error || ledger.error || audit.error ||
    trialQuery.error || entitlementQuery.error;
  if (detailError) {
    console.error("[admin-users] detail parts failed:", detailError.message);
    return NextResponse.json(
      { error: "Gagal memuat detail akun secara lengkap" },
      { status: 500 }
    );
  }

  // Identitas aktor audit agar admin utama tahu siapa mengubah apa.
  const actorIds = [
    ...new Set(
      (audit.data || [])
        .map((row) => row.actor_id)
        .filter((value): value is string => typeof value === "string")
    ),
  ];
  const actorEmails = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: actors } = await auth.supabase
      .from("accounts")
      .select("user_id, email")
      .in("user_id", actorIds);
    for (const actor of actors || []) {
      actorEmails.set(String(actor.user_id), String(actor.email || ""));
    }
  }
  const trialInvitation = trialQuery.data || null;
  // Status klaim nomor trial (tersamar; hash tidak pernah dipilih).
  const claimResult = await fetchOwnClaim(auth.supabase, id);
  const whatsappClaim = claimResult.ok
    ? claimResult.claim
      ? {
          status: claimResult.claim.status,
          source: claimResult.claim.source,
          claimedAt: claimResult.claim.claimed_at,
          releasedAt: claimResult.claim.released_at,
        }
      : { status: "none", source: null, claimedAt: null, releasedAt: null }
    : {
        status: claimResult.missingSchema ? "schema_missing" : "unknown",
        source: null,
        claimedAt: null,
        releasedAt: null,
      };
  const entitlements = entitlementQuery.data || [];

  // Storage + branding Batch 2 untuk detail admin utama.
  const accountRecord = toAccountRecord(
    account as Record<string, unknown>
  );
  const plan = await resolveAccountPlan(auth.supabase, accountRecord);
  const usage = await fetchStorageUsage(auth.supabase, accountRecord, plan);
  const brandingResult = await fetchBrandingProfile(auth.supabase, id);
  const storage = {
    plan,
    planLabel: PLAN_LABEL[plan],
    usedBytes: usage.committedBytes + usage.reservedBytes,
    committedBytes: usage.committedBytes,
    reservedBytes: usage.reservedBytes,
    legacyBytes: usage.legacyBytes,
    legacyCount: usage.legacyCount,
    objectCount: usage.objectCount,
    quotaBytes: usage.quotaBytes,
    remainingBytes:
      usage.quotaBytes === null
        ? null
        : Math.max(
            0,
            usage.quotaBytes - usage.committedBytes - usage.reservedBytes
          ),
    overrideBytes: usage.overrideBytes,
    schemaMissing: usage.schemaMissing,
  };
  const brandingProfile = brandingResult.ok ? brandingResult.profile : null;

  return NextResponse.json({
    user: {
      ...userPayload(account as Record<string, unknown>),
      notes: (account as Record<string, unknown>).notes ?? null,
      suspendReason: (account as Record<string, unknown>).suspend_reason ?? null,
    },
    whatsappClaim,
    storage,
    brandingProfile,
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
    trialInvitation: trialInvitation
      ? {
          id: trialInvitation.id,
          slug: trialInvitation.slug,
          isActive: trialInvitation.is_active,
          expiresAt: trialInvitation.expires_at,
          deletedAt: trialInvitation.deleted_at,
        }
      : null,
    entitlements: entitlements.map((row) =>
      orderPayload(row as Record<string, unknown>)
    ),
    audit: (audit.data || []).map((row) => ({
      id: row.id,
      actorId: row.actor_id,
      actorEmail: row.actor_id ? actorEmails.get(String(row.actor_id)) || null : null,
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
