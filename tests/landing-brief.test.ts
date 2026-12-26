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
});

test("contoh tema 8 kartu + tag filter + view all, marquee dan panel simulasi dibuang", () => {
  for (const id of ["sogan-keraton","priangan-teduh","songket-minang","kamboja-bali","monogram-sakinah","editorial-gading","angin-samudra","kapel-putih"]) {
    assert.match(client, new RegExp(id));
  }
  // Tag filter tampil (tidak disembunyikan), tampilan dibatasi 8 kartu,
  // View All ke katalog, dan seluruh katalog diteruskan agar hitungan
  // chip tag sama seperti katalog (Semua 22, Klasik 2, dst.).
  // Judul tidak menggantung dan tidak mengulang kata "tema" dari badge
  // "Tema Pilihan" di atasnya (bukan "Contoh Tema").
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
  // Sticker segel emas BEST CHOICE kembali di card paket Favorit
  // (permintaan user 2026-12-26), frasa "pilihan kebanyakan" tetap tidak dipakai.
  assert.match(client, /bestChoiceSeal/);
  assert.match(client, /BEST_CHOICE_STARBURST/);
  assert.match(client, />\s*BEST\s*</);
  assert.match(client, />\s*CHOICE\s*</);
  assert.doesNotMatch(client, /pilihan kebanyakan/i);
  assert.equal(DEFAULT_LANDING_CONTENT.steps.length, 3);
  assert.doesNotMatch(client, /dibagikan lewat form konsultasi/);
  // Judul section Cara Pesan dari user (2026-12-26).
  assert.match(client, /Kamu duduk manis, kami yang bereskan/);
  assert.doesNotMatch(client, /Tiga langkah sampai siap dibagikan/);
});

