import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LANDING_CONTENT,
  OFFICIAL_INSTAGRAM_URL,
  OFFICIAL_TIKTOK_URL,
  OFFICIAL_WHATSAPP_NUMBER,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import { computeRoundedCompareAt, resolveTemplateCategory } from "../lib/templates.ts";

test("dummy defaults are complete, realistic, and marked for CMS revision", () => {
  const d = DEFAULT_LANDING_CONTENT;
  // Harga/testimoni/FAQ dummy terisi penuh, bukan placeholder kosong.
  assert.deepEqual(d.packages.map((pkg) => pkg.price), ["Rp 99.000", "Rp 149.000", "Rp 249.000"]);
  assert.equal(d.packages.filter((pkg) => pkg.highlighted).length, 1);
  // Testimoni contoh tidak tampil publik; kosong sampai ada yang asli.
  assert.equal(d.testimonials.length, 0);
  assert.equal(d.faqs.length, 9);
  assert.ok(d.faqs.every((f) => f.answer.length > 40));
  // Kontak resmi Ulemika dari pemilik (2026-12-26): WhatsApp, Instagram,
  // dan TikTok terpasang sebagai default; email/alamat tetap kosong
  // sampai ada yang asli.
  assert.equal(OFFICIAL_WHATSAPP_NUMBER, "6285138863221");
  assert.equal(OFFICIAL_INSTAGRAM_URL, "https://www.instagram.com/ulemika.id");
  assert.equal(OFFICIAL_TIKTOK_URL, "https://www.tiktok.com/@ulemika.id");
  assert.equal(d.contact.whatsapp, OFFICIAL_WHATSAPP_NUMBER);
  assert.equal(d.contact.email, "");
  assert.equal(d.contact.instagram, OFFICIAL_INSTAGRAM_URL);
  assert.equal(d.contact.tiktok, OFFICIAL_TIKTOK_URL);
  assert.equal(d.contact.address, "");
  assert.ok(d.contact.hours.length > 0);
  const text = JSON.stringify(DEFAULT_LANDING_CONTENT).toLowerCase();
  assert.equal(/\b4\.000\b/.test(text), false);
  assert.equal(/\b4000\b/.test(text), false);
  assert.equal(text.includes("nimara"), false);
  assert.equal(DEFAULT_LANDING_CONTENT.templates.length, 27);
  assert.deepEqual(
    DEFAULT_LANDING_CONTENT.templates.map((t) => t.version),
    ["v1", "v4", "editorial-gading", "monogram-sakinah", "sogan-keraton", "priangan-teduh", "songket-minang", "kamboja-bali", "ulos-danau", "pucuk-melayu", "mihrab-zamrud", "hong-emas", "surat-sepia", "kapel-putih", "angin-samudra", "ilustrasi-berdua", "taman-sage", "noir-sinematik", "beludru-burgundy", "pastel-seoul", "taman-kaca", "terakota-rustic", "lengkung-krem", "kelabu-bokeh", "atelier-zaitun", "galeri-monokrom", "panggung-noir"]
  );
});

test("normalize falls back to dummy for malformed input", () => {
  // Kontak resmi terpasang, jadi copy yang menyebut WhatsApp tidak lagi
  // diluruskan ke form konsultasi saat normalisasi.
  const normalized = normalizeLandingContent(null);
  assert.equal(normalized.hero.title, DEFAULT_LANDING_CONTENT.hero.title);
  assert.equal(normalized.contact.whatsapp, OFFICIAL_WHATSAPP_NUMBER);
  assert.equal(normalized.contact.instagram, OFFICIAL_INSTAGRAM_URL);
  assert.equal(normalized.contact.tiktok, OFFICIAL_TIKTOK_URL);
  assert.match(normalized.cta.subtitle, /lewat WhatsApp/);
  assert.equal(normalizeLandingContent("x").hero.title, DEFAULT_LANDING_CONTENT.hero.title);
  const partial = normalizeLandingContent({ hero: { title: "Judul baru" } });
  assert.equal(partial.hero.title, "Judul baru");
  assert.equal(partial.contact.whatsapp, OFFICIAL_WHATSAPP_NUMBER);
});

