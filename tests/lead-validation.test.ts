import assert from "node:assert/strict";
import test from "node:test";
import { validateLeadInput, validateManualLeadInput } from "../lib/lead-validation.ts";

test("order lead validates and normalizes whatsapp", () => {
  const result = validateLeadInput({
    kind: "order",
    source: "about-us",
    name: "Alya",
    whatsapp: "0812-3456-7890",
    couple: "Alya & Bima",
    eventDate: "2027-09-26",
    themeCategory: "Floral Romantis",
    packageName: "Paket Favorit",
    website: "",
  });
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.value.whatsapp, "6281234567890");
    assert.equal(result.value.payload.themeCategory, "Mewah");
    assert.equal(result.value.payload.packageName, undefined);
  }
});

test("partner lead requires business fields and known type", () => {
  const ok = validateLeadInput({
    kind: "partner", source: "vendor",
    name: "Kirana",
    whatsapp: "+62 812 3456 7890",
    businessName: "Kirana WO",
    city: "Jakarta",
    businessType: "Wedding Organizer",
    monthlyClients: "6–10 klien",
  });
  assert.ok(ok.ok);
  const badType = validateLeadInput({
    kind: "partner", source: "vendor",
    name: "Kirana",
    whatsapp: "081234567890",
    businessName: "Kirana WO",
    city: "Jakarta",
    businessType: "Apa saja",
  });
  assert.equal(badType.ok, false);
  const missing = validateLeadInput({ kind: "partner", source: "vendor", name: "Kirana", whatsapp: "081234567890" });
  assert.equal(missing.ok, false);
});

test("honeypot and unexpected fields are rejected", () => {
  assert.equal(
    validateLeadInput({ kind: "order", source: "landing", name: "Bot", whatsapp: "081234567890", website: "spam" }).ok,
    false
  );
  assert.equal(
    validateLeadInput({ kind: "order", source: "landing", name: "A", whatsapp: "081234567890", status: "selesai" }).ok,
    false
  );
  assert.equal(
    validateLeadInput({ kind: "order", source: "landing", name: "A", whatsapp: "123" }).ok,
    false
  );
});

test("past event date is rejected, today is allowed", () => {
  const base = { kind: "order", source: "landing", name: "Alya", whatsapp: "081234567890" };
  const past = validateLeadInput({ ...base, eventDate: "2026-12-18" }, "2026-12-19");
  assert.equal(past.ok, false);
  if (!past.ok) assert.match(past.error, /tidak boleh sebelum hari ini/);
  assert.equal(validateLeadInput({ ...base, eventDate: "2026-12-19" }, "2026-12-19").ok, true);
  assert.equal(validateLeadInput({ ...base, eventDate: "2027-02-30" }, "2026-12-19").ok, false);
});

test("newsletter lead requires a valid email and stores it in payload", () => {
  const ok = validateLeadInput({ kind: "newsletter", source: "footer", email: "halo@example.com" });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.kind, "newsletter");
    assert.equal(ok.value.payload.email, "halo@example.com");
    assert.equal(ok.value.whatsapp, "");
  }
  assert.equal(validateLeadInput({ kind: "newsletter", source: "footer", email: "bukan-email" }).ok, false);
  assert.equal(validateLeadInput({ kind: "newsletter", source: "footer" }).ok, false);
});

test("source harus sesuai jenis dan pagePath tervalidasi", () => {
  assert.equal(validateLeadInput({ kind: "order", source: "vendor", name: "A", whatsapp: "081234567890" }).ok, false);
  assert.equal(validateLeadInput({ kind: "partner", source: "footer", name: "A", whatsapp: "081234567890", businessName: "B", city: "C", businessType: "MUA" }).ok, false);
  assert.equal(validateLeadInput({ kind: "newsletter", source: "footer", email: "A@EXAMPLE.COM", pagePath: "/katalog" }).ok, true);
  assert.equal(validateLeadInput({ kind: "newsletter", source: "footer", email: "a@example.com", pagePath: "https://evil.example" }).ok, false);
});

test("lead manual WhatsApp hanya order/partner dan sumber whatsapp", () => {
  const order = validateManualLeadInput({
    kind: "order", name: "Alya", whatsapp: "0812-3456-7890",
    eventDate: "2027-09-26", note: "Acara September",
  }, "2026-12-31");
  assert.ok(order.ok);
  if (order.ok) {
    assert.equal(order.value.source, "whatsapp");
    assert.equal(order.value.whatsapp, "6281234567890");
    assert.equal(order.value.payload.eventDate, "2027-09-26");
    // Tanpa sumber halaman dan tanpa pilihan tema di lead manual.
    assert.equal(order.value.payload.originLabel, undefined);
    assert.equal(order.value.payload.themeCategory, undefined);
  }
  const partner = validateManualLeadInput({
    kind: "partner", name: "Kirana", whatsapp: "081234567890",
  });
  assert.ok(partner.ok);
  assert.equal(validateManualLeadInput({
    kind: "newsletter", name: "A", whatsapp: "081234567890",
  }).ok, false);
  // Field sumber/tema lama ditolak, bukan diam-diam disimpan.
  assert.equal(validateManualLeadInput({
    kind: "order", name: "A", whatsapp: "081234567890", origin: "/katalog",
  }).ok, false);
  assert.equal(validateManualLeadInput({
    kind: "order", name: "A", whatsapp: "081234567890", themeCategory: "Adat Nusantara",
  }).ok, false);
  // Form publik tidak bisa memalsukan sumber whatsapp.
  assert.equal(validateLeadInput({
    kind: "order", source: "whatsapp", name: "A", whatsapp: "081234567890",
  }).ok, false);
});
