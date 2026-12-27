import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_HOME_PATH,
  ADMIN_LOGIN_PATH,
  MEMBER_HOME_PATH,
  USER_LOGIN_PATH,
  destinationForRole,
  memberPathForAdminPath,
} from "../lib/dashboard-routes.ts";

test("struktur rute final terpisah pengguna dan admin", () => {
  assert.equal(USER_LOGIN_PATH, "/login");
  assert.equal(MEMBER_HOME_PATH, "/dashboard");
  assert.equal(ADMIN_LOGIN_PATH, "/admin/login");
  assert.equal(ADMIN_HOME_PATH, "/admin");
});

test("bookmark lama member /admin dipetakan ke /dashboard", () => {
  assert.equal(memberPathForAdminPath("/admin"), "/dashboard");
  assert.equal(memberPathForAdminPath("/admin/new"), "/dashboard/new");
  assert.equal(memberPathForAdminPath("/admin/edit/abc"), "/dashboard/edit/abc");
  assert.equal(memberPathForAdminPath("/admin/guests/abc"), "/dashboard/guests/abc");
  assert.equal(memberPathForAdminPath("/admin/analytics"), "/dashboard/analytics");
  assert.equal(memberPathForAdminPath("/admin/settings"), "/dashboard/settings");
});

test("halaman khusus admin tidak dipetakan untuk member", () => {
  assert.equal(memberPathForAdminPath("/admin/users"), "/dashboard");
  assert.equal(memberPathForAdminPath("/admin/leads"), "/dashboard");
  assert.equal(memberPathForAdminPath("/admin/landing"), "/dashboard");
  assert.equal(memberPathForAdminPath("/admin/promo"), "/dashboard");
  assert.equal(memberPathForAdminPath("/admin/login"), "/dashboard");
});

test("tujuan setelah login mengikuti peran", () => {
  assert.equal(destinationForRole("member", "active"), "/dashboard");
  assert.equal(destinationForRole("member", "pending_payment"), "/dashboard");
  assert.equal(destinationForRole("super_admin", "active"), "/admin");
  assert.equal(destinationForRole("operator", "active"), "/admin");
  assert.equal(destinationForRole("website_admin", "active"), "/admin/landing");
  assert.equal(destinationForRole("member", "pending_onboarding"), "/onboarding");
  assert.equal(
    destinationForRole("member", "pending_onboarding", "starter"),
    "/onboarding?intent=starter"
  );
});
