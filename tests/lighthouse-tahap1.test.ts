import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Lighthouse Tahap 1 — putus rantai bundle homepage.
 * Invariant: homepage tidak mengimpor CatalogPreview/template/font
 * secara statis; showcase interaktif + pratinjau katalog + panel
 * WhatsApp dimuat lazy dengan placeholder berukuran sama (anti-CLS);
 * pil WhatsApp tetap statis HTML/CSS. Tampilan/fungsi/SEO tidak berubah.
 */
const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("snapshot fitur inti modul data kecil, tanpa impor template/font", () => {
  const snapshot = read("lib/demo-feature-snapshot.ts");
  assert.match(snapshot, /export function getDemoFeatureSnapshot/);
  assert.doesNotMatch(snapshot, /^import[^\n]*(CatalogPreview|template-fonts|components\/Template)/m);
  // Nilai sama dengan dummyData("sogan-keraton") + demo V1 di CatalogPreview.
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /bride: \{ short: "Raras"/);
  assert.match(catalog, /daysAhead: 91/);
  assert.match(snapshot, /coupleLabel: "Raras & Galih"/);
  assert.match(snapshot, /SOGAN_DAYS_AHEAD = 91/);
  assert.match(snapshot, /bank: "BCA"/);
  assert.doesNotMatch(catalog, /getDemoFeatureSnapshot/);
});

test("homepage tidak mengimpor CatalogPreview/showcase secara statis", () => {
  const client = read("app/LandingClient.tsx");
  assert.doesNotMatch(client, /from "\.\/CatalogPreview"/);
  assert.doesNotMatch(client, /from "\.\/HeroOrbitShowcase"/);
  assert.doesNotMatch(client, /import \{ CoreFeatureStage/);
  assert.match(client, /LazyHeroOrbitShowcase/);
  assert.match(client, /LazyCoreFeatureStage/);
  assert.match(client, /from "@\/lib\/demo-feature-snapshot"/);
  const grid = read("app/CatalogGrid.tsx");
  assert.doesNotMatch(grid, /from "\.\/CatalogPreview"/);
  assert.match(grid, /LazyCatalogPreview/);
});

test("showcase lazy: IntersectionObserver + placeholder sama ukuran", () => {
  const lazy = read("app/LazyLandingShowcase.tsx");
  assert.match(lazy, /IntersectionObserver/);
  assert.match(lazy, /ssr: false/);
  assert.match(lazy, /className=\{styles\.heroOrbit\}/);
  assert.match(lazy, /className=\{styles\.featureStage\}/);
  const preview = read("app/LazyCatalogPreview.tsx");
  assert.match(preview, /IntersectionObserver/);
  assert.match(preview, /rootMargin: "240px 0px"/);
  assert.match(preview, /styles\.catalogPhone/);
  assert.match(preview, /styles\.catalogScreen/);
  assert.match(preview, /styles\.catalogSkeleton/);
});

test("floating WhatsApp: pil statis duluan, panel lazy setelah idle/aksi", () => {
  const lazy = read("app/LazyFloatingWhatsapp.tsx");
  // Pil statis markup sama dengan widget penuh.
  assert.match(lazy, /data-wa-pill="true"/);
  assert.match(lazy, /Gratis Konsultasi!/);
  assert.match(lazy, /trackWa\(\s*"floating-pill"/);
  // Chunk panel dimuat idle/aksi pertama/event kartu tema.
  assert.match(lazy, /requestIdleCallback/);
  assert.match(lazy, /OPEN_WHATSAPP_PANEL_EVENT/);
  assert.match(lazy, /import\("\.\/FloatingWhatsapp"\)/);
  assert.match(lazy, /initialPanelOpen/);
  // Footer + demo memasang versi lazy; widget penuh terpisah.
  assert.match(read("app/LandingChrome.tsx"), /<LazyFloatingWhatsapp content=\{content\} \/>/);
  assert.match(read("app/demo/[template]/DemoView.tsx"), /<LazyFloatingWhatsapp/);
  assert.match(read("app/FloatingWhatsapp.tsx"), /export function FloatingWhatsapp/);
});
