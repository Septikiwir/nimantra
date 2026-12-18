import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildAccountsCsv,
  csvCell,
  escapeIlike,
  searchOrFilter,
  funnelRates,
  isTrialExpiredNotUpgraded,
  normalizeEmail,
  paginationMeta,
  parseAdminListFilters,
  validateInvitationAdminAction,
  validateInviteAccount,
  validateSensitiveReason,
  validateTrialAction,
} from "../lib/admin-main.ts";

test("pagination dan filter daftar akun dibatasi server", () => {
  const ok = parseAdminListFilters(
    new URLSearchParams("q=vendor&kind=vendor&status=active&role=member&trial=expired&page=2&pageSize=50")
  );
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.page, 2);
    assert.equal(ok.value.pageSize, 50);
    assert.equal(ok.value.trial, "expired");
  }
  assert.equal(parseAdminListFilters(new URLSearchParams("pageSize=1000")).ok, false);
  assert.equal(parseAdminListFilters(new URLSearchParams("page=0")).ok, false);
  assert.equal(parseAdminListFilters(new URLSearchParams("kind=admin")).ok, false);
  assert.equal(parseAdminListFilters(new URLSearchParams("trial=selamanya")).ok, false);
  assert.deepEqual(paginationMeta(0, 1, 25), {
    total: 0, page: 1, pageSize: 25, totalPages: 1, from: 0, to: 0,
  });
  assert.deepEqual(paginationMeta(61, 3, 25), {
    total: 61, page: 3, pageSize: 25, totalPages: 3, from: 51, to: 61,
  });
  // Halaman melewati akhir dijepit, bukan menampilkan rentang mustahil.
  assert.equal(paginationMeta(10, 9, 25).page, 1);
});

test("alasan wajib untuk tindakan sensitif", () => {
  assert.equal(validateSensitiveReason({ reason: "kompensasi gangguan" }).ok, true);
  assert.equal(validateSensitiveReason({ reason: "" }).ok, false);
  assert.equal(validateSensitiveReason({ reason: "ab" }).ok, false);
  assert.equal(validateSensitiveReason({ reason: "x".repeat(501) }).ok, false);
  assert.equal(validateSensitiveReason(null).ok, false);
});

test("aksi trial: perpanjang 1-30 hari, reset, kunci idempotensi wajib", () => {
  const base = { reason: "permintaan mitra", idempotencyKey: "admin-12345678" };
  assert.equal(validateTrialAction({ ...base, action: "extend", days: 7 }).ok, true);
  assert.equal(validateTrialAction({ ...base, action: "extend", days: 0 }).ok, false);
  assert.equal(validateTrialAction({ ...base, action: "extend", days: 31 }).ok, false);
  assert.equal(validateTrialAction({ ...base, action: "extend", days: 1.5 }).ok, false);
  assert.equal(validateTrialAction({ ...base, action: "reset" }).ok, true);
  assert.equal(validateTrialAction({ ...base, action: "hapus" }).ok, false);
  assert.equal(
    validateTrialAction({ action: "reset", reason: "alasan cukup", idempotencyKey: "pendek" }).ok,
    false
  );
});

test("aksi undangan: transfer butuh tujuan terdaftar, extend dibatasi", () => {
  const base = { reason: "koreksi pemilik", idempotencyKey: "admin-12345678" };
  assert.equal(validateInvitationAdminAction({ ...base, action: "deactivate" }).ok, true);
  assert.equal(
    validateInvitationAdminAction({ ...base, action: "extend", days: 366 }).ok,
    true
  );
  assert.equal(
    validateInvitationAdminAction({ ...base, action: "extend", days: 367 }).ok,
    false
  );
  const transfer = validateInvitationAdminAction({
    ...base, action: "transfer", targetEmail: "  Pemilik@Contoh.ID ",
  });
  assert.equal(transfer.ok, true);
  if (transfer.ok && transfer.value.action === "transfer") {
    assert.equal(transfer.value.targetEmail, "pemilik@contoh.id");
  }
  assert.equal(
    validateInvitationAdminAction({ ...base, action: "transfer", targetEmail: "bukan-email" }).ok,
    false
  );
  assert.equal(validateInvitationAdminAction({ ...base, action: "transfer" }).ok, false);
});

test("undang akun: email/jenis/alasan valid, WhatsApp dinormalkan", () => {
  const ok = validateInviteAccount({
    email: "Mitra@Contoh.id",
    accountKind: "vendor",
    displayName: "WO Contoh",
    whatsapp: "0812-3456-7890",
    reason: "dari form kemitraan",
    idempotencyKey: "invite-12345678",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.email, "mitra@contoh.id");
    assert.equal(ok.value.whatsapp, "6281234567890");
  }
  assert.equal(
    validateInviteAccount({
      email: "salah", accountKind: "vendor", reason: "alasan cukup",
      idempotencyKey: "invite-12345678",
    }).ok,
    false
  );
  assert.equal(
    validateInviteAccount({
      email: "a@b.id", accountKind: "super_admin", reason: "alasan cukup",
      idempotencyKey: "invite-12345678",
    }).ok,
    false
  );
  assert.equal(normalizeEmail("bukan email"), null);
});

