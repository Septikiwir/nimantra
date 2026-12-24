import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Hong Emas versi baru "Gerbang Hong, Taman Paviliun" (pola
 * Sogan/Priangan): 6 aset plate/elemen dipakai berulang, stage
 * gerbang paifang bermedali hong khusus apply(t) parallax 3 lapis
 * + burung hong SVG, body khusus, tempo wekita unlock 8,9/settle
 * 9,5, kalender dari tanggal form admin, warna Tionghoa-Indonesia
 * cerah tidak monokrom, tanpa ketentuan busana tamu.
 * Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Priangan Teduh.
 */
test("Hong Emas versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/hong-emas/threshold-v2.webp",
    "public/templates/hong-emas/landscape-v2.webp",
    "public/templates/hong-emas/frame-v2.webp",
    "public/templates/hong-emas/scroll-backdrop.webp",
    "public/templates/hong-emas/elements/peony-corner-cut.webp",
    "public/templates/hong-emas/elements/lantern-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/HongScene.tsx");
  const sceneCss = read("components/templates/hong.module.css");
  const body = read("components/templates/HongBody.tsx");
  const bodyCss = read("components/templates/hongBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame/peony;
  // body css: scroll-backdrop/peony/lantern + landscape/frame ulang).
  for (const ref of [
    "/templates/hong-emas/threshold-v2.webp",
    "/templates/hong-emas/landscape-v2.webp",
    "/templates/hong-emas/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/hong-emas/elements/peony-corner-cut.webp"),
    "foreground sudut peony hilang"
  );
  for (const ref of [
    "/templates/hong-emas/scroll-backdrop.webp",
    "/templates/hong-emas/elements/peony-corner-cut.webp",
    "/templates/hong-emas/elements/lantern-crown-cut.webp",
    "/templates/hong-emas/landscape-v2.webp",
    "/templates/hong-emas/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang clip-path 50%, frame
  // multiply, hong sayap terpisah, panel frosted pathLength.
  assert.ok(scene.includes("HongStage"), "HongStage hilang");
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
  assert.ok(scene.includes("GoldenHong"), "burung hong hilang");
  assert.ok(
    scene.includes("hWingBack") && scene.includes("hWingFront"),
    "sayap hong harus terpisah"
  );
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

  // Warna cerah ceria Tionghoa-Indonesia, tidak monokrom:
  // vermilion, emas, jade, turquoise, pink peony hadir di
  // scene + body.
  for (const [name, src] of [
    ["hong.module.css", sceneCss],
    ["hongBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#d92b20|#9c1f1a/i, `${name}: vermilion hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: emas hilang`);
    assert.match(src, /#1d9e75|#0f6b4f/i, `${name}: jade hilang`);
    assert.match(src, /#22b8cf|#0e7c86/i, `${name}: turquoise hilang`);
  }
  assert.match(scene, /#ff8fab/i, "pink peony hilang di hong SVG");

  // Body: kontrak PrianganBody, kalender dari form admin,
  // backdrop scroll sticky, watermark landscape multiply, ornamen
  // peony/lampion cermin + rotasi.
  assert.ok(body.includes("HongBody"), "HongBody hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionVermilionDark"), "band vermilion hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkPaviliun\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "peony cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "peony rotasi hilang");

  // Ketentuan busana tamu dihapus total dari template ini
  // (aturan user 2026-12-24).
  for (const [name, src] of [
    ["HongScene", scene],
    ["HongBody", body],
    ["hong.module.css", sceneCss],
    ["hongBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: body khusus + tempo wekita unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('variant === "hong-emas" ? (\n        <HongBody'),
    "cabang body hong hilang"
  );
  assert.match(engine, /variant === "hong-emas"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gerbang hong/burung/oval, tier tetap premium.
  assert.match(
    templates,
    /threshold: "hong-lepas", tempo: 0\.589, particle: "bird", panel: "oval"/
  );
  assert.match(templates, /"hong-emas": "premium"/);
});
