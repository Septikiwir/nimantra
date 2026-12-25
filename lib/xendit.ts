/**
 * Aturan gateway Xendit sebagai fungsi murni (bisa dites tanpa jaringan).
 *
 * Model: satu order ulemika = satu invoice Xendit. external_id
 * diturunkan deterministik dari id order, jadi retry checkout/webhook
 * selalu menunjuk invoice yang sama dan tidak menggandakan aktivasi.
 * Aktivasi sebenarnya tetap lewat RPC konfirmasi yang sama dengan
 * konfirmasi manual admin utama (confirm_vendor_order /
 * confirm_personal_order) di supabase/xendit_gateway.sql.
 *
 * Secret key dan callback token hanya dibaca server dari env; file ini
 * tidak pernah diimpor komponen browser.
 */

export type XenditMode = "test" | "live";

export type XenditConfig = {
  secretKey: string;
  callbackToken: string;
  mode: XenditMode;
};

export type XenditConfigResult =
  | { ok: true; config: XenditConfig }
  | { ok: false; error: string };

/**
 * Baca konfigurasi Xendit dari env server.
 *
 * - XENDIT_SECRET_KEY: secret key dashboard (xnd_development_... untuk
 *   sandbox/test, xnd_production_... untuk live).
 * - XENDIT_CALLBACK_TOKEN: webhook verification token dari dashboard.
 * - XENDIT_MODE: opsional "test" | "live"; bila diisi harus cocok dengan
 *   awalan secret key, supaya kunci sandbox tidak sengaja dipakai live
 *   atau sebaliknya.
 */
export function readXenditConfig(
  env: Record<string, string | undefined> = process.env
): XenditConfigResult {
  const secretKey = (env.XENDIT_SECRET_KEY || "").trim();
  const callbackToken = (env.XENDIT_CALLBACK_TOKEN || "").trim();
  if (!secretKey || !callbackToken) {
    return {
      ok: false,
      error:
        "Pembayaran Xendit belum diaktifkan. Admin utama perlu mengisi XENDIT_SECRET_KEY dan XENDIT_CALLBACK_TOKEN di env server; pembayaran manual tetap tersedia.",
    };
  }
  const inferredMode: XenditMode | null = secretKey.startsWith(
    "xnd_development_"
  )
    ? "test"
    : secretKey.startsWith("xnd_production_")
      ? "live"
      : null;
  if (!inferredMode) {
    return {
      ok: false,
      error:
        "XENDIT_SECRET_KEY tidak dikenali. Gunakan secret key dari dashboard Xendit (awalan xnd_development_ untuk sandbox atau xnd_production_ untuk live).",
    };
  }
  const declared = (env.XENDIT_MODE || "").trim().toLowerCase();
  if (declared && declared !== "test" && declared !== "live") {
    return { ok: false, error: "XENDIT_MODE harus test atau live." };
  }
  if (declared && declared !== inferredMode) {
    return {
      ok: false,
      error: `XENDIT_MODE=${declared} tidak cocok dengan secret key mode ${inferredMode}. Periksa env server.`,
    };
  }
  return { ok: true, config: { secretKey, callbackToken, mode: inferredMode } };
}

export function xenditExternalId(orderId: string): string {
  return `ulemika-${orderId}`;
}

export function orderIdFromExternalId(externalId: unknown): string | null {
  if (typeof externalId !== "string") return null;
  const match =
    /^(?:ulemika|nimantra)-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(
      externalId.trim()
    );
  return match ? match[1].toLowerCase() : null;
}

