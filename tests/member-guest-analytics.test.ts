import assert from "node:assert/strict";
import test from "node:test";
import {
  attendanceRate,
  countBulkNames,
  filterShareGuests,
  mostActiveInvitation,
} from "../lib/member-guest-analytics.ts";

test("tingkat kehadiran jujur: belum ada RSVP bukan 0 persen palsu", () => {
  assert.equal(attendanceRate(0, 0), null);
  assert.equal(attendanceRate(3, 1), 75);
  assert.equal(attendanceRate(0, 4), 0);
});

test("undangan teraktif dari aktivitas tamu nyata", () => {
  const rows = [
    { slug: "a", couple: "A", hadir: 1, tidakHadir: 0, wishes: 1 },
    { slug: "b", couple: "B", hadir: 4, tidakHadir: 1, wishes: 2 },
    { slug: "c", couple: "C", hadir: 0, tidakHadir: 0, wishes: 0 },
  ];
  assert.equal(mostActiveInvitation(rows)?.slug, "b");
  assert.equal(mostActiveInvitation([rows[2]]), null);
  assert.equal(mostActiveInvitation([]), null);
});

test("filter daftar share per nama dan status terkirim", () => {
  const guests = [
    { name: "Bapak Hendra", sentAt: "2026-12-19T00:00:00Z" },
    { name: "Ibu Sari", sentAt: null },
    { name: "Hendra Wijaya", sentAt: null },
  ];
  assert.deepEqual(
    filterShareGuests(guests, "hendra", "all").map((g) => g.name),
    ["Bapak Hendra", "Hendra Wijaya"]
  );
  assert.deepEqual(
    filterShareGuests(guests, "", "sent").map((g) => g.name),
    ["Bapak Hendra"]
  );
  assert.deepEqual(
    filterShareGuests(guests, "sari", "sent"),
    []
  );
});

test("hitung tempelan nama: baris kosong dan duplikat tidak dihitung unik", () => {
  assert.deepEqual(countBulkNames("Ibu Sari\n\nBapak Hendra\nibu sari\n"), {
    unique: 2,
    duplicates: 1,
  });
  assert.deepEqual(countBulkNames(""), { unique: 0, duplicates: 0 });
});
