import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Kamboja Bali versi baru "Melewati Candi Bentar, Menuju Bale" (pola
 * Sogan/Priangan): 6 aset plate/elemen dipakai berulang, stage
 * gerbang candi bentar khusus apply(t) parallax 3 lapis + capung,
 * body khusus, tempo wekita unlock 8,9/settle 9,5, kalender dari
 * tanggal form admin, warna Bali cerah tidak monokrom, tanpa dress
 * code. Catatan: aset biner di-upload manual oleh user ke branch PR
 * (connector tidak bisa push biner) — test aset merah di CI sampai
 * upload itu dilakukan, sama seperti Priangan Teduh.
 */
test("Kamboja Bali versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/kamboja-bali/threshold-v2.webp",
    "public/templates/kamboja-bali/landscape-v2.webp",
    "public/templates/kamboja-bali/frame-v2.webp",
    "public/templates/kamboja-bali/scroll-backdrop.webp",
    "public/templates/kamboja-bali/elements/frangipani-corner-cut.webp",
    "public/templates/kamboja-bali/elements/penjor-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/KambojaScene.tsx");
  const sceneCss = read("components/templates/kamboja.module.css");
  const body = read("components/templates/KambojaBody.tsx");
  const bodyCss = read("components/templates/kambojaBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene css:
  // sudut kamboja foreground; body css: scroll-backdrop/sudut/
  // mahkota penjor + landscape/frame dipakai ulang hero/watermark/
  // penutup).
  for (const ref of [
    "/templates/kamboja-bali/threshold-v2.webp",
    "/templates/kamboja-bali/landscape-v2.webp",
    "/templates/kamboja-bali/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes("/templates/kamboja-bali/elements/frangipani-corner-cut.webp"),
    "foreground sudut kamboja hilang"
  );
  for (const ref of [
    "/templates/kamboja-bali/scroll-backdrop.webp",
    "/templates/kamboja-bali/elements/frangipani-corner-cut.webp",
    "/templates/kamboja-bali/elements/penjor-crown-cut.webp",
    "/templates/kamboja-bali/landscape-v2.webp",
    "/templates/kamboja-bali/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang candi bentar clip-path
  // 50%, frame multiply, capung sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion.
  assert.ok(scene.includes("KambojaStage"), "KambojaStage hilang");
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
  assert.ok(scene.includes("BaliDragonfly"), "capung hilang");
  assert.ok(scene.includes("dWingL") && scene.includes("dWingR"), "sayap capung harus terpisah");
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

  // Warna cerah ceria sesuai tema Bali, tidak monokrom: coral
  // kamboja, kuning marigold, turquoise, hijau daun, biru langit,
  // emas hadir di scene + body.
  for (const [name, src] of [
    ["kamboja.module.css", sceneCss],
    ["kambojaBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#ff7a5c|#ff6b57/i, `${name}: coral kamboja hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: kuning marigold hilang`);
    assert.match(src, /#0e9594|#12a5a0/i, `${name}: turquoise hilang`);
    assert.match(src, /#43a35e|#256b45/i, `${name}: hijau daun hilang`);
    assert.match(src, /#4aa8d8|#2f7fb8/i, `${name}: biru langit hilang`);
    assert.match(src, /#c99700|#e8a400/i, `${name}: emas hilang`);
  }

  // Body: kontrak PrianganBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen kamboja
  // cermin + rotasi, medali penjor.
  assert.ok(body.includes("KambojaBody"), "KambojaBody hilang");
  assert.ok(body.includes("PenjorMedallion"), "medali penjor hilang");
  assert.ok(body.includes("FrangipaniCrest"), "crest kamboja hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionLeafDark"), "band hijau daun hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(bodyCss, /\.cardWatermarkBale\s*\{[^}]*mix-blend-mode: multiply/);
  assert.ok(bodyCss.includes("scaleX(-1)"), "kamboja cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "kamboja rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["KambojaScene", scene],
    ["KambojaBody", body],
    ["kamboja.module.css", sceneCss],
    ["kambojaBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(src, /dress\s*code|dressCode/i, `${name} masih memuat dress code`);
  }

  // Wiring engine: stage map + cabang body khusus + tempo wekita
  // unlock 8,9/settle 9,5.
  assert.ok(
    engine.includes('"kamboja-bali": KambojaStage'),
    "stage map kamboja hilang"
  );
  assert.ok(
    engine.includes('variant === "kamboja-bali" ? (\n        <KambojaBody'),
    "cabang body kamboja hilang"
  );
  assert.match(engine, /variant === "songket-minang" \|\| variant === "kamboja-bali"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: candi bentar/capung/oval, tier tetap premium.
  assert.match(
    templates,
    /threshold: "candi-bentar", tempo: 0\.589, particle: "dragonfly", panel: "oval"/
  );
  assert.match(templates, /"kamboja-bali": "premium"/);
});
