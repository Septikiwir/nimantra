import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  CATALOG_CATEGORY_PRICE,
  getTemplateMeta,
  templateCatalogPrice,
  templateTier,
} from "../lib/templates.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const IDS = [
  "lengkung-krem",
  "kelabu-bokeh",
  "atelier-zaitun",
  "galeri-monokrom",
  "panggung-noir",
] as const;

test("5 tema baru kategori Sinematik Video, harga kategori, tier Signature", () => {
  for (const id of IDS) {
    const meta = getTemplateMeta(id);
    assert.ok(meta, id);
    assert.equal(meta.category, "Sinematik Video", id);
    assert.equal(meta.family, "cinematic", id);
    assert.equal(meta.photoRequirement, "required", id);
    assert.deepEqual(templateCatalogPrice(id), CATALOG_CATEGORY_PRICE["Sinematik Video"], id);
    assert.equal(templateCatalogPrice(id).price, 249000, id);
    assert.equal(templateTier(id), "signature", id);
    assert.equal(meta.capabilities.heroVideo, true, id);
    assert.equal(meta.capabilities.galleryVideo, true, id);
  }
});

test("struktur V1/V4 lengkap di komponen Sinematik", () => {
  const src = read("components/templates/SinematikTemplates.tsx");
  for (const needle of [
    "Buka Undangan",
    "data.media.heroVideo",
    "data.media.galleryVideo",
    "buildMiniCalendar(data.event.date)",
    "resolveInvitationCopy",
    "submitGuestRsvp",
    "submitGuestWish",
    "fetchGuestWishes",
    "Kami yang berbahagia",
    "BrandLogo",
    "CoupleLogo",
  ]) {
    assert.ok(src.includes(needle), needle);
  }
  assert.doesNotMatch(src, /Lewati|dressCode|Dress Code/);
  const css = read("components/templates/sinematik.module.css");
  for (const cls of [".lengkung", ".bokeh", ".atelier", ".galeri", ".noir"]) {
    assert.ok(css.includes(cls), cls);
  }
  assert.match(css, /\.noir \.field[^{]*\{[^}]*border-bottom/);
  assert.doesNotMatch(css, /animation-fill-mode:\s*both/);
});

test("wiring tamu, katalog/demo, admin preview, SQL tier", () => {
  for (const surface of [
    "app/[slug]/[template]/page.tsx",
    "app/CatalogPreview.tsx",
    "app/admin/InvitationPreview.tsx",
  ]) {
    const src = read(surface);
    for (const id of IDS) assert.ok(src.includes(id), `${surface} ${id}`);
  }
  const sql = read("supabase/template_sinematik_5_tema.sql");
  for (const id of IDS) assert.ok(sql.includes(`'${id}'`), `sql ${id}`);
  for (const id of IDS) {
    assert.ok(
      existsSync(new URL(`../public/orbit-covers/${id}.webp`, import.meta.url)),
      `orbit cover ${id}`
    );
  }
});

test("audit live: treatment foto semua section, bentuk foto beda, kontras tombol, pill demo", () => {
  const css = read("components/templates/sinematik.module.css");
  // Grayscale/duotone per tema berlaku ke semua foto section, bukan cover saja.
  for (const cls of [".bokeh", ".galeri", ".noir"]) {
    assert.match(css, new RegExp(`\\${cls} \\{ --photo-filter: grayscale`), cls);
  }
  for (const sel of [".coverBg img", ".heroMedia video", ".personPhoto img", ".storyPhoto img", ".galleryItem img", ".galleryVideo video", ".lightbox img"]) {
    assert.ok(css.includes(sel), sel);
  }
  assert.match(css, /filter: var\(--photo-filter\)/);
  // Bentuk foto section berbeda per tema.
  assert.match(css, /\.lengkung \.personPhoto[^{]*\{[^}]*999px 999px 18px 18px/);
  assert.match(css, /\.bokeh \.personPhoto \{[^}]*border-radius: 50%/);
  assert.match(css, /\.atelier \.personPhoto[^{]*\{[^}]*box-shadow: 12px 12px 0/);
  assert.match(css, /\.galeri \.personPhoto[^{]*\{[^}]*border: 12px solid #fff/);
  assert.match(css, /\.noir \.personPhoto[^{]*\{[^}]*clip-path: polygon/);
  // Tombol berlatar pekat, kontras di atas foto.
  assert.match(css, /\.bokeh \.openBtn \{ background: rgba\(10,10,10,\.68\)/);
  assert.match(css, /\.noir \.pillBtn \{ background: #fff; color: #0a0a0a/);
  // Pill demo bersama seluruh template: satu baris ringkas di tengah
  // bawah seperti template lain, tidak menimpa monogram cover di atas.
  const preview = read("app/CatalogPreview.tsx");
  assert.match(preview, /data-demo-pill="true"[\s\S]{0,1000}bottom: 10/);
  assert.match(preview, /data-demo-pill="true"[\s\S]{0,1000}whiteSpace: "nowrap"/);
  assert.doesNotMatch(preview, /data-demo-pill="true"[\s\S]{0,1000}top: 12/);
});

test("musik demo/tamu sama seperti template lain, preview katalog senyap", () => {
  const src = read("components/templates/SinematikTemplates.tsx");
  // Demo memakai preview=true + demo=true; gerbang harus
  // (!preview || demo) seperti InvitationEngine, bukan !preview saja.
  assert.match(src, /const canPlayMusic = Boolean\(data\.media\.music\) && \(!preview \|\| demo\) && !coverOnly/);
  assert.doesNotMatch(src, /data\.media\.music && !preview/);
  assert.match(src, /\{canPlayMusic \? \([\s\S]*?<audio ref=\{audioRef\} src=\{data\.media\.music\} loop preload="none" \/>/);
  // Autoplay setelah Buka Undangan (gestur klik + effect opened),
  // tombol jeda/putar, jeda saat tab tersembunyi.
  assert.match(src, /if \(canPlayMusic\) \{\s*audioRef\.current\?\.play\(\)/);
  assert.match(src, /if \(!canPlayMusic \|\| !opened\) return;/);
  assert.match(src, /aria-label=\{playing \? "Jeda musik" : "Putar musik"\}/);
  assert.match(src, /aria-pressed=\{playing\}/);
  assert.match(src, /visibilitychange/);
  // Trek demo sama seperti template lain.
  const preview = read("app/CatalogPreview.tsx");
  assert.match(preview, /music: "\/fizah-hanif\/music\.m4a"/);
  // Tombol sejajar kolom demo 430px seperti template versi baru.
  const css = read("components/templates/sinematik.module.css");
  assert.match(css, /\.musicBtn \{[^}]*right: max\(16px, calc\(50% - 215px \+ 16px\)\)/);
});
