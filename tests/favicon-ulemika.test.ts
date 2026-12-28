import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Favicon Ulemika untuk Google Search.
 * Penyebab ikon globe generik: metadata hanya menunjuk mark SVG
 * 402x300 (tidak persegi, dan Google Search tidak menerima SVG
 * sebagai favicon), tanpa favicon.ico/PNG persegi dan tanpa manifest.
 * Test ini mengunci rujukan ikon raster persegi di metadata root
 * (berlaku semua halaman publik) dan manifest.
 */
const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("metadata root merujuk favicon ICO dan PNG persegi, bukan SVG saja", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /url: "\/favicon\.ico", sizes: "48x48"/);
  assert.match(layout, /url: "\/icon-192\.png", sizes: "192x192"/);
  assert.match(layout, /url: "\/icon-512\.png", sizes: "512x512"/);
  assert.match(
    layout,
    /url: "\/apple-touch-icon\.png", sizes: "180x180"/,
  );
  assert.match(layout, /manifest: "\/manifest\.webmanifest"/);
  assert.doesNotMatch(
    layout,
    /icons: \{[\s\S]*?ulemika-mark-berwarna\.svg[\s\S]*?\},/,
    "ikon metadata tidak boleh kembali ke mark SVG tidak persegi",
  );
});

test("manifest memakai ikon PNG persegi 192 dan 512", () => {
  const manifest = read("app/manifest.ts");
  assert.match(manifest, /src: "\/icon-192\.png",\s+sizes: "192x192"/);
  assert.match(manifest, /src: "\/icon-512\.png",\s+sizes: "512x512"/);
  assert.match(manifest, /short_name: "Ulemika"/);
});
