import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { escapeIlike, validateInvitationAdminAction } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";

/**
 * Aksi admin utama pada satu undangan milik akun: aktifkan, nonaktifkan,
 * perpanjang masa aktif, atau alihkan kepemilikan ke akun terdaftar lain.
 * Semua alasan wajib, idempoten, dan teraudit di RPC.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id?: string; invitationId?: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id, invitationId } = await context.params;
  if (!isUuid(id) || !isUuid(invitationId)) {
    return NextResponse.json({ error: "Akun/undangan tidak valid" }, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  const validated = validateInvitationAdminAction(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const value = validated.value;

  // Undangan harus benar-benar milik akun pada URL, bukan tebakan browser.
  const { data: invitation, error: lookupError } = await auth.supabase
    .from("invitations")
    .select("id, owner_id, slug")
    .eq("id", invitationId)
    .maybeSingle();
  if (lookupError) {
    console.error("[admin-users] invitation lookup failed:", lookupError.message);
    return NextResponse.json({ error: "Gagal memeriksa undangan" }, { status: 500 });
  }
  if (!invitation || invitation.owner_id !== id) {
    return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
  }

  let rpc;
  if (value.action === "transfer") {
    let targetAccountId = value.targetAccountId;
    if (!targetAccountId && value.targetEmail) {
      const { data: target } = await auth.supabase
        .from("accounts")
        .select("user_id")
        .ilike("email", escapeIlike(value.targetEmail))
        .maybeSingle();
      targetAccountId = target?.user_id ?? null;
      if (!targetAccountId) {
        return NextResponse.json(
          { error: "Email tujuan belum terdaftar sebagai akun ulemika" },
          { status: 404 }
        );
      }
    }
    rpc = auth.supabase.rpc("admin_transfer_invitation", {
      p_invitation_id: invitationId,
      p_expected_owner_id: id,
      p_target_account_id: targetAccountId,
      p_actor_id: auth.userId,
      p_reason: value.reason,
      p_idempotency_key: value.idempotencyKey,
    });
  } else {
    rpc = auth.supabase.rpc("admin_set_invitation_state", {
      p_invitation_id: invitationId,
      p_expected_owner_id: id,
      p_actor_id: auth.userId,
      p_action: value.action,
      p_days: value.action === "extend" ? value.days : null,
      p_reason: value.reason,
      p_idempotency_key: value.idempotencyKey,
    });
  }

  const { data, error } = await rpc;
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-users] invitation action failed:", error.message);
    }
    return NextResponse.json(
      {
        error:
          mapped.status === 503
            ? "Fitur admin utama Tahap 6 belum diaktifkan. Jalankan supabase/admin_main_stage6.sql di Supabase SQL Editor."
            : mapped.error,
      },
      { status: mapped.status }
    );
  }
  const result = (data || {}) as Record<string, unknown>;
  const inv = (result.invitation || {}) as Record<string, unknown>;
  const resolvedSlug = String(inv.slug ?? invitation.slug);
  revalidateTag(`invitation:${resolvedSlug}`, "max");
  return NextResponse.json({
    action: value.action,
    invitation: {
      id: inv.id ?? invitationId,
      slug: inv.slug ?? invitation.slug,
      ownerId: inv.owner_id ?? null,
      isActive: inv.is_active ?? null,
      expiresAt: inv.expires_at ?? null,
    },
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
