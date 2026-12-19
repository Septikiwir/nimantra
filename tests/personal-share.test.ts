import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PERSONAL_PACKAGES } from "../lib/plans.ts";
import {
  canUpgradeToPackage,
  personalOrderSnapshot,
  validatePersonalOrderInput,
} from "../lib/personal-package.ts";
import {
  guestContentForEntitlement,
  validatePersonalContent,
} from "../lib/trial.ts";
import {
  cleanGuestName,
  parseGuestNames,
  personalizedLink,
  renderShareMessage,
  validateShareTemplate,
  whatsappShareUrl,
} from "../lib/share.ts";

function contentWithGallery(count: number, extra: Record<string, unknown> = {}) {
  return {
    media: {
      gallery: Array.from({ length: count }, (_, i) => `foto-${i}.webp`),
      ...extra,
    },
  };
}

test("paket pribadi: harga, masa aktif, galeri 10/30/50", () => {
  assert.equal(PERSONAL_PACKAGES.sederhana.priceIdr, 99_000);
  assert.equal(PERSONAL_PACKAGES.favorit.priceIdr, 149_000);
  assert.equal(PERSONAL_PACKAGES.premium.priceIdr, 249_000);
  assert.equal(PERSONAL_PACKAGES.sederhana.activeMonths, 6);
  assert.equal(PERSONAL_PACKAGES.favorit.activeMonths, 12);
  assert.equal(PERSONAL_PACKAGES.premium.activeMonths, 24);
  assert.equal(PERSONAL_PACKAGES.sederhana.galleryMax, 10);
  assert.equal(PERSONAL_PACKAGES.favorit.galleryMax, 30);
  assert.equal(PERSONAL_PACKAGES.premium.galleryMax, 50);
  for (const plan of Object.values(PERSONAL_PACKAGES)) {
    assert.equal(plan.digitalEnvelope, true);
    assert.equal(plan.backgroundMusic, true);
    assert.equal(plan.guestNameOnCover, true);
  }
  assert.equal(PERSONAL_PACKAGES.sederhana.backgroundVideo, false);
  assert.equal(PERSONAL_PACKAGES.favorit.backgroundVideo, false);
  assert.equal(PERSONAL_PACKAGES.premium.backgroundVideo, true);
});

test("batas galeri server: foto ke-11/31/51 ditolak", () => {
  assert.equal(validatePersonalContent(contentWithGallery(10), "sederhana").ok, true);
  assert.equal(validatePersonalContent(contentWithGallery(11), "sederhana").ok, false);
  assert.equal(validatePersonalContent(contentWithGallery(30), "favorit").ok, true);
  assert.equal(validatePersonalContent(contentWithGallery(31), "favorit").ok, false);
  assert.equal(validatePersonalContent(contentWithGallery(50), "premium").ok, true);
  assert.equal(validatePersonalContent(contentWithGallery(51), "premium").ok, false);
});

test("video hanya Premium, musik terbuka semua paket berbayar", () => {
  const withVideo = contentWithGallery(1, { heroVideo: "hero.mp4" });
  const withGalleryVideo = contentWithGallery(1, { galleryVideo: "galeri.mp4" });
  const withMusic = contentWithGallery(1, { music: "lagu.mp3" });
  assert.equal(validatePersonalContent(withVideo, "sederhana").ok, false);
  assert.equal(validatePersonalContent(withGalleryVideo, "favorit").ok, false);
  assert.equal(validatePersonalContent(withVideo, "premium").ok, true);
  assert.equal(validatePersonalContent(withMusic, "sederhana").ok, true);
});

test("konten tamu paket tanpa video tidak mengirim video", () => {
  const content = contentWithGallery(60, {
    heroVideo: "hero.mp4",
    galleryVideo: "galeri.mp4",
    music: "lagu.mp3",
  });
  const sederhana = guestContentForEntitlement(
    content,
    "personal_package",
    "sederhana"
  ) as { media: { heroVideo: string; galleryVideo: string; music: string; gallery: string[] } };
  assert.equal(sederhana.media.heroVideo, "");
  assert.equal(sederhana.media.galleryVideo, "");
  assert.equal(sederhana.media.music, "lagu.mp3");
  assert.equal(sederhana.media.gallery.length, 10);
  const premium = guestContentForEntitlement(
    content,
    "personal_package",
    "premium"
  ) as { media: { heroVideo: string; gallery: string[] } };
  assert.equal(premium.media.heroVideo, "hero.mp4");
  assert.equal(premium.media.gallery.length, 50);
});

