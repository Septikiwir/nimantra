import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Arahan user 2026-12-25: card form RSVP diberi jarak atas-bawah
// lebih lega (68px, dari 50px) di semua template versi baru, dan
// card wishes bentuknya rectangle sederhana saja (tidak ikut
// siluet khas tema). V1 dan V4 tidak diubah.
const CSS = [
  "anginBody", "beludruBody", "editorialBody", "hongBody",
  "ilustrasiBody", "kambojaBody", "kapelBody", "mihrabBody",
  "noirBody", "pastelBody", "prianganBody", "pucukBody",
  "sakinahBody", "soganBody", "songketBody", "suratBody",
  "tamanKacaBody", "tamanSageBody", "terakotaBody", "ulosBody",
];

test("card form RSVP 20 template versi baru berjarak atas-bawah 68px", () => {
  assert.equal(CSS.length, 20);
  for (const name of CSS) {
    const css = read(`components/templates/${name}.module.css`);
    assert.match(
      css,
      /\/\* Card form RSVP diberi jarak atas-bawah lebih lega \*\/\n\.formPanel \{\n  padding-top: 68px;\n  padding-bottom: 68px;\n\}/,
      name,
    );
    // Wishes rectangle: radius sudut lembut 16px, tanpa clip-path
    // siluet (wishCard tidak ada di blok card berbentuk).
    assert.match(css, /\.wishCard \{[^}]*border-radius: 16px;/, name);
    assert.doesNotMatch(
      css.split("CARD BERBENTUK KHAS TEMA")[1],
      /\.wishCard/,
      name,
    );
  }
});
