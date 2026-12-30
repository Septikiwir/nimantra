import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const read = (relPath: string) => readFileSync(join(process.cwd(), relPath), "utf8");

test("tahap 1: Kiriman memakai bar tahap sederhana, filter jenis ringkas", () => {
  const leads = read("app/admin/leads/page.tsx");
  assert.ok(leads.includes('className="admin-lead-bar"'));
  assert.ok(leads.includes('className="admin-input admin-lead-kind"'));
  assert.ok(!leads.includes('padding: "0.875rem 1rem", display: "flex"'));
});

test("tahap 1: Pengguna filter-bar, ikon search SVG, select flex", () => {
  const users = read("app/admin/users/page.tsx");
  assert.ok(users.includes('className="admin-card admin-filter-bar"'));
  assert.ok(users.includes('className="admin-search-wrap"'));
  assert.ok(users.includes('className="admin-search-icon"'));
  assert.ok(users.includes('className="admin-input admin-search-input"'));
  assert.ok(!users.includes('style={{ width: "auto" }}'));
  assert.ok(!users.includes("marginBottom: 20, padding:"));
});

test("tahap 2: Alasan Tambah Pengguna melebar penuh, ritme section token", () => {
  const users = read("app/admin/users/page.tsx");
  assert.ok(users.includes('gridColumn: "1 / -1"'));
  assert.ok(!users.includes("marginBottom: 20"));
  assert.ok(!users.includes("minmax(280px"));
  assert.ok(!users.includes("minmax(260px"));
});

test("tahap 3: Promo page-head, grid label sejajar, margin token", () => {
  const promo = read("app/admin/promo/page.tsx");
  assert.ok(promo.includes('className="admin-page-head"'));
  assert.ok(promo.includes('className="admin-h1"'));
  assert.ok(promo.includes('alignItems: "end"'));
  assert.ok(!promo.includes("marginBottom: 20"));
});

test("tahap 4: Inquiry KPI mobile 2 kolom, tren kosong padat, token", () => {
  const inquiry = read("app/admin/inquiry/page.tsx");
  assert.ok(inquiry.includes('className="admin-stat-grid"'));
  assert.ok(inquiry.includes("maxDayTotal > 1 || maxVisitors > 1 ? 170 : 84"));
  assert.ok(!inquiry.includes("0.9rem"));
  assert.ok(!inquiry.includes("1.1rem"));
  assert.ok(!inquiry.includes("1.35rem"));
});

test("tahap 5: gap member-page dan kartu error member", () => {
  const css = read("app/dashboard/member.module.css");
  assert.ok(css.includes("gap: 16px;\n  min-width: 0;"));
  assert.ok(!css.includes("gap: 4px;\n  min-width: 0;"));
  assert.ok(css.includes("justify-items: start;"));
});

test("tahap 6: form mobile padding bawah vs bar simpan/Pratinjau", () => {
  for (const path of ["app/admin/new/page.tsx", "app/admin/edit/[slug]/page.tsx"]) {
    assert.ok(read(path).includes("admin-form-body flex flex-col gap-6 pb-44 md:gap-8 md:pb-8"), path);
  }
});
