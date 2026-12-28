import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("app/page.module.css", "utf8");
const adatPage = readFileSync("app/[slug]/page.tsx", "utf8");

test("hero subpage beige seperti homepage/katalog, bukan biru penuh", () => {
  assert.match(css, /\.heroBlue \{\n  background: var\(--rm-beige-100\);/);
  assert.doesNotMatch(css, /\.aboutHero \{\n  background: linear-gradient/);
});

test("direct answer jadi subjudul tengah tanpa kotak, breadcrumb visual disembunyikan", () => {
  const box = css.match(/\.seoDirectBox \{([^}]*)\}/)?.[1] ?? "";
  assert.ok(box.includes("text-align: center"));
  assert.ok(!box.includes("background"));
  assert.match(css, /\.seoBreadcrumb \{\n  display: none;/);
});

test("kartu kutipan adat sama dengan kartu putih lain, tanpa border kiri biru tebal", () => {
  const card = css.match(/\.adatQuoteCard \{([^}]*)\}/)?.[1] ?? "";
  assert.ok(card.includes("border: 1px solid rgba(17, 17, 17, 0.08)"));
  assert.ok(!card.includes("border-left"));
});

test("judul spotlight adat tidak memakai class tengah yang ditimpa inline kiri", () => {
  assert.ok(!adatPage.includes('style={{ textAlign: "left" }}'));
  assert.match(adatPage, /<h2 className=\{styles\.sectionTitle\}>/);
});
