import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

// Card berbentuk khas tema (disetujui user 2026-12-25 dari contoh
// Editorial Gading + Angin Samudra): siluet jelas khas tema, frame
// outline ganda mengikuti bentuk, atas-bawah simetris persis, satu
// bahasa bentuk untuk semua jenis card di 20 template versi baru.
const BODIES = [
  "soganBody", "anginBody", "editorialBody", "prianganBody", "kambojaBody",
  "pucukBody", "songketBody", "sakinahBody", "hongBody", "ulosBody",
  "mihrabBody", "suratBody", "kapelBody", "ilustrasiBody", "tamanSageBody",
  "noirBody", "beludruBody", "pastelBody", "tamanKacaBody", "terakotaBody",
];

const CARD_CLASSES = [
  "panel", "quoteCard", "personCard", "eventCard", "storyCard", "formPanel",
  "liveCard", "calendarCard", "giftCard", "wishCard",
];

function polygons(css: string): string[] {
  return [...css.matchAll(/clip-path: polygon\((.*)\);/g)]
    .map((m) => m[1]);
}

test("semua template versi baru punya blok card berbentuk khas tema", () => {
  for (const body of BODIES) {
    const css = read(`components/templates/${body}.module.css`);
    assert.ok(css.includes("CARD BERBENTUK KHAS TEMA"), `${body} belum ada blok card berbentuk`);
    for (const cls of CARD_CLASSES) {
      assert.ok(
        new RegExp(`\\.${cls}[,\\s{]`).test(css.split("CARD BERBENTUK KHAS TEMA")[1]),
        `${body} .${cls} tidak ikut siluet card`,
      );
    }
  }
});

test("siluet card simetris atas-bawah dan berbeda tiap template", () => {
  const seen = new Set<string>();
  for (const body of BODIES) {
    const css = read(`components/templates/${body}.module.css`)
      .split("CARD BERBENTUK KHAS TEMA")[1];
    const polys = polygons(css);
    assert.ok(polys.length >= 2, `${body} perlu siluet utama + kompak`);
    // Siluet utama: separuh titik bawah adalah cermin separuh titik atas.
    const points = polys[0].split(", ").map((p) => p.trim());
    // Tekukan terfillet smooth: titik lengkung jauh lebih banyak dari
    // titik sudut profil aslinya, bukan polygon sudut tegas.
    assert.ok(points.length >= 60, `${body} tekukan belum smooth (${points.length} titik)`);
    assert.equal(points.length % 2, 0, `${body} titik siluet harus genap`);
    const half = points.length / 2;
    for (let i = 0; i < half; i++) {
      const top = points[i];
      const bottom = points[points.length - 1 - i];
      const m = top.match(/^(.*) ([\d.]+)px$/);
      assert.ok(m, `${body} titik atas tidak terbaca: ${top}`);
      assert.equal(
        bottom,
        `${m[1]} calc(100% - ${m[2]}px)`,
        `${body} siluet tidak simetris atas-bawah di titik ${i}`,
      );
    }
    assert.ok(!seen.has(polys[0]), `${body} siluet sama dengan template lain`);
    seen.add(polys[0]);
  }
  assert.equal(seen.size, 20);
});
