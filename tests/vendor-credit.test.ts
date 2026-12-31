import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  isIdempotencyKey,
  mapRpcError,
  orderSnapshot,
  summarizeCredits,
  validateCreditAdjustment,
  validateOrderInput,
  type CreditLot,
} from "../lib/vendor-credit.ts";

const NOW = new Date("2026-12-18T00:00:00.000Z");

function lot(overrides: Partial<CreditLot> = {}): CreditLot {
  return {
    id: "lot-1",
    plan_code: "bronze",
    source: "order",
    credits_total: 15,
    credits_remaining: 15,
    price_idr: 449_000,
    expires_at: "2027-12-18T00:00:00.000Z",
    created_at: "2026-12-18T00:00:00.000Z",
    ...overrides,
  };
}

test("credit summary counts only unexpired lots and reports nearest expiry", () => {
  const summary = summarizeCredits(
    [
      lot({ id: "old", credits_remaining: 3, expires_at: "2026-12-01T00:00:00.000Z" }),
      lot({ id: "soon", credits_remaining: 2, expires_at: "2027-01-18T00:00:00.000Z" }),
      lot({ id: "later", credits_remaining: 10, expires_at: "2027-12-18T00:00:00.000Z" }),
      lot({ id: "empty", credits_remaining: 0, expires_at: "2026-12-20T00:00:00.000Z" }),
    ],
    NOW
  );
  assert.equal(summary.available, 12);
  assert.equal(summary.expired, 3);
  assert.equal(summary.nextExpiryAt, "2027-01-18T00:00:00.000Z");
  assert.equal(summary.nextExpiryCredits, 2);
  // FIFO: lot terdekat kedaluwarsa di depan.
  assert.equal(summary.lots[0].id, "old");
});

test("order input never trusts browser price or credits", () => {
  const validated = validateOrderInput({
    planCode: "gold",
    amountIdr: 1,
    credits: 9999,
    idempotencyKey: "checkout-12345678",
  });
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.deepEqual(orderSnapshot(validated.value.planCode), {
      credits: 50,
      amountIdr: 1_199_000,
    });
    assert.equal(validated.value.paymentMethod, "manual_transfer");
    assert.equal(validated.value.invitationId, null);
  }
  assert.deepEqual(orderSnapshot("starter"), { credits: 5, amountIdr: 199_000 });
});

test("order input rejects bad plan, target, and idempotency key", () => {
  assert.equal(
    validateOrderInput({ planCode: "platinum", idempotencyKey: "checkout-12345678" }).ok,
    false
  );
  assert.equal(
    validateOrderInput({ planCode: "bronze", idempotencyKey: "short" }).ok,
    false
  );
  assert.equal(
    validateOrderInput({
      planCode: "bronze",
      invitationId: "bukan-uuid",
      idempotencyKey: "checkout-12345678",
    }).ok,
    false
  );
  assert.equal(isIdempotencyKey("checkout-12345678"), true);
  assert.equal(isIdempotencyKey("ada spasi di sini"), false);
});

test("credit adjustment bounds and reason are enforced", () => {
  const base = { reason: "kompensasi gangguan", idempotencyKey: "admin-12345678" };
  assert.equal(validateCreditAdjustment({ ...base, delta: 5 }).ok, true);
  assert.equal(validateCreditAdjustment({ ...base, delta: -5 }).ok, true);
  assert.equal(validateCreditAdjustment({ ...base, delta: 0 }).ok, false);
  assert.equal(validateCreditAdjustment({ ...base, delta: 1001 }).ok, false);
  assert.equal(validateCreditAdjustment({ ...base, delta: 1.5 }).ok, false);
  assert.equal(
    validateCreditAdjustment({ delta: 5, reason: "", idempotencyKey: "admin-12345678" }).ok,
    false
  );
});

test("RPC error codes map to honest HTTP statuses", () => {
  assert.equal(mapRpcError({ message: "INSUFFICIENT_CREDIT: habis" }).status, 402);
  assert.equal(mapRpcError({ message: "SLUG_TAKEN: bentrok" }).status, 409);
  assert.equal(mapRpcError({ message: "ORDER_NOT_PENDING: selesai" }).status, 409);
  assert.equal(mapRpcError({ message: "LAST_SUPER_ADMIN: terakhir" }).status, 409);
  assert.equal(
    mapRpcError({ code: "PGRST202", message: "function create_vendor_invitation not found" })
      .status,
    503
  );
  // Error tak dikenal tidak membocorkan detail database ke browser.
  const unknown = mapRpcError({ message: "duplicate key value violates constraint xyz" });
  assert.equal(unknown.status, 500);
  assert.equal(unknown.error.includes("xyz"), false);
});

test("SQL keeps credit mutations atomic, FIFO, idempotent, service-role only", () => {
  const sql = readFileSync(
    new URL("../supabase/vendor_credits.sql", import.meta.url),
    "utf8"
  );
  // Kunci baris akun + lot FIFO dalam satu transaksi RPC.
  assert.match(sql, /from public\.accounts\s+where user_id = p_account_id for update/);
  assert.match(sql, /order by expires_at asc, created_at asc/);
  assert.match(sql, /INSUFFICIENT_CREDIT/);
  // Idempotensi pembuatan, order, penyesuaian.
  assert.match(sql, /invitations_owner_idempotency_key/);
  assert.match(sql, /unique \(account_id, idempotency_key\)/);
  assert.match(sql, /vendor_credit_ledger_idempotency_key/);
  assert.match(sql, /idempotent_replay/);
  // Hapus undangan tidak mengembalikan kredit: tidak ada jalur refund
  // kredit pada delete; ledger unik per undangan mencegah hitung ganda.
  assert.match(sql, /vendor_credit_ledger_invitation_source_key/);
  // RLS tanpa policy publik + fungsi hanya service role.
  assert.match(sql, /alter table public\.orders enable row level security/);
  assert.match(sql, /revoke all on function public\.create_vendor_invitation/);
  assert.match(sql, /grant execute on function public\.confirm_vendor_order\(uuid, uuid, text\)\s+to service_role/);
  assert.doesNotMatch(sql, /grant execute[^;]*to (anon|authenticated)/);
  assert.doesNotMatch(sql, /create policy/i);
  // Pengaman admin utama terakhir dan audit.
  assert.match(sql, /LAST_SUPER_ADMIN/);
  assert.match(sql, /account_audit_log/);
  // Kredit dan undangan klien aktif selamanya (null).
  assert.match(sql, /now\(\) \+ interval '12 months'/);
});
