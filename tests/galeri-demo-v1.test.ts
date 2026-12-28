import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: section galeri foto untuk semua demo,
// media diisi dari data demo V1 Fizah Hanif, grid foto disamakan
// persis grid V1, dan video galeri di-take out dari semua template
// selain V1 dan V4. Monogram Sakinah dan Ilustrasi Berdua tanpa
// foto: demo dan body-nya tidak menampilkan foto/galeri.
test("media demo generik diisi dari demo V1", () => {
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /const DEMO_V1_GALLERY/);
  assert.equal((catalog.match(/\/fizah-hanif\/gallery\/\d+\.webp/g) ?? []).length >= 14, true);
  assert.match(catalog, /galleryVideo: noPhoto \? "" : "\/fizah-hanif\/gallery-video\.mp4"/);
  assert.match(catalog, /heroVideo: noPhoto \? "" : "\/fizah-hanif\/hero-video\.mp4"/);
  assert.match(catalog, /spec\.photos\?\.bride \?\? "\/fizah-hanif\/Fizah\.webp"/);
  assert.match(catalog, /spec\.photos\?\.groom \?\? "\/fizah-hanif\/Hanif\.webp"/);
  // Monogram Sakinah dan Ilustrasi Berdua tanpa foto: galeri kosong.
  assert.match(catalog, /const noPhoto = version === "monogram-sakinah" \|\| version === "ilustrasi-berdua";/);
  assert.match(catalog, /gallery: noPhoto \? \[\] : gallery/);
  assert.match(catalog, /photo: noPhoto \? "" : bride/);
  assert.match(catalog, /photo: noPhoto \? "" : groom/);
  for (let i = 1; i <= 14; i += 1) {
    assert.equal(
      existsSync(new URL(`../public/fizah-hanif/gallery/${i}.webp`, import.meta.url)),
      true,
      `foto galeri V1 ${i} ada`
    );
  }
});

test("semua body template versi baru punya section galeri grid tanpa video", () => {
  const bodies = [
    "AnginBody", "BeludruBody", "EditorialBody", "HongBody",
    "KambojaBody", "KapelBody", "MihrabBody", "NoirBody", "PastelBody",
    "PrianganBody", "PucukBody", "SoganBody", "SongketBody", "SuratBody",
    "TamanKacaBody", "TamanSageBody", "TerakotaBody", "UlosBody",
  ];
  for (const body of bodies) {
    const src = read(`components/templates/${body}.tsx`);
    assert.match(src, /data\.media\.gallery\.length > 0 \? \(/, body);
    assert.match(src, /galleryGrid/, body);
    // Video galeri hanya milik V1/V4.
    assert.doesNotMatch(src, /galleryVideo/, body);
  }
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.doesNotMatch(engine, /galleryVideo/);
  assert.match(read("components/TemplateV1.tsx"), /data\.media\.galleryVideo/);
  assert.match(read("components/TemplateV4.tsx"), /data\.media\.galleryVideo/);
});

test("grid galeri semua template sama persis grid V1", () => {
  // Grid V1 (app/globals.css .gallery-grid): 3 kolom, gap
  // var(--space-sm) = 16px, thumbnail tinggi tetap 160px,
  // landscape melebar span 2 dengan tinggi yang sama.
  const globals = read("app/template.css") + read("app/globals.css");
  assert.match(globals, /\.gallery-grid \{\n  display: grid;\n  grid-template-columns: repeat\(3, 1fr\);\n  gap: var\(--space-sm\);/);
  assert.match(globals, /--space-sm: 16px;/);
  const cssFiles = [
    "anginBody", "beludruBody", "editorialBody", "hongBody",
    "kambojaBody", "kapelBody", "mihrabBody", "noirBody", "pastelBody",
    "prianganBody", "pucukBody", "soganBody", "songketBody", "suratBody",
    "tamanKacaBody", "tamanSageBody", "terakotaBody", "ulosBody", "pilots",
  ];
  for (const name of cssFiles) {
    const css = read(`components/templates/${name}.module.css`);
    const grid = css.match(/\.galleryGrid \{[^}]*\}/)?.[0] ?? "";
    assert.match(grid, /grid-template-columns: repeat\(3, 1fr\)/, name);
    assert.match(grid, /gap: 16px/, name);
    const item = css.match(/\.galleryItem \{[^}]*\}/)?.[0] ?? "";
    assert.match(item, /height: 160px/, name);
    assert.doesNotMatch(item, /aspect-ratio/, name);
    // Keputusan user 2026-12-25: grid galeri tanpa outline.
    assert.doesNotMatch(item, /outline/, name);
    const wide = css.match(/\.galleryWide \{[^}]*\}/)?.[0] ?? "";
    assert.match(wide, /grid-column: span 2/, name);
    assert.match(wide, /height: 160px/, name);
    assert.doesNotMatch(css, /\.galleryVideo/, name);
  }
});

test("Ilustrasi Berdua tanpa foto seperti Monogram Sakinah", () => {
  const body = read("components/templates/IlustrasiBody.tsx");
  assert.doesNotMatch(body, /data\.media\.gallery/);
  assert.doesNotMatch(body, /person\.photo/);
  assert.doesNotMatch(body, /storyPhoto|personPhoto|galleryGrid|heroVideoWrap/);
  assert.match(body, /personIllustration/);
  assert.match(body, /ilustrasi-wanita\.webp/);
  assert.match(body, /ilustrasi-pria\.webp/);
  const css = read("components/templates/ilustrasiBody.module.css");
  assert.doesNotMatch(css, /\.gallery|\.personPhoto|\.storyPhoto|\.heroVideo/);
  const sakinah = read("components/templates/SakinahBody.tsx");
  assert.doesNotMatch(sakinah, /data\.media\.gallery/);
  assert.doesNotMatch(sakinah, /person\.photo/);
  assert.match(sakinah, /ilustrasi-wanita-syari\.webp/);
  assert.match(sakinah, /ilustrasi-pria-syari\.webp/);
});
