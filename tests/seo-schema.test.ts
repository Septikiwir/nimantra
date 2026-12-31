import assert from "node:assert/strict";
import { evaluateFixedPageSeoScore } from "../lib/seo-score.ts";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ADAT_PAGE_SLUGS,
  countFaqWords,
  DEFAULT_LANDING_CONTENT,
  SEO_PAGE_KEYS,
  filterVisibleFaqs,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import { RESERVED_SLUGS, validateInvitationPayload } from "../lib/server-auth.ts";
import {
  buildBreadcrumbSchema,
  buildCatalogProductSchema,
  buildFaqSchema,
  buildOrganizationSchema,
  buildPageMetadata,
  buildPublicSitemapEntries,
  buildWebSiteSchema,
} from "../lib/seo-schema.ts";
import {
  detectSensitiveChanges,
  normalizePreviewPath,
  summarizeLandingChanges,
} from "../lib/landing-versions.ts";
import {
  buildPublicLinkDirectory,
  filterInternalLinks,
} from "../lib/internal-links.ts";
import {
  buildTrackedWhatsappHref,
  normalizeInquiryPayload,
} from "../lib/website-inquiry.ts";

function read(relPath: string): string {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
}

test("pageSeo default lengkap, normalisasi aman untuk dokumen lama, dan host OG gambar tersanitasi", () => {
  const d = DEFAULT_LANDING_CONTENT;
  for (const key of SEO_PAGE_KEYS) {
    assert.ok(d.pageSeo[key].title.length >= 40);
    assert.ok(d.pageSeo[key].description.length >= 120);
    assert.equal(d.pageSeo[key].noIndex, false);
    const audit = evaluateFixedPageSeoScore(d, key);
    assert.ok(audit.score >= 0 && audit.score <= 100, `Page ${key} score ${audit.score}`);
  }

  const normalized = normalizeLandingContent({
    pageSeo: {
      landing: {
        title: "Judul Custom Beranda Baru",
        ogImage: "https://evil-tracker.example/pixel.png",
        canonicalPath: "/diubah-nakal",
        noIndex: true,
      },
    },
  });
  assert.equal(normalized.pageSeo.landing.title, "Judul Custom Beranda Baru");
  assert.equal(normalized.pageSeo.landing.ogImage, d.pageSeo.landing.ogImage);
  // Canonical halaman inti terkunci.
  assert.equal(normalized.pageSeo.landing.canonicalPath, "/");
  assert.equal(normalized.pageSeo.landing.noIndex, true);
});

test("schema Organization, WebSite, dan Product/Offer mengikuti CMS secara dinamis", () => {
  const custom = normalizeLandingContent({
    catalogPrices: {
      Minimalis: { price: 89000, compareAt: 120000, discountPercent: 25 },
      Adat: { price: 159000, compareAt: 200000, discountPercent: 20 },
      Mewah: { price: 209000, compareAt: 279000, discountPercent: 25 },
      "Sinematik Video": { price: 259000, compareAt: 432000, discountPercent: 40 },
    },
    contact: {
      whatsapp: "6281234567890",
      email: "halo@ulemika.id",
      instagram: "https://www.instagram.com/ulemika.id",
      tiktok: "https://www.tiktok.com/@ulemika.id",
    },
  });

  const org = buildOrganizationSchema(custom);
  assert.equal(org["@type"], "Organization");
  assert.deepEqual(org.sameAs, [
    "https://www.instagram.com/ulemika.id",
    "https://www.tiktok.com/@ulemika.id",
  ]);
  assert.equal(org.contactPoint?.length, 2);

  const web = buildWebSiteSchema();
  assert.equal(web["@type"], "WebSite");

  const product = buildCatalogProductSchema(custom);
  assert.equal(product["@type"], "Product");
  assert.equal(product.offers.lowPrice, 89000);
  assert.equal(product.offers.highPrice, 259000);
  assert.equal(product.offers.offers.length, 4);
  assert.equal(product.offers.offers[0].price, 89000);
  assert.equal(product.offers.offers[3].price, 259000);

  const bc = buildBreadcrumbSchema([
    { name: "Beranda", path: "/" },
    { name: "Katalog", path: "/katalog" },
  ]);
  assert.equal(bc["@type"], "BreadcrumbList");
  assert.equal(bc.itemListElement.length, 2);
});

