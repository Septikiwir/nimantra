/**
 * Field Dress Code Tamu dihapus dari form buat/edit undangan (admin dan
 * permukaan member yang memakai form yang sama) karena tidak ada template
 * yang menampilkannya lagi. Sisa kodenya ikut dibersihkan: state form,
 * payload simpan/pratinjau, pratinjau admin, dan tipe data undangan.
 * Data lama `content.dressCode` di database menjadi inert dan ikut
 * terbuang saat undangan disimpan ulang dari form edit.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("form buat/edit undangan tanpa field dress code", () => {
  for (const file of ["app/admin/new/page.tsx", "app/admin/edit/[slug]/page.tsx"]) {
    const src = read(file);
    assert.ok(!src.includes("dressCode"), `${file} tidak memuat dressCode`);
    assert.ok(!src.includes("Dress Code"), `${file} tidak memuat label Dress Code`);
    assert.ok(!src.includes("dressColors"), `${file} tidak memuat dressColors`);
  }
});

test("pratinjau admin dan tipe data tanpa dress code", () => {
  assert.ok(!read("app/admin/InvitationPreview.tsx").includes("dressCode"));
  const data = read("lib/invitation-data.ts");
  assert.ok(!data.includes("dressCode"), "InvitationData tanpa dressCode");
  assert.ok(!data.includes("InvitationDressCode"), "tipe InvitationDressCode terhapus");
});
