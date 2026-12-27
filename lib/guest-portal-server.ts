import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { clientIp, consumeRateLimit, hashIp } from "./server-whatsapp.ts";
import { deriveWeddingPinFromDate } from "./guest-portal.ts";
import { isReligionKey, type ReligionKey } from "./religious-presets.ts";

/**
 * Server-only helper untuk autentikasi PIN Portal Pengantin (`tamu.<domain>/?id=<slug>`)
 * dengan cookie sesi HttpOnly bertanda tangan HMAC-SHA256 dan rate limiting.
 */

export const PORTAL_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 hari
const PIN_RATE_LIMIT_MAX = 8;
const PIN_RATE_LIMIT_WINDOW_SECONDS = 15 * 60; // 15 menit
const memoryPinBuckets = new Map<string, { count: number; resetAt: number }>();

export function createPortalServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function guestPortalSecret(): string | null {
  const candidates = [
    process.env.GUEST_PORTAL_SECRET,
    process.env.WHATSAPP_CLAIM_PEPPER,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ];
  for (const candidate of candidates) {
    const trimmed = typeof candidate === "string" ? candidate.trim() : "";
    if (trimmed.length >= 16) return trimmed;
  }
  return null;
}

function hmacHex(domain: string, value: string, secret: string): string {
  return createHmac("sha256", secret).update(`${domain}:${value}`).digest("hex");
}

function safeEqualText(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Nama cookie terisolasi per slug undangan. */
export function portalCookieName(slug: string, secret: string): string {
  const suffix = hmacHex("ulemika:portal-cookie-name:v1", slug, secret).slice(0, 12);
  return `ulemika_tamu_${suffix}`;
}

function pinSignature(expectedPin: string, secret: string): string {
  return hmacHex("ulemika:portal-pin-sig:v1", expectedPin, secret).slice(0, 24);
}

export function signPortalSessionToken(
  slug: string,
  expectedPin: string,
  secret: string,
  nowMs: number = Date.now()
): string {
  const exp = nowMs + PORTAL_COOKIE_MAX_AGE_SECONDS * 1000;
  const pSig = pinSignature(expectedPin, secret);
  const sig = hmacHex("ulemika:portal-session:v1", `${slug}|${pSig}|${exp}`, secret);
  return `${exp}.${sig}`;
}

/**
 * Verifikasi token cookie sesi HttpOnly. Karena `pinSig` diikat ke `expectedPin`
 * saat ini (hasil konversi tanggal nikah `DDMMYY`), perubahan Tanggal Acara oleh
 * admin otomatis menggugurkan cookie PIN lama.
 */
export function verifyPortalSessionToken(
  token: string | undefined | null,
  slug: string,
  expectedPin: string | null,
  secret: string,
  nowMs: number = Date.now()
): boolean {
  if (!token || !expectedPin) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  if (!Number.isFinite(exp) || exp <= nowMs) return false;
  const pSig = pinSignature(expectedPin, secret);
  const expectedSig = hmacHex(
    "ulemika:portal-session:v1",
    `${slug}|${pSig}|${exp}`,
    secret
  );
  return safeEqualText(parts[1], expectedSig);
}

export function verifyWeddingPin(submitted: unknown, expectedPin: string | null): boolean {
  if (typeof submitted !== "string" || !expectedPin) return false;
  const normalized = submitted.trim();
  if (!/^\d{6}$/.test(normalized)) return false;
  return safeEqualText(normalized, expectedPin);
}

export function readCookieFromHeader(
  cookieHeader: string | null | undefined,
  name: string
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function isMemoryRateLimited(bucketKey: string): boolean {
  const now = Date.now();
  const existing = memoryPinBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    if (memoryPinBuckets.size > 2000) {
      for (const [k, v] of memoryPinBuckets) {
        if (v.resetAt <= now) memoryPinBuckets.delete(k);
      }
    }
    memoryPinBuckets.set(bucketKey, {
      count: 1,
      resetAt: now + PIN_RATE_LIMIT_WINDOW_SECONDS * 1000,
    });
    return false;
  }
  if (existing.count >= PIN_RATE_LIMIT_MAX) return true;
  existing.count += 1;
  return false;
}

export async function enforcePortalPinRateLimit(
  supabase: SupabaseClient,
  request: Request,
  slug: string,
  secret: string
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const ip = clientIp(request) || "unknown";
  const bucketKey = `guest-portal-pin:${slug}:${hashIp(ip, secret)}`;
  const res = await consumeRateLimit(
    supabase,
    bucketKey,
    PIN_RATE_LIMIT_MAX,
    PIN_RATE_LIMIT_WINDOW_SECONDS
  );
  if (!res.ok) {
    // Fallback memori bila tabel api_rate_limits belum tersedia di environment ini.
    return isMemoryRateLimited(bucketKey)
      ? { allowed: false, retryAfterSeconds: PIN_RATE_LIMIT_WINDOW_SECONDS }
      : { allowed: true };
  }
  return {
    allowed: res.allowed,
    retryAfterSeconds: res.retryAfterSeconds,
  };
}

export interface PortalInvitationRecord {
  id: string;
  slug: string;
  templateVersion: string | null;
  entitlementType: string | null;
  religion: ReligionKey | null;
  brideName: string;
  groomName: string;
  coupleNames: string;
  expectedPin: string | null;
}

export async function loadPortalInvitationBySlug(
  supabase: SupabaseClient,
  slug: string
): Promise<
  | { ok: true; invitation: PortalInvitationRecord }
  | { ok: false; status: number; error: string }
> {
  const { data: row, error } = await supabase
    .from("invitations")
    .select("id, slug, template_version, deleted_at, entitlement_type, content")
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    console.error("[tamu] invitation lookup failed:", error.message);
    return { ok: false, status: 500, error: "Gagal memeriksa undangan" };
  }
  if (!row || row.deleted_at) {
    return { ok: false, status: 404, error: "Undangan tidak ditemukan" };
  }
  const content = (row.content || {}) as {
    couple?: { bride?: { shortName?: string }; groom?: { shortName?: string } };
    event?: { date?: string; displayDate?: string };
    media?: { religion?: unknown };
  };
  const brideName = content.couple?.bride?.shortName?.trim() || "";
  const groomName = content.couple?.groom?.shortName?.trim() || "";
  const coupleNames =
    [brideName, groomName].filter(Boolean).join(" & ") || row.slug;
  const expectedPin = deriveWeddingPinFromDate(content.event?.date);
  return {
    ok: true,
    invitation: {
      id: row.id as string,
      slug: row.slug as string,
      templateVersion: (row.template_version as string | null) ?? null,
      entitlementType: (row.entitlement_type as string | null) ?? null,
      religion: isReligionKey(content.media?.religion) ? content.media.religion : null,
      brideName,
      groomName,
      coupleNames,
      expectedPin,
    },
  };
}
