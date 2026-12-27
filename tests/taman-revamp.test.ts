import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/**
 * Kerjakan ulang dari aset prototipe (audit PR #95 vs prototipe,
 * 2026-12-19): gambar harus aset prototipe yang disetujui user, bukan
 * vektor datar generik. Simbol prototipe adalah <g> (bukan <symbol>),
 * jadi <use> tanpa width/height aman; yang dilarang adalah <symbol>
 * ornamen tanpa ukuran seperti bug awal.
 */
test("aset prototipe dipakai sebagai sumber gambar", () => {
  const scene = read("components/templates/TamanScene.tsx");
  for (const marker of [
    "bloomLayered", // bunga berlapis
    "vineScroll", // sulur spiral
    "cornerFlourish",
    "medallion",
    "hangBloom", // pot/bunga gantung
    "broadLeaf",
    "acanthus",
    "fanClip", // fanlight berpetak radial
    "domeGlass", // gazebo berkubah kaca
    "wingA", // kupu-kupu hijau berurat
    "gardenDetail", // jalan batu + petak bunga generator prototipe
    "gateDetail", // rivet + embun
  ]) {
    assert.ok(scene.includes(marker), `aset prototipe hilang: ${marker}`);
  }
  assert.ok(!scene.includes("<symbol"), "simbol ornamen <symbol> tidak boleh kembali");
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.match(engine, /from ".\/TamanScene"/);
  assert.match(engine, /coverEyebrow: "The Wedding Of"/);
});

test("demo memainkan animasi, katalog/admin preview tetap statik", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.match(engine, /preview && !demo \? \(opened \? "settled" : "cover"\) : taPhase/);
  assert.match(engine, /if \(!ta \|\| \(preview && !demo\)\) return;/);
  assert.match(engine, /data-demo=\{demo \? "true" : "false"\}/);
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /renderTemplate\(v, data, opened, handleOpenedChange, true\)/);
  const css = read("components/templates/pilots.module.css");
  assert.match(css, /\[data-preview="true"\]:not\(\[data-demo="true"\]\) \.taStage \*/);
  assert.match(css, /\[data-demo="true"\] \.taStage \{ height: 100dvh;/);
});

test("durasi pembuka kembali tempo prototipe ±5,6 detik", () => {
  const templates = read("lib/templates.ts");
  const tempo = (threshold: string) => {
    const m = new RegExp(`threshold: "${threshold}", tempo: ([0-9.]+)`).exec(templates);
    assert.ok(m, threshold);
    return 6100 / Number(m[1]);
  };
  const kaca = tempo("glass-door");
  const sage = tempo("gerbang-sage");
  assert.ok(kaca >= 10300 && kaca <= 10400, `kaca ${kaca}ms`); // engine wekitaProto men-settle 9,5 dtk
  assert.ok(sage >= 10300 && sage <= 10400, `sage ${sage}ms`); // engine wekitaProto men-settle 9,5 dtk
});

