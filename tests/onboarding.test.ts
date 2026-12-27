import assert from "node:assert/strict";
import test from "node:test";
import {
  intentAccountKind,
  normalizeWhatsapp,
  parseSignupIntent,
  statusAfterOnboarding,
  validateOnboarding,
} from "../lib/onboarding.ts";

test("signup intent parsing only accepts vendor plans (no trial or personal)", () => {
  assert.equal(parseSignupIntent("starter"), "starter");
  assert.equal(parseSignupIntent("bronze"), "bronze");
  assert.equal(parseSignupIntent("silver"), "silver");
  assert.equal(parseSignupIntent("gold"), "gold");
  assert.equal(parseSignupIntent("trial"), null);
  assert.equal(parseSignupIntent("sederhana"), null);
  assert.equal(parseSignupIntent("favorit"), null);
  assert.equal(parseSignupIntent("premium"), null);
  assert.equal(parseSignupIntent("super_admin"), null);
  assert.equal(parseSignupIntent(123), null);
  assert.equal(intentAccountKind("silver"), "vendor");
  assert.equal(intentAccountKind(null), null);
});

test("whatsapp normalization to Indonesian international format", () => {
  assert.equal(normalizeWhatsapp("0812-3456-7890"), "6281234567890");
  assert.equal(normalizeWhatsapp("+62 812 3456 7890"), "6281234567890");
});

test("onboarding rejects personal signup and trial intent", () => {
  const personal = validateOnboarding({
    accountKind: "personal",
    displayName: "Alya",
    whatsapp: "081234567890",
    intent: "starter",
  });
  assert.equal(personal.ok, false);

  const trial = validateOnboarding({
    accountKind: "vendor",
    displayName: "Bima",
    whatsapp: "081234567890",
    businessName: "Bima WO",
    serviceCity: "Jakarta",
    intent: "trial",
  });
  assert.equal(trial.ok, false);
});

test("vendor onboarding requires business profile, vendor plan, and pending_payment status", () => {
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
  if (ok.ok) {
    assert.equal(ok.value.whatsapp, "6281234567890");
    assert.equal(statusAfterOnboarding(ok.value.intent), "pending_payment");
  }
});

test("onboarding rejects invalid whatsapp and kind", () => {
  assert.equal(
    validateOnboarding({ accountKind: "admin", displayName: "X", whatsapp: "081234567890" }).ok,
    false
  );
  assert.equal(
    validateOnboarding({
      accountKind: "vendor",
      displayName: "X",
      whatsapp: "123",
      businessName: "X WO",
      serviceCity: "Jakarta",
      intent: "starter",
    }).ok,
    false
  );
});