test("normalize sanitizes urls and whatsapp", () => {
  const content = normalizeLandingContent({
    contact: {
      whatsapp: "+62 812-3456-7890",
      instagram: "javascript:alert(1)",
      tiktok: "https://tiktok.com/@ulemika",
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
  assert.equal(content.contact.tiktok, "https://tiktok.com/@ulemika");
  assert.equal(content.templates[0].version, "v1");
  assert.equal(content.templates[0].demoUrl, DEFAULT_LANDING_CONTENT.templates[0].demoUrl);
});

test("partner defaults exist and old CMS docs gain them", () => {
  const partner = DEFAULT_LANDING_CONTENT.partner;
  assert.equal(partner.highlights.length, 3);
  assert.equal(partner.sections.length, 6);
  assert.match(partner.commission, /20%/);
  // Model gabungan referral/self-serve sudah disetujui pemilik, bukan dummy.
  assert.doesNotMatch(partner.commission, /dummy/);
  assert.equal(partner.faqs.length, 7);
  const oldDoc = normalizeLandingContent({ hero: { title: "Judul lama" } });
  assert.equal(oldDoc.partner.title, partner.title);
  assert.equal(oldDoc.partner.sections.length, partner.sections.length);
  assert.doesNotMatch(JSON.stringify(oldDoc.partner), /di CMS|dummy contoh/);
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
  assert.doesNotMatch(oldDoc.about.story, /contoh awal|di CMS/);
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

test("dua jalur kemitraan vendor terisi default dan bisa diedit CMS", () => {
  const d = DEFAULT_LANDING_CONTENT;
  assert.equal(d.partner.referralTitle, "Mitra Referral");
  assert.match(d.partner.referralDescription, /komisi 20%/);
  assert.match(d.partner.referralFit, /1–3 undangan per bulan/);
  assert.equal(d.partner.selfServeTitle, "Vendor Self-Serve");
  assert.match(d.partner.selfServeDescription, /100% harga jualnya/);
  assert.deepEqual(
    d.partner.vendorPlans.map((p) => [p.name, p.price, p.quota]),
    [
      ["Starter", "Rp 199.000", "5 kredit · berlaku selamanya"],
      ["Bronze", "Rp 449.000", "15 kredit · berlaku selamanya"],
      ["Silver", "Rp 799.000", "30 kredit · berlaku selamanya"],
      ["Gold", "Rp 1.199.000", "50 kredit · berlaku selamanya"],
    ]
  );
  // Dokumen CMS lama tanpa field dua jalur terisi default tanpa simpan ulang.
  const old = normalizeLandingContent({ partner: { pageTitle: "Vendor" } });
  assert.deepEqual(old.partner.vendorPlans, d.partner.vendorPlans);
  assert.equal(old.partner.pathsTitle, d.partner.pathsTitle);
  // Harga plan hasil edit CMS dipertahankan.
  const edited = normalizeLandingContent({
    partner: { vendorPlans: [{ name: "Bronze", price: "Rp 499.000", quota: "20 undangan/bulan" }] },
  });
  assert.equal(edited.partner.vendorPlans[0].price, "Rp 499.000");
  assert.equal(edited.partner.vendorPlans[0].quota, "20 undangan/bulan");
});

test("batch 1: demo fiktif, dummy CMS dan klaim WhatsApp diluruskan", () => {
  const content = normalizeLandingContent({
    templates: [{ version: "taman-kaca", demoUrl: "/raymond-lusi/taman-kaca" }],
    testimonials: [
      { name: "A & B", detail: "Jakarta (contoh)", quote: "Bagus" },
      { name: "C & D", detail: "Bandung", quote: "Asli" },
    ],
    contact: {
      email: "halo@nimantra.id",
      instagram: "https://instagram.com/nimantra.id",
      address: "Jakarta (alamat dummy — ganti di CMS)",
    },
    partner: {
      vendorPlans: [{ name: "Bronze", price: "Rp 449.000/bulan", quota: "15 kredit" }],
      sections: [{ title: "Syarat", body: "Isi resmi. Ketentuan contoh ini bisa diubah di CMS." }],
    },
  });
  assert.equal(content.templates[0].demoUrl, "/demo/taman-kaca");
  assert.deepEqual(content.testimonials.map((t) => t.name), ["C & D"]);
  assert.equal(content.contact.email, "");
  // Handle lama era dummy diganti akun resmi, bukan dikosongkan.
  assert.equal(content.contact.instagram, OFFICIAL_INSTAGRAM_URL);
  assert.equal(content.contact.tiktok, OFFICIAL_TIKTOK_URL);
  assert.equal(content.contact.whatsapp, OFFICIAL_WHATSAPP_NUMBER);
  assert.equal(content.contact.address, "");
  assert.equal(content.partner.vendorPlans[0].price, "Rp 449.000");
  assert.equal(content.partner.sections[0].body, "Isi resmi.");
  assert.ok(
    DEFAULT_LANDING_CONTENT.templates.every((t) => t.demoUrl === `/demo/${t.version}`)
  );
});

test("kontak resmi konsisten: CMS kosong/lama jatuh ke resmi, nilai CMS lain dipertahankan", () => {
  const empty = normalizeLandingContent({
    contact: { whatsapp: "", instagram: "", tiktok: "" },
  });
  assert.equal(empty.contact.whatsapp, OFFICIAL_WHATSAPP_NUMBER);
  assert.equal(empty.contact.instagram, OFFICIAL_INSTAGRAM_URL);
  assert.equal(empty.contact.tiktok, OFFICIAL_TIKTOK_URL);
  const oldHandles = normalizeLandingContent({
    contact: {
      instagram: "https://www.instagram.com/nimantra.id",
      tiktok: "https://www.tiktok.com/@nimantra.id",
    },
  });
  assert.equal(oldHandles.contact.instagram, OFFICIAL_INSTAGRAM_URL);
  assert.equal(oldHandles.contact.tiktok, OFFICIAL_TIKTOK_URL);
  const custom = normalizeLandingContent({
    contact: {
      whatsapp: "6281200000000",
      instagram: "https://www.instagram.com/contoh.lain",
      tiktok: "https://www.tiktok.com/@contoh.lain",
    },
  });
  assert.equal(custom.contact.whatsapp, "6281200000000");
  assert.equal(custom.contact.instagram, "https://www.instagram.com/contoh.lain");
  assert.equal(custom.contact.tiktok, "https://www.tiktok.com/@contoh.lain");
});

test("harga katalog per kategori memiliki default yang benar dan dapat diedit lewat CMS", () => {
  assert.deepEqual(DEFAULT_LANDING_CONTENT.catalogPrices.Minimalis, {
    price: 99000,
    compareAt: 124000,
    discountPercent: 20,
  });
  assert.deepEqual(DEFAULT_LANDING_CONTENT.catalogPrices["Sinematik Video"], {
    price: 249000,
    compareAt: 415000,
    discountPercent: 40,
  });

  const oldDoc = normalizeLandingContent({});
  assert.deepEqual(oldDoc.catalogPrices, DEFAULT_LANDING_CONTENT.catalogPrices);

  const edited = normalizeLandingContent({
    catalogPrices: {
      Minimalis: { price: 89000, compareAt: 119000, discountPercent: 25 },
      Adat: { price: 159000, compareAt: 0, discountPercent: 150 },
    },
  });
  assert.deepEqual(edited.catalogPrices.Minimalis, {
    price: 89000,
    compareAt: 119000,
    discountPercent: 25,
  });
  assert.deepEqual(edited.catalogPrices.Adat, {
    price: 159000,
    compareAt: 0,
    discountPercent: 99,
  });
  assert.deepEqual(
    edited.catalogPrices.Mewah,
    DEFAULT_LANDING_CONTENT.catalogPrices.Mewah
  );

  assert.equal(computeRoundedCompareAt(99000, 20), 124000);
  assert.equal(computeRoundedCompareAt(149000, 25), 199000);
  assert.equal(computeRoundedCompareAt(199000, 30), 285000);
  assert.equal(computeRoundedCompareAt(249000, 40), 415000);
  assert.equal(computeRoundedCompareAt(150000, 0), 0);
  assert.equal(computeRoundedCompareAt(0, 20), 0);
});

test("kategori katalog template dapat diatur lewat CMS dan aman terhadap nilai tidak dikenal", () => {
  assert.equal(resolveTemplateCategory({ version: "pastel-seoul" }), "Minimalis");
  assert.equal(
    resolveTemplateCategory({ version: "pastel-seoul", category: "Mewah" }),
    "Mewah"
  );
  assert.equal(
    resolveTemplateCategory({ version: "pastel-seoul", category: "Kategori Palsu" }),
    "Minimalis"
  );

  const edited = normalizeLandingContent({
    templates: [
      { version: "pastel-seoul", name: "Pastel Seoul", category: "Mewah" },
      { version: "editorial-gading", name: "Editorial Gading", category: "Kategori Ngawur" },
    ],
  });
  const pastel = edited.templates.find((t) => t.version === "pastel-seoul");
  const gading = edited.templates.find((t) => t.version === "editorial-gading");
  assert.equal(pastel?.category, "Mewah");
  assert.equal(pastel?.name, "Hanok");
  assert.equal(gading?.name, "Gading");
  assert.equal(gading?.category, undefined);
  assert.equal(resolveTemplateCategory(gading!), "Minimalis");
});
