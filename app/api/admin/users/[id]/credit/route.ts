import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  isUuid,
  mapRpcError,
  validateCreditAdjustment,
} from "@/lib/vendor-credit";

/**
 * Sesuaikan kredit vendor manual (+/-) dengan alasan wajib.
 * RPC menjamin saldo tidak minus dan mencatat ledger + audit.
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
  const validated = validateCreditAdjustment(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("adjust_vendor_credit", {
    p_account_id: id,
    p_actor_id: auth.userId,
    p_delta: validated.value.delta,
    p_reason: validated.value.reason,
    p_idempotency_key: validated.value.idempotencyKey,
  });
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-users] credit adjust failed:", error.message);
    }
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const result = data as { balance: number; idempotent_replay?: boolean };
  return NextResponse.json({
    balance: result.balance,
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
