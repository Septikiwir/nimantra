import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("app/page.module.css", "utf8");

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
