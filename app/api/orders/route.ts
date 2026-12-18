import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { ORDER_COLUMNS, orderPayload } from "@/lib/server-credit";
import {
  isMissingCreditSchema,
  orderSnapshot,
  validateOrderInput,
} from "@/lib/vendor-credit";

/**
 * Checkout kredit vendor (pembayaran manual) + riwayat order sendiri.
 *
 * Harga dan kredit adalah snapshot server dari lib/plans.ts; browser
 * hanya memilih plan. Order lahir `pending`; kredit baru terbit saat
 * admin utama mengonfirmasi pembayaran (RPC confirm_vendor_order).
 * Idempotency-Key wajib: retry checkout yang sama tidak membuat order
 * ganda. Akun pending_payment boleh membuat order (itulah jalannya
 * menjadi aktif), akun suspended/pending_onboarding tidak.
 */

const MAX_PENDING_ORDERS = 5;

export async function POST(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { account } = auth;
  if (account.role !== "member" || account.account_kind !== "vendor") {
    return NextResponse.json(
      { error: "Hanya akun vendor yang bisa membeli kredit" },
      { status: 403 }
    );
  }
  if (account.status === "suspended") {
    return NextResponse.json({ error: "Akun dinonaktifkan" }, { status: 403 });
  }
  if (account.status === "pending_onboarding") {
    return NextResponse.json(
      { error: "Selesaikan onboarding terlebih dahulu" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const validated = validateOrderInput(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const input = validated.value;

  // Target upgrade harus undangan trial milik sendiri.
  if (input.invitationId) {
    const { data: invitation, error } = await auth.supabase
      .from("invitations")
      .select("id, owner_id, entitlement_type, deleted_at")
      .eq("id", input.invitationId)
      .maybeSingle();
    if (error) {
      console.error("[orders] invitation lookup failed:", error.message);
      return NextResponse.json({ error: "Gagal memeriksa undangan" }, { status: 500 });
    }
    if (
      !invitation ||
      invitation.deleted_at ||
      invitation.owner_id !== auth.userId
    ) {
      return NextResponse.json(
        { error: "Undangan tidak ditemukan" },
        { status: 404 }
      );
    }
    if (invitation.entitlement_type !== "trial") {
      return NextResponse.json(
        { error: "Hanya undangan trial yang bisa menjadi target upgrade" },
        { status: 409 }
      );
    }
  }

  // Retry idempoten: order dengan kunci yang sama dikembalikan apa adanya.
  const existing = await auth.supabase
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("account_id", auth.userId)
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (existing.error && isMissingCreditSchema(existing.error)) {
    return NextResponse.json(
      {
        error:
          "Fitur kredit belum diaktifkan. Jalankan supabase/vendor_credits.sql di Supabase SQL Editor.",
      },
      { status: 503 }
    );
  }
  if (existing.data) {
    return NextResponse.json({
      order: orderPayload(existing.data as Record<string, unknown>),
      idempotentReplay: true,
    });
  }

  const { count, error: countError } = await auth.supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("account_id", auth.userId)
    .eq("payment_status", "pending");
  if (countError) {
    console.error("[orders] pending count failed:", countError.message);
    return NextResponse.json({ error: "Gagal membuat order" }, { status: 500 });
  }
  if ((count || 0) >= MAX_PENDING_ORDERS) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak order menunggu pembayaran. Selesaikan atau batalkan order sebelumnya.",
      },
      { status: 429 }
    );
  }

  const snapshot = orderSnapshot(input.planCode);
  const { data, error } = await auth.supabase
    .from("orders")
    .insert([
      {
        account_id: auth.userId,
        product_type: "vendor_credit",
        product_code: input.planCode,
        credits: snapshot.credits,
        amount_idr: snapshot.amountIdr,
        invitation_id: input.invitationId,
        payment_method: input.paymentMethod,
        payment_reference: input.paymentReference,
        idempotency_key: input.idempotencyKey,
      },
    ])
    .select(ORDER_COLUMNS)
    .single();

  if (error) {
    // Balapan dua retry bersamaan: yang kalah membaca order pemenang.
    if (error.code === "23505") {
      const retry = await auth.supabase
        .from("orders")
        .select(ORDER_COLUMNS)
        .eq("account_id", auth.userId)
        .eq("idempotency_key", input.idempotencyKey)
        .maybeSingle();
      if (retry.data) {
        return NextResponse.json({
          order: orderPayload(retry.data as Record<string, unknown>),
          idempotentReplay: true,
        });
      }
    }
    console.error("[orders] insert failed:", error.message);
    return NextResponse.json({ error: "Gagal membuat order" }, { status: 500 });
  }

  // Audit pembuatan order (best-effort tidak boleh menggagalkan order;
  // ledger/audit keputusan pembayaran tetap transaksional di RPC).
  await auth.supabase.from("account_audit_log").insert([
    {
      actor_id: auth.userId,
      account_id: auth.userId,
      action: "order_created",
      after: {
        order_id: (data as { id: string }).id,
        product_code: input.planCode,
        credits: snapshot.credits,
        amount_idr: snapshot.amountIdr,
      },
    },
  ]);

  return NextResponse.json(
    { order: orderPayload(data as Record<string, unknown>) },
    { status: 201 }
  );
}

export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { data, error } = await auth.supabase
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("account_id", auth.userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    if (isMissingCreditSchema(error)) {
      return NextResponse.json({ orders: [], creditSchemaMissing: true });
    }
    console.error("[orders] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat order" }, { status: 500 });
  }
  return NextResponse.json({
    orders: (data || []).map((row) =>
      orderPayload(row as Record<string, unknown>)
    ),
  });
}
