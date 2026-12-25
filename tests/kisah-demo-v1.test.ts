import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: isi kisah demo semua template
// disamakan dengan kisah V1, dan section kisah tanpa garis di
// sebelah kiri dan tanpa titik dot lagi.
const BODIES = [
  "AnginBody", "BeludruBody", "EditorialBody", "HongBody",
  "IlustrasiBody", "KambojaBody", "KapelBody", "MihrabBody",
  "NoirBody", "PastelBody", "PrianganBody", "PucukBody",
  "SakinahBody", "SoganBody", "SongketBody", "SuratBody",
  "TamanKacaBody", "TamanSageBody", "TerakotaBody", "UlosBody",
];
const CSS = [
  "anginBody", "beludruBody", "editorialBody", "hongBody",
  "ilustrasiBody", "kambojaBody", "kapelBody", "mihrabBody",
  "noirBody", "pastelBody", "prianganBody", "pucukBody",
  "sakinahBody", "soganBody", "songketBody", "suratBody",
  "tamanKacaBody", "tamanSageBody", "terakotaBody", "ulosBody",
];

test("kisah demo semua template sama dengan kisah V1", () => {
  const catalog = read("app/CatalogPreview.tsx");
  // 4 bab kisah V1 persis, dipakai data demo generik semua template.
  assert.match(catalog, /const DEMO_V1_STORY: InvitationData\["media"\]\["story"\] = \[/);
  for (const subtitle of [
    "Yogyakarta, 8 Mei 2018, kota tempat pertama kali bertemu.",
    "Waktu membawa kami ke ketinggian Gunung Prau",
    "13 September 2025, kami mengikat janji, dan pada 17 Mei 2026, kami memulai selamanya.",
    "Pertemuan yang menjadi perjalanan seumur hidup—ini adalah kisah kami, cerita kami, cinta kami.",
  ]) {
    // Sekali di demo V1 sendiri, sekali di DEMO_V1_STORY generik.
    assert.equal(catalog.split(subtitle).length - 1, 2, subtitle);
  }
  assert.match(catalog, /story: DEMO_V1_STORY\.map\(/);
  // Tidak ada lagi kisah khas tema per template di data demo.
  assert.doesNotMatch(catalog, /spec\.story/);
  assert.doesNotMatch(catalog, /^    story: \["/m);
});

test("section kisah tanpa garis kiri dan tanpa dot di semua template", () => {
  assert.equal(BODIES.length, 20);
  for (const name of BODIES) {
    const body = read(`components/templates/${name}.tsx`);
    assert.doesNotMatch(body, /storyNode/, name);
  }
  for (const name of CSS) {
    const css = read(`components/templates/${name}.module.css`);
    assert.doesNotMatch(css, /\.storyNode/, name);
    assert.doesNotMatch(css, /\.timeline::before/, name);
    const timeline = css.match(/\.timeline \{([^}]*)\}/);
    assert.ok(timeline, name);
    // Padding kiri timeline hanya untuk garis/dot; kini card
    // kisah selebar section.
    assert.doesNotMatch(timeline[1], /padding-left/, name);
  }
});
