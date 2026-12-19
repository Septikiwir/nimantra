import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  maskWhatsapp,
  normalizeIndonesianWhatsapp,
  type WhatsappClaimStatus,
} from "./whatsapp-claim.ts";

/**
 * Server-only: hash klaim WhatsApp, rate limit persisten, dan status
 * klaim. Nomor mentah tidak pernah ditulis ke log; yang disimpan di
 * tabel klaim hanya HMAC-SHA256 dengan pepper server
 * (WHATSAPP_CLAIM_PEPPER). Pepper tidak boleh diganti sembarangan:
 * hash lama tidak akan cocok lagi dan klaim lama terlepas secara
 * efektif. Rotasi butuh migrasi dual-hash manual (lihat docs).
 */

export function whatsappPepper(): string | null {
  const pepper = process.env.WHATSAPP_CLAIM_PEPPER || "";
  return pepper.length >= 32 ? pepper : null;
}

function hmacHex(domain: string, value: string, pepper: string): string {
  return createHmac("sha256", pepper).update(`${domain}:${value}`).digest("hex");
}

/** Hash klaim dari nomor E.164 digit (hasil normalisasi ketat). */
export function hashWhatsappClaim(e164Digits: string, pepper: string): string {
  return hmacHex("nimantra:whatsapp-trial-claim:v1", e164Digits, pepper);
}

/** Hash IP untuk bucket rate limit; IP mentah tidak disimpan. */
export function hashIp(ip: string, pepper: string): string {
  return hmacHex("nimantra:rate-limit-ip:v1", ip, pepper);
}

/**
 * IP klien dari header proxy (Vercel mengisi x-forwarded-for).
 * Ambil entri pertama; validasi bentuk kasar agar header sampah
 * tidak menjadi bucket unik tak terbatas.
 */
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0]?.trim() || "";
  const candidate = first || request.headers.get("x-real-ip")?.trim() || "";
  if (!candidate || candidate.length > 45) return null;
  if (!/^[0-9a-fA-F:.]+$/.test(candidate)) return null;
  return candidate.toLowerCase();
}

export function isMissingStage7Schema(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST202" || error.code === "42883") {
    return true;
  }
  return (
    /(trial_whatsapp_claims|account_notifications|api_rate_limits|consume_rate_limit|create_trial_invitation|record_legacy_whatsapp_claim|release_whatsapp_claim)/.test(
      error.message || ""
    ) && /(does not exist|schema cache|function|relation)/i.test(error.message || "")
  );
}

export type RateLimitResult =
  | { ok: true; allowed: boolean; retryAfterSeconds: number }
  | { ok: false; missingSchema: boolean; error: string };

/**
 * Konsumsi satu jatah rate limit persisten lewat RPC atomik.
 * Bucket akun memakai UUID akun (bukan data pribadi baru); bucket IP
 * memakai hash. Bila pepper belum diatur, bucket IP dilewati dan
 * bucket akun tetap ditegakkan.
 */
