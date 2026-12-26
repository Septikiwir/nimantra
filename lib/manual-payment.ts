/**
 * Instruksi pembayaran manual (Batch 3 audit C-03).
 *
 * Tujuan transfer Ulemika TIDAK dikarang di kode dan tidak disimpan di
 * CMS landing (dokumen CMS dapat dibaca publik). Pemilik mengisinya lewat
 * env server-only di Vercel:
 *   MANUAL_PAYMENT_BANK_NAME, MANUAL_PAYMENT_ACCOUNT_NUMBER,
 *   MANUAL_PAYMENT_ACCOUNT_HOLDER, MANUAL_PAYMENT_QRIS_IMAGE_URL (opsional),
 *   MANUAL_PAYMENT_CONFIRMATION_WHATSAPP (opsional),
 *   MANUAL_PAYMENT_INSTRUCTIONS (opsional)
 * Bila belum lengkap, configured=false dan UI menampilkan pemberitahuan
 * jujur + deadline + referensi order, bukan tujuan karangan. Konfirmasi
 * WhatsApp memakai nomor resmi Ulemika (+62 851-3886-3221, sama dengan
 * footer/form/floating) bila env konfirmasi tidak diisi.
 */

export type ManualPaymentInstructions = {
  configured: boolean;
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  qrisImageUrl: string | null;
  confirmationWhatsapp: string | null;
  instructions: string | null;
};

function clean(value: string | undefined, max = 200): string | null {
  const trimmed = (value || "").trim().slice(0, max);
  return trimmed ? trimmed : null;
}

export function parseManualPaymentConfig(
  env: Record<string, string | undefined>
): ManualPaymentInstructions {
  const bankName = clean(env.MANUAL_PAYMENT_BANK_NAME, 80);
  const rawNumber = clean(env.MANUAL_PAYMENT_ACCOUNT_NUMBER, 40);
  const accountNumber =
    rawNumber && /^[0-9][0-9\s-]{4,38}[0-9]$/.test(rawNumber) ? rawNumber : null;
  const accountHolder = clean(env.MANUAL_PAYMENT_ACCOUNT_HOLDER, 120);
  const rawQris = clean(env.MANUAL_PAYMENT_QRIS_IMAGE_URL, 500);
  const qrisImageUrl =
    rawQris && /^https:\/\/[^\s]+$/.test(rawQris) ? rawQris : null;
  const rawWa = (env.MANUAL_PAYMENT_CONFIRMATION_WHATSAPP || "").replace(/[^0-9]/g, "");
  const configured = Boolean(bankName && accountNumber && accountHolder);
  // Sama dengan OFFICIAL_WHATSAPP_NUMBER di lib/landing-content.ts; tidak
  // diimpor dari sana agar modul ini tetap ringan untuk komponen klien.
  // Fallback hanya saat tujuan transfer benar-benar terkonfigurasi.
  const confirmationWhatsapp =
    rawWa.length >= 10 && rawWa.length <= 15
      ? rawWa
      : configured
        ? "6285138863221"
        : null;
  const instructions = clean(env.MANUAL_PAYMENT_INSTRUCTIONS, 1000);
  return {
    configured,
    bankName,
    accountNumber,
    accountHolder,
    qrisImageUrl,
    confirmationWhatsapp,
    instructions,
  };
}

/** Referensi transfer yang sama dilihat member dan admin. */
export function manualPaymentReference(orderId: string): string {
  return `ULEMIKA-${orderId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export function isManualPaymentMethod(method: unknown): boolean {
  return method === "manual_transfer" || method === "qris_manual";
}
