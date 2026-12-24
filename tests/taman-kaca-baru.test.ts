import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Taman Kaca versi baru "Pintu Rumah Kaca Terbelah, Menuju Air
 * Mancur" (pola Sogan/Kamboja): 6 aset plate/elemen dipakai
 * berulang, stage pintu rumah kaca khusus apply(t) parallax 3
 * lapis + kupu-kupu, body khusus, tempo wekita unlock 8,9/settle
 * 9,5, kalender dari tanggal form admin, warna rumah kaca cerah
 * tidak monokrom, tanpa dress code. Rumah kaca/glasshouse tropis
 * — bukan kebun herba (Taman Sage). Catatan integrasi: aset biner
 * di-upload manual oleh user ke branch PR (connector tidak bisa
 * push biner) dan wiring engine (cabang TamanKacaBody + taman-kaca
 * masuk daftar wekitaProto) + tempo metadata 0,589 menyusul di
 * integrasi batch — assertion terkait merah sampai langkah itu
 * dilakukan, sama seperti Taman Sage. Test lama
 * tests/taman-revamp.test.ts yang mengassert VintageStage Taman
 * Kaca + tempo glass-door 5,6 detik juga wajib diubah integrator.
 */
test("Taman Kaca versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/taman-kaca/threshold-v2.webp",
    "public/templates/taman-kaca/landscape-v2.webp",
    "public/templates/taman-kaca/frame-v2.webp",
    "public/templates/taman-kaca/scroll-backdrop.webp",
    "public/templates/taman-kaca/elements/orchid-corner-cut.webp",
    "public/templates/taman-kaca/elements/glass-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/TamanKacaScene.tsx");
  const sceneCss = read("components/templates/tamanKaca.module.css");
  const body = read("components/templates/TamanKacaBody.tsx");
  const bodyCss = read("components/templates/tamanKacaBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene
  // css: sudut anggrek foreground; body css: scroll-backdrop/
  // sudut/mahkota kaca + landscape/frame dipakai ulang hero/
  // watermark/penutup).
  for (const ref of [
    "/templates/taman-kaca/threshold-v2.webp",
    "/templates/taman-kaca/landscape-v2.webp",
    "/templates/taman-kaca/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/taman-kaca/elements/orchid-corner-cut.webp"),
    "foreground sudut anggrek hilang"
  );
  for (const ref of [
    "/templates/taman-kaca/scroll-backdrop.webp",
    "/templates/taman-kaca/elements/orchid-corner-cut.webp",
    "/templates/taman-kaca/elements/glass-crown-cut.webp",
    "/templates/taman-kaca/landscape-v2.webp",
    "/templates/taman-kaca/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, pintu rumah kaca clip-path
  // 50%, frame multiply, kupu-kupu sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion. Export yang dipakai engine
  // tetap TamanKacaStage dari TamanKacaScene.tsx; VintageStage
  // lama tidak boleh kembali.
  assert.ok(scene.includes("export function TamanKacaStage"), "TamanKacaStage hilang");
  assert.ok(
    engine.includes('import { TamanKacaStage } from "./TamanKacaScene"'),
    "import TamanKacaStage engine hilang"
  );
  assert.ok(!scene.includes("VintageStage"), "VintageStage lama tidak boleh kembali");
  assert.ok(scene.includes("requestAnimationFrame"), "apply(t) rAF hilang");
  assert.ok(scene.includes("const TOTAL = 9.5"), "tempo TOTAL 9,5 hilang");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  assert.ok(scene.includes("prefers-reduced-motion"), "reduced-motion hilang");
  assert.ok(scene.includes("onSkip"), "skip hilang");
  // Cover: teks berkumpul di tengah seperti Sogan (aturan user
  // 2026-12-24) — monogram, "The Wedding Of", nama, tamu, tombol;
  // tanpa tanggal/kota/kartu tamu di cover, tanpa blok menempel
  // bawah.
  assert.ok(scene.includes("props.eyebrow"), "eyebrow cover hilang");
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
  assert.ok(scene.includes("GlasshouseButterfly"), "kupu-kupu hilang");
  assert.ok(scene.includes("bWingL") && scene.includes("bWingR"), "sayap kupu-kupu harus terpisah");
  assert.ok(scene.includes("pathLength={100}"), "border panel pathLength hilang");
  assert.match(sceneCss, /\.gateHalfL\s*\{[^}]*clip-path: inset\(0 50% 0 0\)/);
  assert.match(sceneCss, /\.gateHalfR\s*\{[^}]*clip-path: inset\(0 0 0 50%\)/);
  assert.match(sceneCss, /\.frameLayer\s*\{[^}]*mix-blend-mode: multiply/);
  assert.match(sceneCss, /\.coverBgFrame\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(sceneCss.includes(':not([data-demo="true"]'), "preview statik-inert hilang");
  // Catatan AGENTS.md Taman Kaca lama: ornamen SVG <use> tak
  // berukuran dan panel gantung bertali — keduanya tidak boleh
  // kembali.
  assert.ok(!scene.includes("<symbol"), "simbol ornamen <symbol> tidak boleh kembali");
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }
  assert.doesNotMatch(scene, /\brope\b|\btali\b/i, "panel gantung bertali tidak boleh kembali");

  // Warna cerah ceria sesuai tema rumah kaca, tidak monokrom:
  // hijau tropis segar, turquoise kaca, coral, kuning mentega,
  // pink anggrek, krem hadir di scene + body.
  for (const [name, src] of [
    ["tamanKaca.module.css", sceneCss],
    ["tamanKacaBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#35a852|#1e7a46/i, `${name}: hijau tropis segar hilang`);
    assert.match(src, /#12a5a0|#0b7a78/i, `${name}: turquoise kaca hilang`);
    assert.match(src, /#ff7a5c|#ff6b57/i, `${name}: coral hilang`);
    assert.match(src, /#f2c94c|#f7d774/i, `${name}: kuning mentega hilang`);
    assert.match(src, /#f49ac1|#d95f92/i, `${name}: pink anggrek hilang`);
    assert.match(src, /#fdf6e0|#fffaf0/i, `${name}: krem hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen anggrek
  // cermin + rotasi, medali kubah kaca.
  assert.ok(body.includes("export function TamanKacaBody"), "TamanKacaBody hilang");
  assert.ok(body.includes("KacaMedallion"), "medali kubah kaca hilang");
  assert.ok(body.includes("OrchidCrest"), "crest anggrek hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionLeafDark"), "band hijau tropis hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkGlasshouse\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "anggrek cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "anggrek rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["TamanKacaScene", scene],
    ["TamanKacaBody", body],
    ["tamanKaca.module.css", sceneCss],
    ["tamanKacaBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine (integrasi batch): cabang body khusus +
  // taman-kaca masuk daftar wekitaProto (unlock 8,9/settle 9,5).
  assert.ok(
    engine.includes('import { TamanKacaBody } from "./TamanKacaBody"'),
    "import TamanKacaBody engine hilang"
  );
  assert.ok(
    engine.includes('variant === "taman-kaca" ? (\n        <TamanKacaBody'),
    "cabang body taman-kaca hilang"
  );
  const wekitaList = engine.slice(
    engine.indexOf("const wekitaProto ="),
    engine.indexOf("wekitaProto ? 8900")
  );
  assert.ok(
    wekitaList.includes('variant === "taman-kaca"'),
    "taman-kaca belum masuk daftar wekitaProto"
  );
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: pintu kaca/kupu-kupu/oval, tier tetap signature.
  assert.match(
    templates,
    /threshold: "glass-door", tempo: 0\.589, particle: "butterfly", panel: "oval"/
  );
  assert.match(templates, /"taman-kaca": "signature"/);
});
