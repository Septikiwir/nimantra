import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import { brandTitle } from "../lib/page-title.ts";
import { BLOG_FAQS, KATALOG_FAQS } from "../lib/page-faqs.ts";
import { THEME_CHANGE_ANSWER, THEME_CHANGE_QUESTION } from "../lib/landing-faq.ts";
import { buildPublicSitemapEntries } from "../lib/seo-schema.ts";
import { stampAdatUpdatedAt } from "../lib/page-seo.ts";
import { TEMPLATES } from "../lib/templates.ts";
import { VENDOR_PLANS } from "../lib/plans.ts";
import { summarizeCredits } from "../lib/vendor-credit.ts";

const read = (path: string) => readFileSync(path, "utf8");

test("item 1: brand Ulemika tepat satu kali di judul tab", () => {
  assert.equal(
    brandTitle("Vendor & Mitra Undangan Digital | Ulemika"),
    "Vendor & Mitra Undangan Digital | Ulemika"
  );
  assert.equal(
    brandTitle("Vendor & Mitra Undangan Digital | Ulemika | Ulemika"),
    "Vendor & Mitra Undangan Digital | Ulemika"
  );
  assert.equal(
    brandTitle("Katalog Undangan Digital (27 Tema Adat & Modern) — Ulemika"),
    "Katalog Undangan Digital (27 Tema Adat & Modern) — Ulemika"
  );
  assert.equal(brandTitle("Harga Undangan Digital"), "Harga Undangan Digital | Ulemika");
  for (const file of [
    "lib/seo-schema.ts",
    "lib/article-seo.ts",
    "app/[slug]/page.tsx",
    "app/demo/[template]/page.tsx",
    "app/tamu/page.tsx",
  ]) {
    assert.match(read(file), /absoluteBrandTitle/, file);
  }
});

test("item 2: kredit vendor dan undangan klien selamanya di plan, default, dan normalisasi CMS lama", () => {
  for (const plan of Object.values(VENDOR_PLANS)) {
    assert.equal(plan.creditValidityMonths, null);
    assert.equal(plan.invitationActiveMonths, null);
  }
  const d = DEFAULT_LANDING_CONTENT;
  assert.doesNotMatch(JSON.stringify(d.partner), /12 bulan/);
  assert.match(d.partner.selfServeDescription, /berlaku selamanya/);
  const minimum = d.partner.faqs.find((f) => /minimum pemesanan/i.test(f.question));
  assert.equal(
    minimum?.answer,
    "Tidak ada minimum pemesanan dan tidak ada biaya langganan. Kredit yang sudah dibeli berlaku selamanya selama Ulemika beroperasi, jadi silakan pakai saat ada klien."
  );

  // Dokumen CMS lama (teks 12 bulan + template) disamakan saat dibaca,
  // jadi publish ulang tidak mengembalikan teks lama.
  const lama = structuredClone(d) as unknown as Record<string, unknown>;
  const partner = lama.partner as Record<string, unknown>;
  partner.selfServeDescription =
    "Beli kredit undangan prabayar yang berlaku 12 bulan dan tidak hangus bulanan. Setiap undangan klien aktif 12 bulan dengan galeri 50 foto.";
  partner.vendorPlans = (d.partner.vendorPlans as unknown as Array<Record<string, unknown>>).map(
    (plan) => ({ ...plan, quota: String(plan.quota).replace("selamanya", "12 bulan") })
  );
  partner.sections = [
    {
      title: "03 · Pembagian peran",
      body: "Ulemika: menyediakan platform, template, dashboard, dan dukungan teknis platform.",
    },
    {
      title: "04 · Komisi & kredit",
      body: "- Kredit prabayar berlaku 12 bulan dan tidak hangus bulanan.\n- Satu kredit untuk satu undangan klien aktif 12 bulan dengan galeri 50 foto.",
    },
  ];
  partner.faqs = [
    {
      category: "Vendor",
      question: "Apakah ada minimum pemesanan atau biaya langganan?",
      answer: "Kredit berlaku 12 bulan dan tidak hangus bulanan.",
      visible: true,
    },
  ];
  const normalized = normalizeLandingContent(lama);
  assert.doesNotMatch(JSON.stringify(normalized.partner), /12 bulan/);
  assert.match(normalized.partner.sections[0].body, /tema undangan, dashboard vendor/);
  assert.match(normalized.partner.sections[1].body, /berlaku selamanya selama Ulemika beroperasi/);
  assert.equal(normalized.partner.faqs[0].answer, minimum?.answer);
  assert.ok(normalized.partner.vendorPlans.every((plan) => /selamanya/.test(plan.quota)));

  // Lot selamanya (expires_at null) terbaca sebagai saldo.
  const summary = summarizeCredits(
    [
      {
        id: "lot-forever",
        plan_code: "starter",
        source: "order",
        credits_total: 5,
        credits_remaining: 3,
        price_idr: 199000,
        expires_at: null,
        created_at: "2027-01-01T00:00:00.000Z",
      },
    ],
    new Date("2035-01-01T00:00:00.000Z")
  );
  assert.equal(summary.available, 3);
  assert.equal(summary.nextExpiryAt, null);

  const sql = read("supabase/vendor_selamanya.sql");
  assert.match(sql, /alter column expires_at drop not null/);
  assert.match(sql, /vendor_credit_lots_forever/);
  assert.match(sql, /invitations_vendor_forever/);
  assert.doesNotMatch(sql, /interval '12 months'/);
});

