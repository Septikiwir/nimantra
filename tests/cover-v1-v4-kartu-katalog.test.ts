import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Perbaikan 2026-12-24: cover V1 Sage Romantis dan V4 Emerald Premium
// di kartu katalog terpotong (logo separuh, tombol Buka Undangan di
// luar kartu) karena .opening-screen .screen memaksa min-height:
// 100vh — tinggi viewport browser — di dalam stage kartu 9:16
// (390x694). Kartu katalog harus menahan cover mengisi stage persis,
// sama seperti penahan pratinjau admin. Cover undangan asli (tamu)
// tetap fixed 100vh dan tidak diubah.
test("kartu katalog menahan cover V1/V4 mengisi stage 9:16", () => {
  const css = read("app/page.module.css");
  assert.match(
    css,
    /\.catalogStage :global\(\.opening-screen\) \{[^}]*position: absolute;[^}]*inset: 0;[^}]*height: 100%;[^}]*\}/,
    "opening-screen di kartu katalog harus absolute mengisi stage"
  );
  assert.match(
    css,
    /\.catalogStage :global\(\.opening-screen\)::after \{[^}]*position: absolute;[^}]*\}/,
    "lapisan grain opening-screen harus ikut tertahan di kartu"
  );
  assert.match(
    css,
    /\.catalogStage :global\(\.opening-screen \.screen\) \{[^}]*min-height: 100%;[^}]*height: 100%;[^}]*max-width: 100%;[^}]*\}/,
    ".screen cover di kartu katalog tidak boleh memaksa 100vh"
  );
});

// Perbaikan 2026-12-24 (screenshot demo V4 dari user): video
// background V1/V4 di demo seperti terhalang — bagian penutup hijau
// menutupi video, video hanya terlihat di strip bawah. Penyebabnya
// pembungkus demo berlatar gradien hijau: .fixed-bg-video memakai
// z-index: -1, dan latar blok pembungkus melukis di atas keturunan
// z-index negatif. Pembungkus demo harus stacking context
// (position: relative + zIndex: 0) supaya video melukis di atas
// latar hijau tetapi tetap di bawah konten, seperti halaman tamu.
test("pembungkus demo tidak menutupi video background V1/V4", () => {
  const tsx = read("app/CatalogPreview.tsx");
  const demo = tsx.slice(tsx.indexOf("export function DemoInvitation"));
  assert.match(
    demo,
    /minHeight: "100dvh",[\s\S]*?position: "relative",\s*zIndex: 0,[\s\S]*?linear-gradient\(180deg, #173524/,
    "pembungkus demo harus stacking context di atas latar hijaunya"
  );
  const css = read("app/template.css");
  assert.match(css, /\.fixed-bg-video \{[^}]*position: fixed;[^}]*z-index: -1;/);
});

test("cover undangan asli V1/V4 tetap fixed sepenuh layar tamu", () => {
  const css = read("app/template.css");
  assert.match(css, /\.opening-screen \{[^}]*position: fixed;[^}]*inset: 0;/);
  assert.match(css, /\.opening-screen \.screen \{[^}]*min-height: 100vh;/);
});
