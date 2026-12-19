import assert from "node:assert/strict";
import test from "node:test";
import {
  isLikelyEmail,
  isLikelyWhatsappNumber,
  orderStatusChipClass,
  orderStatusLabel,
  personalPackageFeatures,
  planDisplayName,
  storageWarningLevel,
  vendorPlanFeatures,
} from "../lib/member-plan-display.ts";

test("fitur paket pribadi jujur per tingkat", () => {
  const sederhana = personalPackageFeatures("sederhana").join(" ");
  assert.match(sederhana, /6 bulan/);
  assert.match(sederhana, /Galeri 10 foto/);
  assert.match(sederhana, /Tanpa video/);
  assert.match(sederhana, /Kredit kecil/);
  const premium = personalPackageFeatures("premium").join(" ");
  assert.match(premium, /24 bulan/);
  assert.match(premium, /Galeri 50 foto/);
  assert.match(premium, /Video hero/);
  assert.match(premium, /Tanpa watermark/);
  assert.match(personalPackageFeatures("favorit").join(" "), /Standard \+ Premium/);
});

test("fitur plan vendor: kredit, seat, branding per level", () => {
  assert.match(vendorPlanFeatures("starter").join(" "), /5 kredit/);
  assert.match(vendorPlanFeatures("starter").join(" "), /Seat tim 2/);
  assert.match(vendorPlanFeatures("bronze").join(" "), /berdampingan/);
  assert.match(vendorPlanFeatures("silver").join(" "), /White-label penuh/);
  assert.match(vendorPlanFeatures("gold").join(" "), /Seat tim 20/);
  assert.match(vendorPlanFeatures("gold").join(" "), /galeri 50 foto/);
});

test("label dan chip status order", () => {
  assert.equal(orderStatusLabel("pending"), "Menunggu pembayaran");
  assert.equal(orderStatusLabel("paid"), "Lunas");
  assert.equal(orderStatusLabel("aneh"), "aneh");
  assert.match(orderStatusChipClass("paid"), /paid/);
  assert.match(orderStatusChipClass("expired"), /bad/);
  assert.equal(orderStatusChipClass("aneh"), "member-order-chip");
});

test("tingkat peringatan storage 80/95", () => {
  assert.equal(storageWarningLevel(79), 0);
  assert.equal(storageWarningLevel(80), 1);
  assert.equal(storageWarningLevel(94), 1);
  assert.equal(storageWarningLevel(95), 2);
});

test("validasi klien WhatsApp dan email sederhana", () => {
  assert.equal(isLikelyWhatsappNumber("081234567890"), true);
  assert.equal(isLikelyWhatsappNumber("+62 812-3456-7890"), true);
  assert.equal(isLikelyWhatsappNumber("021123456"), false);
  assert.equal(isLikelyWhatsappNumber("0812"), false);
  assert.equal(isLikelyEmail("staf@usaha.co.id"), true);
  assert.equal(isLikelyEmail("staf@usaha"), false);
  assert.equal(isLikelyEmail(""), false);
});

test("nama tampilan plan tidak menampilkan kode mentah", () => {
  assert.equal(planDisplayName("sederhana"), "Paket Sederhana");
  assert.equal(planDisplayName("favorit"), "Paket Favorit");
  assert.equal(planDisplayName("premium"), "Paket Premium");
  assert.equal(planDisplayName("silver"), "Silver");
  assert.equal(planDisplayName("gold"), "Gold");
  assert.equal(planDisplayName("trial"), "Trial");
  assert.equal(planDisplayName("manual"), "Manual");
  assert.equal(planDisplayName(null), "—");
  assert.equal(planDisplayName(undefined), "—");
});
