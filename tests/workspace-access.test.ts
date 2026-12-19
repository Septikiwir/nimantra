import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  accountGate,
  canAccessInvitation,
  canSeeAdminPath,
  canUploadToSlug,
  isOperator,
  type AccountRecord,
} from "../lib/account-access.ts";
import { isAccountRole } from "../lib/plans.ts";
import {
  IMPERSONATION_MAX_MINUTES,
  OPERATOR_DENIED,
  canManageTeamMember,
  impersonationAllowsMethod,
  inviteClaimable,
  maskEmail,
  maskWhatsapp,
  operatorCan,
  seatsUsed,
  teamCan,
  teamSeatLimit,
} from "../lib/workspace-access.ts";

function account(overrides: Partial<AccountRecord> = {}): AccountRecord {
  return {
    user_id: "member-a",
    email: "a@example.com",
    display_name: "A",
    account_kind: "vendor",
    role: "member",
    status: "active",
    trial_state: "available",
    current_plan_code: null,
    plan_expires_at: null,
    quota_override: null,
    ...overrides,
  };
}

test("operator role exists and is gated like internal staff", () => {
  assert.equal(isAccountRole("operator"), true);
  const operator = account({ role: "operator", account_kind: null });
  assert.equal(isOperator(operator), true);
  assert.equal(accountGate(operator).ok, true);
  assert.equal(
    accountGate(account({ role: "operator", status: "pending_onboarding" })).ok,
    false
  );
  assert.equal(
    accountGate(account({ role: "operator", status: "suspended" })).ok,
    false
  );
});

test("operator sees support paths but never CMS/users/create", () => {
  const operator = account({ role: "operator" });
  assert.equal(canSeeAdminPath(operator, "/admin"), true);
  assert.equal(canSeeAdminPath(operator, "/admin/analytics"), true);
  assert.equal(canSeeAdminPath(operator, "/admin/guests/slug-a"), true);
  assert.equal(canSeeAdminPath(operator, "/admin/leads"), true);
  assert.equal(canSeeAdminPath(operator, "/admin/landing"), false);
  assert.equal(canSeeAdminPath(operator, "/admin/users"), false);
  assert.equal(canSeeAdminPath(operator, "/admin/new"), false);
  const member = account();
  assert.equal(canSeeAdminPath(member, "/admin/leads"), false);
});

test("operator permission matrix is read + help-edit only", () => {
  assert.equal(operatorCan("invitation:read"), true);
  assert.equal(operatorCan("invitation:edit"), true);
  assert.equal(operatorCan("leads:read"), true);
  for (const denied of OPERATOR_DENIED) {
    assert.equal(operatorCan(denied), false, denied);
  }
  const operator = account({ role: "operator" });
  assert.equal(canAccessInvitation(operator, "member-b"), true);
  assert.equal(canUploadToSlug(operator, "member-b", true), true);
  assert.equal(canUploadToSlug(operator, null, false), false);
});

test("team seat limits include owner and personal has no team", () => {
  assert.equal(teamSeatLimit("vendor", "starter"), 2);
  assert.equal(teamSeatLimit("vendor", "bronze"), 5);
  assert.equal(teamSeatLimit("vendor", "silver"), 10);
  assert.equal(teamSeatLimit("vendor", "gold"), 20);
  assert.equal(teamSeatLimit("vendor", "manual"), 5);
  assert.equal(teamSeatLimit("vendor", null), 2);
  assert.equal(teamSeatLimit("personal", "premium"), 0);
  const now = new Date("2026-12-19T00:00:00Z");
  assert.equal(
    seatsUsed(
      [
        { status: "active" },
        { status: "invited", expiresAt: "2026-12-20T00:00:00Z" },
        { status: "invited", expiresAt: "2026-12-18T00:00:00Z" },
        { status: "revoked" },
      ],
      now
    ),
    3
  );
});

test("team permission matrix: viewer/editor/admin/owner", () => {
  assert.equal(teamCan("viewer", "invitation:read"), true);
  assert.equal(teamCan("viewer", "guests:read"), true);
  assert.equal(teamCan("viewer", "share:read"), true);
  assert.equal(teamCan("viewer", "invitation:edit"), false);
  assert.equal(teamCan("viewer", "credit:read"), false);
  assert.equal(teamCan("viewer", "orders:read"), false);

  assert.equal(teamCan("editor", "invitation:create"), true);
  assert.equal(teamCan("editor", "invitation:edit"), true);
  assert.equal(teamCan("editor", "upload"), true);
  assert.equal(teamCan("editor", "guests:moderate"), true);
  assert.equal(teamCan("editor", "share:write"), true);
  assert.equal(teamCan("editor", "branding:write"), false);
  assert.equal(teamCan("editor", "team:manage"), false);
  assert.equal(teamCan("editor", "checkout"), false);

  assert.equal(teamCan("admin", "team:manage"), true);
  assert.equal(teamCan("admin", "branding:write"), true);
  assert.equal(teamCan("admin", "credit:read"), true);
  assert.equal(teamCan("admin", "orders:read"), true);
  assert.equal(teamCan("admin", "checkout"), false);
  assert.equal(teamCan("admin", "invitation:delete"), false);
  assert.equal(teamCan("admin", "ownership:transfer"), false);
  assert.equal(teamCan("admin", "workspace:delete"), false);

  assert.equal(teamCan("owner", "checkout"), true);
  assert.equal(teamCan("owner", "invitation:delete"), true);
});

