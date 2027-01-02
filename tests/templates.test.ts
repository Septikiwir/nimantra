import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  CATALOG_CATEGORIES,
  CATALOG_CATEGORY_PRICE,
  TEMPLATES,
  TEMPLATE_IDS,
  UNIFORM_SECTION_TITLES,
  getTemplateMeta,
  isTemplateId,
  photoRequirementLabel,
  templateCatalogPrice,
  templateLabel,
  templateSupportsNoPhoto,
  templateSupportsPhoto,
  templateTags,
  templatesByCategory,
} from "../lib/templates.ts";
import { DEFAULT_LANDING_CONTENT, normalizeLandingContent } from "../lib/landing-content.ts";

test("registry ids are unique, stable-shaped, and include legacy + pilots", () => {
  assert.equal(new Set(TEMPLATE_IDS).size, TEMPLATE_IDS.length);
  for (const id of TEMPLATE_IDS) {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(isTemplateId(id), true);
  }
  assert.deepEqual(TEMPLATE_IDS.slice(0, 2), ["v1", "v4"]);
  assert.equal(isTemplateId("v2"), false);
  assert.equal(isTemplateId("v3"), false);
  assert.equal(isTemplateId("editorial-gading"), true);
  assert.equal(isTemplateId("monogram-sakinah"), true);
  for (const id of ["sogan-keraton", "priangan-teduh", "songket-minang", "kamboja-bali", "ulos-danau", "pucuk-melayu"]) {
    assert.equal(isTemplateId(id), true, id);
    assert.equal(getTemplateMeta(id)?.category, "Adat", id);
    assert.equal(getTemplateMeta(id)?.family, "heritage", id);
  }
  for (const id of ["mihrab-zamrud", "hong-emas", "surat-sepia", "kapel-putih", "angin-samudra", "ilustrasi-berdua"]) {
    assert.equal(isTemplateId(id), true, id);
    assert.ok(getTemplateMeta(id)?.visual, id);
  }
  assert.equal(getTemplateMeta("ilustrasi-berdua")?.photoRequirement, "none");
  assert.equal(getTemplateMeta("ilustrasi-berdua")?.capabilities.couplePhotos, false);
  assert.equal(getTemplateMeta("ilustrasi-berdua")?.capabilities.heroVideo, false);
  assert.equal(getTemplateMeta("ilustrasi-berdua")?.capabilities.gallery, false);
  for (const id of ["taman-sage", "noir-sinematik", "beludru-burgundy", "pastel-seoul", "taman-kaca", "terakota-rustic"]) {
    assert.equal(isTemplateId(id), true, id);
    assert.ok(getTemplateMeta(id)?.visual, id);
    assert.equal(getTemplateMeta(id)?.photoRequirement, "optional", id);
  }
  assert.equal(TEMPLATES.length, 27);
  assert.equal(isTemplateId("v5"), false);
  assert.equal(isTemplateId(""), false);
  assert.equal(isTemplateId(undefined), false);
});

test("every template declares an honest feature contract", () => {
  for (const t of TEMPLATES) {
    assert.ok(t.displayName.length > 0, t.id);
    assert.ok(t.category.length > 0, t.id);
    assert.ok(t.character.length > 0, t.id);
    assert.ok(["required", "optional", "none"].includes(t.photoRequirement), t.id);
    for (const key of [
      "heroVideo",
      "galleryVideo",
      "greeting",
      "livestream",
      "gallery",
      "story",
      "couplePhotos",
      "paymentLogos",
    ] as const) {
      assert.equal(typeof t.capabilities[key], "boolean", `${t.id}.${key}`);
    }
  }
  const sakinah = getTemplateMeta("monogram-sakinah");
  assert.equal(sakinah?.photoRequirement, "none");
  assert.equal(sakinah?.capabilities.couplePhotos, false);
  assert.equal(sakinah?.capabilities.gallery, false);
  assert.equal(photoRequirementLabel("none"), "Tanpa foto");
  assert.equal(templateLabel("v1"), "Sage (V1)");
  assert.equal(templateLabel("editorial-gading"), "Gading");
  assert.ok(templatesByCategory().length >= 3);
});