test("corong konversi dan trial habis belum upgrade", () => {
  const rates = funnelRates({
    registered: 100,
    onboardingCompleted: 80,
    trialStarted: 40,
    trialActive: 10,
    trialExpiredNotUpgraded: 20,
    upgraded: 10,
    paidOrders: 12,
    pendingOrders: 3,
    suspended: 1,
  });
  assert.equal(rates.onboardingRate, 80);
  assert.equal(rates.trialRate, 50);
  assert.equal(rates.upgradeRate, 25);
  assert.equal(rates.overallRate, 10);
  const now = new Date("2026-12-18T00:00:00.000Z");
  assert.equal(isTrialExpiredNotUpgraded("active", "2026-12-17T00:00:00Z", now), true);
  assert.equal(isTrialExpiredNotUpgraded("active", "2026-12-25T00:00:00Z", now), false);
  assert.equal(isTrialExpiredNotUpgraded("expired", null, now), true);
  assert.equal(isTrialExpiredNotUpgraded("upgraded", "2026-12-17T00:00:00Z", now), false);
  assert.equal(isTrialExpiredNotUpgraded("available", null, now), false);
});

test("ekspor CSV menetralkan formula spreadsheet dan kutip", () => {
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell("+62"), `"' +62"`.replace(" ", ""));
  assert.equal(csvCell('Nama "Kutip"'), '"Nama ""Kutip"""');
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell(" =cmd"), `"' =cmd"`);
  assert.equal(escapeIlike("a_b%c\\d"), "a\\_b\\%c\\\\d");
  const filter = searchOrFilter("PT (Baru), x", ["email", "business_name"]);
  assert.match(filter, /email\.ilike\."%PT \(Baru\), x%"/);
  assert.match(filter, /business_name\.ilike\./);
  const csv = buildAccountsCsv([
    { user_id: "1", email: "a@b.id", display_name: "=cmd" },
  ]);
  assert.match(csv, /^\uFEFFuser_id,email/);
  assert.match(csv, /"'=cmd"/);
});

test("SQL Tahap 6: RPC atomik, idempoten, service-role, audit beralasan", () => {
  const sql = readFileSync(
    new URL("../supabase/admin_main_stage6.sql", import.meta.url),
    "utf8"
  );
  for (const fn of [
    "admin_extend_trial",
    "admin_reset_trial",
    "admin_set_invitation_state",
    "admin_transfer_invitation",
    "admin_grant_personal_package",
    "admin_set_account_state",
  ]) {
    assert.match(sql, new RegExp(`create or replace function public\\.${fn}`));
    assert.match(sql, new RegExp(`public\\.${fn}\\(`));
  }
  // Kunci baris + idempotensi audit + alasan wajib.
  assert.match(sql, /for update/);
  assert.match(sql, /account_audit_log_idempotency_key/);
  assert.match(sql, /REASON_REQUIRED/);
  assert.match(sql, /idempotent_replay/);
  // Pengaman admin utama terakhir, akun sendiri, ubah jenis, trial tujuan.
  assert.match(sql, /LAST_SUPER_ADMIN/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /p_expected_owner_id/);
  assert.match(sql, /IDEMPOTENCY_CONFLICT/);
  assert.match(sql, /TRANSFER_KIND_MISMATCH/);
  assert.match(sql, /invite_claim_email/);
  assert.match(sql, /SELF_ACTION/);
  assert.match(sql, /KIND_CHANGE_BLOCKED/);
  assert.match(sql, /TRIAL_TARGET_UNAVAILABLE/);
  assert.match(sql, /TRIAL_UPGRADED/);
  // Trial ulang mengarsipkan trial lama, bukan menghapus permanen.
  assert.match(sql, /entitlement_type = 'internal'/);
  assert.doesNotMatch(sql, /delete from public\.invitations/i);
  // Konversi lead + undangan akun tercatat.
  assert.match(sql, /converted_account_id/);
  assert.match(sql, /source_lead_id/);
  // Hanya service role yang boleh mengeksekusi; tanpa policy publik baru.
  assert.match(sql, /to service_role/);
  assert.doesNotMatch(sql, /grant execute[^;]*to (anon|authenticated)/);
  assert.doesNotMatch(sql, /create policy/i);
  assert.doesNotMatch(sql, /drop table/i);
});
