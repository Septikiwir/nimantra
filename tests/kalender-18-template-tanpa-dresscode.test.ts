import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path: string) =>
  existsSync(new URL(`../${path}`, import.meta.url));

/**
 * Keputusan user 2026-12-24 (dua hal sekaligus):
 * 1. Kalender mini 18 template baru lain disamakan dengan Sogan/Angin —
 *    grid, tanda, nama hari, dan caption dari Tanggal Acara form admin
 *    (data.event.date) lewat buildMiniCalendar, bukan teks bebas
 *    event.day/event.displayDate; tanggal mustahil menyembunyikan section.
 * 2. Dress code di-take out dari SEMUA template, bukan hanya Angin
 *    Samudra, karena tidak ada form dress code di admin.
 * Sekalian: dua aset Sogan tak terpakai (PR #100) dihapus dalam PR ini.
 */
test("engine bersama: kalender mini 18 template dari tanggal form admin", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.ok(engine.includes("buildMiniCalendar(data.event.date)"));
  assert.ok(engine.includes("calendar.weekdayName"));
  assert.ok(engine.includes("calendar.displayDate"));
  assert.ok(engine.includes("calendar.cells"));
  assert.ok(engine.includes("<MiniCalendarSection"));
  assert.ok(!engine.includes("CalendarDressCode"));
  // Caption kalender tidak lagi memakai teks bebas form.
  const section = engine.slice(
    engine.indexOf("function MiniCalendarSection"),
    engine.indexOf("type Wish =")
  );
  assert.ok(!section.includes("data.event.day"));
  assert.ok(!section.includes("data.event.displayDate"));
});

test("dress code hilang dari semua permukaan template", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  assert.ok(!engine.includes("dressCode"), "engine tidak membaca dressCode");
  assert.ok(!engine.includes("Dress Code"), "label Dress Code harus hilang");
  const css = read("components/templates/pilots.module.css");
  assert.ok(!css.includes(".dressCard"));
  assert.ok(!css.includes(".swatch"));
  assert.ok(css.includes(".calendarCard"), "kartu kalender tetap ada");
  const catalog = read("app/CatalogPreview.tsx");
  assert.ok(!catalog.includes("dressCode"), "dummy katalog tanpa dress code");
  for (const body of ["SoganBody.tsx", "AnginBody.tsx"]) {
    const src = read(`components/templates/${body}`);
    assert.ok(!src.includes("dressCode"), `${body} tanpa dress code`);
    assert.ok(src.includes("buildMiniCalendar(data.event.date)"));
  }
});

test("aset Sogan tak terpakai PR #100 sudah dihapus", () => {
  assert.ok(!exists("public/templates/sogan-keraton/elements/robyong-cut.webp"));
  assert.ok(!exists("public/templates/sogan-keraton/elements/sidomukti-ribbon-cut.webp"));
  assert.ok(exists("public/templates/sogan-keraton/elements/flora-corner-cut.webp"));
  assert.ok(exists("public/templates/sogan-keraton/elements/ukiran-crown-cut.webp"));
});
