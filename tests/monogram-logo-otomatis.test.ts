import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { coupleInitials, MONOGRAM_THEME } from "../lib/monogram.ts";

const read = (path: string) => readFileSync(path, "utf8");

test("inisial monogram dari nama mempelai, pria lalu wanita", () => {
  assert.deepEqual(coupleInitials("Raymond", "Lusi"), ["R", "L"]);
  assert.deepEqual(coupleInitials("bima", "alya"), ["B", "A"]);
  assert.deepEqual(coupleInitials("  Rizky", "Nadia"), ["R", "N"]);
  assert.deepEqual(coupleInitials("", ""), ["", ""]);
});

test("font monogram sesuai tema V1 dan V4", () => {
  assert.match(MONOGRAM_THEME.v1.fontFamily, /Collina-Regular/);
  assert.match(MONOGRAM_THEME.v4.fontFamily, /Dream-Avenue/);
});

test("logo upload manual menang, kosong jadi monogram putih tanpa &", () => {
  const component = read("components/CoupleLogo.tsx");
  assert.match(component, /resolveLogoMode\(mode, logo\) === "upload"/);
  assert.match(component, /color:color\|\|t\.color/);
  assert.doesNotMatch(component, /&amp;|>\s*&\s*</);
  for (const [file, theme, slots] of [
    ["components/TemplateV1.tsx", "v1", 4],
    ["components/TemplateV4.tsx", "v4", 5],
  ] as const) {
    const source = read(file);
    assert.equal(source.split(`theme="${theme}"`).length - 1, slots, file);
    assert.doesNotMatch(source, /\{data\.media\.logo &&/, file);
  }
});

test("demo V4 logo kosong agar monogram otomatis tampil", () => {
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /logoMode: "auto", \/\/ monogram inisial otomatis V4/);
  assert.doesNotMatch(catalog, /logo_k0tdlxahwz/);
});

test("mode logo tersimpan dan pilihan Upload/Otomatis ada di form buat/edit", async () => {
  const { resolveLogoMode } = await import("../lib/monogram.ts");
  assert.equal(resolveLogoMode("auto", "https://x/logo.png"), "auto");
  assert.equal(resolveLogoMode("upload", ""), "upload");
  assert.equal(resolveLogoMode(undefined, "https://x/logo.png"), "upload");
  assert.equal(resolveLogoMode(undefined, ""), "auto");
  const panel = read("app/admin/LogoModePanel.tsx");
  assert.match(panel, /Logo Otomatis/);
  assert.match(panel, /Upload Logo/);
  assert.match(panel, /Logo upload lama tetap tersimpan/);
  for (const form of ["app/admin/new/page.tsx", "app/admin/edit/[slug]/page.tsx"]) {
    const source = read(form);
    assert.match(source, /<LogoModePanel/, form);
    assert.equal(source.split("logoMode: media.logoMode").length - 1, 2, form);
  }
  const component = read("components/CoupleLogo.tsx");
  assert.match(component, /resolveLogoMode\(mode, logo\) === "upload"/);
});

test("Konfigurasi berisi agama resmi, Dengan/Tanpa Foto, dan logo; Tanpa Foto tidak menghapus data", async () => {
  const { withInvitationDefaults } = await import("../lib/event-date.ts");
  const stored = {
    couple: { bride: { photo: "bride.jpg" }, groom: { photo: "groom.jpg" } },
    media: {
      photoMode: "no-photo", heroVideo: "hero.mp4", openingPhoto: "open.jpg",
      galleryVideo: "gal.mp4", quote: { text: "x", ref: "y", background: "q.jpg" },
      story: [{ src: "s.jpg", subtitle: "kisah" }],
      gallery: [{ src: "g.jpg", isLandscape: false }],
    },
  };
  const shown = withInvitationDefaults(stored) as typeof stored;
  assert.equal(shown.couple.bride.photo, "");
  assert.equal(shown.media.heroVideo, "");
  assert.deepEqual(shown.media.gallery, []);
  assert.equal(stored.couple.bride.photo, "bride.jpg", "data tersimpan tidak diubah");
  assert.equal(stored.media.gallery.length, 1);
  for (const form of ["app/admin/new/page.tsx", "app/admin/edit/[slug]/page.tsx"]) {
    const source = read(form);
    const config = source.slice(source.indexOf('title="Konfigurasi"'), source.indexOf('title="Mempelai"'));
    assert.match(config, /<ReligiousPresetPanel/, form);
    assert.match(config, /<PhotoModePanel/, form);
    assert.match(config, /<LogoModePanel/, form);
    assert.equal(source.split("photoMode: media.photoMode").length - 1, 2, form);
  }
});
