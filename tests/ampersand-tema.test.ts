import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: tanda & di antara card profil dibuat per
// tema — elemen 2D menyatu langsung dengan hurufnya, warna dicek
// kontras terhadap background section profil (band gelap), berdiri
// bebas tanpa lingkaran dan tanpa card, ukuran dan gap antar
// card–&–card seperti Editorial Gading yang disetujui. V1 dan V4
// tidak diubah.
const TEMPLATES: Array<[string, string, string]> = [
  ["AnginBody", "anginBody", "angin-samudra"],
  ["BeludruBody", "beludruBody", "beludru-burgundy"],
  ["EditorialBody", "editorialBody", "editorial-gading"],
  ["HongBody", "hongBody", "hong-emas"],
  ["IlustrasiBody", "ilustrasiBody", "ilustrasi-berdua"],
  ["KambojaBody", "kambojaBody", "kamboja-bali"],
  ["KapelBody", "kapelBody", "kapel-putih"],
  ["MihrabBody", "mihrabBody", "mihrab-zamrud"],
  ["NoirBody", "noirBody", "noir-sinematik"],
  ["PastelBody", "pastelBody", "pastel-seoul"],
  ["PrianganBody", "prianganBody", "priangan-teduh"],
  ["PucukBody", "pucukBody", "pucuk-melayu"],
  ["SakinahBody", "sakinahBody", "monogram-sakinah"],
  ["SoganBody", "soganBody", "sogan-keraton"],
  ["SongketBody", "songketBody", "songket-minang"],
  ["SuratBody", "suratBody", "surat-sepia"],
  ["TamanKacaBody", "tamanKacaBody", "taman-kaca"],
  ["TamanSageBody", "tamanSageBody", "taman-sage"],
  ["TerakotaBody", "terakotaBody", "terakota-rustic"],
  ["UlosBody", "ulosBody", "ulos-danau"],
];

test("& per tema di 20 template versi baru tanpa lingkaran/card", () => {
  assert.equal(TEMPLATES.length, 20);
  for (const [body, css, slug] of TEMPLATES) {
    const tsx = read(`components/templates/${body}.tsx`);
    assert.doesNotMatch(tsx, /ampMedallion/, body);
    assert.match(
      tsx,
      new RegExp(`src="/templates/${slug}/elements/ampersand\\.webp"`),
      body,
    );
    assert.ok(
      existsSync(new URL(`../public/templates/${slug}/elements/ampersand.webp`, import.meta.url)),
      slug,
    );
    const styles = read(`components/templates/${css}.module.css`);
    assert.doesNotMatch(styles, /\.ampMedallion/, css);
    const art = styles.match(/\.ampArt \{([^}]*)\}/);
    assert.ok(art, css);
    // Ukuran dan gap persis Editorial Gading yang disetujui user.
    assert.match(art[1], /width: clamp\(63px, 18\.24vw, 78px\)/, css);
    assert.match(art[1], /margin: 12px 0/, css);
    assert.doesNotMatch(art[1], /border|border-radius|background|box-shadow/, css);
  }
});
