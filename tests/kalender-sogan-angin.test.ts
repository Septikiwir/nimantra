import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/**
 * Rencana user 2026-12-24: kalender mini Sogan Keraton dikembalikan,
 * dress code Angin Samudra di-take out, dan kalender mini mengikuti
 * Tanggal Acara yang ditentukan di form buat undangan (data.event.date).
 */
test("SoganBody: kalender mini dari tanggal form admin, tanpa dress code", () => {
  const body = read("components/templates/SoganBody.tsx");
  assert.ok(body.includes("buildMiniCalendar(data.event.date)"));
  assert.ok(body.includes("titles.calendar"));
  assert.ok(body.includes("calendarDayMark"));
  assert.ok(!body.includes("dressCode"), "Sogan tidak menampilkan dress code");
  const css = read("components/templates/soganBody.module.css");
  assert.ok(css.includes(".calendarCard"));
  assert.ok(!css.includes(".dressCard"));
});

test("AnginBody: kalender mini tetap, dress code di-take out", () => {
  const body = read("components/templates/AnginBody.tsx");
  assert.ok(body.includes("buildMiniCalendar(data.event.date)"));
  assert.ok(body.includes("titles.calendar"));
  assert.ok(!body.includes("dressCode"), "dress code Angin harus hilang");
  assert.ok(!body.includes("Dress Code"), "label dress code Angin harus hilang");
  const css = read("components/templates/anginBody.module.css");
  assert.ok(css.includes(".calendarCard"));
  assert.ok(!css.includes(".dressCard"));
  assert.ok(!css.includes(".swatch"));
});
