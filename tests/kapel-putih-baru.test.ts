import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Kapel Putih versi baru "Melewati Gerbang Kapel, Menuju Taman Mawar"
 * (pola Sogan/Kamboja): 6 aset plate/elemen dipakai berulang, stage
 * gerbang kapel dua menara lonceng khusus apply(t) parallax 3 lapis
 * + merpati putih, body khusus, tempo wekita unlock 8,9/settle 9,5,
 * kalender dari tanggal form admin, warna kapel cerah tidak
 * monokrom, tanpa dress code. Catatan: aset biner di-upload manual
 * oleh user ke branch PR (connector tidak bisa push biner) dan
 * wiring KapelBody + tempo kapel di InvitationEngine menyusul di
 * patch engine — test aset/wiring merah sampai keduanya dilakukan,
 * sama seperti Kamboja Bali.
 */
test("Kapel Putih versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/kapel-putih/threshold-v2.webp",
    "public/templates/kapel-putih/landscape-v2.webp",
    "public/templates/kapel-putih/frame-v2.webp",
    "public/templates/kapel-putih/scroll-backdrop.webp",
    "public/templates/kapel-putih/elements/rose-corner-cut.webp",
    "public/templates/kapel-putih/elements/bell-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/KapelScene.tsx");
  const sceneCss = read("components/templates/kapel.module.css");
  const body = read("components/templates/KapelBody.tsx");
  const bodyCss = read("components/templates/kapelBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene css:
  // sudut mawar foreground; body css: scroll-backdrop/sudut/
  // mahkota lonceng + landscape/frame dipakai ulang hero/watermark/
  // penutup).
  for (const ref of [
    "/templates/kapel-putih/threshold-v2.webp",
    "/templates/kapel-putih/landscape-v2.webp",
    "/templates/kapel-putih/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/kapel-putih/elements/rose-corner-cut.webp"),
    "foreground sudut mawar hilang"
  );
  for (const ref of [
    "/templates/kapel-putih/scroll-backdrop.webp",
    "/templates/kapel-putih/elements/rose-corner-cut.webp",
    "/templates/kapel-putih/elements/bell-crown-cut.webp",
    "/templates/kapel-putih/landscape-v2.webp",
    "/templates/kapel-putih/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang kapel clip-path 50%,
  // frame multiply, merpati sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion.
  assert.ok(scene.includes("KapelStage"), "KapelStage hilang");
  assert.ok(scene.includes("requestAnimationFrame"), "apply(t) rAF hilang");
  assert.ok(scene.includes("const TOTAL = 9.5"), "tempo TOTAL 9,5 hilang");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  assert.ok(scene.includes("prefers-reduced-motion"), "reduced-motion hilang");
  assert.ok(scene.includes("onSkip"), "skip hilang");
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
  assert.ok(scene.includes("KapelDove"), "merpati hilang");
  assert.ok(
    scene.includes("doveWingFar") && scene.includes("doveWingNear"),
    "sayap merpati harus terpisah"
  );
  assert.ok(scene.includes("pathLength={100}"), "border panel pathLength hilang");
  assert.match(sceneCss, /\.gateHalfL\s*\{[^}]*clip-path: inset\(0 50% 0 0\)/);
  assert.match(sceneCss, /\.gateHalfR\s*\{[^}]*clip-path: inset\(0 0 0 50%\)/);
  assert.match(sceneCss, /\.frameLayer\s*\{[^}]*mix-blend-mode: multiply/);
  assert.match(sceneCss, /\.coverBgFrame\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(sceneCss.includes(':not([data-demo="true"]'), "preview statik-inert hilang");
  // AGENTS.md: animation-fill-mode both pada ancestor fixed dilarang;
  // setiap SVG <use> wajib width/height eksplisit.
  for (const [name, src] of [
    ["kapel.module.css", sceneCss],
    ["kapelBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(
      src,
      /animation-fill-mode:\s*both/,
      `${name}: animation-fill-mode both dilarang`
    );
  }
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }
  for (const use of body.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  // Warna cerah ceria sesuai tema kapel, tidak monokrom: biru
  // langit, coral mawar, hijau sage segar, emas lembut, krem hadir
  // di scene + body.
  for (const [name, src] of [
    ["kapel.module.css", sceneCss],
    ["kapelBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#4aa8d8/i, `${name}: biru langit hilang`);
    assert.match(src, /#ff7f66/i, `${name}: coral mawar hilang`);
    assert.match(src, /#7fb069/i, `${name}: hijau sage segar hilang`);
    assert.match(src, /#d9a441/i, `${name}: emas lembut hilang`);
    assert.match(src, /#fff7e8/i, `${name}: krem hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen mawar
  // cermin + rotasi, medali jendela mawar.
  assert.ok(body.includes("KapelBody"), "KapelBody hilang");
  assert.ok(body.includes("RoseWindowMedallion"), "medali jendela mawar hilang");
  assert.ok(body.includes("RoseCrest"), "crest mawar hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionSlateDark"), "band slate gelap hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkKapel\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "mawar cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "mawar rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["KapelScene", scene],
    ["KapelBody", body],
    ["kapel.module.css", sceneCss],
    ["kapelBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: stage map + cabang body khusus + tempo wekita
  // unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('"kapel-putih": KapelStage'),
    "stage map kapel hilang"
  );
  assert.ok(
    engine.includes('import { KapelBody } from "./KapelBody";'),
    "import KapelBody hilang"
  );
  assert.ok(
    engine.includes('variant === "kapel-putih" ? (\n        <KapelBody'),
    "cabang body kapel hilang"
  );
  assert.match(
    engine,
    /const wekitaProto =[^;]*variant === "kapel-putih"/,
    "kapel-putih belum masuk tempo wekita 8,9/9,5"
  );
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: lorong-kapel/merpati (bird)/oval, tier tetap premium.
  assert.match(
    templates,
    /threshold: "lorong-kapel", tempo: 0\.589, particle: "bird", panel: "oval"/
  );
  assert.match(templates, /"kapel-putih": "premium"/);
});
