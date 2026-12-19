/**
 * Klaim nomor WhatsApp untuk trial (Tahap 7, tanpa biaya).
 *
 * Keputusan user: verifikasi hanya untuk klaim trial, satu nomor satu
 * trial lintas akun pribadi/vendor, tanpa OTP/provider berbayar. Jadi
 * mekanisme ini BUKAN bukti kepemilikan nomor (tidak ada kode yang
 * dikirim/diterima) — ini klaim unik: nomor yang sudah dipakai trial
 * tidak bisa dipakai trial lagi oleh akun lain. Bukti kepemilikan
 * (verifikasi terbalik/OTP resmi) adalah tahap lanjutan bila data
 * penyalahgunaan membuktikannya perlu; lihat
 * docs/whatsapp-notifications.md.
 *
 * File ini murni (tanpa crypto/DB) agar bisa dipakai UI dan dites.
 * Hash HMAC dan akses database ada di lib/server-whatsapp.ts.
 */

/**
 * Normalisasi ketat nomor seluler Indonesia ke digit E.164 tanpa "+"
 * (mis. "6281234567890"). Bentuk yang diterima persis tiga:
 * "08...", "628...", dan "+628...", dengan pemisah spasi/strip/titik/
 * kurung. Nomor rumah (021...), nomor asing, awalan "0062", huruf,
 * dan panjang di luar seluler Indonesia ditolak (null), bukan
 * ditebak — tebakan yang salah mengunci pemilik nomor asli.
 */
export function normalizeIndonesianWhatsapp(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Hanya digit, satu "+" di depan, dan pemisah umum.
  if (!/^\+?[0-9\s().-]+$/.test(trimmed)) return null;
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^0-9]/g, "");
  let e164: string;
  if (hasPlus) {
    if (!digits.startsWith("62")) return null;
    e164 = digits;
  } else if (digits.startsWith("0")) {
    e164 = `62${digits.slice(1)}`;
  } else if (digits.startsWith("62")) {
    e164 = digits;
  } else {
    return null;
  }
  // Seluler Indonesia: 62 + 8 + 8..11 digit (total 11..14 digit).
  if (!/^628[0-9]{8,11}$/.test(e164)) return null;
  return e164;
}

export function isValidIndonesianWhatsapp(value: unknown): boolean {
  return normalizeIndonesianWhatsapp(value) !== null;
}

/**
 * Tampilan tersamar untuk admin/dashboard: hanya 4 digit terakhir.
 * Nomor mentah tidak ditampilkan ke admin utama sekalipun; pemilik
 * akun melihat nomornya sendiri lewat form ganti nomor.
 */
export function maskWhatsapp(value: unknown): string | null {
  const normalized = normalizeIndonesianWhatsapp(value);
  if (!normalized) return null;
  return `+62 •••• •••• ${normalized.slice(-4)}`;
}

export type WhatsappClaimStatus =
  | "claimed" // nomor akun ini sudah diklaim untuk trial akun ini
  | "not_claimed" // belum ada klaim; diklaim saat undangan trial dibuat
  | "released" // klaim pernah dilepas admin utama
  | "conflict" // nomor tidak bisa dicatat untuk akun ini (generik)
  | "no_number" // akun belum punya nomor tersimpan
  | "schema_missing"; // SQL Tahap 7 belum dijalankan

/** Keputusan klaim dari baris klaim aktif yang sudah ada (fungsi murni). */
export function decideClaim(
  existingActiveClaim: { account_id: string } | null | undefined,
  accountId: string
): "claim_new" | "already_own" | "conflict" {
  if (!existingActiveClaim) return "claim_new";
  return existingActiveClaim.account_id === accountId
    ? "already_own"
    : "conflict";
}

/**
 * Pesan konflik sengaja generik: tidak menyebut pemilik, jenis akun,
 * atau kapan nomor dipakai, agar endpoint tidak jadi alat enumerasi.
 */
export const WHATSAPP_CLAIM_CONFLICT_MESSAGE =
  "Nomor WhatsApp ini tidak bisa dipakai untuk trial. Periksa kembali nomornya, gunakan nomor WhatsApp milikmu sendiri, atau lanjutkan dengan paket/plan berbayar (tidak wajib klaim nomor). Bila kamu yakin belum pernah trial dengan nomor ini, hubungi admin Nimantra.";

export const WHATSAPP_INVALID_MESSAGE =
  "Nomor WhatsApp tidak valid. Gunakan nomor seluler Indonesia, mis. 081234567890.";

/** Batas rate limit persisten (jendela tetap, ditegakkan RPC database). */
export const RATE_LIMITS = {
  /** Ganti/periksa nomor: jalur probing klaim, jadi paling ketat. */
  whatsappUpdateAccount: { limit: 5, windowSeconds: 3600 },
  whatsappUpdateIp: { limit: 15, windowSeconds: 3600 },
  /** Percobaan membuat undangan trial (termasuk retry slug). */
  trialCreateAccount: { limit: 20, windowSeconds: 3600 },
  trialCreateIp: { limit: 60, windowSeconds: 3600 },
  /** Submit onboarding (sekali per akun normalnya). */
  onboardingAccount: { limit: 10, windowSeconds: 3600 },
  onboardingIp: { limit: 30, windowSeconds: 3600 },
  /** Generator notifikasi oportunistik per akun (bukan daftar bacanya). */
  notificationGenerateAccount: { limit: 1, windowSeconds: 900 },
} as const;

/** Keputusan jendela tetap murni, cerminan RPC consume_rate_limit. */
export function fixedWindowDecision(
  currentCount: number,
  limit: number
): { allowed: boolean; remaining: number } {
  return {
    allowed: currentCount <= limit,
    remaining: Math.max(0, limit - currentCount),
  };
}
