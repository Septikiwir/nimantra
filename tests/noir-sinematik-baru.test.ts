import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Noir Sinematik versi baru "Melewati Tirai Marquee, Menuju Jalan
 * Sinema" (pola Sogan/Kamboja): 6 aset plate/elemen dipakai
 * berulang, stage gerbang marquee bioskop vintage khusus apply(t)
 * parallax 3 lapis + burung kertas berbintang, body khusus, tempo
 * wekita unlock 8,9/settle 9,5, kalender dari tanggal form admin,
 * sinema vintage WARNA CERAH CERIA (teal/coral/mustard/navy/pink
 * neon/krem, larangan monokrom user), tanpa dress code, tier tetap
 * Signature. Catatan: aset biner di-upload manual oleh user ke
 * branch PR (connector tidak bisa push biner) — test aset merah di
 * CI sampai upload itu dilakukan, sama seperti Kamboja Bali.
 */
test("Noir Sinematik versi baru: aset, stage, body, tempo", () => {
  const assets = [
    "public/templates/noir-sinematik/threshold-v2.webp",
    "public/templates/noir-sinematik/landscape-v2.webp",
    "public/templates/noir-sinematik/frame-v2.webp",
    "public/templates/noir-sinematik/scroll-backdrop.webp",
    "public/templates/noir-sinematik/elements/curtain-corner-cut.webp",
    "public/templates/noir-sinematik/elements/marquee-crown-cut.webp",
  ];
  for (const asset of assets) {
    assert.ok(exists(asset), `aset hilang: ${asset}`);
  }

  const scene = read("components/templates/NoirScene.tsx");
  const sceneCss = read("components/templates/noir.module.css");
  const body = read("components/templates/NoirBody.tsx");
  const bodyCss = read("components/templates/noirBody.module.css");
  const engine = read("components/templates/InvitationEngine.tsx");
  const templates = read("lib/templates.ts");

  // Keenam aset dirujuk (scene: threshold/landscape/frame; scene
  // css: sudut tirai foreground; body css: scroll-backdrop/sudut/
  // mahkota marquee + landscape/frame dipakai ulang
  // hero/watermark/penutup).
  for (const ref of [
    "/templates/noir-sinematik/threshold-v2.webp",
    "/templates/noir-sinematik/landscape-v2.webp",
    "/templates/noir-sinematik/frame-v2.webp",
  ]) {
    assert.ok(scene.includes(ref), `scene belum memakai ${ref}`);
  }
  assert.ok(
    sceneCss.includes(
      "/templates/noir-sinematik/elements/curtain-corner-cut.webp"
    ),
    "foreground sudut tirai hilang"
  );
  for (const ref of [
    "/templates/noir-sinematik/scroll-backdrop.webp",
    "/templates/noir-sinematik/elements/curtain-corner-cut.webp",
    "/templates/noir-sinematik/elements/marquee-crown-cut.webp",
    "/templates/noir-sinematik/landscape-v2.webp",
    "/templates/noir-sinematik/frame-v2.webp",
  ]) {
    assert.ok(bodyCss.includes(ref), `body css belum memakai ${ref}`);
  }

  // Stage: apply(t) rAF TOTAL 9,5, gerbang marquee clip-path 50%,
  // frame multiply, burung kertas sayap terpisah, panel frosted
  // pathLength, skip + reduced-motion.
  assert.ok(scene.includes("NoirStage"), "NoirStage hilang");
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
  assert.ok(scene.includes("PaperStarBird"), "burung kertas berbintang hilang");
  assert.ok(
    scene.includes("birdWingL") && scene.includes("birdWingR"),
    "sayap burung kertas harus terpisah"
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
  for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
    assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
    assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
  }

  // Warna cerah ceria sinema vintage, TIDAK monokrom: teal, coral
  // merah, mustard emas, navy, pink neon lembut hadir di scene +
  // body.
  for (const [name, src] of [
    ["noir.module.css", sceneCss],
    ["noirBody.module.css", bodyCss],
  ] as const) {
    assert.match(src, /#0e7c86/i, `${name}: teal hilang`);
    assert.match(src, /#ff6b57|#e94f3d/i, `${name}: coral merah hilang`);
    assert.match(src, /#f2b705|#e8a400/i, `${name}: mustard emas hilang`);
    assert.match(src, /#1d3557/i, `${name}: navy hilang`);
    assert.match(src, /#ff8fab/i, `${name}: pink neon lembut hilang`);
  }

  // Body: kontrak KambojaBody, kalender dari form admin, backdrop
  // scroll sticky, watermark landscape multiply, ornamen tirai
  // cermin + rotasi, medali marquee.
  assert.ok(body.includes("NoirBody"), "NoirBody hilang");
  assert.ok(body.includes("MarqueeMedallion"), "medali marquee hilang");
  assert.ok(body.includes("MarqueeStarCrest"), "crest bintang marquee hilang");
  assert.ok(
    body.includes("buildMiniCalendar(data.event.date)"),
    "kalender mini wajib dari data.event.date (form admin)"
  );
  assert.ok(body.includes("titles.calendar"), "judul kalender hilang");
  assert.ok(body.includes("sectionNavyDark"), "band navy hilang");
  assert.match(bodyCss, /\.stickyBackdrop\s*\{[^}]*position: sticky/);
  assert.match(
    bodyCss,
    /\.cardWatermarkCinema\s*\{[^}]*mix-blend-mode: multiply/
  );
  assert.ok(bodyCss.includes("scaleX(-1)"), "tirai cermin hilang");
  assert.ok(bodyCss.includes("rotate(180deg)"), "tirai rotasi hilang");

  // Dress code dihapus total dari template ini (aturan user).
  for (const [name, src] of [
    ["NoirScene", scene],
    ["NoirBody", body],
    ["noir.module.css", sceneCss],
    ["noirBody.module.css", bodyCss],
  ] as const) {
    assert.doesNotMatch(
      src,
      /dress\s*code|dressCode/i,
      `${name} masih memuat dress code`
    );
  }

  // Wiring engine: stage map + cabang body khusus + tempo wekita
  // unlock 8,9/settle 9,5 untuk noir-sinematik.
  assert.ok(
    engine.includes('"noir-sinematik": NoirStage'),
    "stage map noir hilang"
  );
  assert.ok(engine.includes("<NoirBody"), "cabang body noir hilang");
  assert.match(engine, /wekitaProto[\s\S]{0,600}variant === "noir-sinematik"/);
  assert.match(engine, /wekitaProto \? 8900/);
  assert.match(engine, /wekitaProto \? 9500/);

  // Metadata: layar perdana/burung kertas/oval, tier tetap
  // Signature.
  assert.match(
    templates,
    /threshold: "layar-perdana", tempo: 0\.589, particle: "bird", panel: "oval"/
  );
  assert.match(templates, /"noir-sinematik": "signature"/);
});
