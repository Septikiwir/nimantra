import assert from "node:assert/strict";
import test from "node:test";
import {
  accountGate,
  canAccessInvitation,
  canSeeAdminPath,
  canUploadToSlug,
  type AccountRecord,
} from "../lib/account-access.ts";
import { PERSONAL_PACKAGES, TRIAL, VENDOR_PLANS } from "../lib/plans.ts";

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

test("member only accesses own invitations, super admin accesses all", () => {
  const memberA = account();
  const memberB = account({ user_id: "member-b" });
  const superAdmin = account({ user_id: "root", role: "super_admin" });

  assert.equal(canAccessInvitation(memberA, "member-a"), true);
  assert.equal(canAccessInvitation(memberA, "member-b"), false);
  assert.equal(canAccessInvitation(memberB, "member-a"), false);
  assert.equal(canAccessInvitation(memberA, null), false);
  assert.equal(canAccessInvitation(superAdmin, "member-b"), true);
  assert.equal(canAccessInvitation(superAdmin, null), true);
});

test("upload blocked only for another account's existing slug", () => {
  const memberA = account();
  assert.equal(canUploadToSlug(memberA, null, false), true);
  assert.equal(canUploadToSlug(memberA, "member-a", true), true);
  assert.equal(canUploadToSlug(memberA, "member-b", true), false);
  assert.equal(canUploadToSlug(memberA, null, true), false);
});

test("suspended and pending members are gated, profile read may allow pending", () => {
  assert.equal(accountGate(account({ status: "suspended" })).ok, false);
  assert.equal(accountGate(account({ status: "pending_onboarding" })).ok, false);
  assert.equal(
    accountGate(account({ status: "pending_onboarding" }), { allowPending: true }).ok,
    true
  );
  assert.equal(accountGate(account({ status: "active" })).ok, true);
});

test("CMS and leads paths are super-admin only", () => {
  const member = account();
  const superAdmin = account({ role: "super_admin" });
  assert.equal(canSeeAdminPath(member, "/admin"), true);
  assert.equal(canSeeAdminPath(member, "/admin/analytics"), true);
  assert.equal(canSeeAdminPath(member, "/admin/leads"), false);
  assert.equal(canSeeAdminPath(member, "/admin/landing"), false);
  assert.equal(canSeeAdminPath(member, "/admin/users"), false);
  assert.equal(canSeeAdminPath(superAdmin, "/admin/users"), true);
  assert.equal(canSeeAdminPath(superAdmin, "/admin/leads"), true);
  assert.equal(canSeeAdminPath(superAdmin, "/admin/landing"), true);
});

test("plan definitions match locked credits, prices, and trial limits", () => {
  assert.equal(VENDOR_PLANS.starter.credits, 5);
  assert.equal(VENDOR_PLANS.starter.priceIdr, 199_000);
  assert.equal(VENDOR_PLANS.bronze.credits, 15);
  assert.equal(VENDOR_PLANS.silver.credits, 30);
  assert.equal(VENDOR_PLANS.gold.credits, 50);
  for (const plan of Object.values(VENDOR_PLANS)) {
    assert.equal(plan.creditValidityMonths, null);
    assert.equal(plan.invitationActiveMonths, null);
    assert.equal(plan.galleryMax, 50);
  }
  assert.equal(PERSONAL_PACKAGES.sederhana.priceIdr, 99_000);
  assert.equal(PERSONAL_PACKAGES.favorit.priceIdr, 149_000);
  assert.equal(PERSONAL_PACKAGES.premium.priceIdr, 249_000);
  assert.equal(TRIAL.invitationLimit, 1);
  assert.equal(TRIAL.activeDays, 7);
  assert.equal(TRIAL.guestSubmissionsEnabled, false);
});
