import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";

test("dummy defaults are complete, realistic, and marked for CMS revision", () => {
  const d = DEFAULT_LANDING_CONTENT;
  // Harga/testimoni/FAQ dummy terisi penuh, bukan placeholder kosong.
  assert.deepEqual(d.packages.map((pkg) => pkg.price), ["Rp 99.000", "Rp 149.000", "Rp 249.000"]);
  assert.equal(d.packages.filter((pkg) => pkg.highlighted).length, 1);
  assert.equal(d.testimonials.length, 3);
  assert.ok(d.testimonials.every((t) => t.detail.includes("(contoh)")));
  assert.equal(d.faqs.length, 8);
  assert.ok(d.faqs.every((f) => f.answer.length > 40));
  // Kontak/sosial dummy terisi; WhatsApp sengaja kosong agar tombol chat
  // tidak mengarah ke nomor dummy milik orang lain.
  assert.equal(d.contact.whatsapp, "");
  assert.match(d.contact.email, /@/);
  assert.match(d.contact.instagram, /^https:\/\/instagram\.com\//);
  assert.match(d.contact.tiktok, /^https:\/\/tiktok\.com\//);
  assert.match(d.contact.address, /dummy/);
  assert.ok(d.contact.hours.length > 0);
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
  // Field kontak yang tidak ada di dokumen lama jatuh ke dummy default,
  // tetapi string kosong yang disengaja tetap kosong.
  const noContact = normalizeLandingContent({});
  assert.equal(noContact.contact.email, DEFAULT_LANDING_CONTENT.contact.email);
  const cleared = normalizeLandingContent({ contact: { email: "" } });
  assert.equal(cleared.contact.email, "");
  assert.equal(content.contact.instagram, DEFAULT_LANDING_CONTENT.contact.instagram);
  assert.equal(content.contact.tiktok, "https://tiktok.com/@nimantra");
  assert.equal(content.templates[0].version, "v1");
  assert.equal(content.templates[0].demoUrl, DEFAULT_LANDING_CONTENT.templates[0].demoUrl);
});

test("partner dummy defaults are marked and old CMS docs gain them", () => {
  const partner = DEFAULT_LANDING_CONTENT.partner;
  assert.equal(partner.highlights.length, 3);
  assert.equal(partner.sections.length, 6);
  assert.match(partner.commission, /20%/);
  assert.match(partner.commission, /dummy/);
  assert.equal(partner.faqs.length, 6);
  const oldDoc = normalizeLandingContent({ hero: { title: "Judul lama" } });
  assert.deepEqual(oldDoc.partner, partner);
  const edited = normalizeLandingContent({
    partner: { commission: "Komisi 20% per pesanan.", sections: [{ title: "Syarat", body: "- Poin" }] },
  });
  assert.equal(edited.partner.commission, "Komisi 20% per pesanan.");
  assert.equal(edited.partner.sections[0].title, "Syarat");
  assert.equal(edited.partner.title, partner.title);
});

test("blog/about/contact dummy defaults exist and old CMS docs gain them", () => {
  const d = DEFAULT_LANDING_CONTENT;
  assert.equal(d.blog.articles.length, 6);
  assert.ok(d.blog.articles.every((a) => /^[a-z0-9-]+$/.test(a.slug) && a.body.length > 200));
  assert.equal(new Set(d.blog.articles.map((a) => a.slug)).size, d.blog.articles.length);
  assert.ok(d.about.story.length > 200);
  assert.equal(d.about.values.length, 4);
  assert.equal(d.contactPage.checklist.length, 4);
  const oldDoc = normalizeLandingContent({ hero: { title: "Judul lama" } });
  assert.deepEqual(oldDoc.blog, d.blog);
  assert.deepEqual(oldDoc.about, d.about);
  assert.deepEqual(oldDoc.contactPage, d.contactPage);
  const edited = normalizeLandingContent({
    blog: { articles: [{ slug: "Artikel Baru!", title: "Baru", body: "Isi" }] },
  });
  assert.equal(edited.blog.articles[0].slug, "artikel-baru");
  assert.equal(edited.blog.title, d.blog.title);
});

test("faq categories and simulator numbers are structured CMS fields", () => {
  const d = DEFAULT_LANDING_CONTENT;
  assert.ok(d.faqs.every((f) => ["Pembuatan", "Fitur & Revisi"].includes(f.category)));
  assert.ok(d.partner.faqs.every((f) => ["Komisi & Alur", "Ketentuan"].includes(f.category)));
  assert.deepEqual(d.packages.map((p) => p.priceValue), [99000, 149000, 249000]);
  assert.equal(d.partner.commissionRate, 20);
  assert.ok(d.partner.highlightsTitle.length > 0);
  assert.ok(d.about.valuesTitle.length > 0);
  // Dokumen lama tanpa field baru terisi default; teks komisi bebas tidak
  // mengubah angka simulator.
  const old = normalizeLandingContent({ partner: { commission: "Komisi besar sekali!" } });
  assert.equal(old.partner.commissionRate, 20);
  assert.equal(old.faqs[0].category, d.faqs[0].category);
  const edited = normalizeLandingContent({
    partner: { commissionRate: 35 },
    packages: [{ name: "X", price: "hubungi kami", priceValue: 300000 }],
  });
  assert.equal(edited.partner.commissionRate, 35);
  assert.equal(edited.packages[0].priceValue, 300000);
});
