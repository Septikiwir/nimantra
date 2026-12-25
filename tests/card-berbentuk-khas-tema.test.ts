import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

// Card berbentuk khas tema (disetujui user 2026-12-25 dari contoh
// Editorial Gading + Angin Samudra): siluet jelas khas tema, frame
// outline ganda mengikuti bentuk, atas-bawah dan kanan-kiri simetris
// persis, satu bahasa bentuk untuk semua jenis card di 20 template
// versi baru. Pengecualian user 2026-12-25: card wishes rectangle
// sederhana saja, tidak ikut siluet.
const BODIES = [
  "soganBody", "anginBody", "editorialBody", "prianganBody", "kambojaBody",
  "pucukBody", "songketBody", "sakinahBody", "hongBody", "ulosBody",
  "mihrabBody", "suratBody", "kapelBody", "ilustrasiBody", "tamanSageBody",
  "noirBody", "beludruBody", "pastelBody", "tamanKacaBody", "terakotaBody",
];

const CARD_CLASSES = [
  "panel", "quoteCard", "personCard", "eventCard", "storyCard", "formPanel",
  "liveCard", "calendarCard", "giftCard",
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

// User 2026-12-25: "pastikan simetris bawah atas, kanan kiri". Semua
// polygon card (utama, kompak, dan lapisan outline yang memakai
// polygon yang sama) harus punya pasangan cermin kanan-kiri dan
// atas-bawah untuk setiap titiknya, bukan hanya siluet utama.
test("semua polygon card simetris kanan-kiri dan atas-bawah", () => {
  for (const body of BODIES) {
    const css = read(`components/templates/${body}.module.css`)
      .split("CARD BERBENTUK KHAS TEMA")[1];
    for (const poly of new Set(polygons(css))) {
      const points = poly.split(", ").map((p) => {
        const m = p.trim().match(
          /^(\S+) (?:calc\(100% - ([\d.]+)px\)|([\d.]+)px)$/,
        );
        assert.ok(m, `${body} titik tidak terbaca: ${p}`);
        return {
          x: m[1] === "0" ? 0 : parseFloat(m[1]),
          // y dinormalisasi: "T<px>" dari atas, "B<px>" dari bawah.
          y: m[2] !== undefined ? `B${m[2]}` : `T${m[3]}`,
          yPx: m[2] ?? m[3],
          fromBottom: m[2] !== undefined,
        };
      });
      const set = new Set(points.map((p) => `${p.x.toFixed(2)}|${p.y}`));
      for (const p of points) {
        assert.ok(
          set.has(`${(100 - p.x).toFixed(2)}|${p.y}`),
          `${body} titik ${p.x}% ${p.y} tidak punya cermin kanan-kiri`,
        );
        const mirrorY = `${p.fromBottom ? "T" : "B"}${p.yPx}`;
        assert.ok(
          set.has(`${p.x.toFixed(2)}|${mirrorY}`),
          `${body} titik ${p.x}% ${p.y} tidak punya cermin atas-bawah`,
        );
      }
    }
  }
});
