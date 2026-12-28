import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";

const orbit = readFileSync("app/HeroOrbitStatic.tsx", "utf8");
const css = readFileSync("app/page.module.css", "utf8");
const landing = readFileSync("app/LandingClient.tsx", "utf8");

test("orbit seperti awal: cover tersebar sejak HTML, tanpa template penuh", () => {
  assert.ok(!orbit.includes('from "./CatalogPreview"'));
  assert.match(orbit, /slotStyle\(idx, ordered\.length\)/);
  assert.match(landing, /<HeroOrbitStatic templates=\{catalogTemplates\} \/>/);
  assert.equal(existsSync("app/HeroOrbitShowcase.tsx"), false);
});

test("cover orbit sama persis katalog: thumbnail render cover katalog, tanpa aproksimasi", () => {
  // Satu gambar per tema hasil render cover katalog itu sendiri:
  // plate, frame, monogram, teks, tombol, crop, warna identik.
  assert.ok(orbit.includes("/orbit-covers/${tpl.version}.webp"));
  assert.ok(!orbit.includes("landscape-v2.webp"));
  assert.ok(!orbit.includes("frame-v2.webp"));
  assert.ok(!orbit.includes("heroOrbitMonogram"));
  assert.ok(!orbit.includes("heroOrbitCoverText"));
  assert.ok(!css.includes(".heroOrbitCoverText"));
  assert.ok(!orbit.includes("heroOrbitCaption"));
  assert.ok(!css.includes(".heroOrbitCaption"));
  // 22 thumbnail cover tema, total ringan < 550 KiB.
  const files = readdirSync("public/orbit-covers").filter((f) =>
    f.endsWith(".webp"),
  );
  assert.equal(files.length, 22);
  const total = files.reduce(
    (sum, f) => sum + statSync(`public/orbit-covers/${f}`).size,
    0,
  );
  assert.ok(total < 550 * 1024, `orbit-covers ${total} byte`);
});

test("orbit tetap ringan: thumbnail seukuran tampil, nol baca layout per frame", () => {
  assert.match(orbit, /from "next\/image"/);
  assert.match(orbit, /sizes="\(max-width: 767px\) 90px, 140px"/);
  assert.match(orbit, /ResizeObserver/);
  assert.ok(!orbit.includes("@property"));
  assert.ok(!css.includes("@property --orbit-a"));
});
