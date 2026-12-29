import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { getTemplateMeta, TEMPLATES } from "../lib/templates.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: video di section hitung mundur dan
// tombol pause/play videonya di-take out dari semua template versi
// baru, tanpa mengubah V1 dan V4.
const BODIES = [
  "AnginBody", "BeludruBody", "EditorialBody", "HongBody",
  "IlustrasiBody", "KambojaBody", "KapelBody", "MihrabBody",
  "NoirBody", "PastelBody", "PrianganBody", "PucukBody",
  "SakinahBody", "SoganBody", "SongketBody", "SuratBody",
  "TamanKacaBody", "TamanSageBody", "TerakotaBody", "UlosBody",
];

test("semua body template versi baru tanpa video hitung mundur", () => {
  assert.equal(BODIES.length, 20);
  for (const body of BODIES) {
    const src = read(`components/templates/${body}.tsx`);
    assert.doesNotMatch(src, /<video/, body);
    assert.doesNotMatch(src, /heroVideoWrap|heroVideoRef|isVideoUrl/, body);
    assert.match(src, /Hitung Mundur/, body);
    assert.match(src, /role="timer"/, body);
  }
});

test("engine tanpa video dan tanpa tombol pause/play video", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.doesNotMatch(engine, /<video/);
  assert.doesNotMatch(engine, /toggleVideo|videoPlaying/);
  assert.doesNotMatch(engine, /Jeda video|Putar video/);
  // Tombol musik tetap ada.
  assert.match(engine, /Jeda musik|Putar musik/);
});

test("CSS template versi baru tanpa kelas video hero", () => {
  const cssFiles = [
    "anginBody", "beludruBody", "editorialBody", "hongBody",
    "kambojaBody", "kapelBody", "mihrabBody", "noirBody", "pastelBody",
    "prianganBody", "pucukBody", "soganBody", "songketBody", "suratBody",
    "tamanKacaBody", "tamanSageBody", "terakotaBody", "ulosBody", "pilots",
  ];
  for (const name of cssFiles) {
    const css = read(`components/templates/${name}.module.css`);
    assert.doesNotMatch(css, /\.heroVideo/, name);
  }
});

test("capability video false di versi baru non-sinematik, V1/V4 dan 5 Sinematik Video penuh", () => {
  for (const t of TEMPLATES) {
    if (t.legacy || t.category === "Sinematik Video") {
      assert.equal(t.capabilities.heroVideo, true, t.id);
      assert.equal(t.capabilities.galleryVideo, true, t.id);
    } else {
      assert.equal(t.capabilities.heroVideo, false, t.id);
      assert.equal(t.capabilities.galleryVideo, false, t.id);
    }
  }
  assert.equal(getTemplateMeta("v1")?.capabilities.heroVideo, true);
  assert.equal(getTemplateMeta("v4")?.capabilities.heroVideo, true);
});

test("V1 dan V4 tetap merender video hero-nya", () => {
  assert.match(read("components/TemplateV1.tsx"), /data\.media\.heroVideo/);
  assert.match(read("components/TemplateV4.tsx"), /data\.media\.heroVideo/);
  assert.match(read("components/TemplateV1.tsx"), /<video/);
  assert.match(read("components/TemplateV4.tsx"), /<video/);
});
