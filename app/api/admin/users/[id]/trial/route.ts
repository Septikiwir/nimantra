import { NextResponse } from "next/server";
import { validateTrialAction } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";

/**
 * Perpanjang trial atau beri trial ulang (Tahap 6). Alasan wajib,
 * idempoten per kunci, dan tercatat di audit log oleh RPC.
 */
export async function POST(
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
  const validated = validateTrialAction(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const value = validated.value;
  const rpc =
    value.action === "extend"
      ? auth.supabase.rpc("admin_extend_trial", {
          p_account_id: id,
          p_actor_id: auth.userId,
          p_days: value.days,
          p_reason: value.reason,
          p_idempotency_key: value.idempotencyKey,
        })
      : auth.supabase.rpc("admin_reset_trial", {
          p_account_id: id,
          p_actor_id: auth.userId,
          p_reason: value.reason,
          p_idempotency_key: value.idempotencyKey,
        });
  const { data, error } = await rpc;
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-users] trial action failed:", error.message);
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
  return NextResponse.json({
    action: value.action,
    expiresAt: result.expires_at ?? null,
    archivedTrialInvitations: result.archived_trial_invitations ?? null,
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
