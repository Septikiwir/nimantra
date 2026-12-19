import { NextResponse } from "next/server";
import { statusAfterOnboarding, validateOnboarding } from "@/lib/onboarding";
import { enforceRateLimits } from "@/lib/server-whatsapp";
import { RATE_LIMITS } from "@/lib/whatsapp-claim";
import {
  accountPayload,
  fetchAccountRow,
  requireAccount,
  toAccountRecord,
} from "@/lib/server-auth";

/**
 * Selesaikan onboarding satu layar: jenis akun pribadi/vendor, profil,
 * WhatsApp, dan pilihan mulai (trial/paket/plan). Trial langsung active;
 * pilihan berbayar menjadi pending_payment sampai pembayaran dikonfirmasi
 * admin utama pada tahap order. Role tidak pernah diubah di sini.
 */
export async function POST(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { account } = auth;
  if (account.role !== "member") {
    return NextResponse.json({ account: accountPayload(account) });
  }
  if (account.status !== "pending_onboarding") {
    // Idempotent: onboarding yang sudah selesai tidak diulang/diubah diam-diam.
    return NextResponse.json({ account: accountPayload(account) });
  }

  const body = await request.json().catch(() => null);
  const validated = validateOnboarding(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const value = validated.value;

  // Rate limit persisten submit onboarding. Klaim nomor TIDAK dibuat
  // di sini (hanya saat undangan trial dibuat) dan konflik nomor
  // tidak diperiksa di sini agar onboarding bukan alat enumerasi.
  // Sebelum SQL Tahap 7 dijalankan, onboarding tetap jalan.
  const limited = await enforceRateLimits(
    auth.supabase,
    request,
    "onboarding",
    auth.userId,
    RATE_LIMITS.onboardingAccount,
    RATE_LIMITS.onboardingIp
  );
  if (!limited.ok && !limited.missingSchema) {
    return NextResponse.json(
      { error: limited.error },
      {
        status: limited.status,
        headers: limited.retryAfterSeconds
          ? { "Retry-After": String(limited.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  const update: Record<string, unknown> = {
    account_kind: value.accountKind,
    display_name: value.displayName,
    whatsapp: value.whatsapp,
    business_name: value.businessName || null,
    service_city: value.serviceCity || null,
    signup_intent: value.intent,
    onboarding_completed_at: new Date().toISOString(),
    status: statusAfterOnboarding(value.intent),
    updated_at: new Date().toISOString(),
  };
  let result = await auth.supabase
    .from("accounts")
    .update(update)
    .eq("user_id", account.user_id)
    .eq("status", "pending_onboarding");
  if (
    result.error &&
    /(signup_intent|onboarding_completed_at)/.test(result.error.message)
  ) {
    // SQL onboarding belum dijalankan: simpan tanpa kolom intent.
    delete update.signup_intent;
    delete update.onboarding_completed_at;
    result = await auth.supabase
      .from("accounts")
      .update(update)
      .eq("user_id", account.user_id)
      .eq("status", "pending_onboarding");
  }
  if (result.error) {
    console.error("[onboarding] update failed:", result.error.message);
    return NextResponse.json({ error: "Gagal menyimpan onboarding" }, { status: 500 });
  }

  const refreshed = await fetchAccountRow(auth.supabase, account.user_id);
  if (refreshed.error || !refreshed.data) {
    return NextResponse.json({ error: "Gagal membaca akun" }, { status: 500 });
  }
  return NextResponse.json({
    account: accountPayload(
      toAccountRecord(refreshed.data as Record<string, unknown>, auth.userEmail)
    ),
  });
}