test("landing catalog defaults cover every registry template", () => {
  assert.deepEqual(
    DEFAULT_LANDING_CONTENT.templates.map((t) => t.version),
    TEMPLATE_IDS
  );
});

test("normalize keeps CMS edits and appends registry templates added later", () => {
  const savedBeforePilots = {
    templates: [
      { version: "v1", name: "Nama CMS Saya", character: "Karakter CMS", badge: "", demoUrl: "/raymond-lusi/v1" },
      { version: "v2", name: "Zamrud Klasik", character: "x", badge: "", demoUrl: "/raymond-lusi/v2" },
      { version: "v3", name: "Krem Minimalis", character: "x", badge: "", demoUrl: "/raymond-lusi/v3" },
      { version: "v4", name: "Emerald Premium", character: "x", badge: "", demoUrl: "/raymond-lusi/v4" },
    ],
  };
  const normalized = normalizeLandingContent(savedBeforePilots);
  assert.equal(normalized.templates[0].name, "Nama CMS Saya");
  // Nama dua kata lama di dokumen CMS disamakan ke nama satu kata.
  assert.equal(normalized.templates.find((t) => t.version === "v4")?.name, "Emerald");
  assert.deepEqual(
    normalized.templates.map((t) => t.version),
    TEMPLATE_IDS
  );
  const bogus = normalizeLandingContent({
    templates: [{ version: "tidak-ada", name: "X", demoUrl: "//evil.example" }],
  });
  // Versi tak dikenal dibuang, katalog kembali ke registry penuh.
  assert.deepEqual(
    bogus.templates.map((t) => t.version),
    TEMPLATE_IDS
  );
});

test("Baru badge belongs to the latest batch only", () => {
  const baru = DEFAULT_LANDING_CONTENT.templates.filter((t) => t.badge === "Baru").map((t) => t.version);
  assert.deepEqual(baru, ["lengkung-krem", "kelabu-bokeh", "atelier-zaitun", "galeri-monokrom", "panggung-noir"]);
  // A CMS document saved when older templates carried "Baru" is retired.
  const stale = normalizeLandingContent({
    templates: [
      { version: "editorial-gading", name: "Editorial Gading", character: "x", badge: "Baru", demoUrl: "/raymond-lusi/editorial-gading" },
      { version: "ilustrasi-berdua", name: "Ilustrasi Berdua", character: "x", badge: "baru", demoUrl: "/raymond-lusi/ilustrasi-berdua" },
      { version: "taman-sage", name: "Taman Sage", character: "x", badge: "Baru", demoUrl: "/raymond-lusi/taman-sage" },
      { version: "lengkung-krem", name: "Lengkung Krem", character: "x", badge: "Baru", demoUrl: "/demo/lengkung-krem" },
    ],
  });
  assert.equal(stale.templates.find((t) => t.version === "editorial-gading")?.badge, "");
  assert.equal(stale.templates.find((t) => t.version === "ilustrasi-berdua")?.badge, "");
  assert.equal(stale.templates.find((t) => t.version === "taman-sage")?.badge, "");
  assert.equal(stale.templates.find((t) => t.version === "lengkung-krem")?.badge, "Baru");
  assert.equal(stale.templates.length, 27);
});

