import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Lighthouse Tahap 4–5 — kode non-kritis paling belakang + pulau
 * interaktif. Invariant: tidak ada library pihak ketiga/non-kritis
 * di bundle awal (QR dynamic saat modal dibuka, GA setelah aksi
 * pertama), shell landing server component dengan pulau interaktif
 * per section, helper FAQ/schema dari modul kecil tanpa data dummy
 * CMS, dan data ucapan undangan diambil saat section-nya mendekati
 * viewport. Tampilan/fungsi/SEO tidak berubah.
 */
const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("tahap 4: QR dynamic saat modal dibuka, bukan impor statis", () => {
  for (const p of [
    "components/TemplateV1.tsx",
    "components/TemplateV4.tsx",
    "components/templates/InvitationEngine.tsx",
    "app/fizah-hanif/page.tsx",
  ]) {
    const src = read(p);
    assert.doesNotMatch(src, /from "qrcode\.react"/, p);
    assert.match(src, /LazyQrCode/, p);
  }
  const lazy = read("components/LazyQrCode.tsx");
  assert.match(lazy, /import\("qrcode\.react"\)/);
  // Placeholder berukuran persis sama dengan QR (anti-CLS).
  assert.match(lazy, /width: size, height: size/);
});

test("tahap 4: musik preload none, html-to-image dynamic saat tombol ditekan", () => {
  for (const p of [
    "components/TemplateV1.tsx",
    "components/TemplateV4.tsx",
    "components/templates/InvitationEngine.tsx",
    "app/fizah-hanif/page.tsx",
  ]) {
    const src = read(p);
    assert.doesNotMatch(src, /from "html-to-image"/, p);
    assert.match(src, /import\("html-to-image"\)/, p);
    assert.doesNotMatch(src, /<audio[^>]*preload="(auto|metadata)"/, p);
  }
});

test("tahap 4: gtag.js hanya setelah aksi pertama, antrean dataLayer tetap", () => {
  const ga = read("app/GoogleAnalytics.tsx");
  assert.match(ga, /if \(!measurementId \|\| !interacted/);
  assert.match(ga, /dataLayer/);
  assert.match(ga, /googletagmanager\.com\/gtag\/js/);
});

test("tahap 5: shell landing server component, tanpa framer-motion", () => {
  const landing = read("app/LandingClient.tsx");
  assert.doesNotMatch(landing, /^"use client";/m);
  assert.doesNotMatch(landing, /from "framer-motion"/);
  assert.doesNotMatch(landing, /useState|useEffect/);
  // Pulau interaktif tetap dipasang per section.
  for (const island of [
    "LandingNav",
    "CatalogGrid",
    "LandingFaqContent",
    "CtaWhatsappForm",
    "LandingFooter",
    "LazyHeroOrbitShowcase",
    "LazyCoreFeatureStage",
  ]) {
    assert.match(landing, new RegExp(island), island);
  }
});

test("tahap 5: chrome client tidak menyeret data dummy CMS / modul SEO utuh", () => {
  const chrome = read("app/LandingChrome.tsx");
  assert.doesNotMatch(chrome, /from "@\/lib\/seo-schema"/);
  assert.match(chrome, /from "@\/lib\/landing-faq"/);
  assert.match(chrome, /from "@\/lib\/json-ld"/);
  // landing-content hanya boleh diimpor sebagai tipe dari chrome.
  assert.match(chrome, /import type \{ LandingContent \} from "@\/lib\/landing-content";/);
  const faq = read("lib/landing-faq.ts");
  assert.doesNotMatch(faq, /export const DEFAULT_LANDING_CONTENT/);
  assert.doesNotMatch(faq, /^import/m);
  assert.match(faq, /export function filterVisibleFaqs/);
  assert.match(faq, /export function buildFaqSchema/);
  // Import lama tetap hidup lewat re-export.
  assert.match(read("lib/landing-content.ts"), /from "\.\/landing-faq\.ts"/);
  assert.match(read("lib/seo-schema.ts"), /export \{ buildFaqSchema \} from "\.\/landing-faq\.ts"/);
  assert.match(read("lib/blog-seo.ts"), /export \{ serializeJsonLd \} from "\.\/json-ld\.ts"/);
});

test("tahap 5: ucapan undangan diambil saat section RSVP mendekati viewport", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.match(engine, /rsvpSectionRef/);
  assert.match(engine, /rootMargin: "800px 0px"/);
  assert.match(engine, /if \(preview \|\| coverOnly \|\| !opened \|\| !wishesNear\) return;/);
});
