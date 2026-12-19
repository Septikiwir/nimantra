import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import {
  ORDER_COLUMNS,
  ORDER_COLUMNS_BATCH3,
  ORDER_COLUMNS_GATEWAY,
  ORDER_COLUMNS_LEGACY,
  ORDER_COLUMNS_PROMO,
  orderPayload,
} from "@/lib/server-credit";
import { isManualPaymentMethod } from "@/lib/manual-payment";
import {
  readManualPaymentInstructions,
  sweepExpiredOrders,
} from "@/lib/server-manual-payment";
import { readXenditConfig } from "@/lib/xendit";
import { ensureXenditInvoice, XENDIT_SQL_HINT } from "@/lib/server-xendit";
import {
  isMissingCreditSchema,
  mapRpcError,
  validateOrderInput,
} from "@/lib/vendor-credit";
import { requireWorkspace, writeWorkspaceAudit } from "@/lib/server-workspace";
import { validatePersonalOrderInput } from "@/lib/personal-package";
import { PERSONAL_PACKAGES, type PersonalPackageCode } from "@/lib/plans";
import {
  PROMO_SQL_HINT,
  buildCheckoutQuote,
  consumeCouponAttempt,
  isMissingPromoSchema,
} from "@/lib/server-promo";

/**
 * Checkout + riwayat order sendiri (vendor kredit / paket pribadi)
 * dengan promo/kupon dan prorata upgrade (Batch 4 Tahap 7).
 * Quote server dihitung lib/server-promo.ts, lalu RPC
 * create_checkout_order menghitung ulang atomik, mereservasi kupon,
 * dan menyimpan breakdown subtotal - prorata - diskon = total.
 * Quote basi ditolak 409 dengan rincian baru. Order Rp0 langsung
 * diaktifkan RPC konfirmasi yang sama, tanpa invoice Xendit.
 * Pre-SQL Batch 4: checkout tanpa kupon/prorata jalan jalur lama;
 * kupon/prorata/konversi 503 jujur. Checkout hanya owner workspace.
 */

const MAX_PENDING_ORDERS = 5;

