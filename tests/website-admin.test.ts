import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  accountGate,
  canAccessInvitation,
  canManagePromo,
  canManageWebsiteContent,
  canSeeAdminPath,
  canUploadToSlug,
  isAdminPortalRole,
  isInternalStaff,
  isSuperAdmin,
  isWebsiteAdmin,
  type AccountRecord,
} from "../lib/account-access.ts";
import {
  parseAdminListFilters,
  validateCreateDirectUser,
  validateInviteAccount,
} from "../lib/admin-main.ts";
import { planKeyForAccount } from "../lib/entitlements.ts";
import { ACCOUNT_ROLES, isAccountRole } from "../lib/plans.ts";
import {
  WEBSITE_ADMIN_DENIED,
  websiteAdminCan,
  websiteAdminCanSeePath,
} from "../lib/workspace-access.ts";

function account(overrides: Partial<AccountRecord> = {}): AccountRecord {
  return {
    user_id: "web-admin-1",
    email: "website@ulemika.id",
    display_name: "Admin Website",
    account_kind: null,
    role: "website_admin",
    status: "active",
    trial_state: "revoked",
    current_plan_code: null,
    plan_expires_at: null,
    quota_override: null,
    ...overrides,
  };
}

function read(relPath: string): string {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
}

test("role website_admin dikenali dan digating seperti peran admin", () => {
  assert.ok((ACCOUNT_ROLES as readonly string[]).includes("website_admin"));
  assert.equal(isAccountRole("website_admin"), true);
  const webAdmin = account();
  assert.equal(isWebsiteAdmin(webAdmin), true);
  assert.equal(isSuperAdmin(webAdmin), false);
  assert.equal(isInternalStaff(webAdmin), false);
  assert.equal(isAdminPortalRole(webAdmin), true);
  assert.equal(canManageWebsiteContent(webAdmin), true);
  assert.equal(canManagePromo(webAdmin), true);
  assert.equal(accountGate(webAdmin).ok, true);
  assert.equal(accountGate(account({ status: "pending_onboarding" })).ok, false);
  assert.equal(accountGate(account({ status: "suspended" })).ok, false);
  assert.equal(
    planKeyForAccount({ role: "website_admin", account_kind: null, current_plan_code: null }),
    "internal"
  );
});

test("website_admin hanya bisa membuka path promo, konten website, inquiry website, dan pengaturan akun", () => {
  const webAdmin = account();
  assert.equal(canSeeAdminPath(webAdmin, "/admin/promo"), true);
  assert.equal(canSeeAdminPath(webAdmin, "/admin/landing"), true);
  assert.equal(canSeeAdminPath(webAdmin, "/admin/landing?page=blog"), true);
  assert.equal(canSeeAdminPath(webAdmin, "/admin/inquiry"), true);
  assert.equal(canSeeAdminPath(webAdmin, "/admin/settings"), true);

  assert.equal(websiteAdminCanSeePath("/admin/promo"), true);
  assert.equal(websiteAdminCanSeePath("/admin/landing"), true);
  assert.equal(websiteAdminCanSeePath("/admin/inquiry"), true);
  assert.equal(websiteAdminCanSeePath("/admin/settings"), true);

  for (const blocked of [
    "/admin",
    "/admin/new",
    "/admin/edit/fizah-hanif",
    "/admin/guests/fizah-hanif",
    "/admin/analytics",
    "/admin/leads",
    "/admin/users",
    "/admin/team",
  ]) {
    assert.equal(canSeeAdminPath(webAdmin, blocked), false, blocked);
    assert.equal(websiteAdminCanSeePath(blocked), false, blocked);
  }
});

test("matriks izin website_admin: promo + cms + upload blog saja, modul lain ditolak", () => {
  assert.equal(websiteAdminCan("cms:read"), true);
  assert.equal(websiteAdminCan("cms:write"), true);
  assert.equal(websiteAdminCan("promo:read"), true);
  assert.equal(websiteAdminCan("promo:write"), true);
  assert.equal(websiteAdminCan("blog:upload"), true);

  for (const denied of WEBSITE_ADMIN_DENIED) {
    assert.equal(websiteAdminCan(denied), false, denied);
  }

  const webAdmin = account();
  assert.equal(canAccessInvitation(webAdmin, "web-admin-1"), false);
  assert.equal(canAccessInvitation(webAdmin, "member-a"), false);
  assert.equal(canUploadToSlug(webAdmin, null, false), false);
  assert.equal(canUploadToSlug(webAdmin, "member-a", true), false);
});