test("4 kategori seragam harga + diskon bertingkat dan mode Tanpa Foto 20 tema", () => {
  assert.deepEqual(CATALOG_CATEGORIES, [
    "Minimalis",
    "Adat",
    "Mewah",
    "Sinematik Video",
  ]);
  assert.deepEqual(CATALOG_CATEGORY_PRICE.Minimalis, {
    price: 99000,
    compareAt: 124000,
    discountPercent: 20,
  });
  assert.deepEqual(CATALOG_CATEGORY_PRICE.Adat, {
    price: 149000,
    compareAt: 199000,
    discountPercent: 25,
  });
  assert.deepEqual(CATALOG_CATEGORY_PRICE.Mewah, {
    price: 199000,
    compareAt: 285000,
    discountPercent: 30,
  });
  assert.deepEqual(CATALOG_CATEGORY_PRICE["Sinematik Video"], {
    price: 249000,
    compareAt: 415000,
    discountPercent: 40,
  });

  // Semua 20 tema Minimalis/Adat/Mewah mendukung mode Tanpa Foto; 7 Sinematik Video khusus foto.
  const noPhotoList = TEMPLATES.filter((t) => templateSupportsNoPhoto(t)).map((t) => t.id);
  assert.equal(noPhotoList.length, 20);
  assert.ok(!noPhotoList.includes("v1"));
  assert.ok(!noPhotoList.includes("v4"));
  // 7 Sinematik Video khusus Pakai Foto (total 25 dengan foto = 7 sinematik + 18 tema fleksibel).
  const withPhotoList = TEMPLATES.filter((t) => templateSupportsPhoto(t)).map((t) => t.id);
  assert.equal(withPhotoList.length, 25);
  assert.ok(!withPhotoList.includes("monogram-sakinah"));
  assert.ok(!withPhotoList.includes("ilustrasi-berdua"));

  // Harga tiap tema mengikuti chip kategorinya.
  assert.deepEqual(templateCatalogPrice("v1"), CATALOG_CATEGORY_PRICE["Sinematik Video"]);
  assert.deepEqual(templateCatalogPrice("v4"), CATALOG_CATEGORY_PRICE["Sinematik Video"]);
  assert.deepEqual(templateCatalogPrice("sogan-keraton"), CATALOG_CATEGORY_PRICE.Adat);
  assert.deepEqual(templateCatalogPrice("taman-kaca"), CATALOG_CATEGORY_PRICE.Mewah);
  assert.deepEqual(templateCatalogPrice("editorial-gading"), CATALOG_CATEGORY_PRICE.Minimalis);
  assert.deepEqual(templateTags(getTemplateMeta("monogram-sakinah")!), ["Minimalis", "Tanpa Foto"]);
  assert.deepEqual(templateTags(getTemplateMeta("ilustrasi-berdua")!), ["Minimalis", "Tanpa Foto"]);
  const grid = readFileSync(new URL("../app/CatalogGrid.tsx", import.meta.url), "utf8");
  assert.match(grid, /templateCatalogPrice\(tpl\.version\)/);
  assert.match(grid, /templateSupportsNoPhoto/);
});

