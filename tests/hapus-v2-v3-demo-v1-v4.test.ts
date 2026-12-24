import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { TEMPLATES, TEMPLATE_IDS, isTemplateId } from "../lib/templates.ts";
import { DEFAULT_LANDING_CONTENT } from "../lib/landing-content.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-24: V2 Zamrud Klasik dan V3 Krem Minimalis
// dihapus saja (total). Demo V1 meniru undangan live Fizah & Hanif,
// demo V4 undangan live raymond-lusi: aset (video background, foto,
// musik, logo, galeri, kisah) persis live, hanya nama, nomor HP,
// bank, alamat/lokasi, dan IG pengantin yang dummy.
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

test("demo V1/V4 aset persis live, identitas dummy", () => {
  const catalog = read("app/CatalogPreview.tsx");
  // Aset live V1 Fizah & Hanif tidak diubah.
  for (const marker of [
    'heroVideo: "/fizah-hanif/hero-video.mp4"',
    'galleryVideo: "/fizah-hanif/gallery-video.mp4"',
    'music: "/fizah-hanif/music.mp3"',
    'logo: "/fizah-hanif/logo_hanif.png"',
    'openingPhoto: "/fizah-hanif/opening.JPG?v=2"',
    "/fizah-hanif/Fizah.webp",
    "/fizah-hanif/Hanif.webp",
    "/fizah-hanif/gallery/14.webp",
    'fixedDate: "2026-05-17"',
    // Aset live V4 raymond-lusi tidak diubah.
    "invitations/raymond-lusy/media/logo_k0tdlxahwz.png",
    "invitations/raymond-lusy/media/music_xdl4l38g69d.mp3",
    "invitations/raymond-lusi/media/heroVideo_20cyxblngpp.mp4",
    "invitations/raymond-lusi/media/galleryVideo_pmaabob7snj.mp4",
    "invitations/raymond-lusi/media/openingPhoto_zz2xbo0rua.jpeg",
    "invitations/raymond-lusi/couple/bridePhoto_8rrf8oivk63.jpeg",
    "invitations/raymond-lusi/couple/groomPhoto_emp7nursph.jpeg",
    "invitations/raymond-lusi/quote/quoteBackground_c85atb4yj6c.jpeg",
    "invitations/raymond-lusi/story/storyPhoto_7_m90zykiju0p.jpeg",
    "invitations/raymond-lusi/story/storyPhoto_6_sksx0jd64l9.jpeg",
    'fixedDate: "2026-09-26"',
  ]) {
    assert.ok(catalog.includes(marker), marker);
  }
  // Nama, HP, bank, alamat/lokasi, IG dummy — bukan data asli.
  for (const marker of [
    "Alya Prameswari, S.Pd.",
    "Bima Aditya, M.Pd.",
    "Nadia Prameswari, S.Tr.Kes.",
    "Rizky Aditya Pratama",
    'bank: "Bank Contoh"',
    'accountNumber: "1234567890"',
    "Jalan Contoh No. 1",
    "Gedung Contoh",
    "ALYA.CONTOH",
    "RIZKY.CONTOH",
  ]) {
    assert.ok(catalog.includes(marker), marker);
  }
  for (const forbidden of [
    "Nur Hafizah",
    "Hanif Assalam",
    "Lusi Indah Silvia",
    "Raymond Putra Mardika",
    "Gedung Pancasila",
    "nrhfzh22",
    "hanifassalamm",
    "lusiindahsilviaa",
  ]) {
    assert.ok(!catalog.includes(forbidden), forbidden);
  }
  // Nomor HP yang ada hanya nomor contoh 0812-3456-7890 / 081234567890.
  const phones = catalog.match(/08\d[\d-]{7,}\d/g) ?? [];
  assert.ok(phones.every((n) => n.replace(/-/g, "") === "081234567890"), phones.join(","));
  // Demo V1/V4 memainkan media seperti tamu (video background jalan),
  // kiriman tetap mati lewat preview.
  for (const path of ["components/TemplateV1.tsx", "components/TemplateV4.tsx"]) {
    const source = read(path);
    assert.ok(source.includes("demo = false"), path);
    assert.ok(source.includes("preview && !demo"), path);
  }
  assert.ok(catalog.includes("demo={demo}"), "renderTemplate meneruskan demo ke V1/V4");
});
