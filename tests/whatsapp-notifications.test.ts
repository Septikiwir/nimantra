import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  decideClaim,
  fixedWindowDecision,
  maskWhatsapp,
  normalizeIndonesianWhatsapp,
} from "../lib/whatsapp-claim.ts";
import {
  evaluateNotifications,
  type NotificationSnapshot,
} from "../lib/notifications.ts";
import {
  hashIp,
  hashWhatsappClaim,
  secretMatches,
} from "../lib/server-whatsapp.ts";
import { normalizeWhatsapp, validateOnboarding } from "../lib/onboarding.ts";

const PEPPER = "pepper-uji-yang-cukup-panjang-1234567890";

test("normalisasi ketat: 0/62/+62 adalah nomor yang sama", () => {
  const expected = "6281234567890";
  assert.equal(normalizeIndonesianWhatsapp("081234567890"), expected);
  assert.equal(normalizeIndonesianWhatsapp("6281234567890"), expected);
  assert.equal(normalizeIndonesianWhatsapp("+6281234567890"), expected);
  assert.equal(normalizeIndonesianWhatsapp("+62 812-3456-7890"), expected);
  assert.equal(normalizeIndonesianWhatsapp("0812 3456 7890"), expected);
  assert.equal(normalizeIndonesianWhatsapp("(0812) 3456.7890"), expected);
});

test("normalisasi ketat menolak rumah/asing/pendek/huruf/0062", () => {
  for (const invalid of [
    "0215551234", // nomor rumah Jakarta
    "+14155552671", // asing
    "006281234567890", // awalan internasional 00 tidak diterima
    "08123", // terlalu pendek
    "08123456789012345", // terlalu panjang
    "81234567890", // tanpa awalan negara/nol
    "08abc34567890",
    "+62081234567890", // +62 lalu 0
    "",
    "   ",
    null,
    undefined,
    6281234567890,
  ]) {
    assert.equal(normalizeIndonesianWhatsapp(invalid), null, String(invalid));
  }
});

test("onboarding memakai normalisasi ketat yang sama", () => {
  assert.equal(normalizeWhatsapp("0812-3456-7890"), "6281234567890");
  assert.equal(normalizeWhatsapp("0215551234"), "");
  const rejected = validateOnboarding({
    accountKind: "vendor",
    displayName: "Uji",
    whatsapp: "0215551234",
    businessName: "Uji WO",
    serviceCity: "Jakarta",
    intent: "starter",
  });
  assert.equal(rejected.ok, false);
});

test("mask hanya menampilkan 4 digit terakhir", () => {
  assert.equal(maskWhatsapp("081234567890"), "+62 •••• •••• 7890");
  assert.equal(maskWhatsapp("bukan nomor"), null);
  assert.equal(maskWhatsapp(null), null);
});

test("hash klaim deterministik, bergantung pepper, terpisah domain IP", () => {
  const hash = hashWhatsappClaim("6281234567890", PEPPER);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hash, hashWhatsappClaim("6281234567890", PEPPER));
  assert.notEqual(hash, hashWhatsappClaim("6281234567891", PEPPER));
  assert.notEqual(hash, hashWhatsappClaim("6281234567890", `${PEPPER}x`));
  assert.notEqual(hash, hashIp("6281234567890", PEPPER));
});

test("keputusan klaim: baru, milik sendiri idempoten, akun lain konflik", () => {
  assert.equal(decideClaim(null, "akun-a"), "claim_new");
  assert.equal(decideClaim({ account_id: "akun-a" }, "akun-a"), "already_own");
  assert.equal(decideClaim({ account_id: "akun-b" }, "akun-a"), "conflict");
});

test("rate limit jendela tetap: batas tepat dan lewat batas", () => {
  assert.deepEqual(fixedWindowDecision(5, 5), { allowed: true, remaining: 0 });
  assert.deepEqual(fixedWindowDecision(6, 5), { allowed: false, remaining: 0 });
  assert.deepEqual(fixedWindowDecision(1, 5), { allowed: true, remaining: 4 });
});

