import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  DEFAULT_LANDING_CONTENT,
  OFFICIAL_WHATSAPP_NUMBER,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import { parseManualPaymentConfig } from "../lib/manual-payment.ts";

const OFFICIAL = "6285138863221";
const OFFICIAL_DISPLAY = "+62 851-3886-3221";
// Nomor lama yang pernah tertanam di footer kredit template.
const OLD_NUMBERS = ["6285169770397", "851-6977-0397", "6281318881635", "813-1888-1635"];

function read(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

function sourceFiles(dir: string): string[] {
  const root = new URL(`../${dir}`, import.meta.url).pathname;
  const out: string[] = [];
  for (const entry of readdirSync(root)) {
    const full = join(root, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(join(dir, entry)));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(join(dir, entry));
  }
  return out;
}

test("nomor WhatsApp resmi satu sumber untuk footer, form, floating, katalog, vendor, kontak", () => {
  assert.equal(OFFICIAL_WHATSAPP_NUMBER, OFFICIAL);
  assert.equal(DEFAULT_LANDING_CONTENT.contact.whatsapp, OFFICIAL);
  // Dokumen CMS lama yang nomornya kosong memakai nomor resmi, jadi
  // footer (LandingFooter), form CTA/order/partner, floating, katalog,
  // vendor, blog, dan kontak — semuanya membaca content.contact.whatsapp
  // lewat useWhatsapp/loadLandingContent — langsung aktif dan sama.
  assert.equal(
    normalizeLandingContent({ contact: { whatsapp: "" } }).contact.whatsapp,
    OFFICIAL
  );
  const chrome = read("app/LandingChrome.tsx");
  assert.match(chrome, /export function LandingFooter/);
  assert.match(chrome, /export function CtaWhatsappForm/);
  assert.match(read("app/FloatingWhatsapp.tsx"), /export function FloatingWhatsapp/);
  // Resolusi nomor pindah ke helper murni lib/whatsapp-href
  // (Lighthouse Tahap 5, shell landing server); hook memakainya.
  assert.match(read("lib/whatsapp-href.ts"), /return ENV_WHATSAPP \|\| content\.contact\.whatsapp;/);
  assert.match(read("app/useWhatsapp.ts"), /resolveWhatsappNumber\(content\)/);
});

test("footer kredit template dan fizah-hanif memakai nomor resmi, nomor lama hilang", () => {
  for (const path of [
    "components/TemplateV1.tsx",
    "components/TemplateV4.tsx",
    "app/fizah-hanif/page.tsx",
  ]) {
    assert.ok(read(path).includes(OFFICIAL_DISPLAY), `${path} menampilkan nomor resmi`);
  }
  for (const path of ["components/TemplateV1.tsx", "components/TemplateV4.tsx"]) {
    assert.ok(read(path).includes(`https://wa.me/${OFFICIAL}`), `${path} tautan wa.me resmi`);
  }
  for (const dir of ["app", "components", "lib"]) {
    for (const path of sourceFiles(dir)) {
      const text = read(path);
      for (const old of OLD_NUMBERS) {
        assert.ok(!text.includes(old), `${path} masih memuat nomor lama ${old}`);
      }
    }
  }
});

test("konfirmasi pembayaran manual memakai nomor resmi bila env tidak diisi", () => {
  const configured = parseManualPaymentConfig({
    MANUAL_PAYMENT_BANK_NAME: "Bank Contoh",
    MANUAL_PAYMENT_ACCOUNT_NUMBER: "1234567890",
    MANUAL_PAYMENT_ACCOUNT_HOLDER: "Ulemika",
  });
  assert.equal(configured.confirmationWhatsapp, OFFICIAL);
  // Tujuan transfer belum terkonfigurasi: tidak ada tombol konfirmasi.
  assert.equal(parseManualPaymentConfig({}).confirmationWhatsapp, null);
});
