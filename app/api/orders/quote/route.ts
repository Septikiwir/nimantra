import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { requireWorkspace } from "@/lib/server-workspace";
import {
  buildCheckoutQuote,
  consumeCouponAttempt,
} from "@/lib/server-promo";
import { validateCheckoutExtras } from "@/lib/promo-prorata";
import { isPersonalPackageCode, isVendorPlanCode } from "@/lib/plans";
import { isUuid } from "@/lib/vendor-credit";

/**
 * Quote checkout Batch 4: rincian subtotal, kredit prorata, diskon
 * kupon, dan total sebelum bayar. Hanya pemilik workspace (checkout
 * tetap owner; admin staf/operator/impersonasi ditolak). Quote berlaku
 * 15 menit sebagai penjaga basi; order dibuat dengan hitung ulang
 * atomik di RPC create_checkout_order. Percobaan kode promo dibatasi
 * rate limit per akun dan error kupon generik anti-enumerasi.
 */
export async function POST(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const workspaceResolved = await requireWorkspace(auth, request, "checkout");
  if (!workspaceResolved.ok || !workspaceResolved.workspace.isOwnWorkspace) {
    return NextResponse.json(
      { error: "Checkout hanya boleh pemilik workspace. Admin staf hanya melihat order/kredit." },
      { status: 403 }
    );
  }
  if (auth.account.role !== "member") {
    return NextResponse.json(
      { error: "Hanya akun member yang bisa membuat order" },
      { status: 403 }
    );
  }
  if (auth.account.status === "suspended") {
    return NextResponse.json({ error: "Akun dinonaktifkan" }, { status: 403 });
  }
  if (auth.account.status === "pending_onboarding") {
    return NextResponse.json(
      { error: "Selesaikan onboarding terlebih dahulu" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const isPersonal = auth.account.account_kind === "personal";
  const productCode = isPersonal ? input.packageCode : input.planCode;
  if (
    (isPersonal && !isPersonalPackageCode(productCode)) ||
    (!isPersonal && !isVendorPlanCode(productCode))
  ) {
    return NextResponse.json(
      { error: isPersonal ? "Pilih paket pribadi terlebih dahulu" : "Pilih paket kredit terlebih dahulu" },
      { status: 400 }
    );
  }
  let invitationId: string | null = null;
  if (input.invitationId != null && input.invitationId !== "") {
    if (!isUuid(input.invitationId)) {
      return NextResponse.json({ error: "Undangan target tidak valid" }, { status: 400 });
    }
    invitationId = input.invitationId;
  }
  const extras = validateCheckoutExtras(input);
  if (!extras.ok) {
    return NextResponse.json({ error: extras.error }, { status: 400 });
  }
  if (extras.couponCode) {
    const limited = await consumeCouponAttempt(auth.supabase, auth.userId);
    if (!limited.ok) {
      return NextResponse.json({ error: limited.error }, { status: limited.status });
    }
  }

  const quote = await buildCheckoutQuote(auth.supabase, {
    accountId: auth.userId,
    accountKind: auth.account.account_kind,
    productCode: productCode as string,
    invitationId,
    couponCode: extras.couponCode,
    vendorMode: extras.vendorMode,
  });
  if (!quote.ok) {
    return NextResponse.json(
      { error: quote.error, code: quote.code || null },
      { status: quote.status }
    );
  }
  return NextResponse.json({
    breakdown: quote.breakdown,
    credits: quote.credits,
    promoSchemaMissing: quote.promoSchemaMissing,
  });
}
