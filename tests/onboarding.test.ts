import assert from "node:assert/strict";
import test from "node:test";
import {
  intentAccountKind,
  normalizeWhatsapp,
  parseSignupIntent,
  statusAfterOnboarding,
  validateOnboarding,
} from "../lib/onboarding.ts";

test("signup intent parsing only accepts known products", () => {
  assert.equal(parseSignupIntent("trial"), "trial");
  assert.equal(parseSignupIntent("premium"), "premium");
  assert.equal(parseSignupIntent("gold"), "gold");
  assert.equal(parseSignupIntent("super_admin"), null);
  assert.equal(parseSignupIntent(123), null);
  assert.equal(intentAccountKind("favorit"), "personal");
  assert.equal(intentAccountKind("silver"), "vendor");
  assert.equal(intentAccountKind("trial"), null);
});

test("whatsapp normalization to Indonesian international format", () => {
  assert.equal(normalizeWhatsapp("0812-3456-7890"), "6281234567890");
  assert.equal(normalizeWhatsapp("+62 812 3456 7890"), "6281234567890");
});

test("personal onboarding trial becomes active", () => {
  const result = validateOnboarding({
    accountKind: "personal",
    displayName: "Alya",
    whatsapp: "081234567890",
    intent: "trial",
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.whatsapp, "6281234567890");
    assert.equal(statusAfterOnboarding(result.value.intent), "active");
  }
});

test("vendor onboarding requires business profile and matching plan", () => {
  const missing = validateOnboarding({
    accountKind: "vendor",
    displayName: "Bima",
    whatsapp: "081234567890",
    intent: "bronze",
  });
  assert.equal(missing.ok, false);

  const mismatch = validateOnboarding({
    accountKind: "vendor",
    displayName: "Bima",
    whatsapp: "081234567890",
    businessName: "Bima WO",
    serviceCity: "Jakarta",
    intent: "premium",
  });
  assert.equal(mismatch.ok, false);

  const ok = validateOnboarding({
    accountKind: "vendor",
    displayName: "Bima",
    whatsapp: "081234567890",
    businessName: "Bima WO",
    serviceCity: "Jakarta",
    intent: "gold",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(statusAfterOnboarding(ok.value.intent), "pending_payment");
});

test("onboarding rejects invalid whatsapp and kind", () => {
  assert.equal(
    validateOnboarding({ accountKind: "admin", displayName: "X", whatsapp: "081234567890" }).ok,
    false
  );
  assert.equal(
    validateOnboarding({ accountKind: "personal", displayName: "X", whatsapp: "123" }).ok,
    false
  );
});
