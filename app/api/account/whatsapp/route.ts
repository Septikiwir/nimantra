import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import {
  enforceRateLimits,
  hashWhatsappClaim,
  isMissingStage7Schema,
  whatsappPepper,
  whatsappStatusForAccount,
} from "@/lib/server-whatsapp";
import {
  RATE_LIMITS,
  WHATSAPP_CLAIM_CONFLICT_MESSAGE,
  WHATSAPP_INVALID_MESSAGE,
  maskWhatsapp,
  normalizeIndonesianWhatsapp,
} from "@/lib/whatsapp-claim";

/**
 * Status klaim nomor WhatsApp milik akun login sendiri.
 * Hash tidak pernah dikembalikan; nomor tampil tersamar.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const status = await whatsappStatusForAccount(auth.supabase, auth.account);
  return NextResponse.json({ whatsapp: status });
}

/**
 * Ganti nomor WhatsApp kontak.
 *
 * - Nomor kontak selalu boleh diganti (termasuk akun berbayar dan
 *   nomor bersama); yang dibatasi hanya klaim trial.
 * - Bila trial akun ini sudah terpakai (trial lama) dan nomor bebas,
 *   klaim dicatat sekarang agar nomor itu tidak dipakai trial akun
 *   lain. Konflik tidak menghalangi akses lama.
 * - Bila trial masih tersedia, klaim TIDAK dibuat di sini — klaim
 *   hanya saat undangan trial benar-benar dibuat. Konflik yang
 *   diketahui sejak awal diperingatkan generik agar pengguna tidak
 *   mengisi form undangan dulu baru gagal; endpoint ini di-rate-limit
 *   ketat per akun+IP agar tidak jadi alat enumerasi nomor.
 * - Ganti nomor tidak memberi trial baru.
 */
export async function PUT(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json().catch(() => null);
  const normalized = normalizeIndonesianWhatsapp(
    body && typeof body === "object" ? (body as Record<string, unknown>).whatsapp : null
  );
  if (!normalized) {
    return NextResponse.json({ error: WHATSAPP_INVALID_MESSAGE }, { status: 400 });
  }

  const limited = await enforceRateLimits(
    auth.supabase,
    request,
    "whatsapp_update",
    auth.userId,
    RATE_LIMITS.whatsappUpdateAccount,
    RATE_LIMITS.whatsappUpdateIp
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
  const schemaMissing = !limited.ok && limited.missingSchema;

  const { error: updateError } = await auth.supabase
    .from("accounts")
    .update({ whatsapp: normalized, updated_at: new Date().toISOString() })
    .eq("user_id", auth.userId);
  if (updateError) {
    console.error("[whatsapp] contact update failed:", updateError.message);
    return NextResponse.json({ error: "Gagal menyimpan nomor" }, { status: 500 });
  }

  let claimResult: string = schemaMissing ? "schema_missing" : "not_checked";
  const pepper = whatsappPepper();
  if (!schemaMissing && !pepper) {
    claimResult = "pepper_missing";
  } else if (!schemaMissing && pepper) {
    const phoneHash = hashWhatsappClaim(normalized, pepper);
    // Klaim legacy hanya untuk nomor yang sudah tercatat di akun
    // sebelum perubahan ini; nomor baru yang dimasukkan akun yang
    // trialnya habis tidak boleh meracuni klaim pemilik aslinya.
    const numberOnFile =
      normalizeIndonesianWhatsapp(auth.account.whatsapp || "") === normalized;
    if (auth.account.trial_state !== "available" && !numberOnFile) {
      claimResult = "not_checked";
    } else if (auth.account.trial_state !== "available") {
      const { data, error } = await auth.supabase.rpc(
        "record_legacy_whatsapp_claim",
        { p_account_id: auth.userId, p_phone_hash: phoneHash }
      );
      if (error) {
        claimResult = isMissingStage7Schema(error) ? "schema_missing" : "error";
        if (claimResult === "error") {
          console.error("[whatsapp] legacy claim failed:", error.message);
        }
      } else {
        claimResult = String((data as Record<string, unknown>)?.status || "error");
      }
    } else {
      // Peringatan dini generik: nomor sudah diklaim akun lain.
      const { data, error } = await auth.supabase
        .from("trial_whatsapp_claims")
        .select("account_id")
        .eq("phone_hash", phoneHash)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      if (error) {
        claimResult = isMissingStage7Schema(error) ? "schema_missing" : "error";
      } else if (data && data.account_id !== auth.userId) {
        claimResult = "conflict";
      } else if (data) {
        claimResult = "already_own";
      } else {
        claimResult = "free";
      }
    }
  }

  const refreshed = { ...auth.account, whatsapp: normalized };
  const status = await whatsappStatusForAccount(auth.supabase, refreshed);
  return NextResponse.json({
    whatsapp: status,
    maskedWhatsapp: maskWhatsapp(normalized),
    claimResult,
    warning:
      claimResult === "conflict" ? WHATSAPP_CLAIM_CONFLICT_MESSAGE : null,
  });
}
