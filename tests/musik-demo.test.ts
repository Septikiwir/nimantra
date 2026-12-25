import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keluhan user 2026-12-25: di demo tidak ada musik. Dua sebab:
// data demo generik music-nya kosong, dan engine memblokir musik di
// semua mode preview termasuk demo publik. Demo harus berperilaku
// seperti tamu setelah Buka Undangan; preview katalog/admin tetap
// tidak pernah membunyikan musik.
test("demo publik punya trek musik dan engine membunyikannya setelah dibuka", () => {
  const catalog = read("app/CatalogPreview.tsx");
  assert.match(catalog, /music: "\/fizah-hanif\/music\.mp3"/);
  assert.doesNotMatch(catalog, /media: spec\.media \?\? \{\s+music: "",/);

  const engine = read("components/templates/InvitationEngine.tsx");
  // Audio dirender dan FAB tampil di demo, bukan hanya tamu asli.
  assert.match(engine, /data\.media\.music && \(!preview \|\| demo\) && \(\s+<audio/);
  assert.match(engine, /data\.media\.music && \(!preview \|\| demo\) && opened/);
  // Efek putar hanya berhenti di preview non-demo.
  assert.match(engine, /if \(\(preview && !demo\) \|\| !opened\) return;/);
  // Kiriman tamu tetap mati di demo (preview tidak dilonggarkan).
  assert.match(engine, /if \(preview\) return showToast\("warning", "Mode pratinjau/);
});
