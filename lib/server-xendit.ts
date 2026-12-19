import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  buildInvoiceRequest,
  readXenditConfig,
  webhookEventKey,
  xenditExternalId,
  type XenditConfig,
  type XenditWebhookEvent,
} from "./xendit.ts";
import { isMissingCreditSchema } from "./vendor-credit.ts";

/**
 * Klien server Xendit + penerapan webhook. Hanya diimpor route server.
 * Secret key tidak pernah dikirim ke browser; browser hanya menerima
 * invoice_url untuk diarahkan ke halaman pembayaran Xendit.
 */

const XENDIT_API_BASE = "https://api.xendit.co";
export const XENDIT_SQL_HINT =
  "Pembayaran Xendit belum diaktifkan. Jalankan supabase/xendit_gateway.sql di Supabase SQL Editor; pembayaran manual tetap tersedia.";

export function createServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function siteUrl(request: Request): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (/^https?:\/\/[^\s/]+/.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

type XenditInvoice = {
  id: string;
  external_id: string;
  invoice_url: string;
  status: string;
  amount: number;
  expiry_date?: string;
};

async function xenditFetch(
  config: XenditConfig,
  path: string,
  init: RequestInit = {}
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  let response: Response;
  try {
    response = await fetch(`${XENDIT_API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.secretKey}:`).toString("base64")}`,
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false, status: 502, error: "Gagal menghubungi Xendit. Coba lagi." };
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // Jangan bocorkan detail error gateway/secret ke browser.
    console.error("[xendit] API error", response.status, path);
    return {
      ok: false,
      status: response.status === 401 || response.status === 403 ? 503 : 502,
      error:
        response.status === 401 || response.status === 403
          ? "Kredensial Xendit ditolak. Admin utama perlu memeriksa env XENDIT_SECRET_KEY; pembayaran manual tetap tersedia."
          : "Xendit menolak permintaan pembayaran. Coba lagi atau gunakan pembayaran manual.",
    };
  }
  return { ok: true, data };
}

function asInvoice(data: unknown): XenditInvoice | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    typeof row.external_id !== "string" ||
    typeof row.invoice_url !== "string"
  ) {
    return null;
  }
  return {
    id: row.id,
    external_id: row.external_id,
    invoice_url: row.invoice_url,
    status: typeof row.status === "string" ? row.status : "PENDING",
    amount: typeof row.amount === "number" ? row.amount : 0,
    expiry_date: typeof row.expiry_date === "string" ? row.expiry_date : undefined,
  };
}

/** Cari invoice yang sudah ada untuk external_id ini (pemulihan retry). */
export async function findXenditInvoice(
  config: XenditConfig,
  externalId: string
): Promise<XenditInvoice | null> {
  const result = await xenditFetch(
    config,
    `/v2/invoices?external_id=${encodeURIComponent(externalId)}`
  );
  if (!result.ok || !Array.isArray(result.data)) return null;
  for (const item of result.data) {
    const invoice = asInvoice(item);
    if (invoice && invoice.external_id === externalId) return invoice;
  }
  return null;
}

export type EnsureInvoiceResult =
  | { ok: true; invoiceUrl: string; invoiceId: string; status: string }
  | { ok: false; status: number; error: string };

/**
 * Pastikan order pending punya tepat satu invoice Xendit dan kembalikan
 * tautan bayarnya. Idempoten: invoice tersimpan dipakai ulang; bila
 * pembuatan sebelumnya ambigu (timeout setelah Xendit menerima), invoice
 * dicari lewat external_id sebelum membuat yang baru.
 */
export async function ensureXenditInvoice(input: {
  supabase: SupabaseClient;
  request: Request;
  accountId: string;
  payerEmail?: string | null;
  order: Record<string, unknown>;
}): Promise<EnsureInvoiceResult> {
  const configResult = readXenditConfig();
  if (!configResult.ok) {
    return { ok: false, status: 503, error: configResult.error };
  }
  const config = configResult.config;
  const orderId = String(input.order.id);
  const amountIdr = Number(input.order.amount_idr);
  if (!Number.isInteger(amountIdr) || amountIdr <= 0) {
    return { ok: false, status: 500, error: "Nominal order tidak valid" };
  }
  if (input.order.payment_status !== "pending") {
    return { ok: false, status: 409, error: "Order ini sudah diputuskan" };
  }
  const existingUrl =
    typeof input.order.gateway_invoice_url === "string"
      ? input.order.gateway_invoice_url
      : null;
  const existingId =
    typeof input.order.gateway_invoice_id === "string"
      ? input.order.gateway_invoice_id
      : null;
  if (existingUrl && existingId) {
    return {
      ok: true,
      invoiceUrl: existingUrl,
      invoiceId: existingId,
      status: String(input.order.gateway_status || "PENDING"),
    };
  }

  const externalId = xenditExternalId(orderId);
  let invoice = await findXenditInvoice(config, externalId);
  if (!invoice) {
    const productLabel =
      input.order.product_type === "personal_package"
        ? `Paket ${String(input.order.product_code)}`
        : `Kredit vendor ${String(input.order.product_code)}`;
    const created = await xenditFetch(config, "/v2/invoices", {
      method: "POST",
      body: JSON.stringify(
        buildInvoiceRequest({
          orderId,
          amountIdr,
          description: `Nimantra — ${productLabel}`,
          payerEmail: input.payerEmail,
          siteUrl: siteUrl(input.request),
        })
      ),
    });
    if (!created.ok) {
      // Mungkin Xendit sudah membuat invoice sebelum koneksi putus.
      invoice = await findXenditInvoice(config, externalId);
      if (!invoice) return created;
    } else {
      invoice = asInvoice(created.data);
      if (!invoice) {
        return { ok: false, status: 502, error: "Respons Xendit tidak dikenali" };
      }
    }
  }
  if (invoice.amount && invoice.amount !== amountIdr) {
    console.error("[xendit] invoice amount mismatch", orderId);
    return {
      ok: false,
      status: 502,
      error: "Nominal invoice Xendit tidak sama dengan order. Hubungi admin utama.",
    };
  }

  const { error } = await input.supabase.rpc("attach_xendit_invoice", {
    p_order_id: orderId,
    p_account_id: input.accountId,
    p_invoice_id: invoice.id,
    p_external_id: invoice.external_id,
    p_invoice_url: invoice.invoice_url,
    p_gateway_status: invoice.status,
    p_gateway_expires_at: invoice.expiry_date || null,
  });
  if (error) {
    if (isMissingCreditSchema(error)) {
      return { ok: false, status: 503, error: XENDIT_SQL_HINT };
    }
    console.error("[xendit] attach invoice failed:", error.message);
    return { ok: false, status: 500, error: "Gagal menyimpan invoice pembayaran" };
  }
  return {
    ok: true,
    invoiceUrl: invoice.invoice_url,
    invoiceId: invoice.id,
    status: invoice.status,
  };
}

/** Terapkan event webhook/rekonsiliasi lewat RPC atomik yang sama. */
export async function applyXenditEvent(
  supabase: SupabaseClient,
  event: XenditWebhookEvent,
  payload: unknown
): Promise<
  | { ok: true; result: string; order: Record<string, unknown> | null }
  | { ok: false; status: number; error: string }
> {
  const { data, error } = await supabase.rpc("apply_xendit_webhook", {
    p_event_key: webhookEventKey(event),
    p_invoice_id: event.invoiceId,
    p_external_id: event.externalId,
    p_order_id: event.orderId,
    p_status: event.status,
    p_amount_idr: event.amountIdr,
    p_paid_amount_idr: event.paidAmountIdr,
    p_refund_amount_idr: event.refundAmountIdr,
    p_payment_method: event.paymentMethod,
    p_payment_channel: event.paymentChannel,
    p_is_refund: event.isRefund,
    p_payload: payload ?? {},
  });
  if (error) {
    if (isMissingCreditSchema(error)) {
      return { ok: false, status: 503, error: XENDIT_SQL_HINT };
    }
    console.error("[xendit] apply webhook failed:", error.message);
    return { ok: false, status: 500, error: "Gagal menerapkan webhook Xendit" };
  }
  const result = data as { result?: string; order?: Record<string, unknown> };
  return {
    ok: true,
    result: result.result || "recorded",
    order: result.order || null,
  };
}

/**
 * Kedaluwarsakan invoice di Xendit saat order dibatalkan, agar tautan
 * bayar lama tidak bisa dipakai. Best effort: kegagalan tidak membatalkan
 * pembatalan order, dan pembayaran yang tetap masuk ditangani webhook
 * sebagai pembayaran terlambat.
 */
export async function expireXenditInvoice(invoiceId: string): Promise<boolean> {
  const configResult = readXenditConfig();
  if (!configResult.ok) return false;
  const result = await xenditFetch(
    configResult.config,
    `/invoices/${encodeURIComponent(invoiceId)}/expire`,
    { method: "POST" }
  );
  return result.ok;
}