test("cover dan panel mengikuti prototipe", () => {
  const css = read("components/templates/pilots.module.css");
  // panel oval lebar rasio prototipe, bukan sempit-tinggi
  assert.match(css, /width: min\(79cqw, 360px\); aspect-ratio: 79 \/ 104;/);
  // nama bold serif italic
  assert.match(css, /.taHeroNames \{[^}]*font-weight: 700;/);
  assert.match(css, /.taCoverNames \{[^}]*font-weight: 700;/);
  // tanggal cover polos tanpa pill
  const coverDate = /\.taCoverDate \{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.ok(!coverDate.includes("border-radius: 999px"), "pill tanggal tidak ada di prototipe");
  assert.ok(!coverDate.includes("background:"), "pill tanggal tidak ada di prototipe");
  // pintu geometri prototipe
  assert.match(css, /\.taDoor \{\n  position: absolute; top: 57\.03%; width: 33\.9%; height: 42\.97%;/);
  assert.match(css, /\.taDoorL \{ left: 16\.1%;/);
  // foreground settled membingkai, dunia taman tetap terlihat
  assert.match(css, /\.taSettled \.taFore \{ transform: scale\(1\) translateY\(0\); opacity: 1;/);
  assert.match(css, /\.taSettled \.taMid \{ transform: scale\(1\.16\)/);
  // kupu-kupu hinggap di cincin panel
  assert.match(css, /\.taSettled \.taBflyMain \{ opacity: 1; transform: translate\(66cqw, 43cqw\)/);
});

test("Sage & Taman Kaca versi baru pola Sogan", () => {
  const sage = read("components/templates/SageScene.tsx");
  for (const marker of ["threshold-v2.webp", "landscape-v2.webp", "SageStage"]) {
    assert.ok(sage.includes(marker), `aset versi baru Sage hilang: ${marker}`);
  }
  const kaca = read("components/templates/TamanKacaScene.tsx");
  for (const marker of ["threshold-v2.webp", "landscape-v2.webp", "TamanKacaStage"]) {
    assert.ok(kaca.includes(marker), `aset versi baru Taman Kaca hilang: ${marker}`);
  }
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.match(engine, /variant === "taman-sage" \? \(\s*<SageStage/);
  assert.match(engine, /variant === "taman-kaca" \? \(\s*<TamanKacaStage/);
  const pilots = read("components/templates/pilots.module.css");
  assert.match(pilots, /\.tamanKaca \.galleryItem \{ border-radius: 999px 999px 16px 16px;/);
  assert.match(pilots, /\.tamanSage \.galleryItem \{ border-radius: 999px 16px 999px 16px;/);
});

test("Editorial Gading & Monogram Sakinah versi baru pola Sogan", () => {
  const editorial = read("components/templates/EditorialScene.tsx");
  for (const marker of ["gatefold", "atelier", "EditorialStage"]) {
    assert.ok(editorial.toLowerCase().includes(marker.toLowerCase()), `aset Editorial hilang: ${marker}`);
  }
  const sakinah = read("components/templates/SakinahScene.tsx");
  for (const marker of ["SakinahStage", "rantai", "medali"]) {
    assert.ok(sakinah.toLowerCase().includes(marker.toLowerCase()), `aset Sakinah hilang: ${marker}`);
  }
  for (const scene of [editorial, sakinah]) {
    assert.ok(!scene.includes("<symbol"), "simbol ornamen <symbol> tidak boleh kembali");
  }
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.match(engine, /variant === "editorial-gading" \|\| variant === "monogram-sakinah"/);
  assert.match(engine, /variant === "monogram-sakinah"/);
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /<TemplateEditorialGading[^>]*demo=\{demo\}/);
  assert.match(catalog, /<TemplateMonogramSakinah[^>]*demo=\{demo\}/);
  const templates = read("lib/templates.ts");
  assert.match(templates, /threshold: "gatefold"/);
  assert.match(templates, /threshold: "medallion-door"/);
  for (const cssPath of ["components/templates/editorial.module.css", "components/templates/sakinah.module.css"]) {
    const css = read(cssPath);
    assert.ok(css.includes(':not([data-demo="true"]'), `${cssPath} preview statik-inert`);
  }
});

test("Sogan Keraton porting prototipe final & Priangan Teduh versi baru Dua Anyaman Satu Saung", () => {
  const sogan = read("components/templates/SoganScene.tsx");
  for (const marker of ["SoganStage", "gunungan", "joglo", "kawung"]) {
    assert.ok(sogan.toLowerCase().includes(marker.toLowerCase()), `aset Sogan hilang: ${marker}`);
  }
  const priangan = read("components/templates/PrianganScene.tsx");
  for (const marker of ["PrianganStage", "saung", "anyaman", "capung"]) {
    assert.ok(priangan.toLowerCase().includes(marker.toLowerCase()), `aset Priangan hilang: ${marker}`);
  }
  for (const scene of [sogan, priangan]) {
    // setiap <use> wajib width/height eksplisit (pelajaran Taman Kaca/Sage:
    // <use> simbol tanpa ukuran render sebesar viewport)
    for (const use of scene.match(/<use\b[^>]*>/g) ?? []) {
      assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
      assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
    }
  }
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.match(engine, /variant === "sogan-keraton" \|\| variant === "priangan-teduh"/);
  assert.match(engine, /wekitaProto \? 9500/);
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /<TemplateSoganKeraton[^>]*demo=\{demo\}/);
  assert.match(catalog, /<TemplatePrianganTeduh[^>]*demo=\{demo\}/);
  const templates = read("lib/templates.ts");
  assert.match(templates, /threshold: "gunungan"/);
  assert.match(templates, /threshold: "bamboo-gate"/);
  for (const cssPath of ["components/templates/sogan.module.css", "components/templates/priangan.module.css"]) {
    const css = read(cssPath);
    assert.ok(css.includes(':not([data-demo="true"]'), `${cssPath} preview statik-inert`);
  }
});

test("Songket Minang & Kamboja Bali versi baru pola Sogan", () => {
  const songket = read("components/templates/SongketScene.tsx");
  for (const marker of ["SongketStage", "gonjong", "songket", "rumah gadang"]) {
    assert.ok(songket.toLowerCase().includes(marker.toLowerCase()), `aset Songket hilang: ${marker}`);
  }
  const kamboja = read("components/templates/KambojaScene.tsx");
  for (const marker of ["KambojaStage", "candi bentar", "kamboja", "penjor"]) {
    assert.ok(kamboja.toLowerCase().includes(marker.toLowerCase()), `aset Kamboja hilang: ${marker}`);
  }
  for (const scene of [songket, kamboja]) {
    // setiap <use> wajib width/height eksplisit (pelajaran Taman Kaca/Sage:
    // <use> simbol tanpa ukuran render sebesar viewport)
    for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
      assert.match(use, /\bwidth=/, `<use> tanpa width: ${use.slice(0, 80)}`);
      assert.match(use, /\bheight=/, `<use> tanpa height: ${use.slice(0, 80)}`);
    }
  }
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.match(engine, /variant === "songket-minang" \|\| variant === "kamboja-bali"/);
  assert.match(engine, /wekitaProto \? 9500/);
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /<TemplateSongketMinang[^>]*demo=\{demo\}/);
  assert.match(catalog, /<TemplateKambojaBali[^>]*demo=\{demo\}/);
  const templates = read("lib/templates.ts");
  assert.match(templates, /threshold: "gonjong-gate"/);
  assert.match(templates, /threshold: "candi-bentar"/);
  for (const cssPath of ["components/templates/songket.module.css", "components/templates/kamboja.module.css"]) {
    const css = read(cssPath);
    assert.ok(css.includes(':not([data-demo="true"]'), `${cssPath} preview statik-inert`);
  }
});

test("12 template tersisa porting prototipe final apa adanya", () => {
  const batches: Array<[string, string, string, string]> = [
    ["UlosScene.tsx", "ulos.module.css", "UlosStage", "ulos-danau"],
    ["PucukScene.tsx", "pucuk.module.css", "PucukStage", "pucuk-melayu"],
    ["MihrabScene.tsx", "mihrab.module.css", "MihrabStage", "mihrab-zamrud"],
    ["HongScene.tsx", "hong.module.css", "HongStage", "hong-emas"],
    ["SuratScene.tsx", "surat.module.css", "SuratStage", "surat-sepia"],
    ["KapelScene.tsx", "kapel.module.css", "KapelStage", "kapel-putih"],
    ["AnginScene.tsx", "angin.module.css", "AnginStage", "angin-samudra"],
    ["IlustrasiScene.tsx", "ilustrasi.module.css", "IlustrasiStage", "ilustrasi-berdua"],
    ["NoirScene.tsx", "noir.module.css", "NoirStage", "noir-sinematik"],
    ["BeludruScene.tsx", "beludru.module.css", "BeludruStage", "beludru-burgundy"],
    ["PastelScene.tsx", "pastel.module.css", "PastelStage", "pastel-seoul"],
    ["TerakotaScene.tsx", "terakota.module.css", "TerakotaStage", "terakota-rustic"],
  ];
  const engine = read("components/templates/InvitationEngine.tsx");
  const catalog = read("app/CatalogPreview.tsx");
  for (const [sceneFile, cssFile, stage, variant] of batches) {
    const scene = read(`components/templates/${sceneFile}`);
    assert.ok(scene.includes(stage), `aset hilang: ${stage}`);
    assert.ok(scene.includes("Buka Undangan") || scene.includes("BUKA UNDANGAN"), `${stage} tombol buka hilang`);
    for (const use of scene.match(/<use\b[\s\S]*?\/>/g) ?? []) {
      assert.match(use, /\bwidth=/, `<use> tanpa width di ${sceneFile}: ${use.slice(0, 80)}`);
      assert.match(use, /\bheight=/, `<use> tanpa height di ${sceneFile}: ${use.slice(0, 80)}`);
    }
    assert.ok(engine.includes(`"${variant}": ${stage}`), `engine belum mengikat ${variant}`);
    const css = read(`components/templates/${cssFile}`);
    assert.ok(css.includes(':not([data-demo="true"]'), `${cssFile} preview statik-inert`);
  }
  assert.match(engine, /wekitaProto \? 9500/);
  assert.ok((catalog.match(/demo=\{demo\}/g) ?? []).length >= 18, "demo katalog template revamp");
});
