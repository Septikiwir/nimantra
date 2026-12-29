import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  buildFaqSchema,
  filterVisibleFaqs,
} from "../lib/landing-faq.ts";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";
import {
  ADAT_DEFAULT_OG_IMAGE,
  resolveAdatSeo,
  resolveDemoOgCover,
} from "../lib/page-seo.ts";
import { SITE_URL } from "../lib/site-url.ts";
import { TEMPLATE_IDS } from "../lib/templates.ts";

function read(relPath: string): string {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
}

test("Fase 4 PR1 audit: FAQ schema adat sama persis teks FAQ yang tampil, tanpa duplikasi", () => {
  const page = read("app/[slug]/page.tsx");
  // Satu sumber yang sama untuk schema dan seksi tampil; seksi tidak
  // membuat schema kedua (includeSchema=false).
  assert.match(page, /buildFaqSchema\(adatPage\.faqs, adatUrl\)/);
  assert.match(page, /faqs=\{adatPage\.faqs\}/);
  assert.match(page, /includeSchema=\{false\}/);
  assert.equal(page.match(/"@type": "WebPage"/g)?.length, 1);
  assert.match(page, /type: "website"/);

  for (const adat of DEFAULT_LANDING_CONTENT.adatPages) {
    const visible = filterVisibleFaqs(adat.faqs);
    const schema = buildFaqSchema(adat.faqs, `${SITE_URL}/${adat.slug}`);
    assert.equal(schema["@type"], "FAQPage");
    assert.deepEqual(
      schema.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]),
      visible.map((f) => [f.question.trim(), f.answer.trim()]),
      `FAQ schema ${adat.slug} harus sama persis dengan yang tampil`
    );
  }
});

test("Fase 4 PR1: OG adat kosong = perilaku live lama, keywords dari focus keyword", () => {
  for (const adat of DEFAULT_LANDING_CONTENT.adatPages) {
    const seo = resolveAdatSeo(adat);
    assert.equal(seo.ogTitle, adat.metaTitle);
    assert.equal(seo.ogDescription, adat.metaDescription);
    assert.equal(seo.ogImage, ADAT_DEFAULT_OG_IMAGE);
    assert.equal(seo.ogImage, "/categories/adat-nusantara.jpg");
    assert.equal(seo.ogImageUrl, `${SITE_URL}/categories/adat-nusantara.jpg`);
    assert.equal(seo.ogImageWidth, 840);
    assert.equal(seo.ogImageHeight, 473);
    assert.deepEqual(seo.keywords, [adat.focusKeyword]);
    assert.equal(seo.automaticUrl, `${SITE_URL}/${adat.slug}`);
  }
});

test("Fase 4 PR1: OG adat terisi menang; dimensi gambar tak dikenal tidak dikarang", () => {
  const adat = {
    ...DEFAULT_LANDING_CONTENT.adatPages[0],
    ogTitle: "Judul Berbagi Jawa",
    ogDescription: "Deskripsi berbagi Jawa.",
    ogImage: "https://assets.ulemika.id/contoh/og-jawa.jpg",
  };
  const seo = resolveAdatSeo(adat);
  assert.equal(seo.ogTitle, "Judul Berbagi Jawa");
  assert.equal(seo.ogDescription, "Deskripsi berbagi Jawa.");
  assert.equal(seo.ogImageUrl, "https://assets.ulemika.id/contoh/og-jawa.jpg");
  assert.equal(seo.ogImageWidth, undefined);
  assert.equal(seo.ogImageHeight, undefined);

  const page = read("app/[slug]/page.tsx");
  assert.match(page, /resolveAdatSeo\(adatPage\)/);
  assert.match(page, /keywords: seo\.keywords/);
  assert.match(page, /title: seo\.ogTitle/);
  assert.match(page, /images: \[seo\.ogImageUrl\]/);
});

test("Fase 4 PR1: dokumen CMS lama tanpa field OG adat tetap valid; field baru tersimpan aman", () => {
  const lama = normalizeLandingContent({
    adatPages: DEFAULT_LANDING_CONTENT.adatPages.map((adat) => {
      const { ogTitle, ogDescription, ogImage, ...rest } = adat;
      void ogTitle;
      void ogDescription;
      void ogImage;
      return rest;
    }),
  });
  for (const adat of lama.adatPages) {
    assert.equal(adat.ogTitle, "");
    assert.equal(adat.ogDescription, "");
    assert.equal(adat.ogImage, "");
  }

  const baru = normalizeLandingContent({
    adatPages: [
      {
        ...DEFAULT_LANDING_CONTENT.adatPages[0],
        ogTitle: "  Judul Berbagi  ",
        ogDescription: "Deskripsi berbagi.",
        ogImage: "/categories/floral-romantis.jpg",
      },
      {
        ...DEFAULT_LANDING_CONTENT.adatPages[1],
        ogImage: "javascript:alert(1)",
      },
    ],
  });
  assert.equal(baru.adatPages[0].ogTitle, "Judul Berbagi");
  assert.equal(baru.adatPages[0].ogImage, "/categories/floral-romantis.jpg");
  // URL gambar tidak aman dibuang ke kosong (gambar adat bawaan).
  assert.equal(baru.adatPages[1].ogImage, "");
});

test("Fase 4 PR1: OG demo memakai cover asli tiap tema 320x569 + node WebPage tunggal", () => {
  assert.equal(TEMPLATE_IDS.length, 27);
  for (const id of TEMPLATE_IDS) {
    const cover = resolveDemoOgCover(id);
    assert.equal(cover.ogImage, `/orbit-covers/${id}.webp`);
    assert.equal(cover.ogImageUrl, `${SITE_URL}/orbit-covers/${id}.webp`);
    assert.equal(cover.ogImageWidth, 320);
    assert.equal(cover.ogImageHeight, 569);
    assert.ok(
      existsSync(new URL(`../public/orbit-covers/${id}.webp`, import.meta.url)),
      `cover demo ${id} harus ada di public/orbit-covers`
    );
  }

  const page = read("app/demo/[template]/page.tsx");
  assert.match(page, /resolveDemoOgCover\(version\)/);
  assert.match(page, /url: ogCover\.ogImageUrl/);
  assert.match(page, /images: \[ogCover\.ogImageUrl\]/);
  assert.equal(page.match(/"@type": "WebPage"/g)?.length, 1);
  assert.match(page, /primaryImageOfPage/);
  assert.doesNotMatch(page, /opengraph-image\.jpg/);
});

test("Fase 4 PR1: panel Meta & Google adat di CMS dengan pratinjau WhatsApp, penghitung, Uji di Google", () => {
  const panel = read("app/admin/landing/AdatSeoPanel.tsx");
  assert.match(panel, /Meta &amp; Google/);
  assert.match(panel, /Pratinjau WhatsApp halaman adat/);
  assert.match(panel, /ogTitle\.length\}\/70/);
  assert.match(panel, /ogDescription\.length\}\/160/);
  assert.match(panel, /Uji di Google/);
  assert.match(panel, /richResultsTestUrl\(seo\.automaticUrl\)/);
  assert.match(panel, /resolveAdatSeo\(value\)/);

  const editor = read("app/admin/landing/page.tsx");
  assert.match(editor, /import AdatSeoPanel from "\.\/AdatSeoPanel"/);
  assert.match(editor, /<AdatSeoPanel/);
});