export async function POST(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { account } = auth;
  const workspaceResolved = await requireWorkspace(auth, request, "checkout");
  if (!workspaceResolved.ok || !workspaceResolved.workspace.isOwnWorkspace) {
    return NextResponse.json(
      { error: "Checkout hanya boleh pemilik workspace. Admin staf hanya melihat order/kredit." },
      { status: 403 }
    );
  }
  if (account.role !== "member") {
    return NextResponse.json({ error: "Hanya akun member yang bisa membuat order" }, { status: 403 });
  }
  if (account.status === "suspended") {
    return NextResponse.json({ error: "Akun dinonaktifkan" }, { status: 403 });
  }
  if (account.status === "pending_onboarding") {
    return NextResponse.json({ error: "Selesaikan onboarding terlebih dahulu" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const isPersonal = account.account_kind === "personal";
  const isVendor = account.account_kind === "vendor";
  if (!isPersonal && !isVendor) {
    return NextResponse.json({ error: "Jenis akun belum ditentukan" }, { status: 403 });
  }

  let productType: "vendor_credit" | "personal_package";
  let productCode: string;
  let invitationId: string | null;
  let paymentMethod: string;
  let paymentReference: string | null;
  let idempotencyKey: string;
  let couponCode: string | null;
  let expectedTotalIdr: number | null;
  let vendorMode: "upgrade" | "topup" = "upgrade";
  if (isVendor) {
    const validated = validateOrderInput(body);
    if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });
    productType = "vendor_credit";
    productCode = validated.value.planCode;
    invitationId = validated.value.invitationId;
    paymentMethod = validated.value.paymentMethod;
    paymentReference = validated.value.paymentReference;
    idempotencyKey = validated.value.idempotencyKey;
    couponCode = validated.value.couponCode;
    expectedTotalIdr = validated.value.expectedTotalIdr;
    vendorMode = validated.value.vendorMode;
  } else {
    const validated = validatePersonalOrderInput(body);
    if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });
    productType = "personal_package";
    productCode = validated.value.packageCode;
    invitationId = validated.value.invitationId;
    paymentMethod = validated.value.paymentMethod;
    paymentReference = validated.value.paymentReference;
    idempotencyKey = validated.value.idempotencyKey;
    couponCode = validated.value.couponCode;
    expectedTotalIdr = validated.value.expectedTotalIdr;
  }

  if (couponCode) {
    const limited = await consumeCouponAttempt(auth.supabase, auth.userId);
    if (!limited.ok) return NextResponse.json({ error: limited.error }, { status: limited.status });
  }
  const quoteInput = {
    accountId: auth.userId,
    accountKind: account.account_kind,
    productCode,
    invitationId,
    couponCode,
    vendorMode,
  };
  const quote = await buildCheckoutQuote(auth.supabase, quoteInput);
  if (!quote.ok) {
    return NextResponse.json({ error: quote.error, code: quote.code || null }, { status: quote.status });
  }
  const { breakdown } = quote;
  if (expectedTotalIdr !== null && expectedTotalIdr !== breakdown.totalIdr) {
    return NextResponse.json(
      {
        error: "Harga, nilai prorata, atau saldo kredit berubah sejak quote dibuat. Periksa rincian terbaru lalu coba lagi.",
        code: "QUOTE_STALE",
        breakdown,
      },
      { status: 409 }
    );
  }
  if (paymentMethod === "xendit" && breakdown.totalIdr > 0) {
    const config = readXenditConfig();
    if (!config.ok) return NextResponse.json({ error: config.error }, { status: 503 });
  }

  const authSupabase = auth.supabase;
  const authUserId = auth.userId;
  const authEmail = auth.account.email;
  async function withPayment(row: Record<string, unknown>) {
    if (paymentMethod !== "xendit" || row.payment_status !== "pending" || Number(row.amount_idr) <= 0) {
      return {
        order: orderPayload(row),
        breakdown,
        ...(isManualPaymentMethod(paymentMethod) && row.payment_status === "pending"
          ? { manualPayment: readManualPaymentInstructions() }
          : {}),
      };
    }
    const ensured = await ensureXenditInvoice({
      supabase: authSupabase,
      request,
      accountId: authUserId,
      payerEmail: authEmail,
      order: row,
    });
    if (!ensured.ok) return { order: orderPayload(row), breakdown, paymentError: ensured.error };
    return {
      order: orderPayload({
        ...row,
        gateway: "xendit",
        gateway_invoice_id: ensured.invoiceId,
        gateway_invoice_url: ensured.invoiceUrl,
        gateway_status: ensured.status,
      }),
      breakdown,
      paymentUrl: ensured.invoiceUrl,
    };
  }

  async function activateZeroOrder(row: Record<string, unknown>) {
    const rpcName = productType === "personal_package" ? "confirm_personal_order" : "confirm_vendor_order";
    const { data, error } = await authSupabase.rpc(rpcName, {
      p_order_id: row.id,
      p_actor_id: null,
      p_note: "Order Rp0: nilai prorata/kupon menutup harga paket.",
    });
    if (error) {
      const mapped = mapRpcError(error);
      return NextResponse.json(
        { error: mapped.error, code: "QUOTE_STALE", order: orderPayload(row), breakdown },
        { status: mapped.status === 500 ? 409 : mapped.status }
      );
    }
    const result = data as { order: Record<string, unknown>; result?: string };
    if (result.result === "expired") {
      return NextResponse.json(
        { error: "Order kedaluwarsa. Buat order baru.", order: orderPayload(result.order), breakdown },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { order: orderPayload(result.order), breakdown, activatedZeroOrder: true },
      { status: 201 }
    );
  }

  if (!quote.promoSchemaMissing) {
    const { data, error } = await auth.supabase.rpc("create_checkout_order", {
      p_account_id: auth.userId,
      p_product_type: productType,
      p_product_code: productCode,
      p_invitation_id: invitationId,
      p_payment_method: paymentMethod,
      p_payment_reference: paymentReference,
      p_idempotency_key: idempotencyKey,
      p_coupon_code: couponCode,
      p_vendor_mode: vendorMode,
      p_expected_total_idr: expectedTotalIdr,
    });
    if (error) {
      if (isMissingPromoSchema(error)) {
        return NextResponse.json({ error: PROMO_SQL_HINT }, { status: 503 });
      }
      const mapped = mapRpcError(error);
      if (mapped.status >= 500) console.error("[orders] create_checkout_order failed:", error.message);
      if ((error.message || "").startsWith("QUOTE_STALE")) {
        const fresh = await buildCheckoutQuote(auth.supabase, quoteInput);
        return NextResponse.json(
          { error: mapped.error, code: "QUOTE_STALE", breakdown: fresh.ok ? fresh.breakdown : breakdown },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    }
    const result = data as { order: Record<string, unknown>; idempotent_replay?: boolean };
    const row = result.order;
    if (Number(row.amount_idr) === 0 && row.payment_status === "pending") {
      return activateZeroOrder(row);
    }
    return NextResponse.json(
      { ...(await withPayment(row)), idempotentReplay: Boolean(result.idempotent_replay) },
      { status: result.idempotent_replay ? 200 : 201 }
    );
  }

  // Pre-SQL Batch 4: hanya checkout tanpa kupon/prorata/konversi.
  if (couponCode || breakdown.prorataCreditIdr > 0 || breakdown.vendorConversion) {
    return NextResponse.json({ error: PROMO_SQL_HINT }, { status: 503 });
  }
  const amountIdr = breakdown.subtotalIdr;
  const credits = quote.credits;
  let existing = await auth.supabase
    .from("orders").select(ORDER_COLUMNS_GATEWAY)
    .eq("account_id", auth.userId).eq("idempotency_key", idempotencyKey).maybeSingle();
  let gatewaySchemaMissing = false;
  if (existing.error && isMissingCreditSchema(existing.error)) {
    gatewaySchemaMissing = true;
    if (paymentMethod === "xendit") return NextResponse.json({ error: XENDIT_SQL_HINT }, { status: 503 });
    existing = await auth.supabase
      .from("orders").select(ORDER_COLUMNS)
      .eq("account_id", auth.userId).eq("idempotency_key", idempotencyKey).maybeSingle();
  }
  if (existing.error && isMissingCreditSchema(existing.error)) {
    existing = await auth.supabase
      .from("orders").select(ORDER_COLUMNS_LEGACY)
      .eq("account_id", auth.userId).eq("idempotency_key", idempotencyKey).maybeSingle();
    if (existing.error && isMissingCreditSchema(existing.error)) {
      return NextResponse.json(
        { error: "Fitur pembayaran belum diaktifkan. Jalankan SQL tahap terkait di Supabase SQL Editor." },
        { status: 503 }
      );
    }
  }
  if (existing.data) {
    const row = existing.data as Record<string, unknown>;
    if (row.product_type !== productType || row.product_code !== productCode) {
      return NextResponse.json({ error: "Kunci idempotensi sudah dipakai untuk order lain" }, { status: 409 });
    }
    return NextResponse.json({ ...(await withPayment(row)), idempotentReplay: true });
  }
  const { count, error: countError } = await auth.supabase
    .from("orders").select("id", { count: "exact", head: true })
    .eq("account_id", auth.userId).eq("payment_status", "pending");
  if (countError) {
    console.error("[orders] pending count failed:", countError.message);
    return NextResponse.json({ error: "Gagal membuat order" }, { status: 500 });
  }
  if ((count || 0) >= MAX_PENDING_ORDERS) {
    return NextResponse.json(
      { error: "Terlalu banyak order menunggu pembayaran. Selesaikan atau batalkan order sebelumnya." },
      { status: 429 }
    );
  }
  if (invitationId) {
    const { count: targetPending, error: targetError } = await auth.supabase
      .from("orders").select("id", { count: "exact", head: true })
      .eq("account_id", auth.userId).eq("invitation_id", invitationId).eq("payment_status", "pending");
    if (targetError) {
      console.error("[orders] target pending check failed:", targetError.message);
      return NextResponse.json({ error: "Gagal membuat order" }, { status: 500 });
    }
    if ((targetPending || 0) > 0) {
      return NextResponse.json(
        { error: "Sudah ada order menunggu pembayaran untuk undangan ini. Selesaikan atau batalkan dulu." },
        { status: 409 }
      );
    }
  }
  const insertRow: Record<string, unknown> = {
    account_id: auth.userId,
    product_type: productType,
    product_code: productCode,
    credits,
    amount_idr: amountIdr,
    invitation_id: invitationId,
    payment_method: paymentMethod,
    payment_reference: paymentReference,
    idempotency_key: idempotencyKey,
  };
  if (isPersonal) {
    const plan = PERSONAL_PACKAGES[productCode as PersonalPackageCode];
    insertRow.package_active_months = plan.activeMonths;
    insertRow.package_gallery_max = plan.galleryMax;
    insertRow.package_background_video = plan.backgroundVideo;
    insertRow.previous_package_code = quote.previousPackageCode;
  }
  let { data, error } = await auth.supabase
    .from("orders").insert([insertRow])
    .select((gatewaySchemaMissing ? ORDER_COLUMNS : ORDER_COLUMNS_GATEWAY) as typeof ORDER_COLUMNS)
    .single();
  if (error && isVendor && isMissingCreditSchema(error)) {
    const legacyRow = { ...insertRow };
    delete legacyRow.package_active_months;
    delete legacyRow.package_gallery_max;
    delete legacyRow.package_background_video;
    delete legacyRow.previous_package_code;
    ({ data, error } = await auth.supabase
      .from("orders").insert([legacyRow]).select(ORDER_COLUMNS_LEGACY).single());
  }
  if (error) {
    if (isMissingCreditSchema(error)) {
      return NextResponse.json({ error: "Fitur pembayaran belum diaktifkan." }, { status: 503 });
    }
    if (error.code === "23505") {
      const retry = await auth.supabase
        .from("orders")
        .select((gatewaySchemaMissing ? ORDER_COLUMNS : ORDER_COLUMNS_GATEWAY) as typeof ORDER_COLUMNS)
        .eq("account_id", auth.userId).eq("idempotency_key", idempotencyKey).maybeSingle();
      if (retry.data) {
        return NextResponse.json({
          ...(await withPayment(retry.data as Record<string, unknown>)),
          idempotentReplay: true,
        });
      }
    }
    console.error("[orders] insert failed:", error.message);
    return NextResponse.json({ error: "Gagal membuat order" }, { status: 500 });
  }
  await auth.supabase.from("account_audit_log").insert([
    {
      actor_id: auth.userId,
      account_id: auth.userId,
      action: "order_created",
      after: {
        order_id: (data as { id: string }).id,
        product_type: productType,
        product_code: productCode,
        credits,
        amount_idr: amountIdr,
        invitation_id: invitationId,
      },
    },
  ]);
  return NextResponse.json(await withPayment(data as Record<string, unknown>), { status: 201 });
}

export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const resolved = await requireWorkspace(auth, request, "orders:read");
  if (!resolved.ok) return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  const { workspace } = resolved;
  // Order pending yang melewati deadline dikedaluwarsakan sebelum daftar
  // dibaca (kecuali impersonasi baca-saja; cron/admin tetap menyapu).
  if (!workspace.impersonation) {
    await sweepExpiredOrders(auth.supabase, workspace.ownerId);
  }
  const columnSets = [ORDER_COLUMNS_BATCH3, ORDER_COLUMNS_PROMO, ORDER_COLUMNS_GATEWAY, ORDER_COLUMNS, ORDER_COLUMNS_LEGACY];
  let data: Record<string, unknown>[] | null = null;
  let error: { code?: string; message: string } | null = null;
  for (const columns of columnSets) {
    const result = await auth.supabase
      .from("orders").select(columns)
      .eq("account_id", workspace.ownerId)
      .order("created_at", { ascending: false }).limit(50);
    data = result.data as Record<string, unknown>[] | null;
    error = result.error;
    if (!error) break;
    if (!isMissingCreditSchema(error) && !isMissingPromoSchema(error)) break;
  }
  if (error) {
    if (isMissingCreditSchema(error) || isMissingPromoSchema(error)) {
      return NextResponse.json({ orders: [], creditSchemaMissing: true, xenditEnabled: readXenditConfig().ok });
    }
    console.error("[orders] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat order" }, { status: 500 });
  }
  if (workspace.impersonation) {
    await writeWorkspaceAudit(auth.supabase, {
      actorId: auth.userId,
      ownerAccountId: workspace.ownerId,
      action: "impersonation_sensitive_read",
      role: "impersonation",
      after: { scope: "orders" },
      reason: workspace.impersonation.reason,
    });
  }
  const hidePaymentLink = !workspace.isOwnWorkspace;
  return NextResponse.json({
    xenditEnabled: readXenditConfig().ok,
    // Tujuan transfer hanya untuk owner workspace sendiri, bukan staf.
    manualPayment: hidePaymentLink ? null : readManualPaymentInstructions(),
    orders: (data || []).map((row) => {
      const payload = orderPayload(row);
      return hidePaymentLink
        ? {
            ...payload,
            gatewayInvoiceUrl: null,
            paymentReference: null,
            // Kode kupon owner tidak boleh dipakai ulang staf untuk
            // akunnya sendiri; id invoice gateway juga data owner.
            couponCode: null,
            gatewayInvoiceId: null,
          }
        : payload;
    }),
  });
}
