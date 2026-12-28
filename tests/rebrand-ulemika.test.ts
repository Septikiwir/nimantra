import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { normalizeLandingContent } from "../lib/landing-content.ts";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

test("rebranding ulemika: aset logo nomor 1 tersedia semua variasi", () => {
  for (const tone of ["berwarna", "putih", "hitam", "negatif"]) {
    assert.ok(existsSync(join(root, `public/brand/ulemika-${tone}.svg`)), tone);
    assert.ok(existsSync(join(root, `public/brand/ulemika-mark-${tone}.svg`)), `mark ${tone}`);
  }
  // Favicon metadata memakai ikon raster persegi (Google Search tidak
  // menerima SVG); mark SVG tetap aset brand di public/brand.
  assert.match(read("app/layout.tsx"), /\/icon-512\.png/);
});

test("rebranding ulemika: semua template memakai logo di penutup", () => {
  const bodies = readdirSync(join(root, "components/templates")).filter((f) =>
    f.endsWith("Body.tsx")
  );
  assert.equal(bodies.length, 20);
  for (const body of bodies) {
    assert.match(read(`components/templates/${body}`), /<BrandLogo /, body);
  }
  assert.match(read("components/templates/InvitationEngine.tsx"), /<BrandLogo /);
  assert.match(read("components/TemplateV1.tsx"), /<BrandLogo tone="putih"/);
  assert.match(read("components/TemplateV4.tsx"), /<BrandLogo tone="putih"/);
});

test("rebranding ulemika: page utama memakai logo, bukan kotak huruf N", () => {
  for (const rel of [
    "app/LandingChrome.tsx",
    "app/dashboard/MemberShell.tsx",
    "app/admin/AdminLayoutClient.tsx",
    "app/login/LoginForm.tsx",
    "app/onboarding/page.tsx",
    "app/[slug]/[template]/GuestShell.tsx",
  ]) {
    assert.match(read(rel), /<BrandLogo /, rel);
  }
});

test("rebranding ulemika: dokumen CMS lama disamakan saat dibaca", () => {
  const content = normalizeLandingContent({
    hero: { subtitle: "Undangan digital dari Nimantra untuk hari bahagia." },
    faqs: [{ category: "Umum", question: "Apa itu Nimantra?", answer: "Tim Nimantra membantu." }],
  });
  assert.match(content.hero.subtitle, /Ulemika/);
  assert.doesNotMatch(JSON.stringify(content), /Nimantra(?!\\.id|\\.vercel\\.app)/);
});
