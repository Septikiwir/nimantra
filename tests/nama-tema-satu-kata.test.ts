import assert from "node:assert/strict";
import test from "node:test";
import { TEMPLATES, templateLabel } from "../lib/templates.ts";
import { MONOGRAM_THEME } from "../lib/monogram.ts";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "../lib/landing-content.ts";

/**
 * Keputusan pemilik 2027-01-02: nama tema satu kata. Slug/id tidak
 * berubah; yang berubah hanya nama tampil di registry, label
 * monogram, dan katalog CMS (termasuk dokumen CMS lama yang masih
 * memuat nama dua kata).
 */
const EXPECTED: Record<string, string> = {
  v1: "Sage",
  v4: "Emerald",
  "editorial-gading": "Gading",
  "monogram-sakinah": "Sakinah",
  "sogan-keraton": "Keraton",
  "priangan-teduh": "Priangan",
  "songket-minang": "Minang",
  "kamboja-bali": "Bali",
  "ulos-danau": "Toba",
  "pucuk-melayu": "Melayu",
  "mihrab-zamrud": "Kubah",
  "hong-emas": "Tionghoa",
  "surat-sepia": "Segel",
  "kapel-putih": "Kapel",
  "angin-samudra": "Mercusuar",
  "ilustrasi-berdua": "Berdua",
  "taman-sage": "Gazebo",
  "noir-sinematik": "Bioskop",
  "beludru-burgundy": "Beludru",
  "pastel-seoul": "Hanok",
  "taman-kaca": "Kaca",
  "terakota-rustic": "Terakota",
  "lengkung-krem": "Lengkung",
  "kelabu-bokeh": "Bokeh",
  "atelier-zaitun": "Zaitun",
  "galeri-monokrom": "Galeri",
  "panggung-noir": "Noir",
};

test("27 nama tema satu kata, unik, slug tetap", () => {
  assert.equal(TEMPLATES.length, 27);
  const names = TEMPLATES.map((t) => t.displayName);
  assert.equal(new Set(names).size, 27);
  for (const t of TEMPLATES) {
    assert.equal(t.displayName, EXPECTED[t.id], t.id);
    assert.doesNotMatch(t.displayName, /\s/, t.id);
    assert.equal(MONOGRAM_THEME[t.id]?.label, t.displayName, t.id);
  }
  assert.equal(templateLabel("v1"), "Sage (V1)");
  assert.equal(templateLabel("v4"), "Emerald (V4)");
});

test("katalog CMS bawaan dan dokumen lama memakai nama satu kata", () => {
  for (const item of DEFAULT_LANDING_CONTENT.templates) {
    assert.equal(item.name, EXPECTED[item.version], item.version);
  }
  const stale = normalizeLandingContent({
    templates: [
      { version: "kamboja-bali", name: "Kamboja Bali", character: "x", badge: "", demoUrl: "/demo/kamboja-bali" },
      { version: "taman-sage", name: "Nama Kustom Admin", character: "x", badge: "", demoUrl: "/demo/taman-sage" },
    ],
    adatPages: [
      {
        slug: "undangan-digital-adat-bali",
        title: "Undangan Digital Adat Bali — Kamboja Bali Klasik & Anggun",
        metaDescription:
          "Template undangan pernikahan digital Adat Bali Kamboja Bali bernuansa ukiran pura.",
      },
    ],
  });
  assert.equal(stale.templates.find((t) => t.version === "kamboja-bali")?.name, "Bali");
  // Nama kustom admin tidak ditimpa normalisasi.
  assert.equal(
    stale.templates.find((t) => t.version === "taman-sage")?.name,
    "Nama Kustom Admin"
  );
  const bali = stale.adatPages.find((page) => page.slug === "undangan-digital-adat-bali");
  assert.equal(bali?.title, "Undangan Digital Adat Bali — Klasik & Anggun");
  assert.doesNotMatch(bali?.metaDescription ?? "", /Kamboja Bali|Adat Bali Bali/);
});
