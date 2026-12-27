import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-27: folder aset fizah-hanif diganti set bersih
// hasil kompresi jalur admin + buang duplikat: 31 file unik, 17.973.793
// byte (dari folder Supabase 61 file / 265 MB dan folder repo lama
// 34 file / 25,6 MB). Nama file dinormalkan (opening.webp, music.m4a,
// Qris.webp, Qris1-3.jpg); isi file persis set bersih terverifikasi.
const EXPECTED = [
  "1.webp", "2.webp", "3.webp", "4.webp",
  "Doa.webp", "Fizah.webp", "Hanif.webp",
  "Qris.webp", "Qris1.jpg", "Qris2.jpg", "Qris3.jpg",
  "gallery-video.mp4", "hero-video.mp4",
  "logo_hanif.png", "music.m4a", "opening.webp", "preview.webp",
  ...Array.from({ length: 14 }, (_, i) => `gallery/${i + 1}.webp`),
].sort();

function listFiles(dir: URL, prefix = ""): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      out.push(...listFiles(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`));
    } else {
      out.push(`${prefix}${entry.name}`);
    }
  }
  return out.sort();
}

test("public/fizah-hanif tepat set bersih 31 file di bawah 18 MB", () => {
  const base = new URL("../public/fizah-hanif/", import.meta.url);
  const files = listFiles(base);
  assert.deepEqual(files, EXPECTED);
  const total = files.reduce(
    (sum, file) => sum + statSync(new URL(file, base)).size,
    0
  );
  assert.equal(total <= 18_000_000, true, `total ${total} byte`);
});

test("referensi kode memakai nama file set bersih, nama lama hilang", () => {
  const sources = [
    read("app/CatalogPreview.tsx"),
    read("app/fizah-hanif/page.tsx"),
    read("app/globals.css"),
  ].join("\n");
  for (const ref of [
    "/fizah-hanif/opening.webp",
    "/fizah-hanif/music.m4a",
    "/fizah-hanif/Qris1.jpg",
    "/fizah-hanif/Qris3.jpg",
    "/fizah-hanif/Qris.webp",
  ]) {
    assert.equal(sources.includes(ref), true, ref);
  }
  for (const stale of ["opening.JPG", "music.mp3", "Qris.jpeg", "Qris1.jpeg", "Qris3.jpeg"]) {
    assert.equal(sources.includes(stale), false, stale);
  }
});

test("Doa.webp tampil sebagai latar kutipan di halaman fizah-hanif dan demo V1", () => {
  // File-nya ada di set bersih, tetapi sebelum perbaikan tidak dirujuk
  // kode mana pun (quote.background demo V1 kosong dan quote-section
  // halaman hardcoded tanpa background), jadi tidak pernah tampil.
  // Nama file peka huruf besar-kecil: "Doa.webp", bukan "doa.webp".
  assert.equal(
    read("app/fizah-hanif/page.tsx").includes('quoteBackground: "/fizah-hanif/Doa.webp"'),
    true
  );
  assert.equal(
    read("app/CatalogPreview.tsx").includes('background: "/fizah-hanif/Doa.webp"'),
    true
  );
});
