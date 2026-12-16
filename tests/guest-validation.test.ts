import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSlug,
  isValidSlug,
  validateRsvpInput,
  validateWishInput,
} from "../lib/guest-validation.ts";

test("slug normalization and validation", () => {
  assert.equal(normalizeSlug("  Raymond-Lusi "), "raymond-lusi");
  assert.equal(normalizeSlug("fizah_hanif"), "fizah_hanif");
  assert.ok(isValidSlug("abc"));
  for (const bad of ["ab", "-abc", "abc-", "a b c", "a..b", "", 42, null]) {
    assert.equal(normalizeSlug(bad), null, String(bad));
  }
  assert.equal(normalizeSlug("a".repeat(81)), null);
});

test("valid RSVP is trimmed and normalized", () => {
  const result = validateRsvpInput({
    name: "  Tamu  ",
    slug: "Raymond-Lusi",
    attendance: "Hadir",
    guestCount: 2,
  });
  assert.deepEqual(result, {
    ok: true,
    value: { name: "Tamu", slug: "raymond-lusi", attendance: "Hadir" },
  });
});

test("RSVP rejects bad attendance, guest count, honeypot, extra fields", () => {
  const base = { name: "Tamu", slug: "raymond-lusi", attendance: "Hadir" };
  assert.equal(validateRsvpInput({ ...base, attendance: "Mungkin" }).ok, false);
  assert.equal(validateRsvpInput({ ...base, guestCount: 0 }).ok, false);
  assert.equal(validateRsvpInput({ ...base, guestCount: 1.5 }).ok, false);
  assert.equal(validateRsvpInput({ ...base, guestCount: 11 }).ok, false);
  assert.equal(validateRsvpInput({ ...base, website: "spam" }).ok, false);
  assert.equal(validateRsvpInput({ ...base, admin: true }).ok, false);
  assert.equal(validateRsvpInput({ ...base, name: " " }).ok, false);
  assert.equal(validateRsvpInput({ ...base, name: "x".repeat(81) }).ok, false);
  assert.equal(validateRsvpInput({ ...base, slug: "!!" }).ok, false);
});

test("wish validation trims and enforces message limits", () => {
  assert.deepEqual(
    validateWishInput({ name: "Tamu", slug: "abc", message: "  Selamat!  " }),
    { ok: true, value: { name: "Tamu", slug: "abc", message: "Selamat!" } }
  );
  assert.equal(
    validateWishInput({ name: "Tamu", slug: "abc", message: " " }).ok,
    false
  );
  assert.equal(
    validateWishInput({ name: "Tamu", slug: "abc", message: "x".repeat(501) }).ok,
    false
  );
});
