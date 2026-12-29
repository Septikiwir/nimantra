import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TEMPLATES, TEMPLATE_TIERS, templateTier } from "../lib/templates.ts";
import {
  brandingRight,
  canChangeTemplate,
  canReserveStorage,
  collectContentStrings,
  contrastOnWhite,
  extractInvitationStoragePath,
  formatBytes,
  guestTemplateDecision,
  parseBrandingSnapshot,
  planKeyForAccount,
  planKeyForInvitation,
  sanitizeBrandingLink,
  storageQuotaBytes,
  templateAccess,
  validateBrandingProfile,
  watermarkFor,
  type PlanKey,
} from "../lib/entitlements.ts";

test("27 template terklasifikasi tier lengkap", () => {
  assert.equal(TEMPLATES.length, 27);
  assert.equal(Object.keys(TEMPLATE_TIERS).length, 27);
  for (const template of TEMPLATES) {
    assert.ok(["standard", "premium", "signature"].includes(templateTier(template.id)));
  }
  const counts = { standard: 0, premium: 0, signature: 0 };
  for (const tier of Object.values(TEMPLATE_TIERS)) counts[tier] += 1;
  assert.deepEqual(counts, { standard: 2, premium: 15, signature: 10 });
  // Tier Standard (Rp 99.000 / Tanpa Foto) khusus template tanpa foto wajah;
  // V1 kini berada di tier Favorit (premium) dan V4 Emerald di signature.
  assert.equal(templateTier("monogram-sakinah"), "standard");
  assert.equal(templateTier("v1"), "premium");
  assert.equal(templateTier("v4"), "signature");
  assert.equal(templateTier("taman-kaca"), "signature");
  assert.equal(templateTier("taman-sage"), "signature");
});

test("matriks tier per plan", () => {
  const matrix: Record<PlanKey, [boolean, boolean, boolean]> = {
    trial: [true, false, false],
    sederhana: [true, false, false],
    favorit: [true, true, false],
    premium: [true, true, true],
    starter: [true, true, false],
    bronze: [true, true, false],
    silver: [true, true, true],
    gold: [true, true, true],
    manual: [true, true, false],
    internal: [true, true, true],
    legacy: [true, true, true],
  };
  for (const [plan, expected] of Object.entries(matrix) as [PlanKey, boolean[]][]) {
    assert.equal(templateAccess(plan, "monogram-sakinah").allowed, expected[0], `${plan} standard`);
    assert.equal(templateAccess(plan, "sogan-keraton").allowed, expected[1], `${plan} premium`);
    assert.equal(templateAccess(plan, "taman-kaca").allowed, expected[2], `${plan} signature`);
  }
  assert.match(templateAccess("sederhana", "sogan-keraton").message, /Favorit/);
  assert.match(templateAccess("bronze", "taman-kaca").message, /Silver/);
});

test("grandfather: template sama selalu boleh, ganti ke terkunci ditolak", () => {
  assert.equal(canChangeTemplate("sederhana", "taman-kaca", "taman-kaca").allowed, true);
  assert.equal(canChangeTemplate("sederhana", "taman-kaca", "noir-sinematik").allowed, false);
  assert.equal(canChangeTemplate("sederhana", "taman-kaca", "monogram-sakinah").allowed, true);
  assert.equal(canChangeTemplate("trial", null, "v4").allowed, false);
});

test("route tamu: URL template terkunci diarahkan ke template tersimpan", () => {
  assert.deepEqual(guestTemplateDecision("sederhana", "taman-kaca", "taman-kaca"), {
    render: "taman-kaca",
    redirect: false,
  });
  assert.deepEqual(guestTemplateDecision("sederhana", "v1", "taman-kaca"), {
    render: "v1",
    redirect: true,
  });
  assert.deepEqual(guestTemplateDecision("favorit", "v1", "sogan-keraton"), {
    render: "sogan-keraton",
    redirect: false,
  });
  assert.deepEqual(guestTemplateDecision("legacy", null, "taman-kaca"), {
    render: "taman-kaca",
    redirect: false,
  });
});