test("item 3-7: FAQ resmi, jumlah tema registry, tanpa kata template customer", () => {
  const katalog = KATALOG_FAQS.find((f) => f.question === THEME_CHANGE_QUESTION);
  assert.equal(katalog?.answer, THEME_CHANGE_ANSWER);
  const beranda = DEFAULT_LANDING_CONTENT.faqs.find(
    (f) => f.question === THEME_CHANGE_QUESTION
  );
  assert.equal(beranda?.answer, THEME_CHANGE_ANSWER);

  // FAQ beranda lama di CMS diganti utuh ke teks resmi.
  const lama = structuredClone(DEFAULT_LANDING_CONTENT) as unknown as Record<string, unknown>;
  lama.faqs = [
    {
      category: "Umum",
      question: "Bisakah mengganti template setelah undangan jadi?",
      answer: "Bisa, tim kami memindahkan data ke template baru.",
      visible: true,
    },
  ];
  const normalized = normalizeLandingContent(lama);
  const gantiTema = normalized.faqs.find((f) => /mengganti/.test(f.question));
  assert.equal(gantiTema?.question, THEME_CHANGE_QUESTION);
  assert.equal(gantiTema?.answer, THEME_CHANGE_ANSWER);

  const blog = BLOG_FAQS.find((f) => /tanpa foto/.test(f.question));
  assert.equal(
    blog?.question,
    "Apakah panduan ini tetap berlaku jika saya memilih undangan tanpa foto?"
  );
  assert.equal(
    blog?.answer,
    "Tetap berlaku penuh. Meski tanpa foto prewedding, isi undangan, RSVP, dan amplop digital tetap bisa dipakai seperti biasa."
  );

  assert.equal(TEMPLATES.length, 27);
  assert.match(read("app/harga/page.tsx"), /Lihat \{TEMPLATES\.length\} Contoh Live Demo/);
  assert.match(read("app/blog/[slug]/page.tsx"), /Uji coba \{TEMPLATES\.length\} tema undangan digital secara gratis tanpa perlu mendaftar/);
  assert.match(read("app/[slug]/page.tsx"), /\{TEMPLATES\.length\} Contoh Demo Live/);
  assert.doesNotMatch(read("app/harga/page.tsx"), /12 bulan|Lihat 22/);

  const grid = read("app/CatalogGrid.tsx");
  assert.match(grid, /undangan kategori \{active\}/);
  assert.match(grid, /Lihat semua \{templates\.length\} undangan/);
  assert.match(read("app/LandingChrome.tsx"), /Tema Pilihan \(opsional\)/);
  assert.match(read("app/about-us/page.tsx"), /Lihat Katalog Undangan/);
  assert.match(read("app/contact-us/page.tsx"), /detail tema dalam video singkat/);
});

