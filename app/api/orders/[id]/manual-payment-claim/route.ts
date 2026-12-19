import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { orderPayload } from "@/lib/server-credit";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";
import { MANUAL_PAYMENT_SQL_HINT } from "@/lib/server-manual-payment";

/**
 * Klaim "sudah transfer" untuk order manual milik sendiri (Batch 3).
 * Klaim pertama harus sebelum deadline order; order yang sudah diklaim
 * tepat waktu tidak dikedaluwarsakan otomatis, admin tetap yang
 * mengonfirmasi/menolak. Idempoten.
 */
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
  const body = await request.json().catch(() => null);
  const note =
    body && typeof body.note === "string" ? body.note.trim().slice(0, 300) : null;
  const { data, error } = await auth.supabase.rpc("claim_manual_payment", {
    p_order_id: id,
    p_account_id: auth.userId,
    p_note: note || null,
  });
  if (error) {
    if (
      error.code === "42883" ||
      error.code === "PGRST202" ||
      /claim_manual_payment|manual_payment_claimed/i.test(error.message || "")
    ) {
      return NextResponse.json({ error: MANUAL_PAYMENT_SQL_HINT }, { status: 503 });
    }
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[orders] manual claim failed:", error.message);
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
