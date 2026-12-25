import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: jangan ada tombol Lewati. Opening
// dilewati by aksi user saja — scroll atau mengetuk/menekan.
const SCENES = [
  "AnginScene", "BeludruScene", "EditorialScene", "HongScene",
  "IlustrasiScene", "KambojaScene", "KapelScene", "MihrabScene",
  "NoirScene", "PastelScene", "PrianganScene", "PucukScene",
  "SageScene", "SakinahScene", "SoganScene", "SongketScene",
  "SuratScene", "TamanKacaScene", "TerakotaScene", "UlosScene",
  "VintageStage",
];
const CSS = [
  "angin", "beludru", "editorial", "hong", "ilustrasi", "kamboja",
  "kapel", "mihrab", "noir", "pastel", "priangan", "pucuk", "sage",
  "sakinah", "sogan", "songket", "surat", "tamanKaca", "terakota",
  "ulos", "vintage",
];

test("tidak ada tombol Lewati di semua scene template", () => {
  assert.equal(SCENES.length, 21);
  for (const name of SCENES) {
    const scene = read(`components/templates/${name}.tsx`);
    assert.doesNotMatch(scene, />\s*Lewati\s*</, name);
    assert.doesNotMatch(scene, /skipBtn/, name);
    // Lewati by aksi user: ketuk/tekan, scroll roda, sentuh geser.
    for (const handler of ["onClick", "onPointerDown", "onWheel", "onTouchMove"]) {
      assert.match(
        scene,
        new RegExp(`${handler}=\\{phase === "playing" \\? props\\.onSkip : undefined\\}`),
        `${name} ${handler}`
      );
    }
  }
  for (const name of CSS) {
    const css = read(`components/templates/${name}.module.css`);
    assert.doesNotMatch(css, /\.skipBtn/, name);
  }
});

test("engine generik tanpa tombol Lewati, skip by scroll/ketuk/keyboard", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.doesNotMatch(engine, />\s*Lewati\s*</, "engine tombol Lewati");
  assert.doesNotMatch(engine, /taSkip/, "engine taSkip");
  for (const handler of ["onClick", "onPointerDown", "onWheel", "onTouchMove"]) {
    assert.match(
      engine,
      new RegExp(`${handler}=\\{phase === "playing" \\? props\\.onSkip : undefined\\}`),
      `engine ${handler}`
    );
  }
  // Scroll di luar stage dan tombol keyboard juga melewati opening.
  assert.match(engine, /addEventListener\("wheel", settleTa/, "engine wheel window");
  assert.match(engine, /addEventListener\("touchmove", settleTa/, "engine touchmove window");
  assert.match(engine, /addEventListener\("keydown", onKey\)/, "engine keydown window");
  const pilots = read("components/templates/pilots.module.css");
  assert.doesNotMatch(pilots, /\.taSkip/, "pilots taSkip");
});
