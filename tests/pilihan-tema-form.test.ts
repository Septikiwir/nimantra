import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validateLeadInput } from "../lib/lead-validation.ts";
import {
  normalizeThemeCategory,
  THEME_CATEGORY_OPTIONS,
} from "../lib/theme-category-options.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("pilihan tema form sama dengan empat kategori katalog", () => {
  assert.deepEqual(
    THEME_CATEGORY_OPTIONS.map((option) => [option.label, option.catalogCategory]),
    [
      ["Minimalis", "Minimalis"],
      ["Adat Nusantara", "Adat"],
      ["Mewah", "Mewah"],
      ["Sinematik Video", "Sinematik Video"],
    ]
  );
  assert.equal(normalizeThemeCategory("Adat"), "Adat Nusantara");
  assert.equal(normalizeThemeCategory("Paket Favorit"), "Adat Nusantara");
  assert.equal(normalizeThemeCategory("Luxury & Sinematik"), "Sinematik Video");
  assert.equal(normalizeThemeCategory("Paket Baru"), null);
});

test("semua form pesanan dan simulator memakai kategori katalog, bukan paket", () => {
  const chrome = read("app/LandingChrome.tsx");
  const simulator = read("app/vendor/VendorInteractiveHub.tsx");
  const adminLanding = read("app/admin/landing/page.tsx");
  assert.match(chrome, /Pilihan Tema Undangan/);
  assert.match(chrome, /THEME_CATEGORY_OPTIONS\.map/);
  assert.match(chrome, /content\.catalogPrices\[option\.catalogCategory\]\.price/);
  assert.doesNotMatch(chrome, /Pilihan Paket|packageName|content\.packages/);
  assert.match(simulator, /THEME_CATEGORY_OPTIONS\.map/);
  assert.match(simulator, /catalogPrices\[option\.catalogCategory\]\.price/);
  assert.doesNotMatch(simulator, /LandingPackage|safePackages/);
  assert.doesNotMatch(adminLanding, /Pilihan Paket Form|landing-packages/);
});

test("lead baru menyimpan tema; kiriman paket lama dinormalkan", () => {
  const fresh = validateLeadInput({
    kind: "order",
    source: "landing-cta",
    name: "Alya",
    whatsapp: "081234567890",
    themeCategory: "Mewah",
  });
  assert.ok(fresh.ok);
  if (fresh.ok) assert.equal(fresh.value.payload.themeCategory, "Mewah");

  const legacy = validateLeadInput({
    kind: "order",
    source: "about-us",
    name: "Alya",
    whatsapp: "081234567890",
    themeCategory: "Floral Romantis",
    packageName: "Paket Favorit",
  });
  assert.ok(legacy.ok);
  if (legacy.ok) {
    assert.equal(legacy.value.payload.themeCategory, "Mewah");
    assert.equal(legacy.value.payload.packageName, undefined);
  }

  assert.equal(
    validateLeadInput({
      kind: "order",
      source: "contact-us",
      name: "Alya",
      whatsapp: "081234567890",
      themeCategory: "Kategori Karangan",
    }).ok,
    false
  );
});

test("admin lead menampilkan pilihan tema dan menandai paket data lama", () => {
  const admin = read("app/admin/leads/page.tsx");
  assert.match(admin, /themeCategory: "Pilihan tema undangan"/);
  assert.match(admin, /\["Tema undangan", p\.themeCategory\]/);
  assert.match(admin, /packageName: "Paket \(data lama\)"/);
});
