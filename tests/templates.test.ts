import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  TEMPLATES,
  TEMPLATE_IDS,
  getTemplateMeta,
  isTemplateId,
  photoRequirementLabel,
  templateLabel,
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
    assert.equal(getTemplateMeta(id)?.photoRequirement, "required", id);
  }
  assert.equal(TEMPLATES.length, 22);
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
  assert.equal(templateLabel("v1"), "Sage Romantis (V1)");
  assert.equal(templateLabel("editorial-gading"), "Editorial Gading");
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
  assert.deepEqual(baru, ["taman-sage", "noir-sinematik", "beludru-burgundy", "pastel-seoul", "taman-kaca", "terakota-rustic"]);
  // A CMS document saved when older templates carried "Baru" is retired.
  const stale = normalizeLandingContent({
    templates: [
      { version: "editorial-gading", name: "Editorial Gading", character: "x", badge: "Baru", demoUrl: "/raymond-lusi/editorial-gading" },
      { version: "ilustrasi-berdua", name: "Ilustrasi Berdua", character: "x", badge: "baru", demoUrl: "/raymond-lusi/ilustrasi-berdua" },
      { version: "taman-sage", name: "Taman Sage", character: "x", badge: "Baru", demoUrl: "/raymond-lusi/taman-sage" },
    ],
  });
  assert.equal(stale.templates.find((t) => t.version === "editorial-gading")?.badge, "");
  assert.equal(stale.templates.find((t) => t.version === "ilustrasi-berdua")?.badge, "");
  assert.equal(stale.templates.find((t) => t.version === "taman-sage")?.badge, "Baru");
  assert.equal(stale.templates.length, 22);
});

test("tag Tanpa Foto berisi Monogram Sakinah dan Ilustrasi Berdua", () => {
  const tanpaFoto = TEMPLATES.filter((t) => templateTags(t).includes("Tanpa Foto")).map((t) => t.id);
  assert.deepEqual(tanpaFoto, ["monogram-sakinah", "ilustrasi-berdua"]);
  // Monogram tetap memegang kategori Islami sekaligus tag Tanpa Foto.
  assert.deepEqual(templateTags(getTemplateMeta("monogram-sakinah")!), ["Islami & Syar'i", "Tanpa Foto"]);
  // Ilustrasi kategorinya memang Tanpa Foto, tidak diduplikat.
  assert.deepEqual(templateTags(getTemplateMeta("ilustrasi-berdua")!), ["Tanpa Foto"]);
  const grid = readFileSync(new URL("../app/CatalogGrid.tsx", import.meta.url), "utf8");
  assert.match(grid, /templateTags\(meta\)\.includes\(active\)/);
});
