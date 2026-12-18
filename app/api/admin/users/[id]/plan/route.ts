import { NextResponse } from "next/server";
import { VENDOR_PLANS, isVendorPlanCode } from "@/lib/plans";
import { requireSuperAdmin } from "@/lib/server-auth";
import { lotPayload } from "@/lib/server-credit";
import { isIdempotencyKey, isUuid, mapRpcError, validateReason } from "@/lib/vendor-credit";

/**
 * Beri plan kredit manual tanpa order (mis. kompensasi / mitra awal).
 * Kredit dan harga snapshot diambil server dari lib/plans.ts.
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
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  if (!isVendorPlanCode(input.planCode)) {
    return NextResponse.json({ error: "Plan tidak valid" }, { status: 400 });
  }
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return NextResponse.json(
      { error: "Kunci idempotensi tidak valid" },
      { status: 400 }
    );
  }
  const validated = validateReason(body, true);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const plan = VENDOR_PLANS[input.planCode];
  const { data, error } = await auth.supabase.rpc("grant_vendor_plan", {
    p_account_id: id,
    p_actor_id: auth.userId,
    p_plan_code: plan.code,
    p_credits: plan.credits,
    p_price_idr: plan.priceIdr,
    p_reason: validated.reason,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-users] grant plan failed:", error.message);
    }
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const result = data as {
    lot: Record<string, unknown>;
    balance: number;
    idempotent_replay?: boolean;
  };
  return NextResponse.json({
    lot: lotPayload(result.lot),
    balance: result.balance,
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
