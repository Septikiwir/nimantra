import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function readRepoFile(relPath: string): string {
  return readFileSync(join(process.cwd(), relPath), "utf8");
}

test("admin.css menggunakan palet dan tipografi Ulemika tanpa token emerald lama", () => {
  const css = readRepoFile("app/admin/admin.css");

  assert.match(css, /#0156fc/i);
  assert.match(css, /#f7f5f2/i);
  assert.match(css, /#0b1b3a/i);
  assert.match(css, /--color-admin-text-muted:\s*#64748b/i);
  assert.match(css, /tabular-nums/);

  for (const legacy of ["#059669", "#047857", "#10b981", "#ecfdf5", "#a7f3d0"]) {
    assert.ok(
      !css.toLowerCase().includes(legacy),
      `admin.css masih mengandung token warna lama ${legacy}`
    );
  }
});

test("komponen admin dan login bebas dari kelas dan warna emerald lama", () => {
  const files = [
    "app/admin/layout.tsx",
    "app/admin/page.tsx",
    "app/admin/login/page.tsx",
    "app/login/LoginForm.tsx",
    "app/admin/WhatsappTrialPanel.tsx",
  ];

  for (const file of files) {
    const content = readRepoFile(file);
    assert.ok(
      !/emerald-|#059669|#047857|#10b981|#ecfdf5|#d1fae5/i.test(content),
      `${file} masih mengandung kelas atau warna emerald lama`
    );
  }
});

test("halaman daftar undangan admin memiliki hierarki header, kontrol urut/reset, dan target sentuh 44px", () => {
  const page = readRepoFile("app/admin/page.tsx");

  const pageHeadIndex = page.indexOf('className="admin-page-head"');
  const kpiCommentIndex = page.indexOf("{/* KPI Stats */}");
  assert.ok(pageHeadIndex > -1, "admin/page.tsx harus memakai .admin-page-head");
  assert.ok(kpiCommentIndex > -1, "admin/page.tsx harus memuat KPI Stats");
  assert.ok(
    pageHeadIndex < kpiCommentIndex,
    "Header halaman Undangan harus muncul sebelum kartu KPI"
  );

  assert.match(page, /function entitlementBadge/);
  assert.match(page, /aria-label="Urutkan undangan"/);
  assert.match(page, /isFiltered &&/);
  assert.match(page, /aria-label="Opsi undangan"/);
  assert.match(page, /w-11 h-11/);
});

test("halaman pengguna dan kiriman masuk menggunakan .admin-page-head yang konsisten", () => {
  const usersPage = readRepoFile("app/admin/users/page.tsx");
  const leadsPage = readRepoFile("app/admin/leads/page.tsx");

  assert.match(usersPage, /className="admin-page-head"/);
  assert.match(leadsPage, /className="admin-page-head"/);
});
