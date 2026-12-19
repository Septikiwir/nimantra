import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/**
 * Revamp ulang Taman Kaca & Taman Sage (audit 2026-12-19).
 * Akar bug lama: <use> simbol SVG tanpa width/height dirender selebar
 * viewport induknya, ornamen jadi raksasa menutupi gerbang/panel/nama.
 */
const SYMBOL_DIMS: Record<string, [number, number, number, number]> = {
  acanthus: [-30, -64, 60, 68],
  fern: [-34, -70, 68, 74],
  broadLeaf: [-42, -76, 84, 80],
  flower: [-22, -22, 44, 44],
  flourish: [0, 0, 92, 92],
  medallion: [-34, -34, 68, 68],
  hanging: [-30, 0, 60, 118],
};

test("setiap <use> simbol ornamen punya x/y/width/height sesuai viewBox", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  const uses = engine.match(/<use [^>]*href=\{`#\$\{uid\}-(\w+)`\}[^>]*>/g) ?? [];
  assert.ok(uses.length >= 67, `hanya ${uses.length} use simbol ditemukan`);
  for (const use of uses) {
    const name = /-(\w+)`\}/.exec(use)?.[1] ?? "";
    const dims = SYMBOL_DIMS[name];
    assert.ok(dims, `simbol tidak dikenal: ${name}`);
    const [x, y, w, h] = dims;
    assert.ok(
      use.includes(`x={${x}} y={${y}} width={${w}} height={${h}}`),
      `<use> ${name} tanpa ukuran eksplisit: ${use.slice(0, 120)}`
    );
  }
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

test("durasi pembuka 4,2-4,8 detik lewat tempo registry", () => {
  const templates = read("lib/templates.ts");
  const tempo = (threshold: string) => {
    const m = new RegExp(`threshold: "${threshold}", tempo: ([0-9.]+)`).exec(templates);
    assert.ok(m, threshold);
    return 6100 / Number(m[1]);
  };
  const kaca = tempo("glass-door");
  const sage = tempo("vine-gate");
  assert.ok(kaca >= 4200 && kaca <= 4800, `kaca ${kaca}ms`);
  assert.ok(sage >= 4200 && sage <= 4800, `sage ${sage}ms`);
});

test("cover prototipe, panel lebar, foreground settled membingkai", () => {
  const css = read("components/templates/pilots.module.css");
  assert.match(css, /\.taCoverSeal \{ order: 1; \}/);
  assert.match(css, /\.taGuestCard \{ order: 5; margin-top: auto; \}/);
  assert.match(css, /\.taCoverSeal \{ position: relative; width: 54px;/);
  assert.match(css, /aspect-ratio: 340 \/ 400;/);
  assert.match(css, /\.taDate \{[^}]*white-space: nowrap;/);
  assert.match(
    css,
    /\.taSettled \.taFore \{ transform: scale\(1\.06\) translateY\(2\.5%\); opacity: 0\.95; \}/
  );
});

test("section Kaca dan Sage dibedakan per dunia", () => {
  const css = read("components/templates/pilots.module.css");
  assert.match(css, /\.tamanKaca \.galleryItem \{ border-radius: 999px 999px 16px 16px;/);
  assert.match(css, /\.tamanSage \.galleryItem \{ border-radius: 999px 16px 999px 16px;/);
  assert.match(css, /\.tamanSage \.eventCard, \.tamanSage \.giftCard \{/);
  assert.match(css, /garden-bench slats/);
});