test("item 8-9: sitemap bergambar, lastmod adat sendiri, Tionghoa ditambal", () => {
  const d = structuredClone(DEFAULT_LANDING_CONTENT);
  d.adatPages = d.adatPages.map((page) =>
    page.slug === "undangan-digital-adat-jawa"
      ? { ...page, updatedAt: "2027-01-01T10:00:00.000Z" }
      : page
  );
  const entries = buildPublicSitemapEntries(d, "2026-12-31T00:00:00.000Z");
  assert.equal(entries.length, 49);
  assert.ok(entries.every((entry) => entry.images && entry.images.length > 0));
  const jawa = entries.find((e) => e.url.endsWith("/undangan-digital-adat-jawa"));
  assert.equal(jawa?.lastModified?.toISOString(), "2027-01-01T10:00:00.000Z");
  const demo = entries.find((e) => e.url.includes("/demo/"));
  assert.equal(demo?.lastModified, undefined);
  assert.ok(entries.some((e) => e.url.endsWith("/undangan-digital-adat-tionghoa")));

  // Dokumen lama 6 adat (tanpa Tionghoa) ditambal jadi 7 tanpa
  // mengubah editan/status adat lain.
  const lama = structuredClone(DEFAULT_LANDING_CONTENT) as unknown as Record<string, unknown>;
  lama.adatPages = DEFAULT_LANDING_CONTENT.adatPages
    .filter((page) => page.slug !== "undangan-digital-adat-tionghoa")
    .map((page) =>
      page.slug === "undangan-digital-adat-jawa"
        ? { ...page, published: false, title: "Judul editan pemilik" }
        : page
    );
  const normalized = normalizeLandingContent(lama);
  assert.equal(normalized.adatPages.length, 7);
  const tionghoa = normalized.adatPages.find(
    (page) => page.slug === "undangan-digital-adat-tionghoa"
  );
  assert.equal(tionghoa?.templateId, "hong-emas");
  const jawaNorm = normalized.adatPages.find(
    (page) => page.slug === "undangan-digital-adat-jawa"
  );
  assert.equal(jawaNorm?.published, false);
  assert.equal(jawaNorm?.title, "Judul editan pemilik");
  // Sudah 7: tidak ada duplikat.
  assert.equal(normalizeLandingContent(normalized).adatPages.length, 7);

  // Cap adat: berubah dapat waktu baru, tidak berubah mempertahankan.
  const before = DEFAULT_LANDING_CONTENT.adatPages.map((page) => ({
    ...page,
    updatedAt: "2026-12-01T00:00:00.000Z",
  }));
  const after = before.map((page) =>
    page.slug === "undangan-digital-adat-sunda"
      ? { ...page, title: "Judul Sunda baru" }
      : page
  );
  const stamped = stampAdatUpdatedAt(before, after, "2027-01-01T12:00:00.000Z");
  assert.equal(
    stamped.find((p) => p.slug === "undangan-digital-adat-sunda")?.updatedAt,
    "2027-01-01T12:00:00.000Z"
  );
  assert.equal(
    stamped.find((p) => p.slug === "undangan-digital-adat-jawa")?.updatedAt,
    "2026-12-01T00:00:00.000Z"
  );

  for (const route of [
    "app/api/admin/landing/route.ts",
    "app/api/admin/landing/revisions/route.ts",
  ]) {
    const src = read(route);
    assert.match(src, /revalidatePath\("\/sitemap\.xml"\)/, route);
    assert.match(src, /stampAdatUpdatedAt/, route);
  }
  assert.match(read("app/sitemap.ts"), /revalidate = 60/);
});

test("temuan audit tambahan: rentang kredit eksplisit, kata tema di adat/demo, kategori contoh lengkap", () => {
  const harga = read("app/harga/page.tsx");
  assert.match(harga, /VENDOR_PLANS/);
  assert.doesNotMatch(harga, /Paket kredit prabayar mulai/);
  const prices = Object.values(VENDOR_PLANS).map((p) => p.priceIdr);
  assert.equal(Math.min(...prices), 199_000);
  assert.equal(Math.max(...prices), 1_199_000);

  const adat = read("app/[slug]/page.tsx");
  assert.match(adat, /dengan tema \$\{displayName\}/);
  assert.doesNotMatch(adat, /dengan template/);
  assert.match(adat, /Adat, Minimalis, Mewah, & Sinematik Video/);

  const demo = read("app/demo/[template]/page.tsx");
  assert.match(demo, /aria-label=\{`Demo tema \$\{displayName\}`\}/);
  assert.doesNotMatch(demo, /Demo template/);
});
