import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Editorial Gading versi baru (pola Sogan/Angin): 6 aset plate/elemen
 * dipakai berulang, stage gatefold khusus apply(t), body khusus,
 * tempo wekita unlock 8,9/settle 9,5, kalender dari tanggal form
 * admin, dan tanpa dress code (tidak ada form dress code di admin).
 */
test("Editorial Gading versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/editorial-gading/threshold-v2.webp",
    "public/templates/editorial-gading/landscape-v2.webp",
    "public/templates/editorial-gading/frame-v2.webp",
    "public/templates/editorial-gading/scroll-backdrop.webp",
    "public/templates/editorial-gading/elements/floral-corner-cut.webp",
    "public/templates/editorial-gading/elements/masthead-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/EditorialScene.tsx");
  const sceneCss = read("components/templates/editorial.module.css");
  const body = read("components/templates/EditorialBody.tsx");
  const bodyCss = read("components/templates/editorialBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; body css:
  // scroll-backdrop/floral/masthead + landscape/frame dipakai ulang).
  for (const ref of [
    "/templates/editorial-gading/threshold-v2.webp",
    "/templates/editorial-gading/landscape-v2.webp",
    "/templates/editorial-gading/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  for (const ref of [
    "/templates/editorial-gading/scroll-backdrop.webp",
    "/templates/editorial-gading/elements/floral-corner-cut.webp",
    "/templates/editorial-gading/elements/masthead-crown-cut.webp",
    "/templates/editorial-gading/landscape-v2.webp",
    "/templates/editorial-gading/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF, gatefold clip-path 50%, frame multiply,
  // kupu-kupu kertas sayap terpisah, panel oval pathLength.
  assert.ok(scene.includes("EditorialStage"), "EditorialStage hilang");
  assert.ok(scene.includes("requestAnimationFrame"), "apply(t) rAF hilang");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  // Cover: teks berkumpul di tengah seperti Sogan (aturan user
  // 2026-12-24) — monogram, "The Wedding Of", nama, tamu, tombol;
  // tanpa tanggal/kota/kartu tamu di cover, tanpa blok menempel bawah.
  assert.ok(
    engine.includes('<EditorialStage\n            phase={taStagePhase}\n            eyebrow="The Wedding Of"'),
    'eyebrow cover Editorial wajib "The Wedding Of" seperti Sogan'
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
  assert.ok(scene.includes("PaperButterfly"), "kupu-kupu kertas hilang");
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

  // Body: kontrak AnginBody/SoganBody, kalender dari form admin.
  assert.ok(body.includes("EditorialBody"), "EditorialBody hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionSepiaDark"), "band gelap sepia hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkAtelier\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "floral cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "floral rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["EditorialScene", scene],
    ["EditorialBody", body],
    ["editorial.module.css", sceneCss],
    ["editorialBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: body khusus + tempo wekita, Monogram tetap long.
  assert.ok(engine.includes('variant === "editorial-gading" ? (\n        <EditorialBody'), "cabang body editorial hilang");
  assert.ok(!engine.includes("longProto"), "tempo lama Monogram harus pensiun");
  assert.match(engine, /variant === "angin-samudra" \|\| variant === "editorial-gading"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gatefold/butterfly/oval, tier tetap premium.
  assert.match(templates, /threshold: "gatefold", tempo: 0\.589, particle: "butterfly", panel: "oval"/);
  assert.match(templates, /"editorial-gading": "premium"/);
});
