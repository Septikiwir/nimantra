import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import { validateLeadInput } from "../lib/lead-validation.ts";
import {
  isManualPaymentMethod,
  manualPaymentReference,
  parseManualPaymentConfig,
} from "../lib/manual-payment.ts";
import { evaluateNotifications } from "../lib/notifications.ts";

function read(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

test("batch 3: landing dan vendor menjelaskan dibuatkan tim vs buat sendiri", () => {
  const d = DEFAULT_LANDING_CONTENT;
  assert.match(d.hero.subtitle, /dibuatkan tim Ulemika/);
  assert.match(d.hero.subtitle, /buat sendiri dari dashboard/);
  assert.equal(d.faqs[0].question, "Apa beda dibuatkan tim dan buat sendiri?");
  assert.equal(d.partner.faqs.length, 7);
  assert.match(d.partner.faqs[0].answer, /Mitra Referral/);
  assert.match(d.partner.faqs[0].answer, /Vendor Self-Serve/);
  const partnerText = JSON.stringify(d.partner);
  assert.match(partnerText, /## Mitra Referral/);
  assert.match(partnerText, /## Vendor Self-Serve/);
  assert.doesNotMatch(partnerText, /tanggal 5/);
});

test("batch 3: fitur paket sesuai penamaan Tanpa Foto, Favorit, Premium", () => {
  const [tanpaFoto, favorit, premium] = DEFAULT_LANDING_CONTENT.packages;
  assert.equal(tanpaFoto.name, "Tanpa Foto");
  assert.equal(favorit.name, "Favorit");
  assert.equal(premium.name, "Premium");
  assert.ok(tanpaFoto.features.includes("Pilih 1 dari 2 tema khusus tanpa foto"));
  assert.ok(tanpaFoto.features.includes("Tampil rapi tanpa foto mempelai / prewedding"));
  assert.ok(favorit.features.includes("Pilih 1 dari 17 tema (15 berfoto + 2 tanpa foto)"));
  assert.ok(favorit.features.includes("Galeri 30 foto + cerita cinta kalian"));
  assert.ok(premium.features.includes("Pilih 1 dari semua 27 tema (termasuk 10 Signature)"));
  assert.ok(premium.features.includes("Galeri 50 foto kenangan"));
  assert.ok(premium.features.includes("Video pembuka + 1 video galeri"));
  for (const pkg of [tanpaFoto, favorit, premium]) {
    assert.equal(pkg.period, "untuk 1 undangan");
    assert.ok(pkg.features.includes("Aktif selamanya"));
  }
  const text = JSON.stringify(DEFAULT_LANDING_CONTENT.packages);
  assert.doesNotMatch(text, /jumlah tamu|Masih Ragu/);
});

test("batch 3: migrasi CMS lama tidak menimpa edit pemilik tanpa penanda lama", () => {
  const edited = normalizeLandingContent({
    partner: {
      subtitle: "Subjudul resmi pemilik",
      sections: [{ title: "Ketentuan resmi", body: "Isi resmi pemilik." }],
      faqs: [{ question: "Tanya resmi?", answer: "Jawaban resmi pemilik yang cukup panjang.", category: "Ketentuan" }],
    },
    packages: [{ name: "Paket Favorit", description: "Deskripsi resmi pemilik", features: ["Fitur resmi"] }],
  });
  assert.equal(edited.partner.subtitle, "Subjudul resmi pemilik");
  assert.equal(edited.partner.sections[0].title, "Ketentuan resmi");
  assert.equal(edited.partner.faqs[0].question, "Tanya resmi?");
  assert.equal(edited.packages[0].description, "Deskripsi resmi pemilik");
  assert.deepEqual(edited.packages[0].features, ["Fitur resmi"]);
  assert.equal(edited.faqs[0].question, "Apa beda dibuatkan tim dan buat sendiri?");
});

test("batch 3: lead menyimpan template pilihan dan jalur kemitraan", () => {
  const order = validateLeadInput({
    kind: "order", source: "landing",
    name: "Alya",
    whatsapp: "081234567890",
    packageName: "Paket Premium",
    templateName: "Taman Kaca",
  });
  assert.ok(order.ok);
  if (order.ok) assert.equal(order.value.payload.templateName, "Taman Kaca");

  const partner = validateLeadInput({
    kind: "partner", source: "vendor",
    name: "Kirana",
    whatsapp: "081234567890",
    businessName: "Kirana WO",
    city: "Jakarta",
    businessType: "Wedding Organizer",
    partnerPath: "Vendor Self-Serve — buat sendiri",
  });
  assert.ok(partner.ok);
  if (partner.ok) {
    assert.equal(partner.value.payload.partnerPath, "Vendor Self-Serve — buat sendiri");
  }
});

test("batch 3: tujuan manual hanya dari env server dan tidak dikarang", () => {
  assert.equal(parseManualPaymentConfig({}).configured, false);
  assert.equal(
    parseManualPaymentConfig({
      MANUAL_PAYMENT_BANK_NAME: "Bank Contoh",
      MANUAL_PAYMENT_ACCOUNT_NUMBER: "bukan-nomor",
      MANUAL_PAYMENT_ACCOUNT_HOLDER: "Ulemika",
    }).configured,
    false
  );
  const configured = parseManualPaymentConfig({
    MANUAL_PAYMENT_BANK_NAME: "Bank Contoh",
    MANUAL_PAYMENT_ACCOUNT_NUMBER: "1234567890",
    MANUAL_PAYMENT_ACCOUNT_HOLDER: "Ulemika",
    MANUAL_PAYMENT_QRIS_IMAGE_URL: "javascript:alert(1)",
    MANUAL_PAYMENT_CONFIRMATION_WHATSAPP: "+62 812-3456-7890",
  });
  assert.equal(configured.configured, true);
  assert.equal(configured.qrisImageUrl, null);
  assert.equal(configured.confirmationWhatsapp, "6281234567890");
  assert.equal(
    manualPaymentReference("12345678-90ab-cdef-1234-567890abcdef"),
    "ULEMIKA-12345678"
  );
  assert.equal(isManualPaymentMethod("manual_transfer"), true);
  assert.equal(isManualPaymentMethod("qris_manual"), true);
  assert.equal(isManualPaymentMethod("xendit"), false);
});

test("batch 3: notifikasi order menyebut deadline dan halaman produk", () => {
  const now = new Date("2026-12-19T00:00:00.000Z");
  const drafts = evaluateNotifications(
    {
      accountKind: "vendor",
      trialInvitation: null,
      hasPaidEntitlement: false,
      credit: null,
      paidInvitations: [],
      pendingOrders: [
        {
          id: "order-vendor",
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString(),
          productCode: "bronze",
          productType: "vendor_credit",
        },
      ],
    },
    now
  );
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].severity, "warning");
  assert.equal(drafts[0].href, "/dashboard/kredit");
  assert.match(drafts[0].body, /WIB/);
  assert.match(drafts[0].body, /tandai sudah transfer/);
});

test("batch 3: SQL klaim manual, sweep, dan konfirmasi tepat waktu aman", () => {
  const sql = read("supabase/batch3_manual_payment_expiry.sql");
  assert.match(sql, /add column if not exists manual_payment_claimed_at timestamptz/);
  assert.match(sql, /create or replace function public\.expire_pending_orders/);
  assert.match(sql, /create or replace function public\.claim_manual_payment/);
  assert.match(sql, /manual_payment_claimed_at <= o\.expires_at/);
  assert.match(sql, /manual_payment_claimed_at <= v_order\.expires_at/);
  assert.match(sql, /nimantra_release_promo_redemption/);
  assert.match(sql, /nimantra_restore_pending_payment_account/);
  assert.match(sql, /grant execute on function public\.nimantra_restore_pending_payment_account/);
  assert.match(sql, /to service_role;/);
  assert.doesNotMatch(sql, /insert into public\.orders/);
});

test("batch 3: onboarding khusus vendor dan form member menjaga info amplop trial lama", () => {
  const onboarding = read("app/onboarding/page.tsx");
  assert.match(onboarding, /Vendor \/ Wedding Organizer/);
  assert.doesNotMatch(onboarding, /Mulai Trial Gratis/);
  assert.match(read("app/admin/guests/[slug]/SharePanel.tsx"), /amplop digital[\s\S]*aktif/i);
  assert.match(read("app/admin/MemberFormChrome.tsx"), /Amplop digital aktif selama trial/);
});
