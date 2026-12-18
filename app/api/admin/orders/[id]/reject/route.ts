import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { orderPayload } from "@/lib/server-credit";
import { isUuid, mapRpcError, validateReason } from "@/lib/vendor-credit";

/** Tolak pembayaran order pending; alasan wajib dan tercatat di audit. */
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
    return NextResponse.json({ error: "Order tidak valid" }, { status: 400 });
  }
  const body = await request.json().catch(() => ({}));
  const validated = validateReason(body, true);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("reject_vendor_order", {
    p_order_id: id,
    p_actor_id: auth.userId,
    p_note: validated.reason,
  });
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-orders] reject failed:", error.message);
    }
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const result = data as {
    order: Record<string, unknown>;
    idempotent_replay?: boolean;
  };
  return NextResponse.json({
    order: orderPayload(result.order),
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
