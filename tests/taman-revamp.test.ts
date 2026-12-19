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
  assert.match(catalog, /renderTemplate\(v, data, opened, setOpened, true\)/);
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
  const sage = tempo("vine-gate");
  assert.ok(kaca >= 5400 && kaca <= 5800, `kaca ${kaca}ms`);
  assert.ok(sage >= 5600 && sage <= 6000, `sage ${sage}ms`);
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

test("Sage setara bahasa prototipe, bukan simbol generik", () => {
  const scene = read("components/templates/TamanScene.tsx");
  assert.match(scene, /bangku taman berdetail/);
  assert.match(scene, /bingkai kayu daun pintu \+ engsel/);
  assert.match(scene, /trellis arch jauh/);
  const css = read("components/templates/pilots.module.css");
  assert.match(css, /\.tamanKaca \.galleryItem \{ border-radius: 999px 999px 16px 16px;/);
  assert.match(css, /\.tamanSage \.galleryItem \{ border-radius: 999px 16px 999px 16px;/);
  assert.match(css, /garden-bench slats/);
});