test("secret cron dibandingkan persis", () => {
  assert.equal(secretMatches("rahasia-cron-123456", "rahasia-cron-123456"), true);
  assert.equal(secretMatches("rahasia-cron-123457", "rahasia-cron-123456"), false);
  assert.equal(secretMatches(null, "rahasia-cron-123456"), false);
  assert.equal(secretMatches("pendek", "rahasia-cron-123456"), false);
});

const NOW = new Date("2026-12-19T00:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

function snapshot(
  overrides: Partial<NotificationSnapshot> = {}
): NotificationSnapshot {
  return {
    accountKind: "personal",
    trialInvitation: null,
    hasPaidEntitlement: false,
    credit: null,
    paidInvitations: [],
    pendingOrders: [],
    ...overrides,
  };
}

test("trial <=48 jam dan kedaluwarsa belum upgrade; upgrade menekan", () => {
  const soon = snapshot({
    trialInvitation: {
      id: "inv-1",
      slug: "uji-trial",
      expiresAt: new Date(NOW.getTime() + 47 * 60 * 60 * 1000).toISOString(),
    },
  });
  assert.deepEqual(
    evaluateNotifications(soon, NOW).map((d) => d.kind),
    ["trial_expiring_48h"]
  );

  const expired = snapshot({
    trialInvitation: {
      id: "inv-1",
      slug: "uji-trial",
      expiresAt: new Date(NOW.getTime() - DAY).toISOString(),
    },
  });
  assert.deepEqual(
    evaluateNotifications(expired, NOW).map((d) => d.kind),
    ["trial_expired"]
  );

  const upgraded = snapshot({
    trialInvitation: expired.trialInvitation,
    hasPaidEntitlement: true,
  });
  assert.deepEqual(evaluateNotifications(upgraded, NOW), []);

  const ancient = snapshot({
    trialInvitation: {
      id: "inv-1",
      slug: "uji-trial",
      expiresAt: new Date(NOW.getTime() - 30 * DAY).toISOString(),
    },
  });
  assert.deepEqual(evaluateNotifications(ancient, NOW), []);
});

test("kredit vendor <=2, 0, lot <=30 hari; tanpa riwayat tidak diingatkan", () => {
  const vendor = (available: number, hasHistory = true) =>
    snapshot({
      accountKind: "vendor",
      hasPaidEntitlement: hasHistory,
      credit: { available, hasHistory, lots: [] },
    });
  assert.deepEqual(
    evaluateNotifications(vendor(2), NOW).map((d) => d.kind),
    ["credit_low"]
  );
  assert.deepEqual(
    evaluateNotifications(vendor(0), NOW).map((d) => d.kind),
    ["credit_empty"]
  );
  assert.deepEqual(evaluateNotifications(vendor(3), NOW), []);
  assert.deepEqual(evaluateNotifications(vendor(0, false), NOW), []);

  const lotSoon = snapshot({
    accountKind: "vendor",
    hasPaidEntitlement: true,
    credit: {
      available: 10,
      hasHistory: true,
      lots: [
        {
          id: "lot-1",
          creditsRemaining: 4,
          expiresAt: new Date(NOW.getTime() + 29 * DAY).toISOString(),
        },
        {
          id: "lot-2",
          creditsRemaining: 0,
          expiresAt: new Date(NOW.getTime() + 5 * DAY).toISOString(),
        },
      ],
    },
  });
  assert.deepEqual(
    evaluateNotifications(lotSoon, NOW).map((d) => d.dedupeKey),
    [`credit_lot_expiring_30d:lot-1:2027-01-17`]
  );
});

test("undangan berbayar <=30 lalu <=7 hari dengan dedupe berbeda", () => {
  const at = (days: number) =>
    snapshot({
      hasPaidEntitlement: true,
      paidInvitations: [
        {
          id: "inv-9",
          slug: "berbayar",
          expiresAt: new Date(NOW.getTime() + days * DAY).toISOString(),
        },
      ],
    });
  assert.deepEqual(
    evaluateNotifications(at(30), NOW).map((d) => d.kind),
    ["invitation_expiring_30d"]
  );
  assert.deepEqual(
    evaluateNotifications(at(7), NOW).map((d) => d.kind),
    ["invitation_expiring_7d"]
  );
  assert.deepEqual(evaluateNotifications(at(31), NOW), []);
});

test("order pending >24 jam; yang kedaluwarsa tidak diingatkan", () => {
  const pending = snapshot({
    pendingOrders: [
      {
        id: "order-1",
        createdAt: new Date(NOW.getTime() - 25 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(NOW.getTime() + 6 * DAY).toISOString(),
        productCode: "favorit",
      },
      {
        id: "order-2",
        createdAt: new Date(NOW.getTime() - 3 * DAY).toISOString(),
        expiresAt: new Date(NOW.getTime() - DAY).toISOString(),
        productCode: "bronze",
      },
      {
        id: "order-3",
        createdAt: new Date(NOW.getTime() - 60 * 60 * 1000).toISOString(),
        expiresAt: null,
        productCode: "premium",
      },
    ],
  });
  assert.deepEqual(
    evaluateNotifications(pending, NOW).map((d) => d.dedupeKey),
    ["order_pending_old:order-1"]
  );
});

test("dedupe key stabil untuk snapshot yang sama (generator idempoten)", () => {
  const snap = snapshot({
    accountKind: "vendor",
    hasPaidEntitlement: true,
    credit: { available: 1, hasHistory: true, lots: [] },
    trialInvitation: {
      id: "inv-1",
      slug: "uji",
      expiresAt: new Date(NOW.getTime() + DAY).toISOString(),
    },
  });
  const first = evaluateNotifications(snap, NOW).map((d) => d.dedupeKey);
  const second = evaluateNotifications(snap, NOW).map((d) => d.dedupeKey);
  assert.deepEqual(first, second);
  assert.equal(new Set(first).size, first.length);
});

test("invarian SQL Tahap 7: unik aktif, RLS tertutup, RPC service-role", () => {
  const sql = readFileSync(
    new URL("../supabase/stage7_whatsapp_notifications.sql", import.meta.url),
    "utf8"
  );
  // Satu nomor satu trial + satu klaim aktif per akun.
  assert.match(sql, /unique index if not exists trial_whatsapp_claims_active_hash_key/);
  assert.match(sql, /unique index if not exists trial_whatsapp_claims_active_account_key/);
  assert.match(sql, /where status = 'active'/);
  // Hash saja, format ketat.
  assert.match(sql, /phone_hash text not null check \(phone_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);
  // RLS tanpa policy publik + revoke anon/authenticated.
  for (const table of [
    "trial_whatsapp_claims",
    "api_rate_limits",
    "account_notifications",
  ]) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  assert.match(sql, /revoke all on public\.trial_whatsapp_claims, public\.api_rate_limits,/);
  assert.doesNotMatch(sql, /create policy/);
  // Semua RPC hanya service_role.
  for (const fn of [
    "consume_rate_limit",
    "create_trial_invitation",
    "record_legacy_whatsapp_claim",
    "release_whatsapp_claim",
  ]) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${fn}\\(`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${fn}\\(`));
  }
  // Dedupe notifikasi unik per akun.
  assert.match(sql, /unique \(account_id, dedupe_key\)/);
  // Pelepasan wajib alasan + audit; trial 7 hari di RPC.
  assert.match(sql, /REASON_REQUIRED/);
  assert.match(sql, /whatsapp_claim_released/);
  assert.match(sql, /interval '7 days'/);
  // Audit tidak memuat hash/nomor mentah.
  assert.doesNotMatch(sql, /jsonb_build_object\([^)]*phone_hash/);
});