test("amplop digital cards omit KA waxSeal and style address 40% larger than wish prose", () => {
  const templatesDir = new URL("../components/templates/", import.meta.url);
  const bodyTsxFiles = readdirSync(templatesDir).filter((f) => f.endsWith("Body.tsx"));
  const bodyCssFiles = readdirSync(templatesDir).filter((f) => f.endsWith("Body.module.css"));
  assert.equal(bodyTsxFiles.length, 20);
  assert.equal(bodyCssFiles.length, 20);

  for (const file of bodyTsxFiles) {
    const src = readFileSync(new URL(file, templatesDir), "utf8");
    assert.ok(!src.includes("styles.waxSeal"), `${file} should not render waxSeal badge`);
    assert.match(src, /<p className=\{styles\.giftAddress\}>\{pay\.address\}<\/p>/, file);
    assert.match(src, /<p className=\{styles\.giftValue\}>\{pay\.accountNumber\}<\/p>/, file);
    assert.match(src, /\{data\.event\.livestream\.url \? \(/, file);
    assert.match(src, /className=\{styles\.eventDate\}>[\s\S]*data\.event\.day[\s\S]*data\.event\.displayDate/, file);
  }

  for (const file of bodyCssFiles) {
    const css = readFileSync(new URL(file, templatesDir), "utf8");
    const sharedRe = /\.giftValue,\r?\n\.giftAddress\s*\{[^}]*font-size:\s*19\.6px;[^}]*line-height:\s*1\.58;[^}]*color:\s*var\(--muted\);[^}]*overflow-wrap:\s*break-word;[^}]*\}/;
    assert.match(css, sharedRe, file);
    assert.ok(!/\.giftValue[^{]*\{[^}]*tabular-nums/.test(css), `${file} old giftValue should be replaced`);
  }

  const engine = readFileSync(new URL("InvitationEngine.tsx", templatesDir), "utf8");
  assert.ok(!engine.includes("styles.giftSeal"), "InvitationEngine should not render giftSeal badge");
  assert.match(engine, /<p className=\{styles\.giftAddress\}>\{pay\.address\}<\/p>/);
  assert.match(engine, /<p className=\{styles\.giftValue\}>\{pay\.accountNumber\}<\/p>/);
  assert.match(engine, /styles\.liveCard[\s\S]*className=\{styles\.eventDate\}>[\s\S]*data\.event\.day[\s\S]*data\.event\.displayDate/);

  const pilotsCss = readFileSync(new URL("pilots.module.css", templatesDir), "utf8");
  assert.match(pilotsCss, /\.giftValue,\s*\.giftAddress\s*\{[^}]*font-size:\s*19\.6px;[^}]*overflow-wrap:\s*break-word;[^}]*\}/);
  assert.ok(!pilotsCss.includes(".sogan .giftValue"), "pilots.module.css should not override .giftValue back to tabular bold");
});

test("semua 25 template baru memakai eyebrow & title section seragam seperti V1/V4", () => {
  assert.deepEqual(UNIFORM_SECTION_TITLES, {
    couple: ["Mempelai", "Bride & Groom"],
    events: ["Waktu & Tempat", "Time & Place"],
    livestream: ["Saksikan Bersama", "Live Streaming"],
    calendar: ["Hari Bahagia", "Save the Date"],
    story: ["Perjalanan Cinta", "Our Love Story"],
    gallery: ["Kenangan", "Photo Gallery"],
    gift: ["Hadiah Pernikahan", "Wedding Gift"],
    rsvp: ["Konfirmasi & Harapan", "RSVP & Wishes"],
    wishes: ["Ucapan & Doa", "Wishes"],
  });

  const withVisual = TEMPLATES.filter((t) => t.visual);
  assert.equal(withVisual.length, 25);
  for (const t of withVisual) {
    assert.deepEqual(t.visual?.sectionTitles, UNIFORM_SECTION_TITLES, t.id);
  }

  const templatesDir = new URL("../components/templates/", import.meta.url);
  const bodyTsxFiles = readdirSync(templatesDir).filter((f) => f.endsWith("Body.tsx"));
  assert.equal(bodyTsxFiles.length, 20);
  for (const file of bodyTsxFiles) {
    const src = readFileSync(new URL(file, templatesDir), "utf8");
    assert.match(src, /\{titles\.livestream\[0\]\}/, file);
    assert.match(src, /\{titles\.livestream\[1\]\}/, file);
    assert.match(src, /<p className=\{styles\.eyebrow\}>\{titles\.rsvp\[0\]\}<\/p>/, file);
    assert.doesNotMatch(src, /<h2 className=\{styles\.title\}>Siaran Langsung<\/h2>/, file);
    assert.doesNotMatch(src, /titles\.rsvp\[0\]\} · \$\{titles\.wishes\[0\]\}/, file);
  }
});