test("buildPageMetadata dan sitemap mengecualikan noindex & undangan klien", () => {
  const withHiddenVendor = normalizeLandingContent({
    pageSeo: { vendor: { noIndex: true } },
  });
  const metaVendor = buildPageMetadata(withHiddenVendor, "vendor");
  // Fase 2: noindex tidak lagi memaksa nofollow; toggle ikuti tautan terpisah.
  assert.equal((metaVendor.robots as { index: boolean }).index, false);
  assert.equal((metaVendor.robots as { follow: boolean }).follow, true);

  const metaHome = buildPageMetadata(withHiddenVendor, "landing");
  assert.match(String(metaHome.alternates?.canonical), /^https:\/\//);
  assert.equal((metaHome.robots as { index: boolean }).index, true);

  const entries = buildPublicSitemapEntries(
    withHiddenVendor,
    "2026-12-27T11:00:00.000Z"
  );
  const urls = entries.map((e) => e.url);
  assert.ok(urls.some((u) => u.endsWith("/katalog")));
  assert.equal(urls.some((u) => u.endsWith("/vendor")), false);
  assert.equal(urls.some((u) => u.includes("fizah-hanif")), false);
  assert.equal(entries[0].lastModified?.toISOString(), "2026-12-27T11:00:00.000Z");
});

test("noindex terpasang di /fizah-hanif dan semua halaman publik memakai generateMetadata + PageSeoPanel", () => {
  assert.match(read("app/fizah-hanif/layout.tsx"), /index:\s*false,\s*follow:\s*false/);
  assert.match(read("app/robots.ts"), /\/tamu/);
  assert.match(read("app/sitemap.ts"), /buildPublicSitemapEntries/);
  assert.match(read("proxy.ts"), /CANONICAL_HOST/);

  for (const pageFile of [
    "app/page.tsx",
    "app/katalog/page.tsx",
    "app/vendor/page.tsx",
    "app/blog/page.tsx",
    "app/about-us/page.tsx",
    "app/contact-us/page.tsx",
  ]) {
    assert.match(read(pageFile), /generateMetadata/, pageFile);
  }

  const landingCms = read("app/admin/landing/page.tsx");
  assert.match(landingCms, /PageSeoPanel/);
  assert.match(landingCms, /umum-seo-teknis/);
  assert.match(landingCms, /landing-faqs/);
});

test("Fitur 2 FAQ Beranda: filter tampil, penghitung kata AEO 40-80, HTML SSR & schema identik", () => {
  const d = DEFAULT_LANDING_CONTENT;
  const visible = filterVisibleFaqs(d.faqs);
  // Item metode pembayaran (index 6) default nonaktif sampai dikonfirmasi pemilik.
  assert.equal(d.faqs.length, 9);
  assert.equal(visible.length, 8);
  // FAQ ganti tema memakai teks resmi pemilik 2027-01-01 persis
  // (lebih pendek dari rentang AEO); sisanya tetap 40-80 kata.
  assert.ok(
    visible
      .filter((f) => f.question !== "Bisakah mengganti tema setelah undangan jadi?")
      .every((f) => countFaqWords(f.answer) >= 40 && countFaqWords(f.answer) <= 80)
  );

  const schema = buildFaqSchema(d.faqs);
  assert.equal(schema["@type"], "FAQPage");
  assert.equal(schema.mainEntity.length, visible.length);
  assert.equal(schema.mainEntity[0].name, visible[0].question);
  assert.equal(schema.mainEntity[0].acceptedAnswer.text, visible[0].answer);

  // Teks jawaban tertutup tetap dirender di DOM SSR via hidden={!open}.
  const chrome = read("app/LandingChrome.tsx");
  assert.match(chrome, /<p className=\{styles\.faqAnswer\} hidden=\{!open\}>/);
  assert.match(read("app/page.module.css"), /\.faqAnswer\[hidden\]/);
});

test("Fitur 3 halaman /harga, /contoh, 7 halaman Adat Nusantara, demo terindeks & proteksi RESERVED_SLUGS", () => {
  const d = DEFAULT_LANDING_CONTENT;
  assert.equal(d.adatPages.length, 7);
  assert.deepEqual(
    d.adatPages.map((p) => p.slug),
    [...ADAT_PAGE_SLUGS]
  );
  assert.ok(d.adatPages.every((p) => p.published && p.faqs.length >= 3 && p.processions.length >= 3));
  assert.ok(d.pricingPage.faqs.length >= 5);

  // Semua route SEO baru diproteksi dari klaim slug undangan klien.
  assert.ok(RESERVED_SLUGS.has("harga"));
  assert.ok(RESERVED_SLUGS.has("contoh"));
  for (const slug of ADAT_PAGE_SLUGS) {
    assert.ok(RESERVED_SLUGS.has(slug), `${slug} harus ada di RESERVED_SLUGS`);
  }
  const blocked = validateInvitationPayload(
    {
      slug: "undangan-digital-adat-custom",
      template_version: "v1",
    },
    { partial: false }
  );
  assert.equal(blocked.ok, false);
  assert.ok(Buffer.byteLength(JSON.stringify(d), "utf8") < 120_000);

  // Sitemap publik otomatis mencakup /harga, /contoh, halaman adat terbit, & 22 demo tanpa fizah-hanif.
  const entries = buildPublicSitemapEntries(d, "2026-12-27T11:30:00.000Z");
  const urls = entries.map((e) => e.url);
  assert.ok(urls.some((u) => u.endsWith("/harga")));
  assert.ok(urls.some((u) => u.endsWith("/contoh")));
  assert.ok(urls.some((u) => u.endsWith("/undangan-digital-adat-jawa")));
  assert.ok(urls.some((u) => u.endsWith("/demo/sogan-keraton")));
  assert.equal(urls.some((u) => u.includes("fizah-hanif")), false);

  // /demo/[template] terindeks dengan canonical bersih tanpa ?foto=0.
  const demoPage = read("app/demo/[template]/page.tsx");
  assert.match(demoPage, /index:\s*true,\s*follow:\s*true/);
  assert.match(demoPage, /canonical:\s*`\/demo\/\$\{version\}`/);

  for (const routeFile of [
    "app/harga/page.tsx",
    "app/contoh/page.tsx",
    "app/[slug]/page.tsx",
  ]) {
    assert.match(read(routeFile), /generateMetadata/, routeFile);
    assert.match(read(routeFile), /serializeJsonLd/, routeFile);
  }
});

test("Fitur 5 pratinjau draf, noindex preview, riwayat versi, & konfirmasi perubahan sensitif", () => {
  const before = DEFAULT_LANDING_CONTENT;
  const after = normalizeLandingContent({
    ...before,
    catalogPrices: {
      ...before.catalogPrices,
      Minimalis: { price: 89000, compareAt: 111000, discountPercent: 20 },
    },
    partner: {
      ...before.partner,
      commissionRate: 25,
    },
    contact: {
      ...before.contact,
      whatsapp: "628111222333",
    },
  });

  const sensitive = detectSensitiveChanges(before, after);
  assert.equal(sensitive.length, 3);
  assert.ok(sensitive.some((s) => s.category === "Harga Katalog" && s.before.includes("Rp99.000") && s.after.includes("Rp89.000")));
  assert.ok(sensitive.some((s) => s.category === "Komisi Mitra" && s.before === "20%" && s.after === "25%"));
  assert.ok(sensitive.some((s) => s.category === "Kontak Resmi" && s.after === "628111222333"));

  const summary = summarizeLandingChanges(before, after);
  assert.match(summary, /Harga Katalog/);
  assert.match(summary, /Halaman Vendor/);

  // Guard open redirect pada preview path.
  assert.equal(normalizePreviewPath("https://evil.test"), "/");
  assert.equal(normalizePreviewPath("//evil.test/foo"), "/");
  assert.equal(normalizePreviewPath("/admin/users"), "/");
  assert.equal(normalizePreviewPath("/harga"), "/harga");
  assert.equal(normalizePreviewPath("/undangan-digital-adat-jawa"), "/undangan-digital-adat-jawa");

  // Pastikan endpoint pratinjau & revisi memakai requireWebsiteOrSuperAdmin, dan proxy memaksa noindex.
  assert.match(read("proxy.ts"), /__prerender_bypass/);
  assert.match(read("proxy.ts"), /X-Robots-Tag/);
  assert.match(read("app/layout.tsx"), /isLandingDraftPreview/);
  assert.match(read("app/api/admin/landing/draft/route.ts"), /requireWebsiteOrSuperAdmin/);
  assert.match(read("app/api/admin/landing/revisions/route.ts"), /requireWebsiteOrSuperAdmin/);
  assert.match(read("app/api/admin/landing/preview/route.ts"), /requireWebsiteOrSuperAdmin/);
  assert.match(read("supabase/stage9_cms_revisions_and_inquiry.sql"), /landing_content_revisions/);
  assert.match(read("supabase/stage9_cms_revisions_and_inquiry.sql"), /landing_content_drafts/);
});

test("Fitur 6 analitik inquiry non-PII, tracked WA UTM, & searchable internal link picker", () => {
  const valid = normalizeInquiryPayload({
    eventType: "whatsapp_click",
    sourcePath: "/harga?ref=ad#top",
    targetKey: "paket:Adat",
    utmSource: "Instagram",
  });
  assert.deepEqual(valid, {
    eventType: "whatsapp_click",
    sourcePath: "/harga",
    targetKey: "paket:Adat",
    utmSource: "instagram",
  });

  // Tolak event invalid atau path sensitif/eksternal.
  assert.equal(normalizeInquiryPayload({ eventType: "xss_click" }), null);
  const adminSource = normalizeInquiryPayload({
    eventType: "demo_click",
    sourcePath: "/admin/users",
    targetKey: "sogan-keraton",
  });
  assert.equal(adminSource?.sourcePath, "/");

  const waLink = buildTrackedWhatsappHref({
    phone: "6281234567890",
    text: "Halo Ulemika, saya tertarik kategori Adat Nusantara.",
  });
  assert.match(waLink, /^https:\/\/wa\.me\/6281234567890\?text=/);
  const decoded = decodeURIComponent(waLink.split("?text=")[1]);
  // Pesan customer bersih: tanpa label sumber halaman/UTM otomatis.
  assert.equal(decoded, "Halo Ulemika, saya tertarik kategori Adat Nusantara.");
  assert.doesNotMatch(decoded, /halaman \/|utm:/);

  // Directory tautan internal mencakup /harga, /contoh, 7 halaman adat, & artikel blog.
  const directory = buildPublicLinkDirectory(DEFAULT_LANDING_CONTENT);
  assert.ok(directory.some((item) => item.href === "/harga"));
  assert.ok(directory.some((item) => item.href === "/contoh"));
  assert.ok(directory.some((item) => item.href === "/undangan-digital-adat-jawa"));
  const javaMatches = filterInternalLinks(directory, "jawa");
  assert.ok(javaMatches.some((item) => item.href === "/undangan-digital-adat-jawa"));

  // API admin/website-inquiry dilindungi requireWebsiteOrSuperAdmin & bebas PII klien.
  const apiInquiry = read("app/api/admin/website-inquiry/route.ts");
  assert.match(apiInquiry, /requireWebsiteOrSuperAdmin/);
  assert.doesNotMatch(apiInquiry, /\.select\([^)]*\b(name|whatsapp|account_id|order_id)\b/);
  assert.match(read("app/admin/AdminLayoutClient.tsx"), /\/admin\/inquiry/);
  assert.match(read("supabase/stage9_cms_revisions_and_inquiry.sql"), /record_website_inquiry/);
});
