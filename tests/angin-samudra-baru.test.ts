import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Angin Samudra versi baru (pola Sogan Keraton): 6 aset plate/elemen
 * yang dipakai berulang, stage opening khusus ambang dua layar terbelah,
 * body khusus, tempo wekita ±9,5 detik, tanpa aset yatim.
 */
test("Angin Samudra versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/angin-samudra/threshold-v2.webp",
    "public/templates/angin-samudra/landscape-v2.webp",
    "public/templates/angin-samudra/frame-v2.webp",
    "public/templates/angin-samudra/scroll-backdrop.webp",
    "public/templates/angin-samudra/elements/coral-corner-cut.webp",
    "public/templates/angin-samudra/elements/compass-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }
  // Tidak ada aset yatim / plate lama tertinggal.
  const rootFiles = readdirSync(
    new URL("../public/templates/angin-samudra/", import.meta.url)
  ).sort();
  assert.deepEqual(rootFiles, [
    "elements",
    "frame-v2.webp",
    "landscape-v2.webp",
    "scroll-backdrop.webp",
    "threshold-v2.webp",
  ]);
  const elementFiles = readdirSync(
    new URL("../public/templates/angin-samudra/elements/", import.meta.url)
  ).sort();
  assert.deepEqual(elementFiles, [
    "ampersand.webp",
    "compass-crown-cut.webp",
    "coral-corner-cut.webp",
  ]);

  const scene = read("components/templates/AnginScene.tsx");
  assert.ok(scene.includes("AnginStage"), "AnginStage hilang");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  assert.ok(
    scene.includes("/templates/angin-samudra/threshold-v2.webp"),
    "ambang dua layar belum dipakai"
  );
  assert.ok(scene.includes("gateHalfL") && scene.includes("gateHalfR"), "belahan ambang hilang");
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  const body = read("components/templates/AnginBody.tsx");
  assert.ok(body.includes("AnginBody"), "AnginBody hilang");
  assert.ok(body.includes("titles.calendar"), "kalender mini belum di body khusus");

  const engine = read("components/templates/InvitationEngine.tsx");
  assert.ok(engine.includes('"angin-samudra": AnginStage'), "engine belum mengikat stage");
  assert.ok(engine.includes('variant === "angin-samudra"'), "cabang body/tempo angin hilang");
  assert.match(engine, /wekitaProto \? 9500/);

  for (const cssPath of [
    "components/templates/angin.module.css",
    "components/templates/anginBody.module.css",
  ]) {
    const css = read(cssPath);
    assert.ok(
      css.includes(':not([data-demo="true"]'),
      `${cssPath} preview statik-inert`
    );
  }
});
