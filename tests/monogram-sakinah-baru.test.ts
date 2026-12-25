import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Monogram Sakinah versi baru "Dua Rantai, Satu Medali Pusaka"
 * (pola plate Sogan/Priangan): 6 aset plate/elemen dipakai berulang,
 * stage pintu lengkung bermedali khusus apply(t) parallax 3 lapis +
 * kupu-kupu krem, body khusus, tempo wekita unlock 8,9/settle 9,5
 * (tempo lama 17 detik pensiun), kalender dari tanggal form admin,
 * identitas hijau-krem-emas cerah ceria tidak monokrom, syar'i tanpa
 * foto wajah/galeri, tanpa dress code, tier tetap standard.
 * Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Priangan Teduh.
 */
test("Monogram Sakinah versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/monogram-sakinah/threshold-v2.webp",
    "public/templates/monogram-sakinah/landscape-v2.webp",
    "public/templates/monogram-sakinah/frame-v2.webp",
    "public/templates/monogram-sakinah/scroll-backdrop.webp",
    "public/templates/monogram-sakinah/elements/jasmine-corner-cut.webp",
    "public/templates/monogram-sakinah/elements/medallion-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/SakinahScene.tsx");
  const sceneCss = read("components/templates/sakinah.module.css");
  const body = read("components/templates/SakinahBody.tsx");
  const bodyCss = read("components/templates/sakinahBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame/jasmine;
  // body css: scroll-backdrop/jasmine/medallion + landscape/frame ulang).
  for (const ref of [
    "/templates/monogram-sakinah/threshold-v2.webp",
    "/templates/monogram-sakinah/landscape-v2.webp",
    "/templates/monogram-sakinah/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/monogram-sakinah/elements/jasmine-corner-cut.webp"),
    "foreground sudut melati hilang"
  );
  for (const ref of [
    "/templates/monogram-sakinah/scroll-backdrop.webp",
    "/templates/monogram-sakinah/elements/jasmine-corner-cut.webp",
    "/templates/monogram-sakinah/elements/medallion-crown-cut.webp",
    "/templates/monogram-sakinah/landscape-v2.webp",
    "/templates/monogram-sakinah/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, pintu clip-path 50%, frame
  // multiply, kupu-kupu krem sayap terpisah, panel oval frosted
  // border ganda pathLength.
  assert.ok(scene.includes("SakinahStage"), "SakinahStage hilang");
  assert.ok(scene.includes("requestAnimationFrame"), "apply(t) rAF hilang");
  assert.ok(scene.includes("const TOTAL = 9.5"), "tempo TOTAL 9,5 hilang");
  assert.ok(!scene.includes("const DUR = 17"), "tempo lama 17 detik masih ada");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  // Cover: teks berkumpul di tengah seperti Sogan (aturan user
  // 2026-12-24) — monogram, "The Wedding Of", nama, tamu, tombol;
  // tanpa tanggal/kota/kartu tamu di cover, tanpa blok menempel bawah.
  assert.ok(
    engine.includes(
      '<SakinahStage\n            phase={taStagePhase}\n            eyebrow="The Wedding Of"'
    ),
    'eyebrow cover Sakinah wajib "The Wedding Of" seperti Sogan'
  );
  for (const gone of ["guestCard", "coverBottom", "coverDateLine", "coverCity", "band"]) {
    assert.ok(!scene.includes(`styles.${gone}`), `cover masih memuat ${gone}`);
  }
  assert.match(
    sceneCss,
    /\.coverText\s*\{[^}]*justify-content: center/,
    "teks cover wajib berkumpul di tengah layar"
  );
  assert.doesNotMatch(sceneCss, /margin-top:\s*auto/, "blok cover tidak boleh menempel di bawah");
  assert.ok(scene.includes("CreamButterfly"), "kupu-kupu krem hilang");
  assert.ok(scene.includes("bWingL") && scene.includes("bWingR"), "sayap kupu-kupu harus terpisah");
  assert.ok(scene.includes("pathLength={100}"), "border panel pathLength hilang");
  assert.match(sceneCss, /\.gateHalfL\s*\{[^}]*clip-path: inset\(0 50% 0 0\)/);
  assert.match(sceneCss, /\.gateHalfR\s*\{[^}]*clip-path: inset\(0 0 0 50%\)/);
  assert.match(sceneCss, /\.frameLayer\s*\{[^}]*mix-blend-mode: multiply/);
  assert.match(sceneCss, /\.coverBgFrame\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(sceneCss.includes(':not([data-demo="true"]'), "preview statik-inert hilang");
  assert.doesNotMatch(sceneCss, /animation-fill-mode:\s*both/, "animation-fill-mode both terlarang");
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  // Warna cerah ceria, tidak monokrom: emerald segar, mint, emas,
  // coral lembut, biru langit pucat hadir di scene + body.
  for (const [name, src] of [
    ["sakinah.module.css", sceneCss],
    ["sakinahBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#2fae72|#147a4d/i, `${name}: emerald segar hilang`);
    assert.match(src, /#c9a45c|#b98f4a/i, `${name}: emas hilang`);
    assert.match(src, /#f08a6b|#e0704f/i, `${name}: coral lembut hilang`);
    assert.match(src, /#7fc4e8|#4a9ec9/i, `${name}: biru langit pucat hilang`);
  }
  // Mint dulu di lingkaran & yang dihapus 2026-12-25 (& per tema
  // tanpa lingkaran); warna mint kini dicek di scene.
  assert.match(sceneCss, /#d9efe2/i, "sakinah.module.css: mint hilang");

  // Body: kontrak PrianganBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen melati
  // cermin per penjuru (file dasar top-left).
  assert.ok(body.includes("SakinahBody"), "SakinahBody hilang");
  assert.ok(body.includes("MedallionMark"), "medali dua rantai hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionEmeraldDark"), "band emerald hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkAkad\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "melati cermin hilang");
  assert.ok(bodyCss.includes("scaleY(-1)"), "melati cermin vertikal hilang");
  assert.ok(bodyCss.includes("scale(-1, -1)"), "melati rotasi hilang");

  // Syar'i tanpa foto wajah: body tidak merender foto mempelai,
  // foto kisah, galeri, video hero, atau logo pembayaran.
  for (const gone of [
    "person.photo",
    "item.src",
    "data.media.gallery",
    "data.media.galleryVideo",
    "images?.logo",
    "isVideoUrl(heroMedia)",
  ]) {
    assert.ok(!body.includes(gone), `body syar'i masih memuat ${gone}`);
  }
  assert.ok(body.includes("ilustrasi-wanita-syari.webp") && body.includes("ilustrasi-pria-syari.webp"), "ilustrasi syari profil hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["SakinahScene", scene],
    ["SakinahBody", body],
    ["sakinah.module.css", sceneCss],
    ["sakinahBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: body khusus + tempo wekita unlock 8,9/settle 9,5;
  // cabang tempo khusus 17 detik Monogram pensiun.
  assert.ok(
    engine.includes('variant === "monogram-sakinah" ? (\n        <SakinahBody'),
    "cabang body sakinah hilang"
  );
  assert.ok(
    engine.includes('import { SakinahBody } from "./SakinahBody";'),
    "import SakinahBody hilang"
  );
  assert.match(
    engine,
    /const wekitaProto =[\s\S]*?variant === "monogram-sakinah"[\s\S]*?variant === "editorial-gading";/
  );
  assert.ok(!engine.includes("longProto"), "cabang longProto 17 detik masih ada");
  assert.ok(!engine.includes("16400") && !engine.includes("17000"), "timer 17 detik masih ada");
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: medali/kupu-kupu/oval tempo wekita, tier tetap
  // standard, capabilities syar'i tidak berubah.
  assert.match(
    templates,
    /threshold: "medallion-door", tempo: 0\.589, particle: "butterfly", panel: "oval"/
  );
  assert.match(templates, /"monogram-sakinah": "standard"/);
  assert.match(templates, /id: "monogram-sakinah"[\s\S]*?photoRequirement: "none"/);
  assert.match(templates, /id: "monogram-sakinah"[\s\S]*?gallery: false/);
  assert.match(templates, /id: "monogram-sakinah"[\s\S]*?couplePhotos: false/);
});
