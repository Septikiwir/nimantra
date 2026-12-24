import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Surat Sepia versi baru "Melewati Gerbang Amplop, Menuju Taman
 * Surat" (pola Sogan/Kamboja): 6 aset plate/elemen dipakai berulang,
 * stage gerbang amplop kantor pos khusus apply(t) parallax 3 lapis
 * + merpati pos membawa surat, body khusus, tempo wekita unlock
 * 8,9/settle 9,5, kalender dari tanggal form admin, warna cerah
 * ceria coral/teal/mustard/biru langit/pink/krem tidak monokrom
 * sepia, tanpa dress code. Catatan: aset biner di-upload manual
 * oleh user ke branch PR (connector tidak bisa push biner) — test
 * aset merah di CI sampai upload itu dilakukan, sama seperti
 * Kamboja Bali.
 */
test("Surat Sepia versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/surat-sepia/threshold-v2.webp",
    "public/templates/surat-sepia/landscape-v2.webp",
    "public/templates/surat-sepia/frame-v2.webp",
    "public/templates/surat-sepia/scroll-backdrop.webp",
    "public/templates/surat-sepia/elements/mawar-surat-corner-cut.webp",
    "public/templates/surat-sepia/elements/mawar-surat-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/SuratScene.tsx");
  const sceneCss = read("components/templates/surat.module.css");
  const body = read("components/templates/SuratBody.tsx");
  const bodyCss = read("components/templates/suratBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene css:
  // sudut mawar foreground; body css: scroll-backdrop/sudut/
  // mahkota mawar + landscape/frame dipakai ulang hero/watermark/
  // penutup).
  for (const ref of [
    "/templates/surat-sepia/threshold-v2.webp",
    "/templates/surat-sepia/landscape-v2.webp",
    "/templates/surat-sepia/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/surat-sepia/elements/mawar-surat-corner-cut.webp"),
    "foreground sudut mawar hilang"
  );
  for (const ref of [
    "/templates/surat-sepia/scroll-backdrop.webp",
    "/templates/surat-sepia/elements/mawar-surat-corner-cut.webp",
    "/templates/surat-sepia/elements/mawar-surat-crown-cut.webp",
    "/templates/surat-sepia/landscape-v2.webp",
    "/templates/surat-sepia/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang amplop clip-path 50%,
  // frame multiply, merpati pos sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion.
  assert.ok(scene.includes("SuratStage"), "SuratStage hilang");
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
  assert.ok(scene.includes("PosDove"), "merpati pos hilang");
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
  assert.doesNotMatch(sceneCss, /animation-fill-mode:\s*both/);
  assert.doesNotMatch(bodyCss, /animation-fill-mode:\s*both/);
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  // Warna cerah ceria sesuai tema surat vintage, tidak monokrom
  // sepia: coral, teal, mustard/kunyit, biru langit, pink lembut
  // hadir di scene + body.
  for (const [name, src] of [
    ["surat.module.css", sceneCss],
    ["suratBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#ff6b57/i, `${name}: coral hilang`);
    assert.match(src, /#0e9594/i, `${name}: teal hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: mustard/kunyit hilang`);
    assert.match(src, /#4aa8d8|#2f7fb8/i, `${name}: biru langit hilang`);
    assert.match(src, /#f7a8b8/i, `${name}: pink lembut hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen mawar
  // cermin + rotasi, medali segel lilin.
  assert.ok(body.includes("SuratBody"), "SuratBody hilang");
  assert.ok(body.includes("SealMedallion"), "medali segel lilin hilang");
  assert.ok(body.includes("RoseCrest"), "crest mawar hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionTealDark"), "band teal hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkGarden\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "mawar cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "mawar rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["SuratScene", scene],
    ["SuratBody", body],
    ["surat.module.css", sceneCss],
    ["suratBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: stage map + cabang body khusus + tempo wekita
  // unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('"surat-sepia": SuratStage'),
    "stage map surat hilang"
  );
  assert.ok(
    engine.includes('variant === "surat-sepia" ? (\n        <SuratBody'),
    "cabang body surat hilang"
  );
  assert.match(engine, /variant === "surat-sepia" \|\|/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gerbang amplop/merpati/oval, tier tetap premium.
  assert.match(
    templates,
    /threshold: "gerbang-amplop", tempo: 0\.589, particle: "bird", panel: "oval"/
  );
  assert.match(templates, /"surat-sepia": "premium"/);
});
