import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { CMS_PAGES, parseCmsPageId } from "../lib/landing-cms-pages.ts";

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
    "app/admin/AdminLayoutClient.tsx",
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

  const pageHeadIndex = page.indexOf('className="admin-page-head admin-invitations-head"');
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

test("sidebar admin dikelompokkan rapi dan memuat pintasan langsung per halaman Konten Website", () => {
  const layout = readRepoFile("app/admin/AdminLayoutClient.tsx");
  const css = readRepoFile("app/admin/admin.css");

  assert.deepEqual(
    CMS_PAGES.map((p) => p.id),
    ["landing", "katalog", "media-demo", "harga", "contoh", "adat", "vendor", "blog", "about", "contact", "kontak", "umum"]
  );
  assert.equal(parseCmsPageId("vendor"), "vendor");
  assert.equal(parseCmsPageId("tidak-ada"), "landing");
  assert.equal(parseCmsPageId(null), "landing");

  assert.match(layout, /"Manajemen", "Bisnis", "Website & Akun"/);
  assert.match(layout, /admin-nav-sublist/);
  assert.match(layout, /href=\{`\/admin\/landing\?page=\$\{page\.id\}`\}/);
  assert.match(layout, /aria-expanded=\{cmsExpanded\}/);
  assert.match(css, /\.admin-nav-group-label/);
  assert.match(css, /\.admin-nav-sublink \{ min-height: 44px; \}/);
});

test("halaman Konten Website memakai navigasi sidebar tanpa kartu tab ganda, quick-jump bagian, dan akordeon per bagian", () => {
  const landingCms = readRepoFile("app/admin/landing/page.tsx");
  const css = readRepoFile("app/admin/admin.css");

  assert.match(landingCms, /useSearchParams/);
  assert.match(landingCms, /<Suspense/);
  assert.doesNotMatch(landingCms, /admin-cms-tabs-card|admin-cms-tabs/);
  assert.match(landingCms, /admin-cms-section-jump/);
  assert.match(landingCms, /admin-cms-savebar/);
  assert.match(landingCms, /CMS_PAGE_CHANGE_EVENT/);
  assert.match(landingCms, /BlogEditorialStudio/);
  assert.match(css, /\.admin-cms-savebar/);

  const studio = readRepoFile("app/admin/landing/BlogEditorialStudio.tsx");
  assert.match(studio, /admin-blog-toolbar/);
  assert.match(studio, /admin-blog-editor-shell/);
  assert.match(studio, /admin-blog-seo-summary/);
  assert.match(studio, /admin-blog-stat-grid/);
  assert.match(studio, /admin-blog-serp/);
  assert.match(studio, /admin-blog-meter-track/);
  assert.match(studio, /admin-blog-rail-tabs/);
  assert.match(studio, /admin-blog-list-grid/);
  assert.match(studio, /admin-blog-card-footer/);
  assert.match(studio, /EDITORIAL_TEMPLATES/);
  assert.match(studio, /evaluateArticleSeo/);
  assert.match(css, /\.admin-blog-rail-tabs/);
  assert.match(css, /\.admin-blog-editor-shell/);
  assert.match(css, /\.admin-blog-seo-summary/);
  assert.match(css, /\.admin-blog-stat-grid/);
  assert.match(css, /\.admin-blog-list-grid/);
  assert.match(css, /\.admin-blog-card-footer/);
});

test("CMS admin hanya menampilkan field aktif dan menyediakan editor harga katalog", () => {
  const landingCms = readRepoFile("app/admin/landing/page.tsx");
  const css = readRepoFile("app/admin/admin.css");
  const catalogGrid = readRepoFile("app/CatalogGrid.tsx");
  const landingClient = readRepoFile("app/LandingClient.tsx");
  const katalogPage = readRepoFile("app/katalog/page.tsx");

  assert.match(landingCms, /landing-catalog-prices/);
  assert.match(landingCms, /computeRoundedCompareAt/);
  assert.match(landingCms, /resolveTemplateCategory/);
  assert.match(landingCms, /admin-price-grid/);
  assert.match(css, /\.admin-price-grid/);
  assert.doesNotMatch(
    landingCms,
    /Deskripsi karakter desain|Checklist sebelum chat|Section Vendor di Landing|Fitur Unggulan|Cara Pesan|Testimoni/
  );
  assert.match(catalogGrid, /catalogPrices/);
  assert.match(catalogGrid, /resolveTemplateCategory/);
  assert.match(landingClient, /catalogPrices=\{content\.catalogPrices\}/);
  assert.match(katalogPage, /catalogPrices=\{content\.catalogPrices\}/);
});
