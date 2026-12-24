import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Pucuk Melayu versi baru "Gerbang Pucuk, Sungai Bersanding" (pola
 * Sogan/Priangan): 6 aset plate/elemen dipakai berulang, stage
 * gerbang pucuk rebung khusus apply(t) parallax 3 lapis + burung
 * pekaka, body khusus, tempo wekita unlock 8,9/settle 9,5, kalender
 * dari tanggal form admin, warna cerah tidak monokrom, tanpa dress
 * code. Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Priangan Teduh.
 */
test("Pucuk Melayu versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/pucuk-melayu/threshold-v2.webp",
    "public/templates/pucuk-melayu/landscape-v2.webp",
    "public/templates/pucuk-melayu/frame-v2.webp",
    "public/templates/pucuk-melayu/scroll-backdrop.webp",
    "public/templates/pucuk-melayu/elements/pucuk-corner-cut.webp",
    "public/templates/pucuk-melayu/elements/tanjak-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/PucukScene.tsx");
  const sceneCss = read("components/templates/pucuk.module.css");
  const body = read("components/templates/PucukBody.tsx");
  const bodyCss = read("components/templates/pucukBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame/corner;
  // body css: scroll-backdrop/corner/tanjak + landscape/frame ulang).
  for (const ref of [
    "/templates/pucuk-melayu/threshold-v2.webp",
    "/templates/pucuk-melayu/landscape-v2.webp",
    "/templates/pucuk-melayu/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/pucuk-melayu/elements/pucuk-corner-cut.webp"),
    "foreground sudut pucuk hilang"
  );
  for (const ref of [
    "/templates/pucuk-melayu/scroll-backdrop.webp",
    "/templates/pucuk-melayu/elements/pucuk-corner-cut.webp",
    "/templates/pucuk-melayu/elements/tanjak-crown-cut.webp",
    "/templates/pucuk-melayu/landscape-v2.webp",
    "/templates/pucuk-melayu/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang clip-path 50%, frame
  // multiply, pekaka sayap terpisah, panel frosted pathLength.
  assert.ok(scene.includes("PucukStage"), "PucukStage hilang");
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
  assert.ok(scene.includes("RiverKingfisher"), "burung pekaka hilang");
  assert.ok(scene.includes("pWingL") && scene.includes("pWingR"), "sayap pekaka harus terpisah");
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

  // Warna cerah ceria sesuai tema Melayu, tidak monokrom: teal
  // sungai, emas, coral, hijau limau, biru langit di scene + body.
  for (const [name, src] of [
    ["pucuk.module.css", sceneCss],
    ["pucukBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#0e6b6e/i, `${name}: teal sungai hilang`);
    assert.match(src, /#f2b705|#d99a16/i, `${name}: emas hilang`);
    assert.match(src, /#ff6b57/i, `${name}: coral hilang`);
    assert.match(src, /#7ac74f/i, `${name}: hijau limau hilang`);
    assert.match(src, /#3d9bd6/i, `${name}: biru langit hilang`);
  }

  // Body: kontrak PrianganBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen sudut
  // pucuk/tanjak cermin + rotasi.
  assert.ok(body.includes("PucukBody"), "PucukBody hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionTealDark"), "band teal sungai hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkSungai\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "sudut pucuk cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "sudut pucuk rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["PucukScene", scene],
    ["PucukBody", body],
    ["pucuk.module.css", sceneCss],
    ["pucukBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: body khusus + tempo wekita unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('variant === "pucuk-melayu" ? (\n        <PucukBody'),
    "cabang body pucuk hilang"
  );
  assert.match(engine, /variant === "pucuk-melayu" \|\|/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gerbang pucuk/burung/oval, tier tetap premium.
  assert.match(
    templates,
    /threshold: "pucuk-tumbuh", tempo: 0\.589, particle: "bird", panel: "oval"/
  );
  assert.match(templates, /"pucuk-melayu": "premium"/);
});