test("20 template baru memakai font elegant slim & kaligrafi rangkai serta bentuk card hero beragam", () => {
  const fontLoader = readFileSync(new URL("../lib/template-fonts.ts", import.meta.url), "utf8");
  for (const imp of [
    "great-vibes/latin-400.css",
    "alex-brush/latin-400.css",
    "pinyon-script/latin-400.css",
    "italiana/latin-400.css",
  ]) {
    assert.ok(fontLoader.includes(imp), `template-fonts.ts missing ${imp}`);
  }
  const globalsCss = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  for (const cssVar of ["--font-great-vibes", "--font-alex-brush", "--font-pinyon-script", "--font-italiana"]) {
    assert.ok(globalsCss.includes(cssVar), `globals.css missing ${cssVar}`);
  }

  const templatesDir = new URL("../components/templates/", import.meta.url);
  const bodyCssFiles = readdirSync(templatesDir).filter((f) => f.endsWith("Body.module.css"));
  const sceneCssFiles = [
    "angin.module.css", "beludru.module.css", "editorial.module.css", "hong.module.css",
    "ilustrasi.module.css", "kamboja.module.css", "kapel.module.css", "mihrab.module.css",
    "noir.module.css", "pastel.module.css", "priangan.module.css", "pucuk.module.css",
    "sage.module.css", "sakinah.module.css", "sogan.module.css", "songket.module.css",
    "surat.module.css", "tamanKaca.module.css", "terakota.module.css", "ulos.module.css",
  ];
  assert.equal(bodyCssFiles.length, 20);
  assert.equal(sceneCssFiles.length, 20);

  const displayFonts = new Set<string>();
  const bodySansFonts = new Set<string>();
  for (const f of bodyCssFiles) {
    const css = readFileSync(new URL(f, templatesDir), "utf8");
    const mDisp = /--font-display:\s*([^;]+);/.exec(css);
    const mSans = /--font-sans:\s*([^;]+);/.exec(css);
    assert.ok(mDisp, `${f} missing --font-display`);
    assert.match(css, /--font-editorial:/, f);
    assert.ok(mSans, `${f} missing --font-sans`);
    assert.ok(!css.includes("fraunces") && !css.includes("cormorant-sc"), `${f} tidak boleh memakai font tebal`);
    assert.match(css, /^\.title\s*\{[^}]*font-family:\s*var\(--font-display\)/m, `${f} .title must bind --font-display`);
    assert.match(css, /^\.greeting\s*\{[^}]*font-family:\s*var\(--font-display\)/m, `${f} .greeting must bind --font-display`);
    displayFonts.add(mDisp[1].trim());
    bodySansFonts.add(mSans[1].trim());
  }
  assert.equal(displayFonts.size, 7, "20 template memakai 7 font slim & kaligrafi rangkai");
  assert.equal(bodySansFonts.size, 2, "Body sans membagi Jost & Plus Jakarta Sans");

  let pillOvalCount = 0;
  let scriptSceneCount = 0;
  const openBtnRadii = new Set<string>();
  for (const f of sceneCssFiles) {
    const css = readFileSync(new URL(f, templatesDir), "utf8");
    assert.match(css, /--font-display:/, f);
    if (/great-vibes|alex-brush|pinyon-script/.test(css)) {
      scriptSceneCount++;
      assert.match(css, /^\.coverNames\s*\{[^}]*text-transform:\s*none;/m, `${f} script coverNames must stay Title Case`);
      assert.match(css, /^\.coverNames\s*\{[^}]*letter-spacing:\s*0\.01em;/m, `${f} script coverNames needs tight join spacing`);
    }
    const ovalBlock = /\.oval\s*\{([^}]+)\}/.exec(css)?.[1] ?? "";
    if (/border-radius:\s*999px/.test(ovalBlock)) pillOvalCount++;
    const btnBlock = /\.coverScreen \.openBtn\s*\{([^}]+)\}/.exec(css)?.[1] ?? "";
    const rad = /border-radius:\s*([^;]+);/.exec(btnBlock)?.[1];
    assert.ok(rad, `${f} openBtn radius missing`);
    openBtnRadii.add(rad.trim());
  }
  assert.equal(scriptSceneCount, 10, "10 tema memakai kaligrafi rangkai + 10 tema serif slim");
  assert.equal(pillOvalCount, 3, "hanya 3 tema tirai/taman oval yang memakai kapsul 999px");
  assert.ok(openBtnRadii.size >= 5, "tombol sampul memakai >= 5 variasi bentuk");
});
