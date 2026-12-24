import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Mihrab Zamrud versi baru "Melewati Gerbang Serambi, Menuju Taman
 * Masjid" (pola Sogan/Kamboja): 6 aset plate/elemen dipakai
 * berulang, stage gerbang lengkung serambi khusus apply(t)
 * parallax 3 lapis + merpati, body khusus, tempo wekita unlock
 * 8,9/settle 9,5, kalender dari tanggal form admin, warna cerah
 * ceria tidak monokrom, tanpa dress code. Mihrab hanya latar jauh
 * di dinding kiblat — tidak dibuka, tidak dimasuki; foto
 * mempelai/galeri opsional (syar'i tanpa foto wajah tetap utuh).
 * Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Kamboja Bali. Wiring engine
 * (cabang body + daftar wekitaProto) dan metadata threshold
 * "gerbang-serambi" dikerjakan integrator terpisah.
 */
test("Mihrab Zamrud versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/mihrab-zamrud/threshold-v2.webp",
    "public/templates/mihrab-zamrud/landscape-v2.webp",
    "public/templates/mihrab-zamrud/frame-v2.webp",
    "public/templates/mihrab-zamrud/scroll-backdrop.webp",
    "public/templates/mihrab-zamrud/elements/bougainvillea-corner-cut.webp",
    "public/templates/mihrab-zamrud/elements/kubah-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/MihrabScene.tsx");
  const sceneCss = read("components/templates/mihrab.module.css");
  const body = read("components/templates/MihrabBody.tsx");
  const bodyCss = read("components/templates/mihrabBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene
  // css: sudut bougainvillea foreground; body css: scroll-backdrop/
  // sudut/mahkota kubah + landscape/frame dipakai ulang hero/
  // watermark/penutup).
  for (const ref of [
    "/templates/mihrab-zamrud/threshold-v2.webp",
    "/templates/mihrab-zamrud/landscape-v2.webp",
    "/templates/mihrab-zamrud/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes(
      "/templates/mihrab-zamrud/elements/bougainvillea-corner-cut.webp"
    ),
    "foreground sudut bougainvillea hilang"
  );
  for (const ref of [
    "/templates/mihrab-zamrud/scroll-backdrop.webp",
    "/templates/mihrab-zamrud/elements/bougainvillea-corner-cut.webp",
    "/templates/mihrab-zamrud/elements/kubah-crown-cut.webp",
    "/templates/mihrab-zamrud/landscape-v2.webp",
    "/templates/mihrab-zamrud/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang serambi clip-path 50%,
  // frame multiply, merpati sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion.
  assert.ok(scene.includes("MihrabStage"), "MihrabStage hilang");
  assert.ok(scene.includes("requestAnimationFrame"), "apply(t) rAF hilang");
  assert.ok(scene.includes("const TOTAL = 9.5"), "tempo TOTAL 9,5 hilang");
  assert.ok(scene.includes("Buka Undangan"), "tombol buka hilang");
  assert.ok(scene.includes("prefers-reduced-motion"), "reduced-motion hilang");
  assert.ok(scene.includes("onSkip"), "skip hilang");
  // Cover: teks berkumpul di tengah seperti Sogan (aturan user
  // 2026-12-24) — monogram, "The Wedding Of", nama, tamu, tombol;
  // tanpa tanggal/kota/kartu tamu di cover, tanpa blok menempel
  // bawah.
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
  assert.doesNotMatch(
    sceneCss,
    /margin-top:\s*auto/,
    "blok cover tidak boleh menempel di bawah"
  );
  assert.ok(scene.includes("MerpatiZamrud"), "merpati hilang");
  assert.ok(
    scene.includes("doveWingL") && scene.includes("doveWingR"),
    "sayap merpati harus terpisah"
  );
  assert.ok(scene.includes("pathLength={100}"), "border panel pathLength hilang");
  assert.match(sceneCss, /\.gateHalfL\s*\{[^}]*clip-path: inset\(0 50% 0 0\)/);
  assert.match(sceneCss, /\.gateHalfR\s*\{[^}]*clip-path: inset\(0 0 0 50%\)/);
  assert.match(sceneCss, /\.frameLayer\s*\{[^}]*mix-blend-mode: multiply/);
  assert.match(sceneCss, /\.coverBgFrame\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(
    sceneCss.includes(':not([data-demo="true"]'),
    "preview statik-inert hilang"
  );
  // AGENTS.md: tidak ada animation-fill-mode both di ancestor fixed.
  assert.doesNotMatch(sceneCss, /animation-fill-mode:\s*both/);
  assert.doesNotMatch(bodyCss, /animation-fill-mode:\s*both/);
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  // Warna cerah ceria sesuai tema, tidak monokrom: emerald segar,
  // turquoise, emas, coral lembut, biru langit hadir di scene +
  // body.
  for (const [name, src] of [
    ["mihrab.module.css", sceneCss],
    ["mihrabBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#12a150/i, `${name}: emerald segar hilang`);
    assert.match(src, /#0e9594/i, `${name}: turquoise hilang`);
    assert.match(src, /#c99700/i, `${name}: emas hilang`);
    assert.match(src, /#ff7a5c/i, `${name}: coral lembut hilang`);
    assert.match(src, /#4aa8d8/i, `${name}: biru langit hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen
  // bougainvillea cermin + rotasi, medali kubah, crest girih.
  assert.ok(body.includes("MihrabBody"), "MihrabBody hilang");
  assert.ok(body.includes("KubahMedallion"), "medali kubah hilang");
  assert.ok(body.includes("GirihCrest"), "crest girih hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionZamrudDark"), "band zamrud hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkTaman\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "bougainvillea cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "bougainvillea rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["MihrabScene", scene],
    ["MihrabBody", body],
    ["mihrab.module.css", sceneCss],
    ["mihrabBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine (integrator): stage map + cabang body khusus +
  // tempo wekita unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('"mihrab-zamrud": MihrabStage'),
    "stage map mihrab hilang"
  );
  assert.ok(
    engine.includes('variant === "mihrab-zamrud" ? (\n        <MihrabBody'),
    "cabang body mihrab hilang"
  );
  assert.match(engine, /wekitaProto =[\s\S]*?variant === "mihrab-zamrud"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata (integrator): gerbang serambi/merpati/oval, tier
  // tetap premium, foto opsional (syar'i).
  assert.match(
    templates,
    /threshold: "gerbang-serambi", tempo: 0\.589, particle: "bird", panel: "oval"/
  );
  assert.match(templates, /"mihrab-zamrud": "premium"/);
  assert.match(
    templates,
    /id: "mihrab-zamrud",[\s\S]*?photoRequirement: "optional"/
  );
});
