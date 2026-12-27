import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("hook dialog bersama: trap Tab, Escape, fokus kembali", () => {
  const hook = read("lib/use-dialog.ts");
  assert.match(hook, /event\.key !== "Tab"/);
  assert.match(hook, /event\.key === "Escape"/);
  assert.match(hook, /previouslyFocused\?\.focus\(\)/);
  assert.match(hook, /prefers-reduced-motion/);
});

test("semua modal/sheet/lightbox memakai useDialog", () => {
  for (const path of [
    "app/LandingChrome.tsx",
    "app/dashboard/MemberShell.tsx",
    "app/dashboard/MemberHome.tsx",
    "app/admin/TeamPanel.tsx",
    "app/admin/guests/[slug]/page.tsx",
    "app/admin/guests/[slug]/SharePanel.tsx",
    "app/admin/new/page.tsx",
    "app/admin/edit/[slug]/page.tsx",
    "app/admin/page.tsx",
    "app/admin/InvitationPreview.tsx",
    "components/templates/InvitationEngine.tsx",
    "components/TemplateV1.tsx",
    "components/TemplateV4.tsx",
  ]) {
    assert.match(read(path), /useDialog\(/, path);
  }
});

test("sidebar admin mobile inert saat tertutup + skip link", () => {
  const layout = read("app/admin/AdminLayoutClient.tsx");
  assert.match(layout, /inert=\{isMobile && !mobileOpen\}/);
  assert.match(layout, /admin-skip-link/);
  assert.match(read("app/LandingChrome.tsx"), /styles\.skipLink/);
});

test("reduced-motion: delay direset, scroll JS aman, tanpa video hitung mundur", () => {
  assert.match(read("app/globals.css"), /animation-delay: 0ms !important/);
  assert.match(read("app/CatalogGrid.tsx"), /motionSafeScrollBehavior/);
  // Video section hitung mundur + tombol pause/play di-take out dari
  // template versi baru (keputusan user 2026-12-25).
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.doesNotMatch(engine, /<video|Jeda video|Putar video/);
});

test("kontras admin AA dan target sentuh 44px", () => {
  const admin = read("app/admin/admin.css");
  assert.match(admin, /--color-admin-text-muted: #64748b/);
  assert.match(admin, /\.admin-btn \{ min-height: 44px; \}/);
  assert.match(admin, /\.admin-row-actions \.admin-btn-icon \{ width: 44px; height: 44px; \}/);
  assert.match(read("app/page.module.css"), /\.catalogChip, \.faqTab, \.navLink, \.navDropBtn, \.articleSharePill \{ min-height: 44px; \}/);
});

test("semantik FAQ/explorer dan label admin", () => {
  assert.doesNotMatch(read("app/LandingChrome.tsx"), /role="tab"/);
  assert.doesNotMatch(read("app/vendor/VendorInteractiveHub.tsx"), /<h3 className=\{styles\.vendorStepTitle\}/);
  assert.match(read("app/admin/users/page.tsx"), /aria-label="Filter jenis akun"/);
  assert.match(read("app/login/LoginForm.tsx"), /aria-describedby=\{error \? "login-error" : undefined\}/);
});
