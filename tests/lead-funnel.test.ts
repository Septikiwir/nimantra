import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const page = read("app/admin/leads/page.tsx");
const css = read("app/admin/admin.css");
const validation = read("lib/lead-validation.ts");
const sql = read("supabase/lead_status_hasil.sql");

test("funnel lead sederhana: baru, dihubungi, lalu hasil vendor/referal/won/lost", () => {
  for (const label of ['label: "Baru"', 'label: "Dihubungi"', 'label: "Jadi vendor"', 'label: "Referal"', 'label: "Won"', 'label: "Lost"']) {
    assert.ok(page.includes(label), label);
  }
  assert.ok(validation.includes('"baru", "dihubungi", "vendor", "referal", "won", "lost"'));
  assert.ok(sql.includes("'vendor', 'referal', 'won', 'lost'"));
  // Bukan jadi akun, tanpa panel/badge/detail.
  assert.ok(!page.includes("Undang Jadi Akun"));
  assert.ok(!page.includes("Langkah berikutnya"));
  assert.ok(!page.includes("admin-lead-details"));
  assert.ok(!page.includes("admin-lead-badge"));
});

test("funnel lead sederhana: satu aksi utama per tahap, hasil dipilih setelah dihubungi", () => {
  assert.equal(page.match(/admin-btn-primary/g)?.length, 1);
  assert.ok(page.includes('stage === "baru"'));
  assert.ok(page.includes("Chat WhatsApp"));
  assert.ok(page.includes('stage === "dihubungi"'));
  assert.ok(page.includes("admin-lead-outcomes"));
  assert.ok(page.includes("OUTCOMES.map"));
  // Aksi sekunder jadi tautan kecil, bukan tombol.
  assert.ok(page.includes("admin-lead-links"));
});

test("funnel lead sederhana: detail satu baris dan mobile tombol penuh", () => {
  assert.ok(page.includes("admin-lead-detail"));
  assert.ok(page.includes("formatEventDate"));
  assert.ok(page.includes("menunggu &gt; 1 hari"));
  assert.ok(css.includes(".admin-lead-action .admin-btn { width:100%; }"));
  assert.ok(css.includes("min-height:44px"));
});
