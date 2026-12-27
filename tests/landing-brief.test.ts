import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_LANDING_CONTENT, OFFICIAL_INSTAGRAM_URL, OFFICIAL_TIKTOK_URL, OFFICIAL_WHATSAPP_NUMBER, normalizeLandingContent } from "../lib/landing-content.ts";

const client = readFileSync(new URL("../app/LandingClient.tsx", import.meta.url), "utf8");

test("hero brief: H1 janji pembeda, eyebrow adat, fakta terverifikasi", () => {
  assert.match(client, /Undangan Digital Adat Nusantara/);
  assert.match(client, /Undangan pernikahan digital,/);
  assert.match(client, /dibuatkan sampai siap dibagikan\./);
  assert.match(client, /Sekali bayar mulai Rp99\.000/);
  assert.match(client, /Jadi 1–2 hari kerja/);
  assert.match(client, /Tamu tanpa install aplikasi/);
  assert.equal(DEFAULT_LANDING_CONTENT.hero.badge, "Undangan Digital Adat Nusantara");
  // Orbit template di hero: merender cover asli tema lewat CatalogPreview, kecil di atas -> besar di bawah, + tinggi hero >= 660px (+30%).
  const orbit = readFileSync(new URL("../app/HeroOrbitShowcase.tsx", import.meta.url), "utf8");
  const heroCss = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  assert.match(client, /<HeroOrbitShowcase templates=\{catalogTemplates\} \/>/);
  assert.match(orbit, /<CatalogPreview[\s\S]*version=\{tpl\.version\}[\s\S]*immediate[\s\S]*frameless[\s\S]*coverOnly[\s\S]*\/>/);
  assert.match(orbit, /isCardReady/);
  assert.match(orbit, /const depth = \(sinT \+ 1\) \* 0\.5;/);
  assert.match(orbit, /0\.54 \+ depth \* 0\.62/);
  assert.match(orbit, /prefers-reduced-motion: reduce/);
  assert.match(heroCss, /\.hero \{[^}]*min-height:\s*clamp\(640px,\s*calc\(100svh - 89px\),\s*920px\);/);
  assert.match(heroCss, /\.heroOrbitCard \{/);
});

test("contoh tema 8 kartu + tag filter + view all, marquee dan panel simulasi dibuang", () => {
  for (const id of ["sogan-keraton", "priangan-teduh", "songket-minang", "kamboja-bali", "monogram-sakinah", "editorial-gading", "angin-samudra", "kapel-putih"]) {
    assert.match(client, new RegExp(id));
  }
  // Tag filter tampil 4 kategori + switch Dengan Foto/Tanpa Foto,
  // View All ke katalog, dan seluruh katalog diteruskan.
  assert.match(client, /Tema Pilihan/);
  assert.doesNotMatch(client, /Contoh Tema/);
  assert.match(client, /Delapan pilihan untukmu/);
  assert.doesNotMatch(client, /untuk mulai memilih/);
  assert.match(client, /limit=\{8\} showViewAll/);
  assert.doesNotMatch(client, /hideFilters/);
  assert.match(client, /catalogTemplates/);
  assert.doesNotMatch(client, /marquee/i);
  assert.doesNotMatch(client, /Simulasi Tampilan/);
  assert.doesNotMatch(client, /SwitcherTab|BentoFeatureVisual|SHOWCASE_HIGHLIGHTS/);
});

test("fitur inti 4, sticker segel BEST CHOICE di Favorit, cara pesan 3 langkah", () => {
  assert.equal((client.match(/title: "(RSVP|Amplop|Galeri|Peta)/g) ?? []).length, 4);
  // 4 kartu fitur inti menampilkan cuplikan data demo asli (Sogan Keraton + V1).
  const featureShowcase = readFileSync(new URL("../app/CoreFeatureShowcase.tsx", import.meta.url), "utf8");
  const catalogPreview = readFileSync(new URL("../app/CatalogPreview.tsx", import.meta.url), "utf8");
  const featureCss = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  assert.match(client, /getDemoFeatureSnapshot/);
  assert.match(client, /<CoreFeatureStage kind=\{feature\.key\} snapshot=\{demoSnapshot\} \/>/);
  assert.match(catalogPreview, /export function getDemoFeatureSnapshot/);
  assert.match(catalogPreview, /dummyData\("sogan-keraton"\)/);
  assert.match(featureShowcase, /buildMiniCalendar/);
  assert.match(featureShowcase, /Salin Rekening/);
  assert.match(featureCss, /\.coreFeatureCard\s*\{[^}]*background:\s*var\(--rm-white\);/);
  assert.match(featureCss, /\.featureStage\s*\{[^}]*background:\s*var\(--rm-stone-80\);/);
  assert.match(featureCss, /\.coreFeatureCard:nth-child\(2\)\s*\.featureStage\s*\{[^}]*background:\s*var\(--rm-powder-100\);/);
  assert.match(featureCss, /\.coreFeatureCard:nth-child\(3\)\s*\.featureStage\s*\{[^}]*background:\s*var\(--rm-blue-80\);/);
  assert.match(featureCss, /\.coreFeatureCard:nth-child\(4\)\s*\.featureStage\s*\{[^}]*background:\s*var\(--rm-blue-100\);/);
  // Sticker segel emas BEST CHOICE berada di card Silver pricelist vendor (/vendor#harga).
  const vendorPage = readFileSync(new URL("../app/vendor/page.tsx", import.meta.url), "utf8");
  assert.match(vendorPage, /bestChoiceSeal/);
  assert.match(vendorPage, /BEST_CHOICE_STARBURST/);
  assert.match(vendorPage, />\s*BEST\s*</);
  assert.match(vendorPage, />\s*CHOICE\s*</);
  assert.doesNotMatch(client, /pilihan kebanyakan/i);
  assert.equal(DEFAULT_LANDING_CONTENT.steps.length, 3);
  assert.doesNotMatch(client, /dibagikan lewat form konsultasi/);
  // Judul section Cara Pesan dari user (2026-12-26).
  assert.match(client, /Kamu duduk manis, kami yang bereskan/);
  assert.doesNotMatch(client, /Tiga langkah sampai siap dibagikan/);
});

test("FAQ beranda memakai CMS, HTML awal terbaca mesin, + schema FAQPage seragam di semua halaman publik", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  assert.match(client, /filterVisibleFaqs\(content\.faqs\)/);
  assert.doesNotMatch(client, /buildFaqSchema/);
  assert.match(client, /content\.homepageFaq\.title/);
  assert.match(client, /<LandingFaqContent/);
  assert.match(client, /showTabs=\{false\}/);
  assert.match(client, /contactIcon=\{whatsapp \? "\/icons\/whatsapp\.svg" : undefined\}/);
  assert.doesNotMatch(client, /Tanya Lewat Form|dashboard akun pribadi/);
  assert.match(chrome, /export function LandingFaqContent/);
  assert.match(chrome, /showTabs = false/);
  assert.match(chrome, /<p className=\{styles\.faqAnswer\} hidden=\{!open\}>/);
  assert.match(chrome, /buildFaqSchema/);

  // Halaman publik yang cocok memakai LandingFaqSection seragam (tanpa tabs, dengan WA & schema FAQPage)
  // dengan daftar pertanyaan khusus tiap halaman.
  const pageFaqs = readFileSync(new URL("../lib/page-faqs.ts", import.meta.url), "utf8");
  for (const [pagePath, faqConst] of [
    ["app/vendor/page.tsx", "partner.faqs"],
    ["app/katalog/page.tsx", "KATALOG_FAQS"],
    ["app/about-us/page.tsx", "ABOUT_FAQS"],
    ["app/contact-us/page.tsx", "CONTACT_FAQS"],
    ["app/blog/page.tsx", "BLOG_FAQS"],
  ] as const) {
    const src = readFileSync(new URL(`../${pagePath}`, import.meta.url), "utf8");
    assert.match(src, /<LandingFaqSection/, `${pagePath} merender LandingFaqSection`);
    assert.match(src, /showTabs=\{false\}/, `${pagePath} tidak memakai tab kategori FAQ`);
    assert.match(src, /whatsapp=\{whatsapp\}/, `${pagePath} meneruskan CTA WhatsApp`);
    assert.ok(src.includes(faqConst), `${pagePath} memakai ${faqConst}`);
  }
  for (const nonFaqPage of [
    "app/blog/[slug]/page.tsx",
    "app/demo/[template]/page.tsx",
    "app/[slug]/[template]/page.tsx",
  ]) {
    const src = readFileSync(new URL(`../${nonFaqPage}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /LandingFaqSection|LandingFaqContent/, `${nonFaqPage} tetap tanpa FAQ`);
  }
  assert.match(pageFaqs, /KATALOG_FAQS/);
  assert.match(pageFaqs, /ABOUT_FAQS/);
  assert.match(pageFaqs, /CONTACT_FAQS/);
  assert.match(pageFaqs, /BLOG_FAQS/);
});

test("CTA penutup panel biru tanpa ilustrasi + form langsung ke WhatsApp + strip vendor", () => {
  // CTA penutup homepage style panel biru besar seperti gambar user,
  // tanpa ilustrasi; kata-kata dipertahankan: judul "Siap dibuatkan
  // sampai siap dibagikan?" + teks pendukung, form WhatsApp sebagai
  // kartu putih di dalam panel, strip vendor satu baris di bawahnya.
  assert.doesNotMatch(client, /<LandingCta/);
  assert.doesNotMatch(client, /preFooterArt|preFooterPill/);
  assert.match(client, /ctaFormPanel/);
  assert.match(client, /Siap dibuatkan sampai siap dibagikan\?/);
  assert.match(client, /Ceritakan tanggal, tema, dan kebutuhanmu lewat form ini/);
  const ctaCss = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  const panel = ctaCss.slice(ctaCss.indexOf(".ctaFormPanel {"), ctaCss.indexOf(".ctaFormTitle {"));
  assert.match(panel, /background: var\(--rm-blue-600\)/);
  assert.match(panel, /border-radius: var\(--rm-radius-lg\)/);
  const formCard = ctaCss.slice(ctaCss.indexOf(".ctaForm {"), ctaCss.indexOf(".ctaForm .formFieldFull"));
  assert.match(formCard, /background: var\(--rm-white\)/);
  assert.match(client, /<CtaWhatsappForm content=\{content\} \/>/);
  assert.match(client, /vendorStrip/);
  assert.match(client, /program vendor/);
  assert.ok(client.indexOf("CtaWhatsappForm") < client.indexOf("vendorStrip"));
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  const form = chrome.slice(
    chrome.indexOf("export function CtaWhatsappForm"),
    chrome.indexOf("const BUSINESS_TYPES"),
  );
  // Form menyimpan lead sungguhan dan langsung membuka WhatsApp resmi
  // Ulemika dengan ringkasan terisi.
  assert.match(form, /submitLead\(\{/);
  assert.match(form, /source: "landing-cta"/);
  assert.match(form, /window\.open\(waHref\(summary\)/);
  assert.match(form, /Kirim via WhatsApp/);
  assert.match(form, /Nama Lengkap/);
  assert.match(form, /Nomor WhatsApp/);
  assert.equal(DEFAULT_LANDING_CONTENT.contact.whatsapp, OFFICIAL_WHATSAPP_NUMBER);
  assert.equal(DEFAULT_LANDING_CONTENT.contact.instagram, OFFICIAL_INSTAGRAM_URL);
  assert.equal(DEFAULT_LANDING_CONTENT.contact.tiktok, OFFICIAL_TIKTOK_URL);
  assert.equal(normalizeLandingContent({ contact: { whatsapp: "", instagram: "", tiktok: "" } }).contact.whatsapp, OFFICIAL_WHATSAPP_NUMBER);
});

test("dokumen CMS lama dimigrasi ke brief baru", () => {
  const old = normalizeLandingContent({
    hero: { badge: "Undangan digital pernikahan · 22 template pilihan", title: "Undangan pernikahan digital yang terasa seperti", titleAccent: "undangan sungguhan." },
    packages: [{ name: "Paket Favorit", description: "Pilihan kebanyakan pasangan: x" }],
    steps: [{ title: "A", description: "x" }, { title: "B", description: "dibagikan lewat form konsultasi" }, { title: "C", description: "y" }, { title: "D", description: "z" }],
  });
  assert.equal(old.hero.badge, "Undangan Digital Adat Nusantara");
  assert.match(old.hero.titleAccent, /siap dibagikan/);
  assert.doesNotMatch(old.packages[0].description, /kebanyakan/);
  assert.equal(old.steps.length, 3);
});

test("yang tidak ada di list brief di-take out dari landing", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  // Panel simulasi hero, subtitle hero, chips CTA lama.
  assert.doesNotMatch(client, /heroStage|Daftar Tamu Terbaru|Personalisasi Tamu|Undangan Aktif/);
  assert.doesNotMatch(client, /heroSub|content\.hero\.subtitle/);
  // Pricelist dipindahkan ke /vendor#harga (bukan di homepage);
  // 4 kartu vendor di /vendor menonjolkan Silver (packageHot + shine + BEST CHOICE).
  const vendorPage = readFileSync(new URL("../app/vendor/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(client, /id="harga"|packageGrid|packageHot/);
  assert.match(vendorPage, /id="harga"/);
  assert.match(vendorPage, /packageHot/);
  assert.match(vendorPage, /packageShineWrap/);
  assert.match(vendorPage, /packageList/);
  assert.match(vendorPage, /vendorPriceGrid/);
  // Announcement bar dan tautan Portofolio ke section yang sudah tidak ada.
  assert.doesNotMatch(chrome, /announceBar|Pembaruan Terbaru/);
  assert.doesNotMatch(chrome, /#testimoni|Portofolio/);
  // Section landing tanpa #harga: hero, contoh tema, fitur,
  // cara pesan, FAQ, CTA penutup berform WhatsApp, strip vendor.
  const sections = [...client.matchAll(/<section[^>]*>/g)].map((m) => m[0].match(/id="([^"]+)"/)?.[1] ?? "hero");
  assert.deepEqual(sections, ["hero", "katalog", "fitur", "cara-pesan", "faq", "konsultasi", "vendor"]);
});

test("kartu tema: harga di bawah nama, coret mark-up, ribbon DISC pojok kanan", async () => {
  const grid = readFileSync(new URL("../app/CatalogGrid.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  const { CATALOG_CATEGORY_PRICE, TEMPLATE_TIER_PRICE, formatRupiah } = await import("../lib/templates.ts");
  // Harga seragam per chip kategori dengan diskon bertingkat (249rb = 40%, makin murah diskon makin kecil).
  assert.deepEqual(CATALOG_CATEGORY_PRICE.Minimalis, { price: 99000, compareAt: 124000, discountPercent: 20 });
  assert.deepEqual(CATALOG_CATEGORY_PRICE.Adat, { price: 149000, compareAt: 199000, discountPercent: 25 });
  assert.deepEqual(CATALOG_CATEGORY_PRICE.Mewah, { price: 199000, compareAt: 285000, discountPercent: 30 });
  assert.deepEqual(CATALOG_CATEGORY_PRICE["Sinematik Video"], { price: 249000, compareAt: 415000, discountPercent: 40 });
  for (const p of [...Object.values(CATALOG_CATEGORY_PRICE), ...Object.values(TEMPLATE_TIER_PRICE)]) {
    assert.equal(Math.round((1 - p.price / p.compareAt) * 100), p.discountPercent);
  }
  assert.equal(formatRupiah(99000), "Rp99.000");
  // 4 kategori sama lebar 1 baris + switch Dengan Foto / Tanpa Foto di tengah (tanpa Semua/Semua Mode/harga di chip).
  assert.match(grid, /CATALOG_CATEGORIES/);
  assert.match(grid, /Dengan Foto/);
  assert.match(grid, /Tanpa Foto/);
  assert.doesNotMatch(grid, /Semua Mode|const ALL = "Semua"/);
  assert.doesNotMatch(grid, /catalogChipPrice|1 undangan jadi|Foto \/ Tanpa Foto/);
  assert.match(grid, /templateCatalogPrice/);
  assert.match(css, /\.catalogFilters \{[^}]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.catalogToolbar \{[^}]*align-items: center;/);
  // Ribbon di pojok kanan atas kartu, harga coret + asli di bawah nama.
  assert.match(grid, /templateDisc/);
  assert.match(grid, /DISC\. \{price\.discountPercent\}%/);
  assert.match(grid, /<s>\{formatRupiah\(price\.compareAt\)\}<\/s>/);
  assert.match(grid, /<strong>\{formatRupiah\(price\.price\)\}<\/strong>/);
  assert.ok(grid.indexOf("<h3>{tpl.name}</h3>") < grid.indexOf("templatePrice"));
  assert.match(css, /\.templateDisc \{[^}]*right: -38px;[^}]*transform: rotate\(45deg\)/);
});

test("pricelist pindah ke /vendor dengan data 4 plan vendor, homepage tanpa #harga", () => {
  const vendorPage = readFileSync(new URL("../app/vendor/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(client, /id="harga"|packageAll/);
  assert.match(vendorPage, /Pricelist Vendor Self-Serve/);
  assert.match(vendorPage, /Sekali bayar, kredit siap dipakai 12 bulan/);
  for (const item of [
    "Berlaku 12 bulan",
    "Tidak hangus bulanan",
    "100% harga jual milikmu",
    "Aktif klien 12 bulan",
    "Galeri 50 foto",
    "Tanpa komisi tambahan",
  ]) {
    assert.ok(vendorPage.includes(`"${item}"`), item);
  }
  assert.match(vendorPage, /packageAllItem/);
  assert.match(vendorPage, /packageAllCheck/);
  const cssAll = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  const packageAllBlock = cssAll.match(/\.packageAll \{[^}]*\}/)?.[0] ?? "";
  assert.ok(packageAllBlock, "blok .packageAll ada");
  assert.doesNotMatch(packageAllBlock, /background|border|box-shadow|border-radius/);
  assert.doesNotMatch(cssAll, /\.packageAllLabel/);
  // Mobile: pil rata kiri 2 kolom x 3 baris, kiri yang sama tiap baris.
  const packageAllMobile =
    cssAll.match(/@media \(max-width: 720px\) \{\s*\/\* Mobile: pil rata kiri[\s\S]*?\n\}/)?.[0] ?? "";
  assert.ok(packageAllMobile, "blok mobile .packageAll ada");
  assert.match(packageAllMobile, /\.packageAll \{\s*text-align: left;/);
  assert.match(
    packageAllMobile,
    /\.packageAllList \{\s*display: grid;\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);\s*justify-content: start;/,
  );
  assert.match(packageAllMobile, /\.packageAllItem \{\s*justify-content: flex-start;/);
  const chipBlock = cssAll.match(/\.catalogChip \{[^}]*\}/)?.[0] ?? "";
  const packageItemBlock = cssAll.match(/\.packageAllItem \{[^}]*\}/)?.[0] ?? "";
  for (const prop of [/font-size: ([^;]+);/, /font-weight: ([^;]+);/, /font-family: ([^;]+);/]) {
    assert.ok(chipBlock.match(prop), `tag tema punya ${prop}`);
    assert.equal(packageItemBlock.match(prop)?.[1], chipBlock.match(prop)?.[1]);
  }
  assert.ok(vendorPage.indexOf("packageAll") < vendorPage.indexOf("vendorPriceGrid"));
  const [tanpaFoto, favorit, premium] = DEFAULT_LANDING_CONTENT.packages;
  assert.equal(tanpaFoto.name, "Tanpa Foto");
  assert.equal(favorit.name, "Favorit");
  assert.equal(premium.name, "Premium");
  assert.deepEqual(tanpaFoto.features, [
    "Pilih 1 dari 2 tema khusus tanpa foto",
    "Tampil rapi tanpa foto mempelai / prewedding",
    "Aktif selamanya",
    "Bebas minta ubah sebelum hari H*",
  ]);
  assert.deepEqual(favorit.features, [
    "Pilih 1 dari 17 tema (15 berfoto + 2 tanpa foto)",
    "Galeri 30 foto + cerita cinta kalian",
    "Aktif selamanya",
    "Bebas minta ubah sebelum hari H*",
  ]);
  assert.deepEqual(premium.features, [
    "Pilih 1 dari semua 22 tema (termasuk 5 Signature)",
    "Galeri 50 foto kenangan",
    "Video pembuka + 1 video galeri",
    "Aktif selamanya",
    "Bebas minta ubah sebelum hari H*",
    "Pengerjaan prioritas, jadi 1 hari kerja*",
  ]);
  const grid = readFileSync(new URL("../app/CatalogGrid.tsx", import.meta.url), "utf8");
  const katalogQuery = readFileSync(
    new URL("../app/katalog/KatalogGridWithCategory.tsx", import.meta.url),
    "utf8",
  );
  // Data 4 paket vendor sesuai gambar + penamaan tier kategori terbaru di /vendor#harga.
  assert.match(vendorPage, /Tema Tanpa Foto \+ Favorit/);
  assert.match(vendorPage, /Semua 22 tema termasuk Premium/);
  assert.match(vendorPage, /White-label penuh/);
  assert.match(vendorPage, /Lihat Pricelist 4 Paket/);
  assert.doesNotMatch(vendorPage, /partnerPlanList/);
  assert.deepEqual(
    DEFAULT_LANDING_CONTENT.partner.vendorPlans.map((p) => [p.name, p.price, p.quota]),
    [
      ["Starter", "Rp 199.000", "5 kredit · berlaku 12 bulan"],
      ["Bronze", "Rp 449.000", "15 kredit · berlaku 12 bulan"],
      ["Silver", "Rp 799.000", "30 kredit · berlaku 12 bulan"],
      ["Gold", "Rp 1.199.000", "50 kredit · berlaku 12 bulan"],
    ],
  );
  // Katalog menampilkan 4 kategori sejajar + filter ?harga= / ?foto= / ?kategori=.
  assert.match(grid, /const DEFAULT_CATEGORY = CATALOG_CATEGORIES\[0\];/);
  assert.match(katalogQuery, /parseTemplateTierSlug\(params\.get\("harga"\)\)/);
  // Akun & undangan trial dinonaktifkan di API.
  const provisionApi = readFileSync(new URL("../app/api/account/provision/route.ts", import.meta.url), "utf8");
  const invApi = readFileSync(new URL("../app/api/invitations/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(provisionApi, /trial_state:\s*"available"/);
  assert.doesNotMatch(invApi, /create_trial_invitation/);
  // Dokumen CMS lama dengan fitur versi sebelumnya dimigrasi ke nama & copy baru.
  const migrated = normalizeLandingContent({
    packages: [
      { name: "Paket Sederhana", features: ["Masa aktif 6 bulan", "Storage akun 250 MB"] },
      { name: "Paket Favorit", features: ["Semua fitur Paket Sederhana", "Tanpa watermark"] },
      { name: "Paket Premium", features: ["Masa aktif 24 bulan"] },
    ],
  });
  assert.deepEqual(
    migrated.packages.map((p) => p.name),
    ["Tanpa Foto", "Favorit", "Premium"]
  );
  assert.deepEqual(
    migrated.packages.map((p) => p.features),
    DEFAULT_LANDING_CONTENT.packages.map((p) => p.features)
  );
  const migrated2026 = normalizeLandingContent({
    packages: [
      { name: "Paket Sederhana", period: "sekali bayar", features: ["8 tema dasar siap pakai"] },
      { name: "Paket Favorit", period: "sekali bayar", features: ["17 tema dasar & premium"] },
      { name: "Paket Premium", period: "sekali bayar", features: ["Semua 22 tema, termasuk Signature"] },
    ],
  });
  assert.deepEqual(
    migrated2026.packages.map((p) => p.features),
    DEFAULT_LANDING_CONTENT.packages.map((p) => p.features)
  );
  // "Dibantu susun kata-kata undangan" di-take out (user 2026-12-26),
  // termasuk dari dokumen CMS yang sempat menyimpannya.
  assert.doesNotMatch(JSON.stringify(DEFAULT_LANDING_CONTENT.packages), /Dibantu susun/);
  const withRemoved = normalizeLandingContent({
    packages: [{ name: "Paket Premium", features: ["Semua 22 tema, termasuk Signature", "Dibantu susun kata-kata undangan*"] }],
  });
  assert.doesNotMatch(JSON.stringify(withRemoved.packages), /Dibantu susun/);
});

test("navbar & footer: Panduan, Harga, Coba Gratis/trial, Platform dihapus; Blog & Artikel di navbar", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  const nav = chrome.slice(
    chrome.indexOf("export function LandingNav"),
    chrome.indexOf("export function LandingCta"),
  );
  assert.doesNotMatch(nav, /Platform|platform|menu\("panduan"\)|toggleMenu\("panduan"\)/);
  assert.doesNotMatch(chrome, /PLATFORM_GROUPS|PANDUAN_ITEMS/);
  assert.doesNotMatch(nav, /\/#harga|Coba Gratis|intent=trial/);
  // Urutan desktop: Solusi, Katalog, Blog & Artikel, Perusahaan.
  const desktop = nav.slice(nav.indexOf('aria-label="Navigasi utama"'), nav.indexOf("navActions"));
  assert.doesNotMatch(desktop, /Panduan/);
  const order = ["Solusi", "Katalog", "Blog &amp; Artikel", "Perusahaan"].map((label) =>
    desktop.search(new RegExp(`\\r?\\n\\s+${label}\\r?\\n`)),
  );
  assert.ok(order.every((i) => i >= 0), `semua label navbar ada: ${order}`);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.match(desktop, /href="\/katalog"[\s\S]*href="\/blog"/);
  const mobile = nav.slice(nav.indexOf('aria-label="Menu seluler"'));
  assert.match(mobile, /href="\/katalog"[\s\S]*?<span>Katalog<\/span>[\s\S]*?href="\/blog"[\s\S]*?<span>Blog &amp; Artikel<\/span>/);
  assert.doesNotMatch(mobile, /label="Platform"|label="Panduan"|\/#harga|Coba Gratis/);
  // Footer bebas tautan /#harga, Daftar/Paket Harga, label Panduan/Platform lama,
  // dan selaras dengan navbar serta halaman terbaru (/katalog, /blog, /vendor#harga).
  const footer = chrome.slice(chrome.indexOf("export function LandingFooter"));
  assert.doesNotMatch(footer, /\/#harga|Daftar Harga|Paket Harga|Blog &amp; Panduan|Platform/);
  assert.match(footer, /<h3>Fitur Inti<\/h3>/);
  assert.match(footer, /<h3>Katalog Tema<\/h3>/);
  assert.match(footer, /<h3>Solusi &amp; Vendor<\/h3>/);
  assert.match(footer, /<h3>Perusahaan<\/h3>/);
  assert.match(footer, /href="\/blog"[^>]*>Blog &amp; Artikel/);
  assert.match(footer, /href="\/vendor#harga"[^>]*>Pricelist Kredit Vendor/);
  assert.match(footer, /href="\/katalog\?kategori=Minimalis"/);
  assert.match(footer, /href="\/katalog\?kategori=Mewah"/);
  assert.match(footer, /href="\/katalog\?harga=tanpa-foto"/);
  assert.match(footer, /Konsultasi Gratis/);
  assert.match(footer, /\[content\.contact\.address, content\.contact\.hours\]\.filter\(Boolean\)\.join/);
  // Tombol Konsultasi Gratis di navbar desktop & mobile punya ikon WA + mengarah langsung ke WhatsApp.
  assert.match(nav, /Halo Ulemika, saya ingin konsultasi gratis mengenai undangan pernikahan digital\./);
  assert.equal((nav.match(/href=\{consultWaHref\}/g) ?? []).length, 2);
  assert.equal((nav.match(/<path d=\{WHATSAPP_ICON_PATH\} \/>/g) ?? []).length, 4);
});

test("floating WhatsApp kanan bawah: pil langsung muncul + ke wa.me, panel chat setelah aksi", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  // Widget ada dan dipasang di chrome publik (footer bersama semua halaman).
  assert.match(chrome, /export function FloatingWhatsapp/);
  assert.match(chrome, /<FloatingWhatsapp content=\{content\} \/>/);
  assert.match(chrome, /Gratis Konsultasi!/);
  assert.match(chrome, /Tulis pesanmu\.\.\./);
  assert.match(chrome, /Kirim pesan/);
  // Kirim di panel langsung mengarahkan ke WhatsApp dengan pesan terisi.
  assert.match(chrome, /window\.open\(waHref\(text\), "_blank", "noopener,noreferrer"\)/);
  // Pil Gratis Konsultasi BUKAN membuka panel: tautan langsung ke wa.me.
  const widgetPil = chrome.slice(
    chrome.indexOf("export function FloatingWhatsapp"),
    chrome.indexOf("export function LandingFooter"),
  );
  assert.match(
    widgetPil,
    /<a\s+data-wa-pill="true"\s+className=\{styles\.waFloat\}\s+href=\{waHref\("Halo Ulemika, saya mau konsultasi undangan digital\."\)\}\s+target="_blank"\s+rel="noopener noreferrer"/,
  );
  assert.doesNotMatch(widgetPil, /aria-expanded|setOpen\(\(v\) => !v\)/);
  // Nomor resmi terpusat di landing-content, tidak tertanam di komponen.
  // Pil langsung tampil sejak halaman dibuka: render widget hanya
  // menunggu nomor, BUKAN menunggu aksi pertama user.
  assert.match(chrome, /if \(!whatsapp\) return null;/);
  assert.doesNotMatch(chrome, /!panelRevealed\) return null/);
  const widget = chrome.slice(
    chrome.indexOf("export function FloatingWhatsapp"),
    chrome.indexOf("export function LandingFooter"),
  );
  assert.doesNotMatch(widget, /wa\.me\/\d|62\d{8,}/);
  // Posisi pojok kanan bawah, bukan kiri; panel rata kanan di atas pil.
  const wrap = css.slice(css.indexOf(".waFloatWrap {"), css.indexOf(".waFloat {"));
  assert.match(wrap, /position: fixed;/);
  assert.match(wrap, /right: 20px;/);
  assert.match(wrap, /bottom: 20px;/);
  assert.match(wrap, /align-items: flex-end;/);
  assert.doesNotMatch(wrap, /left:/);
  // Mobile tetap kanan bawah.
  assert.match(css, /@media \(max-width: 720px\) \{\s*\.waFloatWrap \{\s*right: 16px;/);
});

test("floating WhatsApp: pil langsung muncul, panel setelah aksi user, ada di demo, tidak di undangan live", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  const widget = chrome.slice(
    chrome.indexOf("export function FloatingWhatsapp"),
    chrome.indexOf("export function LandingFooter"),
  );
  // Pil langsung muncul tanpa menunggu aksi; yang menunggu aksi
  // pertama (scroll bermakna, wheel, sentuh, klik, atau keyboard)
  // adalah panel chat dalam keadaan terbuka.
  assert.match(widget, /const \[panelRevealed, setPanelRevealed\] = useState\(\s*\(\) => typeof window !== "undefined" && hasWhatsappPanelAutoShown\(\),\s*\);/);
  assert.match(widget, /if \(!whatsapp\) return null;/);
  assert.doesNotMatch(widget, /!panelRevealed\) return null/);
  assert.match(widget, /window\.scrollY > 80/);
  for (const ev of ["scroll", "wheel", "touchmove", "pointerdown", "keydown"]) {
    assert.match(widget, new RegExp(`addEventListener\\("${ev}"`));
  }
  assert.match(widget, /const reveal = \(\) => \{[\s\S]*?markWhatsappPanelAutoShown\(\);\s*setPanelRevealed\(true\);\s*setOpen\(true\);\s*\};/);
  // Klik pada pil sendiri langsung ke WhatsApp, tidak ikut
  // memunculkan panel; listener klik tidak once agar klik berikutnya
  // di tempat lain tetap memunculkan panel.
  assert.match(widget, /data-wa-pill="true"/);
  assert.match(widget, /closest\?\.\("\[data-wa-pill\]"\)/);
  assert.match(widget, /addEventListener\("pointerdown", onPointerDown, \{ passive: true \}\)/);
  // Panel bisa ditutup user (tombol × / Escape) dan tidak terbuka lagi
  // karena effect berhenti setelah panelRevealed.
  assert.match(widget, /onClick=\{\(\) => setOpen\(false\)\}/);
  assert.match(widget, /if \(!whatsapp \|\| panelRevealed\) return;/);
  // Animasi masuk halus backwards (bukan both) + reduced motion.
  assert.match(css, /animation: waFloatIn 0\.35s ease-out backwards;/);
  assert.doesNotMatch(css, /waFloatIn[^;]*both/);
  // Semua halaman publik lewat LandingFooter bersama.
  for (const page of ["app/LandingClient.tsx", "app/katalog/page.tsx", "app/vendor/page.tsx", "app/blog/page.tsx", "app/blog/[slug]/page.tsx", "app/about-us/page.tsx", "app/contact-us/page.tsx"]) {
    const src = readFileSync(new URL(`../${page}`, import.meta.url), "utf8");
    assert.match(src, /<LandingFooter content=\{content\} \/>/, page);
  }
  // Halaman demo: widget disembunyikan selama cover tertutup; setelah dibuka,
  // tampil tombol ikon WA saja tanpa panel chat, diangkat di atas banner contoh.
  const demo = readFileSync(new URL("../app/demo/[template]/page.tsx", import.meta.url), "utf8");
  const demoView = readFileSync(new URL("../app/demo/[template]/DemoView.tsx", import.meta.url), "utf8");
  const globalsCss = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(demo, /<DemoView version=\{version\} content=\{content\} noPhoto=\{foto === "0"\} \/>/);
  const previewSrc = readFileSync(new URL("../app/CatalogPreview.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(previewSrc, /payment:\s*\[\]\s*\}/);
  assert.match(previewSrc, /catalog-preview-qris/);
  assert.match(previewSrc, /catalog-preview-alamat/);
  assert.doesNotMatch(previewSrc, /livestream:\s*spec\.livestream\s*\?\?\s*\{\s*time:\s*"",\s*url:\s*""\s*\}/);
  assert.match(previewSrc, /livestream:\s*spec\.livestream\s*\?\?\s*\{[\s\S]*time:\s*"08\.00 WIB - Selesai",[\s\S]*url:\s*"https:\/\/www\.instagram\.com\/"/);
  assert.match(
    demoView,
    /opened && \(\s*<FloatingWhatsapp\s+content=\{content\}\s+lifted\s+iconOnly\s+disablePanel\s+columnAligned\s*\/>/,
  );
  assert.match(widget, /if \(disablePanel\) return;/);
  assert.match(widget, /if \(!whatsapp \|\| disablePanel\) return;/);
  assert.match(widget, /\{!disablePanel && open && \(/);
  assert.match(widget, /\{!iconOnly && "Gratis Konsultasi!"\}/);
  assert.match(css, /\.waFloatWrap\.waFloatLifted \{[^}]*bottom: 80px;/);
  assert.match(css, /\.waFloatWrap\.waFloatColumn \{[^}]*right: max\(16px, calc\(50% - 215px \+ 16px\)\);/);
  assert.match(globalsCss, /\[data-demo-stage="true"\] \.music-fab \{[^}]*right: max\(16px, calc\(50% - 215px \+ 16px\)\);/);
  assert.match(css, /\.waFloatWrap\.waFloatIconOnly \.waFloat \{[^}]*width: 48px;[^}]*height: 48px;/);
  // Halaman undangan live pelanggan: tidak ada floating WhatsApp.
  for (const page of ["app/[slug]/[template]/page.tsx", "app/fizah-hanif/page.tsx"]) {
    const src = readFileSync(new URL(`../${page}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /FloatingWhatsapp|waFloat|Gratis Konsultasi/, page);
  }
});

test("kredit template V1/V4 memakai Instagram resmi @ulemika.id", () => {
  for (const file of ["../components/TemplateV1.tsx", "../components/TemplateV4.tsx", "../app/fizah-hanif/page.tsx"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.equal(src.includes("nimantra.id"), false, file);
    assert.match(src, /ulemika\.id/);
  }
  const v1 = readFileSync(new URL("../components/TemplateV1.tsx", import.meta.url), "utf8");
  const v4 = readFileSync(new URL("../components/TemplateV4.tsx", import.meta.url), "utf8");
  assert.match(v1, /https:\/\/instagram\.com\/ulemika\.id/);
  assert.match(v4, /https:\/\/instagram\.com\/ulemika\.id/);
});

test("footer dan halaman kontak menampilkan WhatsApp resmi", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  // Tile sosial footer: logo WhatsApp original (bukan bubble chat generik), sebelum Instagram/TikTok.
  assert.match(chrome, /aria-label="WhatsApp Ulemika"[\s\S]{0,200}src="\/icons\/whatsapp\.svg"/);
  assert.ok(chrome.indexOf('aria-label="WhatsApp Ulemika"') < chrome.indexOf('aria-label="Instagram Ulemika"'));
  assert.match(chrome, /Chat WhatsApp/);
  // Kartu kontak WhatsApp dengan nomor terformat dari nomor resmi.
  const contact = readFileSync(new URL("../app/contact-us/page.tsx", import.meta.url), "utf8");
  assert.match(contact, /label: "WhatsApp"/);
  assert.match(contact, /icon: "\/icons\/whatsapp\.svg"/);
  const content = readFileSync(new URL("../lib/landing-content.ts", import.meta.url), "utf8");
  assert.match(content, /whatsapp: OFFICIAL_WHATSAPP_NUMBER/);
});

test("tile sosial footer memakai logo platform original", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  // WhatsApp, Instagram, TikTok: logo original berwarna, bukan ikon garis generik.
  assert.match(chrome, /aria-label="WhatsApp Ulemika"[\s\S]{0,200}src="\/icons\/whatsapp\.svg"/);
  assert.match(chrome, /aria-label="Instagram Ulemika"[\s\S]{0,200}src="\/icons\/instagram-color\.svg"/);
  assert.match(chrome, /aria-label="TikTok Ulemika"[\s\S]{0,200}src="\/icons\/tiktok\.svg"/);
  // Urutan tile: WhatsApp, Instagram, TikTok.
  assert.ok(chrome.indexOf('aria-label="WhatsApp Ulemika"') < chrome.indexOf('aria-label="Instagram Ulemika"'));
  assert.ok(chrome.indexOf('aria-label="Instagram Ulemika"') < chrome.indexOf('aria-label="TikTok Ulemika"'));
});

test("tombol chat kartu tema memunculkan panel chat WhatsApp", () => {
  const grid = readFileSync(new URL("../app/CatalogGrid.tsx", import.meta.url), "utf8");
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  const bridge = readFileSync(new URL("../lib/wa-panel.ts", import.meta.url), "utf8");
  // Jembatan event bersama antara kartu tema dan panel melayang.
  assert.match(bridge, /OPEN_WHATSAPP_PANEL_EVENT = "ulemika:open-whatsapp-panel"/);
  assert.match(bridge, /export function openWhatsappPanel/);
  // Tombol chat kartu tema (homepage + /katalog, grid yang sama) membuka
  // panel dengan pesan konteks template, bukan langsung melompat ke wa.me.
  assert.match(grid, /openWhatsappPanel\(\s*`Halo Ulemika, saya tertarik dengan template \$\{tpl\.name\}/);
  assert.match(grid, /aria-label=\{`Chat WhatsApp tentang template \$\{tpl\.name\}`\}/);
  assert.doesNotMatch(grid, /wa\.me/);
  // Tanpa nomor WhatsApp, fallback konsultasi berkoteks template tetap ada.
  assert.match(grid, /\/contact-us\?template=/);
  // Panel mendengarkan event: muncul terbuka lagi walau sudah ditutup,
  // pesan konteks diisikan ke kotak tulis.
  const widget = chrome.slice(
    chrome.indexOf("export function FloatingWhatsapp"),
    chrome.indexOf("export function LandingFooter"),
  );
  assert.match(widget, /addEventListener\(OPEN_WHATSAPP_PANEL_EVENT, onOpenPanel\)/);
  assert.match(widget, /if \(detail\?\.message\) setMessage\(detail\.message\);/);
  assert.match(widget, /markWhatsappPanelAutoShown\(\);\s*setPanelRevealed\(true\);\s*setOpen\(true\);/);
});

test("panel chat WhatsApp hanya muncul otomatis sekali per sesi", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  const bridge = readFileSync(new URL("../lib/wa-panel.ts", import.meta.url), "utf8");
  const widget = chrome.slice(
    chrome.indexOf("export function FloatingWhatsapp"),
    chrome.indexOf("export function LandingFooter"),
  );
  // Penanda bersama antarhalaman hidup di sessionStorage, bukan
  // hanya state React per halaman — inilah yang mencegah panel
  // muncul lagi saat pindah halaman lewat navbar/footer atau
  // membuka halaman template/demo dalam sesi yang sama.
  assert.match(bridge, /WHATSAPP_PANEL_AUTO_SHOWN_KEY = "ulemika:wa-panel-auto-shown"/);
  assert.match(bridge, /window\.sessionStorage\.getItem\(WHATSAPP_PANEL_AUTO_SHOWN_KEY\) === "1"/);
  assert.match(bridge, /window\.sessionStorage\.setItem\(WHATSAPP_PANEL_AUTO_SHOWN_KEY, "1"\)/);
  assert.match(bridge, /export function hasWhatsappPanelAutoShown/);
  assert.match(bridge, /export function markWhatsappPanelAutoShown/);
  // Effect memeriksa penanda sebelum memasang listener aksi pertama:
  // bila sudah pernah muncul di sesi ini, listener tidak dipasang
  // dan panel tidak terbuka sendiri di halaman baru (termasuk
  // mendarat lewat anchor dengan scrollY sudah > 80).
  const effect = widget.slice(
    widget.indexOf("useEffect(() => {"),
    widget.indexOf("// Tombol chat di kartu tema"),
  );
  assert.ok(
    effect.indexOf("hasWhatsappPanelAutoShown()") >= 0 &&
    effect.indexOf("hasWhatsappPanelAutoShown()") <
    effect.indexOf('addEventListener("scroll"'),
  );
  assert.match(effect, /if \(hasWhatsappPanelAutoShown\(\)\) return;/);
  // State awal juga dibaca dari penanda sesi, jadi halaman baru
  // dalam sesi yang sama langsung tahu panel sudah pernah muncul.
  assert.match(widget, /useState\(\s*\(\) => typeof window !== "undefined" && hasWhatsappPanelAutoShown\(\),\s*\)/);
  // Kemunculan otomatis menandai sesi sebelum panel dibuka, dan
  // pembukaan manual dari tombol kartu tema juga menandainya.
  assert.match(widget, /markWhatsappPanelAutoShown\(\);\s*setPanelRevealed\(true\);\s*setOpen\(true\);/g);
  assert.equal(
    (widget.match(/markWhatsappPanelAutoShown\(\);/g) || []).length,
    2,
  );
  // Pil Gratis Konsultasi tetap langsung tampil di setiap halaman.
  assert.match(widget, /if \(!whatsapp\) return null;/);
  assert.match(widget, /data-wa-pill="true"/);
});

test("teks sambutan panel chat WhatsApp diketik huruf demi huruf", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  const widget = chrome.slice(
    chrome.indexOf("const WA_GREETING"),
    chrome.indexOf("export function LandingFooter"),
  );
  // Teks sambutan persis, satu sumber untuk animasi dan aria-label.
  assert.match(
    widget,
    /const WA_GREETING =\s*"Halo! Selamat datang di Ulemika\. Chat kami untuk konsultasi tema dan paket undanganmu\.";/,
  );
  assert.match(widget, /aria-label=\{WA_GREETING\}/);
  // Huruf muncul satu per satu setiap panel dibuka, dengan indikator
  // mengetik sebelum huruf pertama dan kursor selama mengetik.
  assert.match(widget, /function WaPanelGreeting\(\)/);
  assert.match(widget, /<WaPanelGreeting \/>/);
  assert.match(widget, /WA_GREETING\.slice\(0, typedCount\)/);
  assert.match(widget, /styles\.waTypingDots/);
  assert.match(widget, /styles\.waTypingCaret/);
  assert.match(widget, /window\.setTimeout\(tick, 650\)/);
  // Reduced-motion: teks utuh langsung, tanpa animasi ketik.
  assert.match(widget, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.match(widget, /\? WA_GREETING\.length\s*: 0/);
  // Tinggi bubble dicadangkan agar panel tidak melonjak saat mengetik;
  // titik mengetik dan kursor punya animasinya sendiri.
  assert.match(css, /\.waPanelBubble \{[^}]*min-height: calc\(1\.45em \* 3 \+ 20px\);/);
  assert.match(css, /@keyframes waTypingBounce/);
  assert.match(css, /@keyframes waCaretBlink/);
});
