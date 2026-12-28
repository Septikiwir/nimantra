import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const orbit = readFileSync("app/HeroOrbitStatic.tsx", "utf8");
const css = readFileSync("app/page.module.css", "utf8");
const landing = readFileSync("app/LandingClient.tsx", "utf8");

test("orbit seperti awal: 22 cover tersebar sejak HTML, tanpa template penuh", () => {
  assert.ok(!orbit.includes('from "./CatalogPreview"'));
  assert.match(orbit, /slotStyle\(idx, ordered\.length\)/);
  assert.match(landing, /<HeroOrbitStatic templates=\{catalogTemplates\} \/>/);
  assert.equal(existsSync("app/HeroOrbitShowcase.tsx"), false);
  // 22 nama mempelai demo = 22 cover tema ikut berputar.
  assert.equal((orbit.match(/": \["/g) ?? []).length, 22);
});

test("cover orbit asli katalog: plate+frame+monogram+nama, tanpa label tema", () => {
  assert.ok(orbit.includes("landscape-v2.webp"));
  assert.ok(orbit.includes("frame-v2.webp"));
  assert.ok(orbit.includes("heroOrbitMonogram"));
  assert.ok(orbit.includes("The Wedding Of"));
  assert.ok(orbit.includes("Buka Undangan"));
  assert.ok(!orbit.includes("heroOrbitCaption"));
  assert.ok(!css.includes(".heroOrbitCaption"));
});

test("orbit tetap ringan: thumbnail seukuran tampil, nol baca layout per frame", () => {
  assert.match(orbit, /from "next\/image"/);
  assert.match(orbit, /sizes="\(max-width: 767px\) 90px, 140px"/);
  assert.match(orbit, /quality=\{55\}/);
  assert.match(orbit, /ResizeObserver/);
  assert.ok(!orbit.includes("@property"));
  assert.ok(!css.includes("@property --orbit-a"));
});
