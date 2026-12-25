import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Arahan user 2026-12-25: footer penutup semua template versi baru
// memenuhi full tinggi layar handphone seperti V1 — monogram + garis
// + teks kehormatan langsung di bawah garis, "Kami yang berbahagia"
// + nama tepat di tengah section, logo Ulemika putih di bawah, latar
// landscape tema digelapkan agar teks krem kontras terbaca (audit
// WCAG: kecil >=4,5:1, besar >=3:1, bahkan di titik latar
// terterang). V1 dan V4 tidak diubah.
const BODIES = [
  "Angin", "Beludru", "Editorial", "Hong", "Ilustrasi", "Kamboja",
  "Kapel", "Mihrab", "Noir", "Pastel", "Priangan", "Pucuk",
  "Sakinah", "Sogan", "Songket", "Surat", "TamanKaca", "TamanSage",
  "Terakota", "Ulos",
];
const CSS = [
  "anginBody", "beludruBody", "editorialBody", "hongBody",
  "ilustrasiBody", "kambojaBody", "kapelBody", "mihrabBody",
  "noirBody", "pastelBody", "prianganBody", "pucukBody",
  "sakinahBody", "soganBody", "songketBody", "suratBody",
  "tamanKacaBody", "tamanSageBody", "terakotaBody", "ulosBody",
];

test("footer 20 template versi baru full tinggi layar, susunan seperti V1", () => {
  assert.equal(BODIES.length, 20);
  for (const name of BODIES) {
    const tsx = read(`components/templates/${name}Body.tsx`);
    const footer = tsx.slice(tsx.indexOf("<footer"));
    // Urutan: monogram, garis, teks kehormatan, tengah, logo putih.
    const order = [
      "closingTop", "closingMonogram", "SectionDivider", "closingCopy",
      "closingMiddle", "closingEyebrow", "closingNames",
      "closingBottom", 'BrandLogo tone="putih"',
    ].map((token) => footer.indexOf(token));
    assert.ok(order.every((i) => i >= 0), `${name}: token footer hilang`);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), `${name}: urutan footer`);
    assert.doesNotMatch(footer, /tone="berwarna"/, name);
  }
  for (const name of CSS) {
    const css = read(`components/templates/${name}.module.css`);
    assert.match(css, /\.closing \{[^}]*min-height: 100svh;/, name);
    assert.match(css, /\.closingMiddle \{[^}]*top: 50%;[^}]*translateY\(-50%\)/, name);
    // Latar landscape tema + overlay gelap >=0,72 di zona teks.
    assert.match(css, /\.closingBg \{[^}]*landscape-v2\.webp/, name);
    assert.match(css, /rgba\(\d+, \d+, \d+, 0\.(7[2-9]|8\d|9\d)\)/, name);
    assert.match(css, /\.closingCopy \{[^}]*color: #fbf7ec;/, name);
    assert.match(css, /\.closingNames \{[^}]*color: #fbf7ec;/, name);
  }
});
