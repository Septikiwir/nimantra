import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Mode Rekam demo: URL demo khusus perekaman video promosi.
 *
 * Di mode ini floating WhatsApp dan pill "Contoh · data fiktif" tidak
 * dirender supaya tidak masuk video. Pill adalah penanda kejujuran data
 * fiktif, jadi publik tidak boleh bisa menyembunyikannya sendiri:
 * mode rekam hanya aktif dengan token bertanda tangan HMAC berumur
 * pendek, satu tema per token, dibuat server untuk admin utama
 * (POST /api/admin/landing/demo-record-token).
 *
 * Rahasia penanda tangan dibaca dari env DEMO_RECORD_SECRET. Bila env
 * belum diatur, token tidak bisa dibuat dan tidak ada token yang sah,
 * sehingga demo publik berperilaku seperti biasa.
 */

export const RECORD_TOKEN_TTL_MS = 15 * 60 * 1000;

export function recordModeSecret(): string {
  return process.env.DEMO_RECORD_SECRET || "";
}

type RecordTokenPayload = {
  /** Slug tema demo yang boleh direkam token ini. */
  t: string;
  /** Kedaluwarsa, epoch milidetik. */
  exp: number;
};

function sign(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function createRecordToken(
  theme: string,
  secret: string,
  now: number = Date.now(),
  ttlMs: number = RECORD_TOKEN_TTL_MS
): string | null {
  if (!secret || !theme) return null;
  const payload: RecordTokenPayload = { t: theme, exp: now + ttlMs };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  return `${payloadB64}.${sign(payloadB64, secret)}`;
}

export function verifyRecordToken(
  token: string | null | undefined,
  theme: string,
  secret: string,
  now: number = Date.now()
): boolean {
  if (!token || !secret || !theme) return false;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;
  const payloadB64 = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sign(payloadB64, secret);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  if (!timingSafeEqual(sigBuf, expBuf)) return false;
  let payload: RecordTokenPayload;
  try {
    payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as RecordTokenPayload;
  } catch {
    return false;
  }
  return payload.t === theme && typeof payload.exp === "number" && payload.exp > now;
}
