import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const globals = readFileSync("app/globals.css", "utf8");
const template = readFileSync("app/template.css", "utf8");
const templateFonts = readFileSync("lib/template-fonts.ts", "utf8");
const layout = readFileSync("app/layout.tsx", "utf8");

test("CSS template tidak lagi di globals homepage", () => {
  assert.ok(!globals.includes(".opening-screen"));
  assert.ok(!globals.includes(".v2-theme"));
  assert.ok(!globals.includes("Dream-Avenue"));
  assert.ok(template.includes(".opening-screen"));
  assert.ok(template.includes(".v2-theme"));
  // Toast + base tetap global untuk semua permukaan.
  assert.ok(globals.includes(".custom-toast"));
  assert.ok(layout.includes("./globals.css"));
  assert.ok(!layout.includes("template.css"));
});

test("font lokal swap dan hanya permukaan template yang memuat CSS template", () => {
  assert.equal((template.match(/font-display: swap/g) ?? []).length, 2);
  assert.ok(templateFonts.includes('import "../app/template.css"'));
  for (const surface of [
    "app/CatalogPreview.tsx",
    "app/[slug]/[template]/page.tsx",
    "app/admin/InvitationPreview.tsx",
    "app/fizah-hanif/page.tsx",
    "app/admin/LogoModePanel.tsx",
  ]) {
    assert.ok(readFileSync(surface, "utf8").includes("template-fonts"), surface);
  }
});

test("preload font lokal selektif V1/V4 saja", () => {
  const guest = readFileSync("app/[slug]/[template]/page.tsx", "utf8");
  assert.ok(guest.includes('decision.render === "v1"'));
  assert.ok(guest.includes("/Collina-Regular.otf"));
  assert.ok(guest.includes("/FontsFree-Net-Dream-Avenue.ttf"));
  assert.ok(guest.includes('rel="preload"'));
});

test("GA gtag baru dimuat setelah aksi pertama, event tetap antre", () => {
  const ga = readFileSync("app/GoogleAnalytics.tsx", "utf8");
  assert.ok(ga.includes("!interacted"));
  for (const event of ["pointerdown", "keydown", "touchstart", "wheel", "scroll"]) {
    assert.ok(ga.includes(`"${event}"`), event);
  }
  assert.ok(ga.includes("dataLayer"));
  // html-to-image tidak lagi statis di template; dimuat saat tombol ditekan.
  for (const file of [
    "app/fizah-hanif/page.tsx",
    "components/TemplateV1.tsx",
    "components/TemplateV4.tsx",
    "components/templates/InvitationEngine.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.ok(!source.includes('from "html-to-image"'), file);
    assert.ok(source.includes('import("html-to-image")'), file);
  }
});