test("admin staff cannot manage owner or themselves", () => {
  assert.equal(
    canManageTeamMember({
      actorRole: "admin",
      targetRole: "owner",
      actorIsTarget: false,
    }),
    false
  );
  assert.equal(
    canManageTeamMember({
      actorRole: "admin",
      targetRole: "admin",
      actorIsTarget: true,
    }),
    false
  );
  assert.equal(
    canManageTeamMember({
      actorRole: "admin",
      targetRole: "editor",
      actorIsTarget: false,
    }),
    true
  );
  assert.equal(
    canManageTeamMember({
      actorRole: "editor",
      targetRole: "viewer",
      actorIsTarget: false,
    }),
    false
  );
  assert.equal(
    canManageTeamMember({
      actorRole: "owner",
      targetRole: "admin",
      actorIsTarget: false,
    }),
    true
  );
});

test("team invite claim requires exact email and unexpired invite", () => {
  const now = new Date("2026-12-19T00:00:00Z");
  assert.equal(
    inviteClaimable({
      status: "invited",
      invitedEmail: "staf@example.com",
      actorEmail: "Staf@Example.com",
      expiresAt: "2026-12-26T00:00:00Z",
      now,
    }),
    true
  );
  assert.equal(
    inviteClaimable({
      status: "invited",
      invitedEmail: "staf@example.com",
      actorEmail: "lain@example.com",
      expiresAt: "2026-12-26T00:00:00Z",
      now,
    }),
    false
  );
  assert.equal(
    inviteClaimable({
      status: "invited",
      invitedEmail: "staf@example.com",
      actorEmail: "staf@example.com",
      expiresAt: "2026-12-18T00:00:00Z",
      now,
    }),
    false
  );
  assert.equal(
    inviteClaimable({
      status: "revoked",
      invitedEmail: "staf@example.com",
      actorEmail: "staf@example.com",
      expiresAt: null,
      now,
    }),
    false
  );
});

test("impersonation is read-only for every mutation method", () => {
  assert.equal(IMPERSONATION_MAX_MINUTES, 15);
  assert.equal(impersonationAllowsMethod("GET"), true);
  assert.equal(impersonationAllowsMethod("HEAD"), true);
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    assert.equal(impersonationAllowsMethod(method), false, method);
  }
});

test("contact masking hides email and whatsapp", () => {
  assert.equal(maskEmail("vendor@example.com"), "v***@example.com");
  assert.equal(maskWhatsapp("081234567890"), "081****90");
  assert.equal(maskEmail(""), "");
  assert.equal(maskWhatsapp(null), "");
});

test("batch3 SQL invariants: RLS, hash-only tokens, seat lock, audit", () => {
  const sql = readFileSync(
    new URL("../supabase/stage7_staff_operator_impersonation.sql", import.meta.url),
    "utf8"
  );
  assert.match(sql, /role in \('super_admin', 'operator', 'member'\)/);
  assert.match(sql, /create table if not exists public\.vendor_team_members/);
  assert.match(sql, /check \(role in \('admin', 'editor', 'viewer'\)\)/);
  assert.match(sql, /create table if not exists public\.impersonation_grants/);
  assert.match(sql, /token_hash text not null unique/);
  assert.doesNotMatch(sql, /\btoken text\b/);
  assert.match(sql, /expires_at <= created_at \+ interval '15 minutes'/);
  assert.match(sql, /alter table public\.vendor_team_members enable row level security/);
  assert.match(sql, /alter table public\.impersonation_grants enable row level security/);
  assert.match(sql, /revoke all on public\.vendor_team_members, public\.impersonation_grants/);
  // Seat race: owner row locked before counting seats.
  assert.match(sql, /where user_id = p_owner_account_id for update/);
  assert.match(sql, /SEAT_LIMIT/);
  // Invite claim email exact + expiry.
  assert.match(sql, /invited_email = v_email/);
  assert.match(sql, /expires_at > now\(\)/);
  // Impersonation actor/target guards + audit actions.
  assert.match(sql, /impersonation_started/);
  assert.match(sql, /impersonation_ended/);
  assert.match(sql, /team_member_invited/);
  assert.match(sql, /team_member_revoked/);
  assert.match(sql, /invitation_created_by_actor/);
  // Operator cannot promote: actor must be super_admin in RPC.
  assert.match(sql, /hanya admin utama aktif yang mengubah state akun/);
  assert.match(sql, /LAST_SUPER_ADMIN/);
  // RPCs service-role only.
  assert.match(sql, /from public, anon, authenticated;/);
  assert.match(sql, /to service_role;/);
});
