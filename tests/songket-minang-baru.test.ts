import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Songket Minang versi baru "Gerbang Gonjong, Halaman Rumah Gadang"
 * (pola Sogan/Priangan): 6 aset plate/elemen dipakai berulang, stage
 * gerbang gonjong khusus apply(t) parallax 3 lapis + kupu-kupu, body
 * khusus, tempo wekita unlock 8,9/settle 9,5, kalender dari tanggal
 * form admin, warna cerah tidak monokrom, tanpa dress code.
 * Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Priangan Teduh.
 */
test("Songket Minang versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/songket-minang/threshold-v2.webp",
    "public/templates/songket-minang/landscape-v2.webp",
    "public/templates/songket-minang/frame-v2.webp",
    "public/templates/songket-minang/scroll-backdrop.webp",
    "public/templates/songket-minang/elements/songket-corner-cut.webp",
    "public/templates/songket-minang/elements/gonjong-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/SongketScene.tsx");
  const sceneCss = read("components/templates/songket.module.css");
  const body = read("components/templates/SongketBody.tsx");
  const bodyCss = read("components/templates/songketBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame/corner;
  // body css: scroll-backdrop/corner/crown + landscape/frame ulang).
  for (const ref of [
    "/templates/songket-minang/threshold-v2.webp",
    "/templates/songket-minang/landscape-v2.webp",
    "/templates/songket-minang/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/songket-minang/elements/songket-corner-cut.webp"),
    "foreground sudut songket hilang"
  );
  for (const ref of [
    "/templates/songket-minang/scroll-backdrop.webp",
    "/templates/songket-minang/elements/songket-corner-cut.webp",
    "/templates/songket-minang/elements/gonjong-crown-cut.webp",
    "/templates/songket-minang/landscape-v2.webp",
    "/templates/songket-minang/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang clip-path 50%, frame
  // multiply, kupu-kupu sayap terpisah, panel frosted pathLength.
  assert.ok(scene.includes("SongketStage"), "SongketStage hilang");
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
  assert.ok(scene.includes("MinangButterfly"), "kupu-kupu hilang");
  assert.ok(scene.includes("bWingL") && scene.includes("bWingR"), "sayap kupu-kupu harus terpisah");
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

  // Warna cerah ceria sesuai tema, tidak monokrom: merah songket,
  // emas, emerald, turquoise, biru langit hadir di scene + body.
  for (const [name, src] of [
    ["songket.module.css", sceneCss],
    ["songketBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#d7263d|#b3122e/i, `${name}: merah songket hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: emas hilang`);
    assert.match(src, /#0e9f6e|#0b6e4f/i, `${name}: emerald hilang`);
    assert.match(src, /#12b5a5/i, `${name}: turquoise hilang`);
    assert.match(src, /#4aa8d8|#2f7fb8/i, `${name}: biru langit hilang`);
  }

  // Body: kontrak PrianganBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen
  // corner/crown cermin + rotasi.
  assert.ok(body.includes("SongketBody"), "SongketBody hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionSongketDark"), "band songket gelap hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkGadang\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "corner cermin hilang");
  assert.ok(bodyCss.includes("scale(-1, -1)"), "corner rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["SongketScene", scene],
    ["SongketBody", body],
    ["songket.module.css", sceneCss],
    ["songketBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: body khusus + tempo wekita unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('variant === "songket-minang" ? (\n        <SongketBody'),
    "cabang body songket hilang"
  );
  assert.match(engine, /variant === "songket-minang" \|\| variant === "kamboja-bali"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gerbang gonjong/kupu-kupu/oval, tier tetap premium.
  assert.match(
    templates,
    /threshold: "gonjong-gate", tempo: 0\.589, particle: "butterfly", panel: "oval"/
  );
  assert.match(templates, /"songket-minang": "premium"/);
});
