import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Priangan Teduh versi baru "Dua Anyaman, Satu Saung" (pola
 * Sogan/Angin/Editorial): 6 aset plate/elemen dipakai berulang,
 * stage gerbang anyaman khusus apply(t) parallax 3 lapis + capung,
 * body khusus, tempo wekita unlock 8,9/settle 9,5, kalender dari
 * tanggal form admin, warna cerah tidak monokrom, tanpa dress code.
 * Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Editorial Gading.
 */
test("Priangan Teduh versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/priangan-teduh/threshold-v2.webp",
    "public/templates/priangan-teduh/landscape-v2.webp",
    "public/templates/priangan-teduh/frame-v2.webp",
    "public/templates/priangan-teduh/scroll-backdrop.webp",
    "public/templates/priangan-teduh/elements/bamboo-corner-cut.webp",
    "public/templates/priangan-teduh/elements/angklung-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/PrianganScene.tsx");
  const sceneCss = read("components/templates/priangan.module.css");
  const body = read("components/templates/PrianganBody.tsx");
  const bodyCss = read("components/templates/prianganBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame/bamboo;
  // body css: scroll-backdrop/bamboo/angklung + landscape/frame ulang).
  for (const ref of [
    "/templates/priangan-teduh/threshold-v2.webp",
    "/templates/priangan-teduh/landscape-v2.webp",
    "/templates/priangan-teduh/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/priangan-teduh/elements/bamboo-corner-cut.webp"),
    "foreground sudut bambu hilang"
  );
  for (const ref of [
    "/templates/priangan-teduh/scroll-backdrop.webp",
    "/templates/priangan-teduh/elements/bamboo-corner-cut.webp",
    "/templates/priangan-teduh/elements/angklung-crown-cut.webp",
    "/templates/priangan-teduh/landscape-v2.webp",
    "/templates/priangan-teduh/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang clip-path 50%, frame
  // multiply, capung sayap terpisah, panel frosted pathLength.
  assert.ok(scene.includes("PrianganStage"), "PrianganStage hilang");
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
  assert.ok(scene.includes("TeaDragonfly"), "capung hilang");
  assert.ok(scene.includes("dWingL") && scene.includes("dWingR"), "sayap capung harus terpisah");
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

  // Warna cerah ceria sesuai tema, tidak monokrom: daun, kunyit,
  // coral kembang sepatu, biru langit hadir di scene + body.
  for (const [name, src] of [
    ["priangan.module.css", sceneCss],
    ["prianganBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#43a35e|#256b45/i, `${name}: hijau daun hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: kuning kunyit hilang`);
    assert.match(src, /#ff6b57|#e94f3d/i, `${name}: coral kembang sepatu hilang`);
    assert.match(src, /#4aa8d8|#2f7fb8/i, `${name}: biru langit hilang`);
  }

  // Body: kontrak EditorialBody/AnginBody, kalender dari form admin,
  // backdrop scroll sticky, watermark landscape multiply, ornamen
  // bamboo/angklung cermin + rotasi.
  assert.ok(body.includes("PrianganBody"), "PrianganBody hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionLeafDark"), "band hijau daun hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkSaung\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "bamboo cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "bamboo rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["PrianganScene", scene],
    ["PrianganBody", body],
    ["priangan.module.css", sceneCss],
    ["prianganBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: body khusus + tempo wekita unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('variant === "priangan-teduh" ? (\n        <PrianganBody'),
    "cabang body priangan hilang"
  );
  assert.match(engine, /variant === "sogan-keraton" \|\| variant === "priangan-teduh"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gerbang bambu/capung/oval, tier tetap standard.
  assert.match(
    templates,
    /threshold: "bamboo-gate", tempo: 0\.589, particle: "dragonfly", panel: "oval"/
  );
  assert.match(templates, /"priangan-teduh": "standard"/);
});
