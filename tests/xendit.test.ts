import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildInvoiceRequest,
  decideWebhookAction,
  orderIdFromExternalId,
  parseXenditWebhook,
  readXenditConfig,
  verifyCallbackToken,
  webhookEventKey,
  xenditExternalId,
} from "../lib/xendit.ts";

const ORDER_ID = "123e4567-e89b-12d3-a456-426614174000";

test("konfigurasi Xendit: sandbox/live dari awalan kunci, mismatch ditolak", () => {
  assert.equal(readXenditConfig({}).ok, false);
  const sandbox = readXenditConfig({
    XENDIT_SECRET_KEY: "xnd_development_contoh",
    XENDIT_CALLBACK_TOKEN: "token",
  });
  assert.equal(sandbox.ok && sandbox.config.mode, "test");
  const live = readXenditConfig({
    XENDIT_SECRET_KEY: "xnd_production_contoh",
    XENDIT_CALLBACK_TOKEN: "token",
    XENDIT_MODE: "live",
  });
  assert.equal(live.ok && live.config.mode, "live");
  assert.equal(
    readXenditConfig({
      XENDIT_SECRET_KEY: "xnd_development_contoh",
      XENDIT_CALLBACK_TOKEN: "token",
      XENDIT_MODE: "live",
    }).ok,
    false
  );
  assert.equal(
    readXenditConfig({
      XENDIT_SECRET_KEY: "bukan-kunci-xendit",
      XENDIT_CALLBACK_TOKEN: "token",
    }).ok,
    false
  );
});

test("external_id deterministik dari order dan bisa dibaca balik", () => {
  assert.equal(xenditExternalId(ORDER_ID), `nimantra-${ORDER_ID}`);
  assert.equal(orderIdFromExternalId(`nimantra-${ORDER_ID}`), ORDER_ID);
  assert.equal(orderIdFromExternalId("order-lain"), null);
  assert.equal(orderIdFromExternalId(null), null);
});

test("token webhook dibandingkan persis, kosong selalu ditolak", () => {
  assert.equal(verifyCallbackToken("rahasia", "rahasia"), true);
  assert.equal(verifyCallbackToken("rahasia2", "rahasia"), false);
  assert.equal(verifyCallbackToken("", "rahasia"), false);
  assert.equal(verifyCallbackToken(null, "rahasia"), false);
  assert.equal(verifyCallbackToken("rahasia", ""), false);
});

test("permintaan invoice: nominal server, IDR, redirect dashboard", () => {
  const request = buildInvoiceRequest({
    orderId: ORDER_ID,
    amountIdr: 149_000,
    description: "Nimantra — Paket favorit",
    payerEmail: "pembeli@example.com",
    siteUrl: "https://nimantra.vercel.app/",
  });
  assert.equal(request.external_id, `nimantra-${ORDER_ID}`);
  assert.equal(request.amount, 149_000);
  assert.equal(request.currency, "IDR");
  assert.equal(request.payer_email, "pembeli@example.com");
  assert.match(request.success_redirect_url, /nimantra\.vercel\.app\/admin/);
  const noEmail = buildInvoiceRequest({
    orderId: ORDER_ID,
    amountIdr: 99_000,
    description: "x",
    payerEmail: "bukan-email",
    siteUrl: "https://nimantra.vercel.app",
  });
  assert.equal(noEmail.payer_email, undefined);
});

test("webhook PAID nominal sama mengaktifkan, selisih nominal tidak", () => {
  const paid = parseXenditWebhook({
    id: "inv_1",
    external_id: `nimantra-${ORDER_ID}`,
    status: "PAID",
    amount: 149_000,
    paid_amount: 149_000,
    payment_method: "QRIS",
    payment_channel: "QRIS",
  });
  assert.ok(paid);
  assert.equal(paid.orderId, ORDER_ID);
  assert.equal(decideWebhookAction(paid, { amountIdr: 149_000 }), "activate");
  assert.equal(
    decideWebhookAction(paid, { amountIdr: 99_000 }),
    "amount_mismatch"
  );
  assert.equal(decideWebhookAction(paid, null), "unknown_order");
});

test("webhook EXPIRED, FAILED, refund, dan payload rusak", () => {
  const expired = parseXenditWebhook({
    id: "inv_2",
    external_id: `nimantra-${ORDER_ID}`,
    status: "EXPIRED",
    amount: 99_000,
  });
  assert.ok(expired);
  assert.equal(decideWebhookAction(expired, { amountIdr: 99_000 }), "expire");

  const failed = parseXenditWebhook({
    id: "inv_3",
    external_id: `nimantra-${ORDER_ID}`,
    status: "FAILED",
    amount: 99_000,
  });
  assert.ok(failed);
  assert.equal(
    decideWebhookAction(failed, { amountIdr: 99_000 }),
    "record_only"
  );

  const refund = parseXenditWebhook({
    event: "refund.succeeded",
    data: {
      id: "inv_4",
      external_id: `nimantra-${ORDER_ID}`,
      status: "REFUNDED",
      amount: 99_000,
      refund_amount: 99_000,
    },
  });
  assert.ok(refund);
  assert.equal(refund.isRefund, true);
  assert.equal(decideWebhookAction(refund, { amountIdr: 99_000 }), "refund");

  assert.equal(parseXenditWebhook(null), null);
  assert.equal(parseXenditWebhook({ halo: "dunia" }), null);
});

test("kunci dedupe event stabil untuk retry yang sama", () => {
  const body = {
    id: "inv_1",
    external_id: `nimantra-${ORDER_ID}`,
    status: "PAID",
    amount: 149_000,
    paid_amount: 149_000,
  };
  const a = parseXenditWebhook(body);
  const b = parseXenditWebhook(body);
  assert.ok(a && b);
  assert.equal(webhookEventKey(a), webhookEventKey(b));
});

test("SQL gateway: dedupe, aktivasi RPC sama, service-role saja", () => {
  const sql = readFileSync(
    new URL("../supabase/xendit_gateway.sql", import.meta.url),
    "utf8"
  );
  assert.match(sql, /unique \(gateway, event_key\)/);
  assert.match(sql, /confirm_personal_order\(/);
  assert.match(sql, /confirm_vendor_order\(/);
  assert.match(sql, /amount_mismatch/);
  assert.match(sql, /xendit_late_payment_activated/);
  assert.match(sql, /partial_refund_recorded/);
  assert.match(sql, /revoke all on function public\.apply_xendit_webhook/);
  assert.match(sql, /grant execute on function public\.apply_xendit_webhook[\s\S]*to service_role/);
  assert.match(sql, /enable row level security/);
});
