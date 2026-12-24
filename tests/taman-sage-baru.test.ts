import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Taman Sage versi baru "Gerbang Sage Terbelah, Menuju Gazebo" (pola
 * Sogan/Kamboja): 6 aset plate/elemen dipakai berulang, stage gerbang
 * taman sage khusus apply(t) parallax 3 lapis + kupu-kupu, body
 * khusus, tempo wekita unlock 8,9/settle 9,5, kalender dari tanggal
 * form admin, warna kebun herba cerah tidak monokrom, tanpa dress
 * code. Kebun herba sage + bunga liar — bukan rumah kaca (Taman
 * Kaca). Catatan integrasi: aset biner di-upload manual oleh user ke
 * branch PR (connector tidak bisa push biner) dan wiring engine
 * (cabang TamanSageBody + tempo wekita menggantikan sageProto 6,4
 * detik) + metadata lib/templates menyusul di integrasi batch —
 * assertion terkait merah sampai langkah itu dilakukan, sama seperti
 * Kamboja Bali.
 */
test("Taman Sage versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/taman-sage/threshold-v2.webp",
    "public/templates/taman-sage/landscape-v2.webp",
    "public/templates/taman-sage/frame-v2.webp",
    "public/templates/taman-sage/scroll-backdrop.webp",
    "public/templates/taman-sage/elements/sage-corner-cut.webp",
    "public/templates/taman-sage/elements/sage-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/SageScene.tsx");
  const sceneCss = read("components/templates/sage.module.css");
  const body = read("components/templates/TamanSageBody.tsx");
  const bodyCss = read("components/templates/tamanSageBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene css:
  // sudut sage foreground; body css: scroll-backdrop/sudut/mahkota
  // bunga liar + landscape/frame dipakai ulang hero/watermark/
  // penutup).
  for (const ref of [
    "/templates/taman-sage/threshold-v2.webp",
    "/templates/taman-sage/landscape-v2.webp",
    "/templates/taman-sage/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/taman-sage/elements/sage-corner-cut.webp"),
    "foreground sudut sage hilang"
  );
  for (const ref of [
    "/templates/taman-sage/scroll-backdrop.webp",
    "/templates/taman-sage/elements/sage-corner-cut.webp",
    "/templates/taman-sage/elements/sage-crown-cut.webp",
    "/templates/taman-sage/landscape-v2.webp",
    "/templates/taman-sage/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang sage clip-path 50%, frame
  // multiply, kupu-kupu sayap terpisah, panel frosted pathLength,
  // skip + reduced-motion. Export yang dipakai engine tetap
  // SageStage dari SageScene.tsx.
  assert.ok(scene.includes("export function SageStage"), "SageStage hilang");
  assert.ok(engine.includes('import { SageStage } from "./SageScene"'), "import SageStage engine hilang");
  assert.ok(scene.includes("requestAnimationFrame"), "apply(t) rAF hilang");
  assert.ok(scene.includes("const TOTAL = 9.5"), "tempo TOTAL 9,5 hilang");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  assert.ok(scene.includes("prefers-reduced-motion"), "reduced-motion hilang");
  assert.ok(scene.includes("onSkip"), "skip hilang");
  // Cover: teks berkumpul di tengah seperti Sogan (aturan user
  // 2026-12-24) — monogram, "The Wedding Of", nama, tamu, tombol;
  // tanpa tanggal/kota/kartu tamu di cover, tanpa blok menempel bawah.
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
  assert.ok(scene.includes("SageButterfly"), "kupu-kupu hilang");
  assert.ok(scene.includes("bWingL") && scene.includes("bWingR"), "sayap kupu-kupu harus terpisah");
  assert.ok(scene.includes("pathLength={100}"), "border panel pathLength hilang");
  assert.match(sceneCss, /\.gateHalfL\s*\{[^}]*clip-path: inset\(0 50% 0 0\)/);
  assert.match(sceneCss, /\.gateHalfR\s*\{[^}]*clip-path: inset\(0 0 0 50%\)/);
  assert.match(sceneCss, /\.frameLayer\s*\{[^}]*mix-blend-mode: multiply/);
  assert.match(sceneCss, /\.coverBgFrame\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(sceneCss.includes(':not([data-demo="true"]'), "preview statik-inert hilang");
  // Catatan AGENTS.md Taman Sage lama: ornamen SVG <use> tak berukuran
  // dan tali panel gantung — keduanya tidak boleh kembali.
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }
  assert.doesNotMatch(scene, /\brope\b|\btali\b/i, "panel gantung bertali tidak boleh kembali");

  // Warna cerah ceria sesuai tema kebun herba, tidak monokrom: hijau
  // sage segar, coral, kuning mentega, biru langit, lilac, emas
  // hadir di scene + body.
  for (const [name, src] of [
    ["sage.module.css", sceneCss],
    ["tamanSageBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#5da271|#4c9464/i, `${name}: hijau sage segar hilang`);
    assert.match(src, /#ff7a5c|#ff6b57/i, `${name}: coral hilang`);
    assert.match(src, /#f2c94c|#f7d774/i, `${name}: kuning mentega hilang`);
    assert.match(src, /#4aa8d8|#2f7fb8/i, `${name}: biru langit hilang`);
    assert.match(src, /#9b7ed9|#c9b8ec/i, `${name}: lilac hilang`);
    assert.match(src, /#c99700|#e0a81c/i, `${name}: emas hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen sage cermin
  // + rotasi, medali gazebo.
  assert.ok(body.includes("export function TamanSageBody"), "TamanSageBody hilang");
  assert.ok(body.includes("SageMedallion"), "medali gazebo sage hilang");
  assert.ok(body.includes("SageCrest"), "crest sage hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionLeafDark"), "band hijau sage hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkGazebo\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "sage cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "sage rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["SageScene", scene],
    ["TamanSageBody", body],
    ["sage.module.css", sceneCss],
    ["tamanSageBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine (integrasi batch): cabang body khusus + tempo
  // wekita unlock 8,9/settle 9,5 menggantikan sageProto lama.
  assert.ok(
    engine.includes('import { TamanSageBody } from "./TamanSageBody"'),
    "import TamanSageBody engine hilang"
  );
  assert.ok(
    engine.includes('variant === "taman-sage" ? (\n        <TamanSageBody'),
    "cabang body taman-sage hilang"
  );
  assert.ok(!engine.includes("sageProto"), "sageProto 6,4 detik lama harus diganti tempo wekita");
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: gerbang sage/kupu-kupu/oval, tier tetap signature.
  assert.match(
    templates,
    /threshold: "gerbang-sage", tempo: 0\.589, particle: "butterfly", panel: "oval"/
  );
  assert.match(templates, /"taman-sage": "signature"/);
});