test("plan efektif undangan dan akun", () => {
  assert.equal(planKeyForInvitation("trial", "trial"), "trial");
  assert.equal(planKeyForInvitation("personal_package", "favorit"), "favorit");
  assert.equal(planKeyForInvitation("personal_package", null), "sederhana");
  assert.equal(planKeyForInvitation("vendor_plan", "gold"), "gold");
  assert.equal(planKeyForInvitation("vendor_plan", "manual"), "manual");
  assert.equal(planKeyForInvitation("vendor_plan", null), "bronze");
  assert.equal(planKeyForInvitation(null, null), "legacy");
  assert.equal(
    planKeyForAccount({ role: "super_admin", account_kind: null, current_plan_code: null }),
    "internal"
  );
  assert.equal(
    planKeyForAccount({ role: "member", account_kind: "vendor", current_plan_code: null }),
    "trial"
  );
  assert.equal(
    planKeyForAccount({
      role: "member",
      account_kind: "personal",
      current_plan_code: "premium",
      personalEntitlementCode: "sederhana",
    }),
    "sederhana"
  );
});

test("watermark per plan dan white-label hanya Silver/Gold", () => {
  assert.equal(watermarkFor("trial", null), "trial");
  assert.equal(watermarkFor("sederhana", null), "nimantra_credit");
  assert.equal(watermarkFor("starter", { whiteLabel: true }), "nimantra_credit");
  assert.equal(watermarkFor("bronze", { whiteLabel: false }), "nimantra_credit");
  assert.equal(watermarkFor("manual", null), "nimantra_credit");
  assert.equal(watermarkFor("favorit", null), "none");
  assert.equal(watermarkFor("premium", null), "none");
  assert.equal(watermarkFor("silver", { whiteLabel: true }), "none");
  assert.equal(watermarkFor("gold", null), "none");
  assert.equal(watermarkFor("internal", null), "none");
  assert.equal(watermarkFor("legacy", null), "none");
});

test("hak branding vendor", () => {
  assert.equal(brandingRight("starter"), "branded");
  assert.equal(brandingRight("bronze"), "branded");
  assert.equal(brandingRight("manual"), "branded");
  assert.equal(brandingRight("silver"), "white_label");
  assert.equal(brandingRight("gold"), "white_label");
  assert.equal(brandingRight("premium"), "none");
  assert.equal(brandingRight("trial"), "none");
});

test("sanitasi branding: nama, warna kontras, tautan aman", () => {
  const ok = validateBrandingProfile({
    brandName: "  Aruna   Wedding  ",
    logoUrl: "",
    accentColor: "#0156FC",
    linkUrl: "https://instagram.com/aruna",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.brandName, "Aruna Wedding");
    assert.equal(ok.value.accentColor, "#0156fc");
  }
  assert.equal(validateBrandingProfile({ brandName: "<script>", accentColor: "#0156fc" }).ok, false);
  // Kuning terang gagal kontras di latar putih.
  assert.equal(validateBrandingProfile({ brandName: "Aruna", accentColor: "#facc15" }).ok, false);
  assert.ok((contrastOnWhite("#0156fc") ?? 0) >= 4.5);
  assert.equal(validateBrandingProfile({ brandName: "Aruna", accentColor: "red" }).ok, false);
  assert.equal(sanitizeBrandingLink("javascript:alert(1)"), null);
  assert.equal(sanitizeBrandingLink("http://example.com"), null);
  assert.equal(sanitizeBrandingLink("https://user:pass@example.com"), null);
  assert.equal(sanitizeBrandingLink("https://localhost/admin"), null);
  assert.equal(sanitizeBrandingLink("https://127.0.0.1/admin"), null);
  assert.equal(sanitizeBrandingLink(""), "");
  assert.ok(sanitizeBrandingLink("https://brand.example.com/profil"));
});

test("snapshot branding disanitasi ulang dan whiteLabel dari plan", () => {
  const snapshot = parseBrandingSnapshot(
    {
      brandName: "Aruna WO",
      logoUrl: "javascript:alert(1)",
      accentColor: "#facc15",
      linkUrl: "javascript:alert(1)",
      whiteLabel: true,
    },
    "bronze"
  );
  assert.ok(snapshot);
  assert.equal(snapshot.whiteLabel, false);
  assert.equal(snapshot.logoUrl, "");
  assert.equal(snapshot.linkUrl, "");
  assert.equal(snapshot.accentColor, "#0156fc");
  assert.equal(parseBrandingSnapshot({ brandName: "Aruna" }, "premium"), null);
  assert.equal(parseBrandingSnapshot(null, "gold"), null);
  const gold = parseBrandingSnapshot({ brandName: "Aruna" }, "gold");
  assert.equal(gold?.whiteLabel, true);
});

