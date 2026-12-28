import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const orbit = readFileSync("app/HeroOrbitShowcase.tsx", "utf8");
const lazy = readFileSync("app/LazyCatalogPreview.tsx", "utf8");
const v1 = readFileSync("components/TemplateV1.tsx", "utf8");
const v4 = readFileSync("components/TemplateV4.tsx", "utf8");
const fizah = readFileSync("app/fizah-hanif/page.tsx", "utf8");

test("cover orbit cadangan hanya dipanaskan setelah aksi pengguna", () => {
  assert.ok(orbit.includes("userActed"));
  assert.ok(orbit.includes("if (!userActed || visibleWarmCount >= total) return;"));
  for (const ev of ["scroll", "pointerdown", "touchstart", "keydown"]) {
    assert.ok(orbit.includes(`addEventListener("${ev}"`), ev);
  }
});

test("preview katalog dimuat saat kartu terlihat, bukan jauh sebelumnya", () => {
  assert.ok(lazy.includes('rootMargin: "0px 0px"'));
});

test("video hero V1/V4 preload none dengan poster foto pembuka", () => {
  for (const src of [v1, v4]) {
    assert.ok(src.includes('className="hero-video"'));
    assert.ok(!src.includes('preload={preview && !demo ? "none" : "metadata"}'));
    assert.ok(src.includes('preload="none"'));
    assert.ok(src.includes("poster={"));
  }
});

test("fizah-hanif tidak preload auto/metadata dan galeri lazy", () => {
  assert.ok(!fizah.includes('preload="auto"'));
  assert.ok(!fizah.includes('preload="metadata"'));
  assert.ok(fizah.includes("data-lazy-video"));
  assert.ok(fizah.includes('poster="/fizah-hanif/opening.webp"'));
});