test("FAQ 5 teks tampil + schema, dua topik menunggu keputusan tidak ditulis", () => {
  assert.equal((client.match(/question: "/g) ?? []).length, 5);
  assert.match(client, /FAQPage/);
  assert.match(client, /faqStaticItem/);
  assert.doesNotMatch(client, /perpanjangan masa aktif|metode pembayaran resmi|Bagaimana cara pembayarannya|Berapa lama undangan saya aktif/);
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
  // Card paket dikembalikan seperti sebelumnya: paket tengah menonjol
  // (packageHot + shine + sticker segel BEST CHOICE), daftar fitur tampil lagi.
  assert.match(client, /packageHot/);
  assert.match(client, /packageShineWrap/);
  assert.match(client, /packageList/);
  assert.match(client, /pkg\.features\.map/);
  // Announcement bar dan tautan Portofolio ke section yang sudah tidak ada.
  assert.doesNotMatch(chrome, /announceBar|Pembaruan Terbaru/);
  assert.doesNotMatch(chrome, /#testimoni|Portofolio/);
  // Section landing persis list brief: hero, contoh tema, fitur, harga,
  // cara pesan, FAQ, CTA penutup berform WhatsApp, strip vendor.
  const sections = [...client.matchAll(/<section[^>]*>/g)].map((m) => m[0].match(/id="([^"]+)"/)?.[1] ?? "hero");
  assert.deepEqual(sections, ["hero", "katalog", "fitur", "harga", "cara-pesan", "faq", "konsultasi", "vendor"]);
});

test("kartu tema: harga di bawah nama, coret mark-up, ribbon DISC pojok kanan", async () => {
  const grid = readFileSync(new URL("../app/CatalogGrid.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  const { TEMPLATE_TIER_PRICE, formatRupiah } = await import("../lib/templates.ts");
  // Harga asli = paket terendah pembuka tier; coret = mark-up DISC 40%.
  assert.deepEqual(TEMPLATE_TIER_PRICE.standard, { price: 99000, compareAt: 165000, discountPercent: 40 });
  assert.deepEqual(TEMPLATE_TIER_PRICE.premium, { price: 149000, compareAt: 249000, discountPercent: 40 });
  assert.deepEqual(TEMPLATE_TIER_PRICE.signature, { price: 249000, compareAt: 415000, discountPercent: 40 });
  for (const p of Object.values(TEMPLATE_TIER_PRICE)) {
    assert.equal(Math.round((1 - p.price / p.compareAt) * 100), p.discountPercent);
  }
  assert.equal(formatRupiah(99000), "Rp99.000");
  // Ribbon di pojok kanan atas kartu, harga coret + asli di bawah nama.
  assert.match(grid, /templateDisc/);
  assert.match(grid, /DISC\. \{price\.discountPercent\}%/);
  assert.match(grid, /<s>\{formatRupiah\(price\.compareAt\)\}<\/s>/);
  assert.match(grid, /<strong>\{formatRupiah\(price\.price\)\}<\/strong>/);
  assert.ok(grid.indexOf("<h3>{tpl.name}</h3>") < grid.indexOf("templatePrice"));
  assert.match(css, /\.templateDisc \{[^}]*right: -38px;[^}]*transform: rotate\(45deg\)/);
});

test("harga brief 2026-12-26: judul, satu baris semua paket, isi fitur persis", () => {
  assert.match(client, /Sekali bayar, siap undang tamu/);
  assert.doesNotMatch(client, /tanpa biaya bulanan/);
  // Pil singkat di atas ketiga kartu, tanpa panel card dan tanpa teks
  // "Semua paket dapat" (permintaan user 2026-12-26: kata-kata jangan
  // terlalu panjang, jangan ada card-nya, jangan ada label itu).
  assert.doesNotMatch(client, /Semua paket dapat/);
  assert.doesNotMatch(client, /packageAllLabel/);
  for (const item of [
    "RSVP & ucapan",
    "Amplop & QRIS",
    "Musik latar",
    "Nama tamu",
    "Peta & kalender",
    "Tanpa watermark",
  ]) {
    assert.ok(client.includes(`"${item}"`), item);
  }
  assert.match(client, /packageAllItem/);
  assert.match(client, /packageAllCheck/);
  const cssAll = readFileSync(new URL("../app/page.module.css", import.meta.url), "utf8");
  const packageAllBlock = cssAll.match(/\.packageAll \{[^}]*\}/)?.[0] ?? "";
  assert.ok(packageAllBlock, "blok .packageAll ada");
  assert.doesNotMatch(packageAllBlock, /background|border|box-shadow|border-radius/);
  assert.doesNotMatch(cssAll, /\.packageAllLabel/);
  assert.doesNotMatch(client, /packageAllLine/);
  // Mobile: pil rata kiri 2 kolom x 3 baris, kiri yang sama tiap baris
  // (permintaan user 2026-12-26), bukan tiap baris di tengah.
  const packageAllMobile =
    cssAll.match(/@media \(max-width: 720px\) \{\s*\/\* Mobile: pil rata kiri[\s\S]*?\n\}/)?.[0] ?? "";
  assert.ok(packageAllMobile, "blok mobile .packageAll ada");
  assert.match(packageAllMobile, /\.packageAll \{\s*text-align: left;/);
  assert.match(
    packageAllMobile,
    /\.packageAllList \{\s*display: grid;\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);\s*justify-content: start;/,
  );
  assert.match(packageAllMobile, /\.packageAllItem \{\s*justify-content: flex-start;/);
  // Ukuran + ketebalan teks pil fitur sama persis dengan tag tema
  // (.catalogChip) di desktop maupun mobile (permintaan user 2026-12-26:
  // yang paling kerasa beda adalah ukuran dan ketebalan teksnya).
  const chipBlock = cssAll.match(/\.catalogChip \{[^}]*\}/)?.[0] ?? "";
  const packageItemBlock = cssAll.match(/\.packageAllItem \{[^}]*\}/)?.[0] ?? "";
  for (const prop of [/font-size: ([^;]+);/, /font-weight: ([^;]+);/, /font-family: ([^;]+);/]) {
    assert.ok(chipBlock.match(prop), `tag tema punya ${prop}`);
    assert.equal(packageItemBlock.match(prop)?.[1], chipBlock.match(prop)?.[1]);
  }
  const chipMobileFont = cssAll.match(/\.catalogChip \{\s*flex-shrink: 0;[\s\S]*?font-size: ([^;]+);/)?.[1];
  const packageMobileFont = packageAllMobile.match(/\.packageAllItem \{[\s\S]*?font-size: ([^;]+);/)?.[1];
  assert.ok(chipMobileFont, "tag tema mobile punya font-size");
  assert.equal(packageMobileFont, chipMobileFont);
  assert.ok(client.indexOf("packageAll") < client.indexOf("packageGrid"));
  const [sederhana, favorit, premium] = DEFAULT_LANDING_CONTENT.packages;
  assert.deepEqual(sederhana.features, [
    "8 tema dasar siap pakai",
    "Galeri 10 foto kenangan",
    "Aktif selamanya",
    "Bebas minta ubah sebelum hari H*",
  ]);
  assert.deepEqual(favorit.features, [
    "17 tema dasar & premium",
    "Galeri 30 foto + cerita cinta kalian",
    "Aktif selamanya",
    "Bebas minta ubah sebelum hari H*",
  ]);
  assert.deepEqual(premium.features, [
    "Semua 22 tema, termasuk Signature",
    "Galeri 50 foto kenangan",
    "Video pembuka + 1 video galeri",
    "Aktif selamanya",
    "Bebas minta ubah sebelum hari H*",
    "Pengerjaan prioritas, jadi 1 hari kerja*",
  ]);
  // Dokumen CMS lama dengan fitur versi sebelumnya dimigrasi ke brief baru.
  const migrated = normalizeLandingContent({
    packages: [
      { name: "Paket Sederhana", features: ["Masa aktif 6 bulan", "Storage akun 250 MB"] },
      { name: "Paket Favorit", features: ["Semua fitur Paket Sederhana", "Tanpa watermark"] },
      { name: "Paket Premium", features: ["Masa aktif 24 bulan"] },
    ],
  });
  assert.deepEqual(
    migrated.packages.map((p) => p.features),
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

test("navbar: Platform di-take out, Katalog di kiri Harga ke halaman katalog", () => {
  const chrome = readFileSync(new URL("../app/LandingChrome.tsx", import.meta.url), "utf8");
  // Navbar saja (footer kolom Platform tidak disentuh): dropdown Platform,
  // mega menu-nya, dan grup datanya hilang dari navigasi desktop + mobile.
  const nav = chrome.slice(
    chrome.indexOf("export function LandingNav"),
    chrome.indexOf("export function LandingCta"),
  );
  assert.doesNotMatch(nav, /Platform|platform/);
  assert.doesNotMatch(chrome, /PLATFORM_GROUPS/);
  // Urutan desktop: Solusi, Katalog, Harga, Panduan, Perusahaan.
  const desktop = nav.slice(nav.indexOf('aria-label="Navigasi utama"'), nav.indexOf("navActions"));
  const order = ["Solusi", "Katalog", "Harga", "Panduan", "Perusahaan"].map((label) =>
    desktop.search(new RegExp(`\\n\\s+${label}\\n`)),
  );
  assert.ok(order.every((i) => i >= 0), `semua label navbar ada: ${order}`);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  // Katalog mengarah ke halaman katalog, tepat sebelum Harga (desktop + mobile).
  assert.match(desktop, /href="\/katalog"[\s\S]*?Katalog[\s\S]*?href="\/#harga"/);
  const mobile = nav.slice(nav.indexOf('aria-label="Menu seluler"'));
  assert.match(mobile, /href="\/katalog"[\s\S]*?<span>Katalog<\/span>[\s\S]*?href="\/#harga"/);
  assert.doesNotMatch(mobile, /label="Platform"/);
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
  // Halaman demo: floating tampil, diangkat di atas banner contoh.
  const demo = readFileSync(new URL("../app/demo/[template]/page.tsx", import.meta.url), "utf8");
  assert.match(demo, /<FloatingWhatsapp content=\{content\} lifted \/>/);
  assert.match(css, /\.waFloatWrap\.waFloatLifted \{[^}]*bottom: 80px;/);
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
