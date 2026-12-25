import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Terakota Rustic versi baru "Melewati Gerbang Lengkung, Menuju
 * Halaman Rustic" (pola Sogan/Kamboja): 6 aset plate/elemen dipakai
 * berulang, stage gerbang lengkung terakota khusus apply(t)
 * parallax 3 lapis + lebah/kupu-kupu, body khusus, tempo wekita
 * unlock 8,9/settle 9,5, kalender dari tanggal form admin, warna
 * rustic cerah ceria tidak monokrom cokelat, tanpa dress code.
 * Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Kamboja Bali.
 */
test("Terakota Rustic versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/terakota-rustic/threshold-v2.webp",
    "public/templates/terakota-rustic/landscape-v2.webp",
    "public/templates/terakota-rustic/frame-v2.webp",
    "public/templates/terakota-rustic/scroll-backdrop.webp",
    "public/templates/terakota-rustic/elements/sunflower-corner-cut.webp",
    "public/templates/terakota-rustic/elements/sun-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/TerakotaScene.tsx");
  const sceneCss = read("components/templates/terakota.module.css");
  const body = read("components/templates/TerakotaBody.tsx");
  const bodyCss = read("components/templates/terakotaBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene css:
  // sudut bunga matahari foreground; body css: scroll-backdrop/
  // sudut/mahkota matahari + landscape/frame dipakai ulang hero/
  // watermark/penutup).
  for (const ref of [
    "/templates/terakota-rustic/threshold-v2.webp",
    "/templates/terakota-rustic/landscape-v2.webp",
    "/templates/terakota-rustic/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes(
      "/templates/terakota-rustic/elements/sunflower-corner-cut.webp"
    ),
    "foreground sudut bunga matahari hilang"
  );
  for (const ref of [
    "/templates/terakota-rustic/scroll-backdrop.webp",
    "/templates/terakota-rustic/elements/sunflower-corner-cut.webp",
    "/templates/terakota-rustic/elements/sun-crown-cut.webp",
    "/templates/terakota-rustic/landscape-v2.webp",
    "/templates/terakota-rustic/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang lengkung clip-path 50%,
  // frame multiply, lebah + kupu-kupu sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion.
  assert.ok(scene.includes("TerakotaStage"), "TerakotaStage hilang");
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
  assert.ok(scene.includes("RusticBee"), "lebah hilang");
  assert.ok(scene.includes("RusticButterfly"), "kupu-kupu hilang");
  assert.ok(scene.includes("wingL") && scene.includes("wingR"), "sayap makhluk harus terpisah");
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

  // Warna cerah ceria sesuai tema rustic, tidak monokrom cokelat:
  // terakota cerah, coral, kuning matahari, hijau zaitun segar,
  // turquoise, biru langit hadir di scene + body.
  for (const [name, src] of [
    ["terakota.module.css", sceneCss],
    ["terakotaBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#e4572e|#c94f2e/i, `${name}: terakota cerah hilang`);
    assert.match(src, /#ff7a5c/i, `${name}: coral hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: kuning matahari hilang`);
    assert.match(src, /#6a994e|#386641/i, `${name}: hijau zaitun hilang`);
    assert.match(src, /#0e9594/i, `${name}: turquoise hilang`);
    assert.match(src, /#4aa8d8|#2f7fb8/i, `${name}: biru langit hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen bunga
  // matahari cermin + rotasi, medali matahari.
  assert.ok(body.includes("TerakotaBody"), "TerakotaBody hilang");
  assert.ok(body.includes("SunMedallion"), "medali matahari hilang");
  assert.ok(body.includes("SunflowerCrest"), "crest bunga matahari hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionOliveDark"), "band hijau zaitun hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkCourtyard\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "bunga matahari cermin hilang");
  // Audit arah elemen 2026-12-25: rotasi 180 membuat pot terbalik,
  // buket tegak hanya boleh dicerminkan horizontal.
  assert.ok(!bodyCss.includes("rotate(180deg)"), "pot bunga matahari tidak boleh terbalik");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["TerakotaScene", scene],
    ["TerakotaBody", body],
    ["terakota.module.css", sceneCss],
    ["terakotaBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: stage map + cabang body khusus + tempo wekita
  // unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('"terakota-rustic": TerakotaStage'),
    "stage map terakota hilang"
  );
  assert.ok(
    engine.includes('variant === "terakota-rustic" ? (\n        <TerakotaBody'),
    "cabang body terakota hilang"
  );
  assert.match(engine, /variant === "terakota-rustic"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: lengkung terakota/kupu/oval, tier tetap standard.
  assert.match(
    templates,
    /threshold: "lengkung-terakota", tempo: 0\.589, particle: "butterfly", panel: "oval"/
  );
  assert.match(templates, /"terakota-rustic": "standard"/);
});
