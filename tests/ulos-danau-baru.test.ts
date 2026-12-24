import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Ulos Danau versi baru "Gerbang Ulos, Solu di Danau Toba" (pola
 * Sogan/Angin/Editorial): 6 aset plate/elemen dipakai berulang,
 * stage gerbang gorga/ulos khusus apply(t) parallax 3 lapis + enggang/kupu,
 * body khusus, tempo wekita unlock 8,9/settle 9,5, kalender dari
 * tanggal form admin, warna cerah tidak monokrom, tanpa dress code.
 * Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Priangan Teduh.
 */
test("Ulos Danau versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/ulos-danau/threshold-v2.webp",
    "public/templates/ulos-danau/landscape-v2.webp",
    "public/templates/ulos-danau/frame-v2.webp",
    "public/templates/ulos-danau/scroll-backdrop.webp",
    "public/templates/ulos-danau/elements/ulos-corner-cut.webp",
    "public/templates/ulos-danau/elements/gorga-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/UlosScene.tsx");
  const sceneCss = read("components/templates/ulos.module.css");
  const body = read("components/templates/UlosBody.tsx");
  const bodyCss = read("components/templates/ulosBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame/ulos-corner;
  // body css: scroll-backdrop/ulos-corner/gorga-crown + landscape/frame ulang).
  for (const ref of [
    "/templates/ulos-danau/threshold-v2.webp",
    "/templates/ulos-danau/landscape-v2.webp",
    "/templates/ulos-danau/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/ulos-danau/elements/ulos-corner-cut.webp"),
    "foreground sudut ulos hilang"
  );
  for (const ref of [
    "/templates/ulos-danau/scroll-backdrop.webp",
    "/templates/ulos-danau/elements/ulos-corner-cut.webp",
    "/templates/ulos-danau/elements/gorga-crown-cut.webp",
    "/templates/ulos-danau/landscape-v2.webp",
    "/templates/ulos-danau/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang clip-path 50%, frame
  // multiply, enggang/kupu sayap terpisah, panel frosted pathLength.
  assert.ok(scene.includes("UlosStage"), "UlosStage hilang");
  assert.ok(scene.includes("requestAnimationFrame"), "apply(t) rAF hilang");
  assert.ok(scene.includes("const TOTAL = 9.5"), "tempo TOTAL 9,5 hilang");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  // Cover: teks berkumpul di tengah seperti Sogan (aturan user
  // 2026-12-24) — monogram, "The Wedding Of", nama, tamu, tombol;
  // tanpa tanggal/kota/kartu tamu di cover, tanpa blok menempel bawah.
  assert.ok(
    engine.includes('eyebrow="The Wedding Of"'),
    'eyebrow cover wajib "The Wedding Of" seperti Sogan'
  );
  for (const gone of ["guestCard", "coverBottom", "coverDateLine", "coverCity"]) {
    assert.ok(!scene.includes(gone), `cover masih memuat ${gone}`);
    assert.ok(!sceneCss.includes(gone), `css cover masih memuat ${gone}`);
  }
  assert.match(
    sceneCss,
    /\.coverText\s*\{[^}]*justify-content: center/,
    "teks cover wajib berkumpul di tengah layar"
  );
  assert.doesNotMatch(sceneCss, /margin-top:\s*auto/, "blok cover tidak boleh menempel di bawah");
  assert.ok(scene.includes("Hornbill"), "burung enggang hilang");
  assert.ok(scene.includes("bWingL") && scene.includes("bWingR"), "sayap enggang harus terpisah");
  assert.ok(scene.includes("LakeButterfly"), "kupu-kupu hilang");
  assert.ok(scene.includes("pathLength={100}"), "border panel pathLength hilang");
  assert.match(sceneCss, /\.gateHalfL\s*\{[^}]*clip-path: inset\(0 50% 0 0\)/);
  assert.match(sceneCss, /\.gateHalfR\s*\{[^}]*clip-path: inset\(0 0 0 50%\)/);
  assert.match(sceneCss, /\.frameLayer\s*\{[^}]*mix-blend-mode: multiply/);
  assert.match(sceneCss, /\.coverBgFrame\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(sceneCss.includes(':not([data-demo="true"]'), "preview statik-inert hilang");
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  // Warna cerah ceria sesuai tema, tidak monokrom: kobalt danau,
  // turquoise, merah ulos, emas, hijau bukit, coral di scene + body.
  for (const [name, src] of [
    ["ulos.module.css", sceneCss],
    ["ulosBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#1450a0|#0d3b5c/i, `${name}: biru danau kobalt hilang`);
    assert.match(src, /#17b6c9|#12a5b4/i, `${name}: turquoise hilang`);
    assert.match(src, /#d92b2b/i, `${name}: merah ulos hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: emas hilang`);
    assert.match(src, /#43a35e/i, `${name}: hijau bukit hilang`);
    assert.match(src, /#ff6b57/i, `${name}: coral hilang`);
  }

  // Body: kontrak EditorialBody/AnginBody, kalender dari form admin,
  // backdrop scroll sticky, watermark landscape multiply, ornamen
  // ulos-corner/gorga-crown cermin + rotasi.
  assert.ok(body.includes("UlosBody"), "UlosBody hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionLakeDark"), "band danau kobalt hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkSolu\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "sudut ulos cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "sudut ulos rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["UlosScene", scene],
    ["UlosBody", body],
    ["ulos.module.css", sceneCss],
    ["ulosBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: body khusus + tempo wekita unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('variant === "ulos-danau" ? (\n        <UlosBody'),
    "cabang body ulos hilang"
  );
  assert.match(engine, /variant === "ulos-danau"/);
  assert.ok(engine.includes('import { UlosBody } from "./UlosBody"'), "import UlosBody hilang");
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gerbang ulos/burung/oval, tier tetap premium.
  assert.match(
    templates,
    /threshold: "ulos-bentangan", tempo: 0\.589, particle: "bird", panel: "oval"/
  );
  assert.match(templates, /"ulos-danau": "premium"/);
});
