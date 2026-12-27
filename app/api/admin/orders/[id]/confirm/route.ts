import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireSuperAdmin } from "@/lib/server-auth";
import { lotPayload, orderPayload } from "@/lib/server-credit";
import { isUuid, mapRpcError, validateReason } from "@/lib/vendor-credit";

/**
 * Konfirmasi pembayaran manual oleh admin utama, dispatch per produk:
 * kredit vendor menerbitkan lot; paket pribadi mengaktifkan target
 * undangan atau hak buat 1 undangan. Keduanya atomik di RPC dan
 * idempoten: konfirmasi ulang order paid tidak menggandakan apa pun.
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
    return NextResponse.json({ error: "Order tidak valid" }, { status: 400 });
  }
  const body = await request.json().catch(() => ({}));
  const validated = validateReason(body, false);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const { data: orderRow, error: lookupError } = await auth.supabase
    .from("orders")
    .select("id, product_type")
    .eq("id", id)
    .maybeSingle();
  if (lookupError) {
    console.error("[admin-orders] confirm lookup failed:", lookupError.message);
    return NextResponse.json({ error: "Gagal memeriksa order" }, { status: 500 });
  }
  if (!orderRow) {
    return NextResponse.json({ error: "Order tidak ditemukan" }, { status: 404 });
  }
  const rpcName =
    orderRow.product_type === "personal_package"
      ? "confirm_personal_order"
      : "confirm_vendor_order";
  const { data, error } = await auth.supabase.rpc(rpcName, {
    p_order_id: id,
    p_actor_id: auth.userId,
    p_note: validated.reason || null,
  });
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-orders] confirm failed:", error.message);
    }
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const result = data as {
    order: Record<string, unknown>;
    lot?: Record<string, unknown>;
    trial_upgraded?: boolean;
    activated?: boolean;
    idempotent_replay?: boolean;
    result?: string;
  };
  if (result.result === "expired") {
    return NextResponse.json(
      {
        error: "Order kedaluwarsa dan reservasi kuponnya dilepas. Minta pembeli membuat order baru.",
        order: orderPayload(result.order),
      },
      { status: 409 }
    );
  }
  if (result.trial_upgraded || result.activated) {
    revalidateTag("invitations", "max");
  }
  return NextResponse.json({
    order: orderPayload(result.order),
    lot: result.lot ? lotPayload(result.lot) : null,
    trialUpgraded: Boolean(result.trial_upgraded),
    activated: Boolean(result.activated),
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
