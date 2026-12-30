import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(
  new URL("../app/admin/inquiry/page.tsx", import.meta.url),
  "utf8"
);

test("chart inquiry: hover, sentuh, dan keyboard menampilkan tanggal + data", () => {
  // Tooltip khusus (bukan title bawaan browser yang tidak muncul di sentuh).
  assert.match(page, /role="tooltip"/);
  assert.doesNotMatch(page, /title=\{tooltip\}/);
  assert.match(page, /formatChartDate\(shownDay\.date\)/);
  for (const label of [
    "Pengunjung",
    "Klik WhatsApp",
    "Klik demo tema",
    "Klik paket / harga",
    "Kiriman form",
    "Penukaran promo",
  ]) {
    assert.ok(page.includes(`label: "${label}"`), label);
  }
  // Tiga jalur interaksi: hover, fokus keyboard, ketuk/klik.
  assert.match(page, /onMouseEnter=\{\(event\) => showTip\(index, event\.currentTarget\)\}/);
  assert.match(page, /onFocus=\{\(event\) => showTip\(index, event\.currentTarget\)\}/);
  assert.match(page, /onClick=\{\(event\) => \{/);
  assert.match(page, /aria-label=\{ariaLabel\}/);
  assert.match(page, /event\.key === "Escape"/);
  assert.match(page, /event\.key === "ArrowRight"/);
});

test("chart inquiry: terbaca di mobile tanpa hover", () => {
  // Panel detail hari terpilih selalu tampil di bawah grafik.
  assert.match(page, /aria-live="polite"/);
  // Grafik bisa digeser menyamping, batang tidak menyempit di layar kecil.
  assert.match(page, /overflowX: "auto"/);
  assert.match(page, /minWidth: 560/);
  assert.match(page, /minHeight: 44/);
  // Tabel halaman sumber: lebar minimum + kolom halaman lengket saat digeser.
  assert.match(page, /minWidth: 540/);
  assert.match(page, /position: "sticky", left: 0/);
  // Grid KPI dan grid bawah memakai pola responsif admin (2 kolom di mobile).
  assert.match(page, /className="admin-stat-grid"/);
  assert.match(page, /className="admin-two-col"/);
  assert.match(page, /minWidth: 0/);
});
