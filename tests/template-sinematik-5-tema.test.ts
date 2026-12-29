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
