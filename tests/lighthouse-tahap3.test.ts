import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const orbit = readFileSync("app/HeroOrbitStatic.tsx", "utf8");
const lazy = readFileSync("app/LazyCatalogPreview.tsx", "utf8");
const v1 = readFileSync("components/TemplateV1.tsx", "utf8");
const v4 = readFileSync("components/TemplateV4.tsx", "utf8");
const fizah = readFileSync("app/fizah-hanif/page.tsx", "utf8");

test("orbit statis: tidak ada pemanasan cover cadangan / template penuh", () => {
  assert.ok(!orbit.includes('from "./CatalogPreview"'));
  assert.ok(!orbit.includes("requestAnimationFrame("));
  assert.ok(orbit.includes("landscape-v2.webp"));
});

test("preview katalog dimuat 240px sebelum kartu terlihat, cover placeholder tampil sejak awal", () => {
  assert.ok(lazy.includes('rootMargin: "240px 0px"'));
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

test("placeholder katalog menampilkan plate cover tema, bukan rangka kosong", () => {
  assert.ok(lazy.includes("landscape-v2.webp"));
  assert.ok(lazy.includes("frame-v2.webp"));
  assert.ok(lazy.includes("catalogCoverPlate"));
  assert.ok(!lazy.includes("catalogSkeleton"));
});
