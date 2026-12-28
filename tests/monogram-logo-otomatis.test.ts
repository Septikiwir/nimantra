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
  assert.match(component, /if \(logo\)/);
  assert.match(component, /color: "#fff"/);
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
  assert.match(catalog, /logo: "", \/\/ kosong: monogram inisial otomatis V4/);
  assert.doesNotMatch(catalog, /logo_k0tdlxahwz/);
});
