import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import {
  ORDER_COLUMNS,
  ORDER_COLUMNS_GATEWAY,
  ORDER_COLUMNS_LEGACY,
  orderPayload,
} from "@/lib/server-credit";
import { readXenditConfig } from "@/lib/xendit";
import { ensureXenditInvoice, XENDIT_SQL_HINT } from "@/lib/server-xendit";
import {
  isMissingCreditSchema,
  orderSnapshot,
  validateOrderInput,
} from "@/lib/vendor-credit";
import { requireWorkspace, writeWorkspaceAudit } from "@/lib/server-workspace";
import {
  canUpgradeToPackage,
  personalOrderSnapshot,
  validatePersonalOrderInput,
} from "@/lib/personal-package";

/**
 * Checkout manual + riwayat order sendiri, dua produk:
 *
 * - vendor: kredit prabayar (Tahap 4).
 * - pribadi: paket per undangan (Tahap 5). Target opsional adalah
 *   undangan trial (upgrade harga penuh) atau paket lebih rendah
 *   (bayar selisih, masa aktif dihitung ulang). Tanpa target, order
 *   lunas menjadi hak buat 1 undangan.
 *
 * Harga/fitur selalu snapshot server dari lib/plans.ts; browser hanya
 * memilih produk. Idempotency-Key wajib. Akun pending_payment boleh
 * membuat order; suspended/pending_onboarding tidak.
 *
 * Metode xendit: order yang sama dibuat lalu invoice Xendit ditempel
 * dan paymentUrl dikembalikan untuk diarahkan ke halaman pembayaran.
 * Webhook terverifikasi mengaktifkan order lewat RPC konfirmasi yang
 * sama dengan konfirmasi manual; manual tetap cadangan bila gateway
 * belum dikonfigurasi (503 jujur sebelum order dibuat).
 */

const MAX_PENDING_ORDERS = 5;
const PERSONAL_SQL_HINT =
  "Fitur paket pribadi belum diaktifkan. Jalankan supabase/personal_packages.sql di Supabase SQL Editor.";