test("snapshot order server: subtotal harga penuh, prorata terpisah", () => {
  assert.equal(personalOrderSnapshot("sederhana", null).amountIdr, 99_000);
  // Batch 4: upgrade antar paket bukan lagi selisih harga penuh;
  // subtotal tetap harga paket baru lalu dikurangi kredit prorata.
  assert.equal(personalOrderSnapshot("favorit", "sederhana").subtotalIdr, 149_000);
  assert.equal(personalOrderSnapshot("premium", "sederhana").subtotalIdr, 249_000);
  assert.equal(personalOrderSnapshot("premium", "favorit").previousPackageCode, "favorit");
  const premium = personalOrderSnapshot("premium", null);
  assert.equal(premium.activeMonths, 24);
  assert.equal(premium.galleryMax, 50);
  assert.equal(premium.backgroundVideo, true);
});

test("target upgrade: trial dan paket lebih rendah saja", () => {
  assert.equal(canUpgradeToPackage("trial", "trial", "sederhana"), true);
  assert.equal(canUpgradeToPackage("personal_package", "sederhana", "favorit"), true);
  assert.equal(canUpgradeToPackage("personal_package", "favorit", "sederhana"), false);
  assert.equal(canUpgradeToPackage("personal_package", "premium", "premium"), false);
  assert.equal(canUpgradeToPackage("vendor_plan", "bronze", "premium"), false);
  assert.equal(canUpgradeToPackage("internal", null, "premium"), false);
});

test("validasi checkout pribadi menolak harga dari browser dan kunci lemah", () => {
  const ok = validatePersonalOrderInput({
    packageCode: "favorit",
    amountIdr: 1,
    idempotencyKey: "checkout-12345678",
  });
  assert.equal(ok.ok, true);
  assert.equal(
    validatePersonalOrderInput({ packageCode: "gold", idempotencyKey: "checkout-12345678" }).ok,
    false
  );
  assert.equal(
    validatePersonalOrderInput({ packageCode: "favorit", idempotencyKey: "x" }).ok,
    false
  );
  assert.equal(
    validatePersonalOrderInput({
      packageCode: "favorit",
      invitationId: "bukan-uuid",
      idempotencyKey: "checkout-12345678",
    }).ok,
    false
  );
});

test("share: nama dibersihkan dan daftar banyak baris didedupe", () => {
  assert.equal(cleanGuestName("  Bapak   Hendra\nSekeluarga "), "Bapak Hendra Sekeluarga");
  const parsed = parseGuestNames(
    "Bapak Hendra Sekeluarga\n\nibu sari\nIbu Sari\n  Tim Design Studio  \n"
  );
  assert.deepEqual(parsed.names, [
    "Bapak Hendra Sekeluarga",
    "ibu sari",
    "Tim Design Studio",
  ]);
  assert.equal(parsed.truncated, false);
  const many = parseGuestNames(
    Array.from({ length: 600 }, (_, i) => `Tamu ${i}`).join("\n")
  );
  assert.equal(many.names.length, 500);
  assert.equal(many.truncated, true);
});

test("share: link terpersonalisasi ter-encode dan template ter-render", () => {
  const link = personalizedLink(
    "https://nimantra.vercel.app/",
    "alya-bima",
    "v1",
    "Bapak Hendra & Keluarga"
  );
  assert.equal(
    link,
    "https://nimantra.vercel.app/alya-bima/v1?to=Bapak%20Hendra%20%26%20Keluarga"
  );
  const message = renderShareMessage("Halo {nama}, undangan {mempelai}: {link}", {
    nama: "Ibu Sari",
    link,
    mempelai: "Alya & Bima",
  });
  assert.equal(message, `Halo Ibu Sari, undangan Alya & Bima: ${link}`);
  const withoutLink = renderShareMessage("Halo {nama}", {
    nama: "Ibu Sari",
    link,
    mempelai: "Alya & Bima",
  });
  assert.ok(withoutLink.endsWith(link));
  assert.ok(whatsappShareUrl(message).startsWith("https://wa.me/?text="));
  assert.equal(validateShareTemplate("pendek").ok, false);
  assert.equal(validateShareTemplate("Halo {nama} {link}").ok, true);
});

test("SQL Tahap 5: RPC atomik, service-role saja, share tanpa policy publik", () => {
  const sql = readFileSync(
    new URL("../supabase/personal_packages.sql", import.meta.url),
    "utf8"
  );
  assert.match(sql, /create or replace function public\.confirm_personal_order/);
  assert.match(sql, /create or replace function public\.create_personal_invitation/);
  assert.match(sql, /for update/);
  assert.match(sql, /idempotent_replay/);
  assert.match(sql, /invitation_share_guests/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.invitation_share_settings/);
  assert.match(sql, /grant execute on function public\.confirm_personal_order/);
  assert.match(sql, /to service_role/);
  assert.doesNotMatch(sql, /create policy/i);
  assert.doesNotMatch(sql, /drop table/i);
});
