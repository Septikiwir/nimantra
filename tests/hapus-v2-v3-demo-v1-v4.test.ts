import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { TEMPLATES, TEMPLATE_IDS, isTemplateId } from "../lib/templates.ts";
import { DEFAULT_LANDING_CONTENT } from "../lib/landing-content.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-24: V2 Zamrud Klasik dan V3 Krem Minimalis
// dihapus saja (total). Demo V1 memakai data Fizah & Hanif, demo V4
// data Lusi & Raymond (raymond-lusi), hanya data non-sensitif:
// nama, tanggal, lokasi, foto — tanpa alamat rumah, nomor HP, dan
// amplop/rekening asli.
test("V2 dan V3 terhapus total dari registry, katalog, dan komponen", () => {
  assert.equal(TEMPLATES.length, 22);
  assert.equal(isTemplateId("v2"), false);
  assert.equal(isTemplateId("v3"), false);
  assert.deepEqual(TEMPLATE_IDS.slice(0, 2), ["v1", "v4"]);
  assert.equal(
    DEFAULT_LANDING_CONTENT.templates.some((t) => t.version === "v2" || t.version === "v3"),
    false
  );
  for (const path of [
    "components/TemplateV2.tsx",
    "components/TemplateV3.tsx",
    "components/FloralAccents.tsx",
  ]) {
    assert.equal(existsSync(new URL(`../${path}`, import.meta.url)), false, path);
  }
  for (const path of [
    "app/CatalogPreview.tsx",
    "app/[slug]/[template]/page.tsx",
    "app/admin/InvitationPreview.tsx",
    "lib/templates.ts",
    "lib/landing-content.ts",
  ]) {
    const source = read(path);
    assert.ok(!source.includes("TemplateV2"), path);
    assert.ok(!source.includes("TemplateV3"), path);
    assert.ok(!source.includes("Zamrud Klasik"), path);
    assert.ok(!source.includes("Krem Minimalis"), path);
  }
});

test("demo V1 Fizah & Hanif dan V4 Lusi & Raymond non-sensitif", () => {
  const catalog = read("app/CatalogPreview.tsx");
  // Nama, tanggal, lokasi, foto kedua pasangan.
  for (const marker of [
    "Nur Hafizah, S.Pd.",
    "Hanif Assalam, M.Pd.",
    'fixedDate: "2026-05-17"',
    "/fizah-hanif/Fizah.webp",
    "/fizah-hanif/Hanif.webp",
    "Lusi Indah Silvia, S.Tr.Kes.",
    "Raymond Putra Mardika",
    'fixedDate: "2026-09-26"',
    "invitations/raymond-lusi/story/",
    "Gedung Pancasila",
    "Kabupaten Ketapang",
  ]) {
    assert.ok(catalog.includes(marker), marker);
  }
  // Amplop demo tetap contoh, bukan rekening asli; tidak ada alamat
  // rumah, nomor HP, atau username Instagram pasangan di dummy.
  assert.ok(catalog.includes('bank: "Bank Contoh"'));
  assert.ok(catalog.includes('accountNumber: "1234567890"'));
  assert.ok(!/08\d{8,}/.test(catalog), "nomor HP tidak boleh ada di dummy katalog");
  assert.ok(!catalog.includes("instagram.com"), "username Instagram tidak ikut demo");
  assert.ok(!catalog.includes("Alamat Pengiriman"), "alamat rumah tidak ikut demo");
});