export async function POST(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { account } = auth;
  const workspaceResolved = await requireWorkspace(auth, request, "checkout");
  if (!workspaceResolved.ok || !workspaceResolved.workspace.isOwnWorkspace) {
    return NextResponse.json(
      { error: "Checkout hanya boleh pemilik workspace. Admin staf hanya melihat order/kredit." },
      { status: 403 }
    );
  }
  if (account.role !== "member") {
    return NextResponse.json(
      { error: "Hanya akun member yang bisa membuat order" },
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
  const isPersonal = account.account_kind === "personal";
  const isVendor = account.account_kind === "vendor";
  if (!isPersonal && !isVendor) {
    return NextResponse.json(
      { error: "Jenis akun belum ditentukan" },
      { status: 403 }
    );
  }

  let productType: "vendor_credit" | "personal_package";
  let productCode: string;
  let credits = 0;
  let amountIdr: number;
  let invitationId: string | null;
  let paymentMethod: string;
  let paymentReference: string | null;
  let idempotencyKey: string;
  let personalSnapshot: ReturnType<typeof personalOrderSnapshot> | null = null;

  if (isVendor) {
    const validated = validateOrderInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const snapshot = orderSnapshot(validated.value.planCode);
    productType = "vendor_credit";
    productCode = validated.value.planCode;
    credits = snapshot.credits;
    amountIdr = snapshot.amountIdr;
    invitationId = validated.value.invitationId;
    paymentMethod = validated.value.paymentMethod;
    paymentReference = validated.value.paymentReference;
    idempotencyKey = validated.value.idempotencyKey;
  } else {
    const validated = validatePersonalOrderInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    productType = "personal_package";
    productCode = validated.value.packageCode;
    invitationId = validated.value.invitationId;
    paymentMethod = validated.value.paymentMethod;
    paymentReference = validated.value.paymentReference;
    idempotencyKey = validated.value.idempotencyKey;
    // Snapshot dihitung setelah target diperiksa (selisih upgrade).
    amountIdr = 0;
  }

  // Target upgrade harus undangan milik sendiri yang memang bisa naik.
  let targetPackageCode: string | null = null;
  if (invitationId) {
    const { data: invitation, error } = await auth.supabase
      .from("invitations")
      .select("id, owner_id, entitlement_type, package_code, deleted_at")
      .eq("id", invitationId)
      .maybeSingle();
    if (error) {
      console.error("[orders] invitation lookup failed:", error.message);
      return NextResponse.json({ error: "Gagal memeriksa undangan" }, { status: 500 });
    }
    if (!invitation || invitation.deleted_at || invitation.owner_id !== auth.userId) {
      return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
    }
    targetPackageCode = invitation.package_code ?? null;
    if (isVendor && invitation.entitlement_type !== "trial") {
      return NextResponse.json(
        { error: "Hanya undangan trial yang bisa menjadi target upgrade" },
        { status: 409 }
      );
    }
    if (
      isPersonal &&
      !canUpgradeToPackage(
        invitation.entitlement_type,
        invitation.package_code,
        productCode as Parameters<typeof canUpgradeToPackage>[2]
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Undangan ini tidak bisa di-upgrade ke paket tersebut. Pilih paket yang lebih tinggi.",
        },
        { status: 409 }
      );
    }
  }

  if (isPersonal) {
    personalSnapshot = personalOrderSnapshot(
      productCode as Parameters<typeof personalOrderSnapshot>[0],
      invitationId ? targetPackageCode : null
    );
    amountIdr = personalSnapshot.amountIdr;
  }

  if (paymentMethod === "xendit") {
    const config = readXenditConfig();
    if (!config.ok) {
      return NextResponse.json({ error: config.error }, { status: 503 });
    }
  }

  // Tempel invoice Xendit ke order pending; kegagalan gateway tidak
  // membatalkan order, pembeli bisa mencoba lagi atau membayar manual.
  const authSupabase = auth.supabase;
  const authUserId = auth.userId;
  const authEmail = auth.account.email;
  async function withPayment(row: Record<string, unknown>) {
    if (paymentMethod !== "xendit" || row.payment_status !== "pending") {
      return { order: orderPayload(row) };
    }
    const ensured = await ensureXenditInvoice({
      supabase: authSupabase,
      request,
      accountId: authUserId,
      payerEmail: authEmail,
      order: row,
    });
    if (!ensured.ok) {
      return { order: orderPayload(row), paymentError: ensured.error };
    }
    return {
      order: orderPayload({
        ...row,
        gateway: "xendit",
        gateway_invoice_id: ensured.invoiceId,
        gateway_invoice_url: ensured.invoiceUrl,
        gateway_status: ensured.status,
      }),
      paymentUrl: ensured.invoiceUrl,
    };
  }

  // Retry idempoten: order dengan kunci yang sama dikembalikan apa adanya.
  let existing = await auth.supabase
    .from("orders")
    .select(ORDER_COLUMNS_GATEWAY)
    .eq("account_id", auth.userId)
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  let gatewaySchemaMissing = false;
  if (existing.error && isMissingCreditSchema(existing.error)) {
    gatewaySchemaMissing = true;
    if (paymentMethod === "xendit") {
      return NextResponse.json({ error: XENDIT_SQL_HINT }, { status: 503 });
    }
    existing = await auth.supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("account_id", auth.userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
  }
  if (existing.error && isMissingCreditSchema(existing.error)) {
    existing = await auth.supabase
      .from("orders")
      .select(ORDER_COLUMNS_LEGACY)
      .eq("account_id", auth.userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existing.error && isMissingCreditSchema(existing.error)) {
      return NextResponse.json(
        {
          error: isPersonal
            ? PERSONAL_SQL_HINT
            : "Fitur kredit belum diaktifkan. Jalankan supabase/vendor_credits.sql di Supabase SQL Editor.",
        },
        { status: 503 }
      );
    }
  }
  if (existing.data) {
    const row = existing.data as Record<string, unknown>;
    if (row.product_type !== productType || row.product_code !== productCode) {
      return NextResponse.json(
        { error: "Kunci idempotensi sudah dipakai untuk order lain" },
        { status: 409 }
      );
    }
    return NextResponse.json({
      ...(await withPayment(row)),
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

  // Satu target hanya boleh punya satu order pending: dua order upgrade
  // untuk undangan yang sama akan saling menabrak saat dikonfirmasi.
  if (invitationId) {
    const { count: targetPending, error: targetError } = await auth.supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("account_id", auth.userId)
      .eq("invitation_id", invitationId)
      .eq("payment_status", "pending");
    if (targetError) {
      console.error("[orders] target pending check failed:", targetError.message);
      return NextResponse.json({ error: "Gagal membuat order" }, { status: 500 });
    }
    if ((targetPending || 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Sudah ada order menunggu pembayaran untuk undangan ini. Selesaikan atau batalkan dulu.",
        },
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
  if (personalSnapshot) {
    insertRow.package_active_months = personalSnapshot.activeMonths;
    insertRow.package_gallery_max = personalSnapshot.galleryMax;
    insertRow.package_background_video = personalSnapshot.backgroundVideo;
    insertRow.previous_package_code = personalSnapshot.previousPackageCode;
  }

  // SQL gateway belum dijalankan: order manual tetap jalan dengan kolom
  // lama (diketahui dari lookup idempotensi di atas, bukan tebakan).
  let { data, error } = await auth.supabase
    .from("orders")
    .insert([insertRow])
    .select((gatewaySchemaMissing ? ORDER_COLUMNS : ORDER_COLUMNS_GATEWAY) as typeof ORDER_COLUMNS)
    .single();
  if (error && isVendor && isMissingCreditSchema(error)) {
    // SQL Tahap 5 belum dijalankan: order vendor tetap jalan dengan
    // kolom lama, snapshot paket pribadi memang belum ada.
    const legacyRow = { ...insertRow };
    delete legacyRow.package_active_months;
    delete legacyRow.package_gallery_max;
    delete legacyRow.package_background_video;
    delete legacyRow.previous_package_code;
    ({ data, error } = await auth.supabase
      .from("orders")
      .insert([legacyRow])
      .select(ORDER_COLUMNS_LEGACY)
      .single());
  }

  if (error) {
    if (isMissingCreditSchema(error)) {
      return NextResponse.json(
        { error: isPersonal ? PERSONAL_SQL_HINT : "Fitur pembayaran belum diaktifkan." },
        { status: 503 }
      );
    }
    // Balapan dua retry bersamaan: yang kalah membaca order pemenang.
    if (error.code === "23505") {
      const retry = await auth.supabase
        .from("orders")
        .select((gatewaySchemaMissing ? ORDER_COLUMNS : ORDER_COLUMNS_GATEWAY) as typeof ORDER_COLUMNS)
        .eq("account_id", auth.userId)
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();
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

  return NextResponse.json(
    await withPayment(data as Record<string, unknown>),
    { status: 201 }
  );
}

export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const resolved = await requireWorkspace(auth, request, "orders:read");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  let { data, error }: {
    data: Record<string, unknown>[] | null;
    error: { code?: string; message: string } | null;
  } = await auth.supabase
    .from("orders")
    .select(ORDER_COLUMNS_GATEWAY)
    .eq("account_id", workspace.ownerId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error && isMissingCreditSchema(error)) {
    ({ data, error } = await auth.supabase
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("account_id", workspace.ownerId)
      .order("created_at", { ascending: false })
      .limit(50));
  }
  if (error && isMissingCreditSchema(error)) {
    ({ data, error } = await auth.supabase
      .from("orders")
      .select(ORDER_COLUMNS_LEGACY)
      .eq("account_id", workspace.ownerId)
      .order("created_at", { ascending: false })
      .limit(50));
  }
  if (error) {
    if (isMissingCreditSchema(error)) {
      return NextResponse.json({ orders: [], creditSchemaMissing: true });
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
    orders: (data || []).map((row) => {
      const payload = orderPayload(row as Record<string, unknown>);
      // Admin staf/impersonasi melihat order tanpa tautan bayar dan
      // referensi pembayaran (checkout tetap milik owner).
      return hidePaymentLink
        ? { ...payload, gatewayInvoiceUrl: null, paymentReference: null }
        : payload;
    }),
  });
}
