import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: countdown tanpa card di semua template
// versi baru — angka dan label langsung di atas latar, hanya detail
// kecil khas tema di atas dan bawah tiap satuan, dicerminkan
// simetris atas-bawah dan kanan-kiri, dipisah garis tipis antar
// satuan. V1 dan V4 tidak diubah.
const CSS = [
  "anginBody", "beludruBody", "editorialBody", "hongBody",
  "ilustrasiBody", "kambojaBody", "kapelBody", "mihrabBody",
  "noirBody", "pastelBody", "prianganBody", "pucukBody",
  "sakinahBody", "soganBody", "songketBody", "suratBody",
  "tamanKacaBody", "tamanSageBody", "terakotaBody", "ulosBody",
];

function block(css: string, selector: string): string {
  const m = css.match(new RegExp(`\\${selector} \\{([^}]*)\\}`));
  assert.ok(m, selector);
  return m[1];
}

test("countdown 20 template versi baru tanpa card", () => {
  assert.equal(CSS.length, 20);
  const motifs = new Set<string>();
  for (const name of CSS) {
    const css = read(`components/templates/${name}.module.css`);
    const cell = block(css, ".countCell");
    // Tanpa card tegas: tidak ada border, radius, bayangan card.
    assert.doesNotMatch(cell, /border:|border-radius|box-shadow|backdrop-filter/, name);
    // Bidang lembut di belakang angka (user 2026-12-25): halo radial
    // krem memudar ke transparan + text-shadow, agar terlihat.
    assert.match(cell, /background-image: radial-gradient\(ellipse[^;]*rgba\(255, 252, 244, 0\)/, name);
    assert.match(css, /\.countCell strong \{[^}]*text-shadow:/, name);
    assert.match(css, /\.countCell span \{[^}]*text-shadow:/, name);
    // Detail khas tema di atas dan bawah, dicerminkan simetris.
    assert.match(css, /\.countCell::before,\n\.countCell::after \{/, name);
    assert.match(css, /\.countCell::after \{\n  bottom: 2px;\n  transform: scaleY\(-1\);/, name);
    // Garis pemisah tipis antar satuan.
    assert.match(css, /\.countCell:not\(:first-child\) \{/, name);
    const uri = css.match(/\.countCell::before,\n\.countCell::after \{[^}]*url\("([^"]+)"\)/);
    assert.ok(uri, name);
    motifs.add(uri[1]);
  }
  // Detail tiap tema berbeda, tidak generic.
  assert.equal(motifs.size, 20);
});

test("countdown generik engine tanpa card, V1/V4 tidak disentuh", () => {
  const pilots = read("components/templates/pilots.module.css");
  const cell = block(pilots, ".countCell");
  assert.doesNotMatch(cell, /background: var\(--card\)|border: 1px|border-radius/, "pilots");
  assert.match(cell, /background-image: radial-gradient\(ellipse/, "pilots halo");
  assert.doesNotMatch(pilots, /\.(sogan|samudra) \.countCell \{/, "pilots override");
});
