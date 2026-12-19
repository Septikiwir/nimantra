import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { orderPayload } from "@/lib/server-credit";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";
import { expireXenditInvoice } from "@/lib/server-xendit";

/** Batalkan order pending milik sendiri (RPC transaksional + audit). */
export async function POST(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Order tidak valid" }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("cancel_vendor_order", {
    p_order_id: id,
    p_account_id: auth.userId,
  });
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) console.error("[orders] cancel failed:", error.message);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const result = data as { order: Record<string, unknown>; idempotent_replay?: boolean };
  const invoiceId = result.order.gateway_invoice_id;
  if (typeof invoiceId === "string" && invoiceId) {
    await expireXenditInvoice(invoiceId).catch(() => false);
  }
  return NextResponse.json({
    order: orderPayload(result.order),
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