/** Perbandingan token webhook constant-time (Xendit tidak menandatangani payload). */
export function verifyCallbackToken(
  received: string | null | undefined,
  expected: string
): boolean {
  if (!received || !expected) return false;
  const a = new TextEncoder().encode(received);
  const b = new TextEncoder().encode(expected);
  // Tetap jalan sepanjang yang terpanjang agar panjang tidak bocor lewat waktu.
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export type XenditInvoiceRequest = {
  external_id: string;
  amount: number;
  currency: "IDR";
  description: string;
  invoice_duration: number;
  payer_email?: string;
  success_redirect_url: string;
  failure_redirect_url: string;
};

/** Durasi invoice 24 jam; order manual tetap berlaku 7 hari sebagai cadangan. */
export const XENDIT_INVOICE_DURATION_SECONDS = 24 * 60 * 60;

export function buildInvoiceRequest(input: {
  orderId: string;
  amountIdr: number;
  description: string;
  payerEmail?: string | null;
  siteUrl: string;
}): XenditInvoiceRequest {
  const base = input.siteUrl.replace(/\/+$/, "");
  const request: XenditInvoiceRequest = {
    external_id: xenditExternalId(input.orderId),
    amount: input.amountIdr,
    currency: "IDR",
    description: input.description.slice(0, 255),
    invoice_duration: XENDIT_INVOICE_DURATION_SECONDS,
    success_redirect_url: `${base}/admin?pembayaran=berhasil`,
    failure_redirect_url: `${base}/admin?pembayaran=gagal`,
  };
  const email = (input.payerEmail || "").trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    request.payer_email = email;
  }
  return request;
}

export type XenditWebhookEvent = {
  invoiceId: string | null;
  externalId: string | null;
  orderId: string | null;
  /** Status ternormalisasi huruf besar: PAID, SETTLED, EXPIRED, PENDING, FAILED, REFUNDED, ... */
  status: string;
  amountIdr: number | null;
  paidAmountIdr: number | null;
  refundAmountIdr: number | null;
  paymentMethod: string | null;
  paymentChannel: string | null;
  isRefund: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.round(parsed);
  }
  return null;
}

/**
 * Normalisasi payload webhook invoice Xendit. Payload invoice adalah
 * body itu sendiri; event refund/generik membungkus data di `data`.
 * Mengembalikan null bila payload tidak bisa dikenali sama sekali.
 */
export function parseXenditWebhook(body: unknown): XenditWebhookEvent | null {
  const root = asRecord(body);
  if (!root) return null;
  const data = asRecord(root.data) || root;
  const eventName = (asString(root.event) || "").toLowerCase();
  const rawStatus =
    asString(data.status) || asString(root.status) || "";
  const status = rawStatus.toUpperCase();
  const isRefund =
    eventName.includes("refund") ||
    status === "REFUNDED" ||
    status === "PARTIALLY_REFUNDED" ||
    asAmount(data.refund_amount) !== null ||
    asAmount(data.refunded_amount) !== null;
  if (!status && !isRefund) return null;
  const externalId = asString(data.external_id) || asString(root.external_id);
  return {
    invoiceId: asString(data.id) || asString(data.invoice_id),
    externalId,
    orderId: orderIdFromExternalId(externalId),
    status: isRefund && !status ? "REFUNDED" : status,
    amountIdr: asAmount(data.amount),
    paidAmountIdr: asAmount(data.paid_amount),
    refundAmountIdr:
      asAmount(data.refund_amount) ?? asAmount(data.refunded_amount),
    paymentMethod: asString(data.payment_method),
    paymentChannel: asString(data.payment_channel),
    isRefund,
  };
}

/** Kunci dedupe event: retry webhook yang sama menghasilkan kunci sama. */
export function webhookEventKey(event: XenditWebhookEvent): string {
  return [
    event.invoiceId || event.externalId || "unknown",
    event.status,
    event.paidAmountIdr ?? "",
    event.refundAmountIdr ?? "",
  ].join(":");
}

export type WebhookDecision =
  | "activate"
  | "expire"
  | "refund"
  | "record_only"
  | "amount_mismatch"
  | "unknown_order";

/**
 * Keputusan murni sebelum RPC: pembayaran hanya mengaktifkan bila
 * nominal terbayar persis sama dengan nominal order server. Selisih
 * nominal tidak pernah diaktifkan diam-diam; dicatat untuk admin utama.
 */
export function decideWebhookAction(
  event: XenditWebhookEvent,
  order: { amountIdr: number } | null
): WebhookDecision {
  if (!event.orderId || !order) return "unknown_order";
  if (event.isRefund || event.status === "REFUNDED" || event.status === "PARTIALLY_REFUNDED") {
    return "refund";
  }
  if (event.status === "PAID" || event.status === "SETTLED") {
    const paid = event.paidAmountIdr ?? event.amountIdr;
    if (paid === null || paid !== order.amountIdr) return "amount_mismatch";
    return "activate";
  }
  if (event.status === "EXPIRED") return "expire";
  return "record_only";
}
