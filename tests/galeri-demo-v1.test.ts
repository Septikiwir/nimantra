import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: section galeri foto seperti V1/V4
// (video galeri + grid foto) untuk semua demo, media diisi dari
// data demo V1 Fizah Hanif.
test("media demo generik diisi dari demo V1", () => {
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /const DEMO_V1_GALLERY/);
  assert.equal((catalog.match(/\/fizah-hanif\/gallery\/\d+\.webp/g) ?? []).length >= 14, true);
  assert.match(catalog, /galleryVideo: noPhoto \? "" : "\/fizah-hanif\/gallery-video\.mp4"/);
  assert.match(catalog, /heroVideo: noPhoto \? "" : "\/fizah-hanif\/hero-video\.mp4"/);
  assert.match(catalog, /spec\.photos\?\.bride \?\? "\/fizah-hanif\/Fizah\.webp"/);
  assert.match(catalog, /spec\.photos\?\.groom \?\? "\/fizah-hanif\/Hanif\.webp"/);
  // Monogram Sakinah tetap syar'i: galeri kosong.
  assert.match(catalog, /gallery: noPhoto \? \[\] : gallery/);
  for (let i = 1; i <= 14; i += 1) {
    assert.equal(
      existsSync(new URL(`../public/fizah-hanif/gallery/${i}.webp`, import.meta.url)),
      true,
      `foto galeri V1 ${i} ada`
    );
  }
});

test("semua body template versi baru punya section galeri video + grid", () => {
  const bodies = [
    "AnginBody", "BeludruBody", "EditorialBody", "HongBody", "IlustrasiBody",
    "KambojaBody", "KapelBody", "MihrabBody", "NoirBody", "PastelBody",
    "PrianganBody", "PucukBody", "SoganBody", "SongketBody", "SuratBody",
    "TamanKacaBody", "TamanSageBody", "TerakotaBody", "UlosBody",
  ];
  for (const body of bodies) {
    const src = read(`components/templates/${body}.tsx`);
    assert.match(src, /data\.media\.gallery\.length > 0 \|\| data\.media\.galleryVideo/, body);
    assert.match(src, /galleryGrid/, body);
  }
});
