import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseWeddingDate,
  googleCalendarUrl,
  withInvitationDefaults,
  buildMiniCalendar,
} from "../lib/event-date.ts";

test("bare date anchors to midnight WIB, not UTC", () => {
  assert.equal(
    parseWeddingDate("2026-09-26").toISOString(),
    "2026-09-25T17:00:00.000Z"
  );
});

test("akad time text anchors the countdown in WIB", () => {
  assert.equal(
    parseWeddingDate("2026-09-26", "08.00 WIB").toISOString(),
    "2026-09-26T01:00:00.000Z"
  );
  assert.equal(
    parseWeddingDate("2026-09-26", "16:00 - 20:00 WIB").toISOString(),
    "2026-09-26T09:00:00.000Z"
  );
});

test("invalid time text falls back to midnight WIB; invalid date is NaN", () => {
  assert.equal(
    parseWeddingDate("2026-09-26", "pagi").toISOString(),
    "2026-09-25T17:00:00.000Z"
  );
  assert.ok(Number.isNaN(parseWeddingDate("bukan-tanggal").getTime()));
  assert.ok(Number.isNaN(parseWeddingDate("").getTime()));
  assert.ok(Number.isNaN(parseWeddingDate(null).getTime()));
});

test("explicit stored time with timezone is respected", () => {
  assert.equal(
    parseWeddingDate("2026-09-26T08:00:00+07:00", "10.00 WIB").toISOString(),
    "2026-09-26T01:00:00.000Z"
  );
});

test("google calendar url has valid UTC range and Jakarta timezone", () => {
  const url = new URL(
    googleCalendarUrl({
      title: "Pernikahan Lusi & Raymond",
      start: parseWeddingDate("2026-09-26", "08.00 WIB"),
      location: "Gedung Pancasila",
    })
  );
  assert.equal(url.searchParams.get("dates"), "20260926T010000Z/20260926T030000Z");
  assert.equal(url.searchParams.get("ctz"), "Asia/Jakarta");
  assert.equal(url.searchParams.get("text"), "Pernikahan Lusi & Raymond");
});

test("incomplete invitation data gets safe defaults instead of crashing", () => {
  const data = withInvitationDefaults({}) as {
    couple: { bride: { shortName: string } };
    event: { displayDate: string };
    media: { music: string; gallery: unknown[]; story: unknown[] };
    payment: unknown[];
  };
  assert.equal(data.couple.bride.shortName, "");
  assert.equal(data.event.displayDate, "");
  assert.equal(data.media.music, "");
  assert.deepEqual(data.media.gallery, []);
  assert.deepEqual(data.media.story, []);
  assert.deepEqual(data.payment, []);
  const partial = withInvitationDefaults({
    media: { gallery: [{ src: "" }, { src: "a.jpg", isLandscape: true }] },
  }) as { media: { gallery: unknown[] } };
  assert.deepEqual(partial.media.gallery, [{ src: "a.jpg", isLandscape: true }]);
});

test("mini calendar marks exactly the admin-form event date", () => {
  const cal = buildMiniCalendar("2026-09-26");
  assert.ok(cal);
  assert.equal(cal.year, 2026);
  assert.equal(cal.month, 8);
  assert.equal(cal.monthName, "September");
  assert.equal(cal.day, 26);
  assert.equal(cal.weekdayName, "Sabtu");
  assert.equal(cal.displayDate, "26 September 2026");
  // September 2026 starts on Tuesday -> 1 Monday-first blank, 30 days.
  assert.equal(cal.cells.filter((c) => c === null).length, 1);
  assert.equal(cal.cells.filter((c) => c !== null).length, 30);
  assert.equal(cal.cells[1 + 26 - 1], 26);
});

test("mini calendar handles leap day and month boundaries", () => {
  const leap = buildMiniCalendar("2028-02-29");
  assert.ok(leap);
  assert.equal(leap.day, 29);
  assert.equal(leap.weekdayName, "Selasa");
  assert.equal(leap.cells.filter((c) => c !== null).length, 29);
  const newYear = buildMiniCalendar("2027-01-01");
  assert.ok(newYear);
  assert.equal(newYear.weekdayName, "Jumat");
  assert.equal(newYear.cells.filter((c) => c === null).length, 4);
});

test("mini calendar rejects missing or non-existent dates", () => {
  assert.equal(buildMiniCalendar(""), null);
  assert.equal(buildMiniCalendar(null), null);
  assert.equal(buildMiniCalendar("bukan-tanggal"), null);
  assert.equal(buildMiniCalendar("2027-02-29"), null);
  assert.equal(buildMiniCalendar("2026-04-31"), null);
  assert.equal(buildMiniCalendar("2026-13-01"), null);
});
