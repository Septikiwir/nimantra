import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createRecordToken, verifyRecordToken } from "../lib/record-mode.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const SECRET = "rahasia-uji-bukan-produksi";

test("token rekam sah hanya untuk tema dan umur yang benar", () => {
  const now = 1_800_000_000_000;
  const token = createRecordToken("sogan-keraton", SECRET, now);
  assert.ok(token);
  assert.equal(verifyRecordToken(token, "sogan-keraton", SECRET, now + 1000), true);
  // Tema lain tidak boleh memakai token ini.
  assert.equal(verifyRecordToken(token, "v1", SECRET, now + 1000), false);
  // Kedaluwarsa setelah 15 menit.
  assert.equal(
    verifyRecordToken(token, "sogan-keraton", SECRET, now + 16 * 60 * 1000),
    false
  );
  // Tanda tangan diubah / rahasia beda / tanpa rahasia = tidak sah.
  assert.equal(verifyRecordToken(`${token}x`, "sogan-keraton", SECRET, now), false);
  assert.equal(verifyRecordToken(token, "sogan-keraton", "lain", now), false);
  assert.equal(verifyRecordToken(token, "sogan-keraton", "", now), false);
  assert.equal(createRecordToken("v1", "", now), null);
  assert.equal(verifyRecordToken(null, "v1", SECRET, now), false);
  assert.equal(verifyRecordToken("rekam=1", "v1", SECRET, now), false);
});

test("mode rekam menyembunyikan WA dan pill, tombol musik tidak disentuh", () => {
  const demoView = read("app/demo/[template]/DemoView.tsx");
  assert.match(demoView, /opened && !recordMode/);
  assert.match(demoView, /hideDemoPill=\{recordMode\}/);
  assert.match(demoView, /__ULEMIKA_RECORD_READY__/);

  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /\{!hideDemoPill && \(/);
  assert.match(catalog, /data-demo-pill="true"/);

  const page = read("app/demo/[template]/page.tsx");
  assert.match(page, /verifyRecordToken\(rekam, version, recordModeSecret\(\)\)/);
  assert.match(page, /rekam \? \{ index: false, follow: false \}/);
});

test("token rekam hanya dibuat admin utama", () => {
  const route = read("app/api/admin/landing/demo-record-token/route.ts");
  assert.match(route, /requireSuperAdmin/);
  assert.match(route, /DEMO_RECORD_SECRET belum diatur/);
  assert.match(route, /isTemplateId/);
});

test("skrip perekam menyembunyikan pill/WA dan mempertahankan tombol musik", () => {
  const script = read("scripts/record-demo.mjs");
  assert.match(script, /data-demo-pill/);
  assert.match(script, /wa\.me/);
  assert.match(script, /Buka Undangan|buka undangan/);
  assert.match(script, /390/);
  assert.match(script, /694/);
  // Tidak ada selector yang menyembunyikan tombol musik tema.
  assert.doesNotMatch(script, /music[^\n]*display:\s*none/i);
  assert.doesNotMatch(script, /audio[^\n]*display:\s*none/i);
});

test("koreografi scroll perekam mulus merata, bukan tertahan lalu melompat", () => {
  const script = read("scripts/record-demo.mjs");
  // globals.css memasang scroll-behavior smooth di html; penetapan
  // scrollTop per frame dengannya membuat halaman merayap menahan
  // lalu mengejar cepat ke footer. Perekam wajib mematikannya.
  assert.match(script, /scroll-behavior:auto!important/);
  assert.match(script, /setProperty\("scroll-behavior", "auto", "important"\)/);
  // Kecepatan merata (jelajah konstan + ramp singkat), digerakkan
  // integrator per frame dengan dt dibatasi — bukan easing fungsi
  // waktu dinding yang melompat saat frame tersendat.
  assert.match(script, /cruiseSpeed/);
  // Kecepatan jelajah dibatasi ±288px/detik (20% lebih lambat dari
  // ±360px/detik awal, keputusan pemilik); durasi memanjang, bukan
  // scroll cepat mengejar target. Waktu scroll juga ×1,25 agar tema
  // di bawah batas ikut melambat 20%.
  assert.match(script, /distance \/ 0\.288/);
  assert.match(script, /\) \* 1\.25/);
  assert.match(script, /Math\.min\(50, Math\.max\(0, now - last\)\)/);
  assert.doesNotMatch(script, /2 \* p \* p/);
  // Gambar dipramuat agar decode lazy tidak menyendat scroll.
  assert.match(script, /img\.loading = "eager"/);
});
