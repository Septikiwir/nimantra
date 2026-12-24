import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Beludru Burgundy versi baru "Tirai Beludru Terbelah, Menuju
 * Ballroom Taman Istana" (pola Sogan/Kamboja): 6 aset plate/elemen
 * dipakai berulang, stage gerbang tirai beludru khusus apply(t)
 * parallax 3 lapis + kupu-kupu, body khusus, tempo wekita unlock
 * 8,9/settle 9,5, kalender dari tanggal form admin, warna ballroom
 * cerah ceria tidak monokrom gelap, tanpa dress code. Catatan: aset
 * biner di-upload manual oleh user ke branch PR (connector tidak
 * bisa push biner) — test aset merah di CI sampai upload itu
 * dilakukan, sama seperti Kamboja Bali.
 */
test("Beludru Burgundy versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/beludru-burgundy/threshold-v2.webp",
    "public/templates/beludru-burgundy/landscape-v2.webp",
    "public/templates/beludru-burgundy/frame-v2.webp",
    "public/templates/beludru-burgundy/scroll-backdrop.webp",
    "public/templates/beludru-burgundy/elements/peony-corner-cut.webp",
    "public/templates/beludru-burgundy/elements/chandelier-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/BeludruScene.tsx");
  const sceneCss = read("components/templates/beludru.module.css");
  const body = read("components/templates/BeludruBody.tsx");
  const bodyCss = read("components/templates/beludruBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene css:
  // sudut peony foreground; body css: scroll-backdrop/sudut/
  // mahkota chandelier + landscape/frame dipakai ulang hero/
  // watermark/penutup).
  for (const ref of [
    "/templates/beludru-burgundy/threshold-v2.webp",
    "/templates/beludru-burgundy/landscape-v2.webp",
    "/templates/beludru-burgundy/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/beludru-burgundy/elements/peony-corner-cut.webp"),
    "foreground sudut peony hilang"
  );
  for (const ref of [
    "/templates/beludru-burgundy/scroll-backdrop.webp",
    "/templates/beludru-burgundy/elements/peony-corner-cut.webp",
    "/templates/beludru-burgundy/elements/chandelier-crown-cut.webp",
    "/templates/beludru-burgundy/landscape-v2.webp",
    "/templates/beludru-burgundy/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang tirai beludru clip-path
  // 50%, frame multiply, kupu-kupu sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion.
  assert.ok(scene.includes("BeludruStage"), "BeludruStage hilang");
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
  assert.ok(scene.includes("BallroomButterfly"), "kupu-kupu hilang");
  assert.ok(scene.includes("bWingL") && scene.includes("bWingR"), "sayap kupu-kupu harus terpisah");
  assert.ok(scene.includes("pathLength={100}"), "border panel pathLength hilang");
  assert.match(sceneCss, /\.gateHalfL\s*\{[^}]*clip-path: inset\(0 50% 0 0\)/);
  assert.match(sceneCss, /\.gateHalfR\s*\{[^}]*clip-path: inset\(0 0 0 50%\)/);
  assert.match(sceneCss, /\.frameLayer\s*\{[^}]*mix-blend-mode: multiply/);
  assert.match(sceneCss, /\.coverBgFrame\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(sceneCss.includes(':not([data-demo="true"]'), "preview statik-inert hilang");
  // AGENTS.md: tidak ada animation-fill-mode both (ancestor fixed),
  // setiap SVG <use> wajib width/height eksplisit.
  assert.doesNotMatch(sceneCss, /animation-fill-mode:\s*both/);
  assert.doesNotMatch(bodyCss, /animation-fill-mode:\s*both/);
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  // Warna cerah ceria sesuai tema ballroom, tidak monokrom gelap:
  // burgundy cerah, coral, emas, pink peony, teal aksen, krem hadir
  // di scene + body.
  for (const [name, src] of [
    ["beludru.module.css", sceneCss],
    ["beludruBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#b3123f/i, `${name}: burgundy cerah hilang`);
    assert.match(src, /#ff7a5c/i, `${name}: coral hilang`);
    assert.match(src, /#c99700/i, `${name}: emas hilang`);
    assert.match(src, /#f28bb4/i, `${name}: pink peony hilang`);
    assert.match(src, /#0f766e/i, `${name}: teal aksen hilang`);
    assert.match(src, /#fdf1e3/i, `${name}: krem hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen peony
  // cermin + rotasi, medali chandelier.
  assert.ok(body.includes("BeludruBody"), "BeludruBody hilang");
  assert.ok(body.includes("ChandelierMedallion"), "medali chandelier hilang");
  assert.ok(body.includes("PeonyCrest"), "crest peony hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionVelvetDark"), "band beludru burgundy hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkPalace\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "peony cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "peony rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["BeludruScene", scene],
    ["BeludruBody", body],
    ["beludru.module.css", sceneCss],
    ["beludruBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: stage map + cabang body khusus + tempo wekita
  // unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('"beludru-burgundy": BeludruStage'),
    "stage map beludru hilang"
  );
  assert.ok(
    engine.includes('variant === "beludru-burgundy" ? (\n        <BeludruBody'),
    "cabang body beludru hilang"
  );
  assert.match(engine, /variant === "beludru-burgundy" \|\|/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: tirai beludru/kupu-kupu/oval, tier tetap signature.
  assert.match(
    templates,
    /threshold: "tirai-beludru", tempo: 0\.589, particle: "butterfly", panel: "oval"/
  );
  assert.match(templates, /"beludru-burgundy": "signature"/);
});