export async function consumeRateLimit(
  supabase: SupabaseClient,
  bucketKey: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const { data, error } = await supabase.rpc("consume_rate_limit", {
    p_bucket_key: bucketKey,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    return {
      ok: false,
      missingSchema: isMissingStage7Schema(error),
      error: error.message,
    };
  }
  const row = (data || {}) as Record<string, unknown>;
  return {
    ok: true,
    allowed: row.allowed === true,
    retryAfterSeconds:
      typeof row.retry_after_seconds === "number" ? row.retry_after_seconds : windowSeconds,
  };
}

export async function enforceRateLimits(
  supabase: SupabaseClient,
  request: Request,
  action: string,
  accountId: string,
  accountLimit: { limit: number; windowSeconds: number },
  ipLimit: { limit: number; windowSeconds: number }
): Promise<
  | { ok: true }
  | { ok: false; status: number; error: string; missingSchema: boolean; retryAfterSeconds?: number }
> {
  const checks: { bucket: string; limit: number; windowSeconds: number }[] = [
    {
      bucket: `${action}:account:${accountId}`,
      limit: accountLimit.limit,
      windowSeconds: accountLimit.windowSeconds,
    },
  ];
  const pepper = whatsappPepper();
  const ip = clientIp(request);
  if (pepper && ip) {
    checks.push({
      bucket: `${action}:ip:${hashIp(ip, pepper)}`,
      limit: ipLimit.limit,
      windowSeconds: ipLimit.windowSeconds,
    });
  }
  for (const check of checks) {
    const result = await consumeRateLimit(
      supabase,
      check.bucket,
      check.limit,
      check.windowSeconds
    );
    if (!result.ok) {
      return {
        ok: false,
        status: result.missingSchema ? 503 : 500,
        error: result.missingSchema
          ? "Fitur klaim nomor trial belum diaktifkan. Jalankan supabase/stage7_whatsapp_notifications.sql di Supabase SQL Editor."
          : "Gagal memeriksa batas permintaan. Coba lagi.",
        missingSchema: result.missingSchema,
      };
    }
    if (!result.allowed) {
      return {
        ok: false,
        status: 429,
        error: `Terlalu banyak percobaan. Coba lagi dalam ${Math.max(1, Math.ceil(result.retryAfterSeconds / 60))} menit.`,
        missingSchema: false,
        retryAfterSeconds: result.retryAfterSeconds,
      };
    }
  }
  return { ok: true };
}

export type ClaimRow = {
  id: string;
  account_id: string;
  status: string;
  source: string;
  claimed_at: string;
  released_at: string | null;
  // phone_hash sengaja tidak pernah dipilih/dikembalikan ke route/UI.
};

export async function fetchOwnClaim(
  supabase: SupabaseClient,
  accountId: string
): Promise<
  | { ok: true; claim: ClaimRow | null }
  | { ok: false; missingSchema: boolean; error: string }
> {
  const { data, error } = await supabase
    .from("trial_whatsapp_claims")
    .select("id, account_id, status, source, claimed_at, released_at")
    .eq("account_id", accountId)
    .order("claimed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    return { ok: false, missingSchema: isMissingStage7Schema(error), error: error.message };
  }
  return { ok: true, claim: (data as ClaimRow | null) || null };
}

/**
 * Status klaim untuk pemilik akun sendiri. numberChanged membandingkan
 * hash nomor tersimpan sekarang dengan hash klaim aktif tanpa
 * mengembalikan hash apa pun.
 */
export async function whatsappStatusForAccount(
  supabase: SupabaseClient,
  account: { user_id: string; whatsapp?: string | null; trial_state: string }
): Promise<{
  status: WhatsappClaimStatus;
  maskedWhatsapp: string | null;
  hasNumber: boolean;
  numberValid: boolean;
  numberChangedFromClaim: boolean | null;
  claimedAt: string | null;
  trialState: string;
}> {
  const normalized = normalizeIndonesianWhatsapp(account.whatsapp || "");
  const base = {
    maskedWhatsapp: maskWhatsapp(account.whatsapp || ""),
    hasNumber: Boolean(account.whatsapp),
    numberValid: Boolean(normalized),
    numberChangedFromClaim: null as boolean | null,
    claimedAt: null as string | null,
    trialState: account.trial_state,
  };
  const claimResult = await fetchOwnClaim(supabase, account.user_id);
  if (!claimResult.ok) {
    return {
      ...base,
      status: claimResult.missingSchema ? "schema_missing" : "not_claimed",
    };
  }
  const claim = claimResult.claim;
  if (!claim) {
    return { ...base, status: account.whatsapp ? "not_claimed" : "no_number" };
  }
  if (claim.status === "released") {
    return { ...base, status: "released", claimedAt: claim.claimed_at };
  }
  // Klaim aktif: cek apakah nomor kontak sekarang masih nomor yang sama.
  let numberChanged: boolean | null = null;
  const pepper = whatsappPepper();
  if (pepper && normalized) {
    const { data, error } = await supabase
      .from("trial_whatsapp_claims")
      .select("id")
      .eq("account_id", account.user_id)
      .eq("status", "active")
      .eq("phone_hash", hashWhatsappClaim(normalized, pepper))
      .limit(1);
    if (!error) numberChanged = !data || data.length === 0;
  }
  return {
    ...base,
    status: "claimed",
    claimedAt: claim.claimed_at,
    numberChangedFromClaim: numberChanged,
  };
}

/** Perbandingan secret konstan-waktu untuk endpoint cron. */
export function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
