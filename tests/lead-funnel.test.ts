import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const page = read("app/admin/leads/page.tsx");
const css = read("app/admin/admin.css");

test("funnel lead: empat tahap berurutan plus arsip terpisah", () => {
  for (const label of ["1 · Baru masuk", "2 · Sudah dihubungi", "3 · Jadi akun", "4 · Selesai"]) {
    assert.ok(page.includes(label), label);
  }
  assert.ok(page.includes("converted_account_id"));
  assert.ok(page.includes("Arsip ·"));
  assert.ok(page.includes("Klik tahap untuk menyaring"));
});

test("funnel lead: aksi utama mengikuti tahap", () => {
  assert.ok(page.includes('stage === "baru"'));
  assert.ok(page.includes("Tandai Sudah Dihubungi"));
  assert.ok(page.includes('stage === "dihubungi"'));
  assert.ok(page.includes("Undang Jadi Akun"));
  assert.ok(page.includes('stage === "jadi-akun"'));
  assert.ok(page.includes("Langkah berikutnya"));
  // Undang jadi akun hanya muncul di tahap dihubungi, bukan di semua kartu.
  assert.equal(page.match(/Undang Jadi Akun/g)?.length, 1);
});

test("funnel lead: kartu mudah dibaca dan mobile satu kolom aksi", () => {
  assert.ok(page.includes("admin-lead-details"));
  assert.ok(page.includes("formatEventDate"));
  assert.ok(page.includes("Menunggu &gt; 1 hari"));
  assert.ok(css.includes(".admin-lead-funnel-track { display:grid; grid-template-columns:1fr 1fr; }"));
  assert.ok(css.includes(".admin-lead-actions .admin-btn { width:100%; }"));
  assert.ok(css.includes("min-height:44px"));
});
