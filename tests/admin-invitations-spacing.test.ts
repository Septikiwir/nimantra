import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/admin/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/admin/admin.css", import.meta.url), "utf8");

test("filter desktop daftar undangan tidak menyusut oleh hide-mobile flex", () => {
  assert.match(page, /admin-invitations-filter hide-mobile-block/);
  assert.doesNotMatch(page, /admin-card mb-5 hide-mobile/);
});

test("spacing daftar undangan memakai satu skala ter-scope", () => {
  for (const cls of [
    "admin-invitations-head",
    "admin-invitations-stats",
    "admin-invitations-stat",
    "admin-invitations-filter-row",
    "admin-invitations-table",
    "admin-invitations-card-list",
  ]) {
    assert.ok(page.includes(cls), `page memakai ${cls}`);
    assert.ok(css.includes(`.${cls}`), `css mendefinisikan ${cls}`);
  }
  assert.match(css, /\.admin-invitations-stats \{[^}]*margin-bottom: 1\.25rem/);
  assert.match(css, /@media \(min-width: 1100px\) \{\s*\.admin-invitations-stats \{ grid-template-columns: repeat\(4/);
  assert.match(css, /\.admin-invitations-table \.admin-table \{ table-layout: fixed; \}/);
});
