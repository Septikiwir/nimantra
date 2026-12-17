import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";

test("dummy defaults carry no invented claims", () => {
  const text = JSON.stringify(DEFAULT_LANDING_CONTENT).toLowerCase();
  assert.equal(text.includes("4.000"), false);
  assert.equal(text.includes("4000"), false);
  assert.equal(text.includes("nimara"), false);
  assert.equal(DEFAULT_LANDING_CONTENT.templates.length, 24);
  assert.deepEqual(
    DEFAULT_LANDING_CONTENT.templates.map((t) => t.version),
    ["v1", "v2", "v3", "v4", "editorial-gading", "monogram-sakinah", "sogan-keraton", "priangan-teduh", "songket-minang", "kamboja-bali", "ulos-danau", "pucuk-melayu", "mihrab-zamrud", "hong-emas", "surat-sepia", "kapel-putih", "angin-samudra", "ilustrasi-berdua", "taman-sage", "noir-sinematik", "beludru-burgundy", "pastel-seoul", "taman-kaca", "terakota-rustic"]
  );
});

test("normalize falls back to dummy for malformed input", () => {
  assert.deepEqual(normalizeLandingContent(null), DEFAULT_LANDING_CONTENT);
  assert.deepEqual(normalizeLandingContent("x"), DEFAULT_LANDING_CONTENT);
  const partial = normalizeLandingContent({ hero: { title: "Judul baru" } });
  assert.equal(partial.hero.title, "Judul baru");
  assert.equal(partial.hero.subtitle, DEFAULT_LANDING_CONTENT.hero.subtitle);
});

test("normalize sanitizes urls and whatsapp", () => {
  const content = normalizeLandingContent({
    contact: {
      whatsapp: "+62 812-3456-7890",
      instagram: "javascript:alert(1)",
      tiktok: "https://tiktok.com/@nimantra",
    },
    templates: [{ version: "v9", name: "X", demoUrl: "//evil.example" }],
  });
  assert.equal(content.contact.whatsapp, "6281234567890");
  assert.equal(content.contact.instagram, "");
  assert.equal(content.contact.tiktok, "https://tiktok.com/@nimantra");
  assert.equal(content.templates[0].version, "v1");
  assert.equal(content.templates[0].demoUrl, DEFAULT_LANDING_CONTENT.templates[0].demoUrl);
});

test("partner defaults are honest placeholders and old CMS docs gain them", () => {
  const partner = DEFAULT_LANDING_CONTENT.partner;
  assert.equal(partner.highlights.length, 3);
  assert.equal(partner.sections.length, 6);
  assert.match(partner.commission, /belum ditetapkan/);
  const oldDoc = normalizeLandingContent({ hero: { title: "Judul lama" } });
  assert.deepEqual(oldDoc.partner, partner);
  const edited = normalizeLandingContent({
    partner: { commission: "Komisi 20% per pesanan.", sections: [{ title: "Syarat", body: "- Poin" }] },
  });
  assert.equal(edited.partner.commission, "Komisi 20% per pesanan.");
  assert.equal(edited.partner.sections[0].title, "Syarat");
  assert.equal(edited.partner.title, partner.title);
});
