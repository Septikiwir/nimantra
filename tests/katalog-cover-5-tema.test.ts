import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const IDS = [
  "lengkung-krem",
  "kelabu-bokeh",
  "atelier-zaitun",
  "galeri-monokrom",
  "panggung-noir",
] as const;

// Audit cover katalog 2026-12-29: cover 5 tema baru terpotong di kartu
// katalog karena min-height:100dvh mengukur viewport browser, bukan
// stage ponsel 390x694 — nama dan tombol Buka Undangan jatuh di luar
// kartu pada layar desktop tinggi. Satuan container (cqh/cqw) mengukur
// stage katalog/pratinjau admin dan jatuh ke viewport kecil di tamu/demo.
test("cover sinematik memakai satuan container, bukan dvh/vw viewport", () => {
  const css = read("components/templates/sinematik.module.css");
  assert.doesNotMatch(css, /\ddvh|\dvw/, "dvh/vw membuat cover terpotong di kartu katalog");
  assert.match(css, /\.cover \{\n  position: relative;\n  min-height: 100cqh;/);
  assert.match(css, /100cqh/);
  assert.match(css, /cqw/);
});

test("stage katalog adalah container 390x694 untuk satuan cqh/cqw", () => {
  const css = read("app/page.module.css");
  const stage = css.match(/\.catalogStage \{([^}]*)\}/)?.[1] ?? "";
  assert.match(stage, /container-type: size;/);
  // Skeleton di rangka ponsel navy harus berteks terang.
  const skeleton = css.match(/\.catalogSkeleton \{([^}]*)\}/)?.[1] ?? "";
  assert.match(skeleton, /color: #fff;/);
});

// Nama cover Kelabu Bokeh/Panggung Noir adalah h1 di atas foto gelap;
// aturan h1 landing mengalahkan warisan warna cover di kartu katalog
// sehingga nama tampil gelap. Warna putih ditegaskan di tema.
test("nama cover bokeh/noir putih di atas foto gelap", () => {
  const css = read("components/templates/sinematik.module.css");
  assert.match(css, /\.bokeh \.coverNames, \.noir \.coverNames \{ color: #fff; \}/);
});

// Placeholder lazy 5 tema baru sebelumnya menunjuk
// /templates/<slug>/landscape-v2.webp + frame-v2.webp yang tidak ada
// (404): kartu tampil rangka navy kosong sebelum chunk template tiba.
// Placeholder-nya thumbnail cover orbit yang sama persis dengan katalog.
test("placeholder katalog 5 tema baru memakai orbit-cover yang ada", () => {
  const src = read("app/LazyCatalogPreview.tsx");
  for (const id of IDS) {
    assert.ok(src.includes(`"${id}"`), id);
    const thumb = statSync(new URL(`../public/orbit-covers/${id}.webp`, import.meta.url));
    assert.ok(thumb.size > 8 * 1024, `${id} thumbnail orbit ${thumb.size} byte`);
  }
  assert.match(src, /sinematikBaru\s*\?\s*`\/orbit-covers\/\$\{props\.version\}\.webp`/);
  assert.match(src, /props\.version === "v4" \|\| sinematikBaru/);
});

// User 2026-12-29: cover kelima tema center dan kontras seperti contoh,
// background video sama V1/V4 sudah ada begitu undangan dibuka, dan
// animasi cover terbuka mirip V1/V4 (meluncur ke atas 1 detik).
test("cover center, video latar tetap, animasi buka meluncur ke atas", () => {
  const css = read("components/templates/sinematik.module.css");
  const tsx = read("components/templates/SinematikTemplates.tsx");
  assert.match(css, /\.coverInner, \.bokeh \.coverInner, \.atelier \.coverInner \{ align-items: center; text-align: center;/);
  assert.match(css, /\.coverOpened \{ transform: translateY\(-105%\); opacity: 0; pointer-events: none; \}/);
  assert.match(css, /transition: transform 1s cubic-bezier\(\.82,\.01,\.18,1\)/);
  assert.match(css, /\.fixedBgVideo \{ position: fixed;/);
  assert.match(tsx, /styles\.fixedBgVideo/);
  assert.match(tsx, /coverOpened/);
  // Video latar tidak bocor ke pratinjau katalog/admin yang inert.
  assert.match(tsx, /const showFixedBg = !preview \|\| demo;/);
});

// User 2026-12-29: cover Kelabu terlihat abu-abu polos saat foto belum
// termuat karena latar cadangan terang; cover foto gelap wajib gelap.
test("latar cadangan cover foto gelap tidak abu-abu pucat", () => {
  const css = read("components/templates/sinematik.module.css");
  assert.match(css, /\.bokeh \.cover, \.noir \.cover \{ background: #232323; \}/);
});