test("validasi filter daftar, undangan ber-role, dan buat pengguna langsung", () => {
  const filterOk = parseAdminListFilters(new URLSearchParams("role=website_admin"));
  assert.equal(filterOk.ok, true);
  if (filterOk.ok) assert.equal(filterOk.value.role, "website_admin");

  const directOk = validateCreateDirectUser({
    email: "tim.web@ulemika.id",
    role: "website_admin",
    accountKind: null,
    displayName: "Tim Website",
    password: "Password123",
    reason: "Akses pengelola promo & konten",
    idempotencyKey: "create-12345678",
  });
  assert.equal(directOk.ok, true);
  if (directOk.ok) {
    assert.equal(directOk.value.email, "tim.web@ulemika.id");
    assert.equal(directOk.value.role, "website_admin");
    assert.equal(directOk.value.accountKind, null);
  }

  assert.equal(
    validateCreateDirectUser({
      email: "a@b.id",
      role: "website_admin",
      password: "short",
      reason: "alasan cukup",
      idempotencyKey: "create-12345678",
    }).ok,
    false
  );

  assert.equal(
    validateCreateDirectUser({
      email: "a@b.id",
      role: "website_admin",
      password: "onlyletters",
      reason: "alasan cukup",
      idempotencyKey: "create-12345678",
    }).ok,
    false
  );

  assert.equal(
    validateCreateDirectUser({
      email: "member@b.id",
      role: "member",
      password: "Password123",
      reason: "alasan cukup",
      idempotencyKey: "create-12345678",
    }).ok,
    false
  );

  const inviteStaff = validateInviteAccount({
    email: "WebAdmin@Ulemika.id",
    role: "website_admin",
    displayName: "Staf Web",
    reason: "Undang admin website via email",
    idempotencyKey: "invite-12345678",
  });
  assert.equal(inviteStaff.ok, true);
  if (inviteStaff.ok) {
    assert.equal(inviteStaff.value.role, "website_admin");
    assert.equal(inviteStaff.value.accountKind, null);
  }
});

test("route server dan UI admin menegakkan batas akses website_admin", () => {
  const landingRoute = read("app/api/admin/landing/route.ts");
  assert.match(landingRoute, /requireWebsiteOrSuperAdmin/);

  const promoRoute = read("app/api/admin/promo/route.ts");
  assert.match(promoRoute, /requireWebsiteOrSuperAdmin/);

  const promoIdRoute = read("app/api/admin/promo/[id]/route.ts");
  assert.match(promoIdRoute, /requireWebsiteOrSuperAdmin/);

  const uploadRoute = read("app/api/upload/route.ts");
  assert.match(uploadRoute, /isBlogUpload && !canManageWebsiteContent\(auth\.account\)/);
  assert.match(uploadRoute, /isBlogPath[\s\S]*canManageWebsiteContent\(auth\.account\)/);

  const workspace = read("lib/server-workspace.ts");
  assert.match(workspace, /if \(workspace\.role === "website_admin"\)[\s\S]*?return false;/);

  const createRoute = read("app/api/admin/users/create/route.ts");
  assert.match(createRoute, /requireSuperAdmin/);
  assert.match(createRoute, /validateCreateDirectUser/);
  assert.match(createRoute, /createDirectAccount/);

  const usersPage = read("app/admin/users/page.tsx");
  assert.match(usersPage, /admin-mode-tabs/);
  assert.match(usersPage, /\/api\/admin\/users\/create/);
  assert.match(usersPage, /<option value="website_admin">/);
  assert.match(usersPage, /Jadikan Admin Website/);

  const adminLayout = read("app/admin/AdminLayoutClient.tsx");
  assert.match(adminLayout, /Admin Website/);
  assert.match(adminLayout, /canSeeAdminPath/);
});

test("SQL stage8 menambah website_admin di accounts dan membuka admin_upsert_promo_coupon", () => {
  const sql = read("supabase/stage8_website_admin_role.sql");
  assert.match(
    sql,
    /check \(role in \('super_admin', 'operator', 'website_admin', 'member'\)\)/
  );
  assert.match(sql, /create or replace function public\.admin_set_account_state/);
  assert.match(
    sql,
    /if p_value not in \('super_admin', 'operator', 'website_admin', 'member'\) then/
  );
  assert.match(sql, /create or replace function public\.admin_upsert_promo_coupon/);
  assert.match(sql, /v_actor\.role not in \('super_admin', 'website_admin'\)/);
  assert.match(sql, /v_actor\.status <> 'active'/);
  assert.match(sql, /from public, anon, authenticated;/);
  assert.match(sql, /to service_role;/);
});
