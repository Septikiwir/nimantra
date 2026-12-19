import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { orderPayload } from "@/lib/server-credit";
import { isMissingCreditSchema, isUuid } from "@/lib/vendor-credit";
import { parseXenditWebhook, readXenditConfig } from "@/lib/xendit";
import {
  applyXenditEvent,
  ensureXenditInvoice,
  findXenditInvoice,
  XENDIT_SQL_HINT,
} from "@/lib/server-xendit";

/**
 * Buat/ambil tautan bayar Xendit untuk order pending milik sendiri.
 * Idempoten: order yang sudah punya invoice mengembalikan tautan yang
 * sama. Bila invoice ternyata sudah PAID tetapi webhook belum sampai,
 * status direkonsiliasi dari API Xendit dan diterapkan lewat RPC yang
 * sama, jadi aktivasi tidak bergantung webhook semata.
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
  const { data: order, error } = await auth.supabase
    .from("orders")
    .select(
      "id, account_id, product_type, product_code, credits, amount_idr, invitation_id, payment_method, payment_status, payment_reference, confirmed_at, rejected_at, decision_note, expires_at, created_at, updated_at, gateway, gateway_invoice_id, gateway_external_id, gateway_invoice_url, gateway_status, gateway_paid_amount_idr, gateway_payment_method, gateway_payment_channel, gateway_expires_at, refunded_at, refund_amount_idr"
    )
    .eq("id", id)
    .eq("account_id", auth.userId)
    .maybeSingle();
  if (error) {
    if (isMissingCreditSchema(error)) {
      return NextResponse.json({ error: XENDIT_SQL_HINT }, { status: 503 });
    }
    console.error("[orders] pay lookup failed:", error.message);
    return NextResponse.json({ error: "Gagal memeriksa order" }, { status: 500 });
  }
  if (!order) {
    return NextResponse.json({ error: "Order tidak ditemukan" }, { status: 404 });
  }
  const row = order as Record<string, unknown>;
  if (row.payment_status === "paid") {
    return NextResponse.json({ order: orderPayload(row), alreadyPaid: true });
  }
  if (row.payment_status === "pending" && Number(row.amount_idr) <= 0) {
    return NextResponse.json(
      { error: "Order Rp0 tidak memerlukan pembayaran Xendit. Hubungi admin utama bila belum aktif.", order: orderPayload(row) },
      { status: 409 }
    );
  }
  if (row.payment_status !== "pending") {
    return NextResponse.json(
      { error: "Order ini sudah diputuskan. Buat order baru untuk membayar." },
      { status: 409 }
    );
  }
  // Order pending yang melewati deadline tidak dibuatkan invoice baru
  // (Batch 3): kedaluwarsakan lewat sweep, lalu minta order baru.
  const expiresAt = typeof row.expires_at === "string" ? Date.parse(row.expires_at) : NaN;
  if (Number.isFinite(expiresAt) && expiresAt <= Date.now() && !row.gateway_invoice_id) {
    const { sweepExpiredOrders } = await import("@/lib/server-manual-payment");
    await sweepExpiredOrders(auth.supabase, auth.userId);
    return NextResponse.json(
      { error: "Order ini sudah melewati batas pembayaran dan kedaluwarsa. Buat order baru untuk membayar." },
      { status: 409 }
    );
  }

  // Rekonsiliasi: invoice lama mungkin sudah dibayar/kedaluwarsa.
  const configResult = readXenditConfig();
  if (configResult.ok && typeof row.gateway_external_id === "string") {
    const invoice = await findXenditInvoice(
      configResult.config,
      row.gateway_external_id
    );
    if (invoice && invoice.status !== "PENDING") {
      const event = parseXenditWebhook({
        id: invoice.id,
        external_id: invoice.external_id,
        status: invoice.status,
        amount: invoice.amount,
        paid_amount: invoice.status === "PAID" || invoice.status === "SETTLED"
          ? invoice.amount
          : undefined,
      });
      if (event) {
        const applied = await applyXenditEvent(auth.supabase, event, {
          source: "reconciliation",
          invoice_id: invoice.id,
          status: invoice.status,
        });
        if (applied.ok && applied.order) {
          return NextResponse.json({
            order: orderPayload(applied.order),
            result: applied.result,
          });
        }
      }
    }
  }

  const ensured = await ensureXenditInvoice({
    supabase: auth.supabase,
    request,
    accountId: auth.userId,
    payerEmail: auth.account.email,
    order: row,
  });
  if (!ensured.ok) {
    return NextResponse.json({ error: ensured.error }, { status: ensured.status });
  }
  return NextResponse.json({
    order: orderPayload(row),
    paymentUrl: ensured.invoiceUrl,
    gatewayStatus: ensured.status,
  });
}
