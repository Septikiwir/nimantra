import assert from "node:assert/strict";
import test from "node:test";
import { PERSONAL_PACKAGES, TRIAL, VENDOR_PLANS } from "../lib/plans.ts";
import {
  guestContentForEntitlement,
  invitationExpired,
  isTrialAccount,
  trialExpiresAt,
  trialRemainingLabel,
  validateTrialContent,
  validateVendorContent,
} from "../lib/trial.ts";

test("Opsi A: Sederhana dilengkapi musik, nama tamu, dan QRIS", () => {
  const sederhana = PERSONAL_PACKAGES.sederhana;
  assert.equal(sederhana.priceIdr, 99_000);
  assert.equal(sederhana.digitalEnvelope, true);
  assert.equal(sederhana.backgroundMusic, true);
  assert.equal(sederhana.guestNameOnCover, true);
  assert.equal(sederhana.backgroundVideo, false);
  assert.equal(sederhana.galleryMax, 10);
});

test("Opsi A: vendor galeri 50 foto dan undangan klien aktif 12 bulan", () => {
  for (const plan of Object.values(VENDOR_PLANS)) {
    assert.equal(plan.galleryMax, 50);
    assert.equal(plan.invitationActiveMonths, 12);
  }
});

test("trial 1 undangan aktif 7 hari", () => {
  assert.equal(TRIAL.invitationLimit, 1);
  assert.equal(TRIAL.activeDays, 7);
  assert.equal(TRIAL.galleryMax, 10);
  assert.equal(TRIAL.guestSubmissionsEnabled, false);
  assert.equal(TRIAL.backgroundVideo, false);
  assert.equal(TRIAL.backgroundMusic, false);
  assert.equal(TRIAL.guestNameOnCover, false);

  const start = new Date("2026-12-18T12:00:00.000Z");
  const expires = trialExpiresAt(start);
  assert.equal(expires, "2026-12-25T12:00:00.000Z");
  assert.equal(invitationExpired(expires, new Date("2026-12-25T11:59:59.000Z")), false);
  assert.equal(invitationExpired(expires, new Date("2026-12-25T12:00:00.000Z")), true);
  // Undangan berbayar/legacy tanpa expires_at tidak ikut mati.
  assert.equal(invitationExpired(null, new Date("2030-01-01T00:00:00.000Z")), false);
});

test("isi trial menolak galeri berlebih, video, dan musik", () => {
  const gallery = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ src: `f${i}.webp`, isLandscape: false }));
  assert.equal(validateTrialContent({ media: { gallery: gallery(10) } }).ok, true);
  assert.equal(validateTrialContent({ media: { gallery: gallery(11) } }).ok, false);
  assert.equal(
    validateTrialContent({ media: { gallery: [], heroVideo: "v.mp4" } }).ok,
    false
  );
  assert.equal(
    validateTrialContent({ media: { gallery: [], galleryVideo: "v.mp4" } }).ok,
    false
  );
  assert.equal(
    validateTrialContent({ media: { gallery: [], music: "m.mp3" } }).ok,
    false
  );
  assert.equal(
    validateTrialContent({ media: { gallery: [], music: "", heroVideo: "" } }).ok,
    true
  );
});

test("galeri vendor dibatasi 50 foto per undangan", () => {
  const gallery = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ src: `f${i}.webp`, isLandscape: false }));
  assert.equal(validateVendorContent({ media: { gallery: gallery(50) } }, "bronze").ok, true);
  assert.equal(validateVendorContent({ media: { gallery: gallery(51) } }, "gold").ok, false);
});

test("konten tamu trial dibersihkan dari musik dan video", () => {
  const content = {
    couple: { bride: { shortName: "A" } },
    media: {
      music: "m.mp3",
      heroVideo: "h.mp4",
      galleryVideo: "g.mp4",
      gallery: Array.from({ length: 12 }, (_, i) => ({ src: `${i}` })),
    },
  };
  const guest = guestContentForEntitlement(content, "trial");
  assert.equal(guest.media.music, "");
  assert.equal(guest.media.heroVideo, "");
  assert.equal(guest.media.galleryVideo, "");
  assert.equal(guest.media.gallery.length, 10);
  // Entitlement lain tidak disentuh.
  assert.equal(guestContentForEntitlement(content, "vendor_plan"), content);
  assert.equal(guestContentForEntitlement(content, "legacy"), content);
});

test("akun trial dan label sisa waktu dashboard", () => {
  assert.equal(isTrialAccount({ role: "member", current_plan_code: null }), true);
  assert.equal(isTrialAccount({ role: "member", current_plan_code: "bronze" }), false);
  assert.equal(isTrialAccount({ role: "super_admin", current_plan_code: null }), false);

  const now = new Date("2026-12-18T12:00:00.000Z");
  assert.equal(trialRemainingLabel("2026-12-25T12:00:00.000Z", now), "7 hari 0 jam lagi");
  assert.equal(trialRemainingLabel("2026-12-18T13:30:00.000Z", now), "1 jam 30 menit lagi");
  assert.equal(trialRemainingLabel("2026-12-18T11:00:00.000Z", now), "sudah kedaluwarsa");
});