test("kuota storage default dan override", () => {
  const MIB = 1024 * 1024;
  assert.equal(storageQuotaBytes("trial", null), 100 * MIB);
  assert.equal(storageQuotaBytes("sederhana", null), 250 * MIB);
  assert.equal(storageQuotaBytes("favorit", null), 750 * MIB);
  assert.equal(storageQuotaBytes("premium", null), 2 * 1024 * MIB);
  assert.equal(storageQuotaBytes("starter", null), 2 * 1024 * MIB);
  assert.equal(storageQuotaBytes("bronze", null), 5 * 1024 * MIB);
  assert.equal(storageQuotaBytes("silver", null), 10 * 1024 * MIB);
  assert.equal(storageQuotaBytes("gold", null), 20 * 1024 * MIB);
  assert.equal(storageQuotaBytes("internal", null), null);
  assert.equal(storageQuotaBytes("trial", 500 * MIB), 500 * MIB);
  assert.equal(storageQuotaBytes("internal", 1), null);
  assert.match(formatBytes(1536), /KB/);
  assert.match(formatBytes(2 * 1024 * MIB), /GB/);
});

test("reservasi storage: balapan upload tidak menembus kuota", () => {
  const quota = 100;
  // Dua upload 60 byte bersamaan: yang pertama reservasi, kedua ditolak.
  assert.equal(
    canReserveStorage({ committedBytes: 0, reservedBytes: 0, newBytes: 60, quotaBytes: quota }).ok,
    true
  );
  const second = canReserveStorage({
    committedBytes: 0,
    reservedBytes: 60,
    newBytes: 60,
    quotaBytes: quota,
  });
  assert.equal(second.ok, false);
  if (!second.ok) assert.match(second.error, /Storage penuh/);
  // Setelah release (reservasi hilang) upload yang sama boleh.
  assert.equal(
    canReserveStorage({ committedBytes: 60, reservedBytes: 0, newBytes: 40, quotaBytes: quota }).ok,
    true
  );
  assert.equal(
    canReserveStorage({ committedBytes: 10 ** 12, reservedBytes: 0, newBytes: 10, quotaBytes: null }).ok,
    true
  );
  assert.equal(
    canReserveStorage({ committedBytes: 0, reservedBytes: 0, newBytes: 0, quotaBytes: quota }).ok,
    false
  );
});

test("path storage Ulemika vs URL eksternal", () => {
  assert.equal(
    extractInvitationStoragePath(
      "https://x.supabase.co/storage/v1/object/public/invitations/slug/gallery/a.webp"
    ),
    "slug/gallery/a.webp"
  );
  assert.equal(extractInvitationStoragePath("https://example.com/foto.jpg"), null);
  assert.equal(
    extractInvitationStoragePath(
      "https://x.supabase.co/storage/v1/object/public/invitations/../secret.txt"
    ),
    null
  );
  const urls = collectContentStrings({
    media: {
      gallery: [
        { src: "https://x.supabase.co/storage/v1/object/public/invitations/a/gallery/1.webp" },
        { src: "https://example.com/eksternal.jpg" },
      ],
      music: "https://x.supabase.co/storage/v1/object/public/invitations/a/media/lagu.mp3",
    },
  });
  assert.equal(urls.length, 2);
});

test("invarian SQL Batch 2", () => {
  const sql = readFileSync(
    new URL("../supabase/stage7_template_branding_storage.sql", import.meta.url),
    "utf8"
  );
  for (const id of Object.keys(TEMPLATE_TIERS)) {
    assert.ok(sql.includes(`'${id}'`), `tier SQL memuat ${id}`);
  }
  for (const needle of [
    "create table if not exists public.vendor_branding_profiles",
    "create table if not exists public.storage_objects",
    "legacy_unmetered",
    "enforce_invitation_template_tier",
    "TEMPLATE_TIER_LOCKED",
    "new.template_version is not distinct from old.template_version",
    "create or replace function public.reserve_storage",
    "create or replace function public.commit_storage",
    "create or replace function public.release_storage",
    "create or replace function public.mark_storage_deleted",
    "create or replace function public.set_storage_quota_override",
    "create or replace function public.register_legacy_storage",
    "STORAGE_QUOTA_EXCEEDED",
    "IDEMPOTENCY_CONFLICT",
    "storage_quota_override",
    "enable row level security",
    "to service_role",
    "revoke all on public.vendor_branding_profiles, public.storage_objects",
  ]) {
    assert.ok(sql.includes(needle), `SQL memuat: ${needle}`);
  }
  // Tidak ada policy publik yang dibuat file ini.
  assert.ok(!/create policy/i.test(sql));
  // RPC tidak diberikan ke anon/authenticated.
  assert.ok(!/grant execute[^;]*to (anon|authenticated)/i.test(sql));
});
