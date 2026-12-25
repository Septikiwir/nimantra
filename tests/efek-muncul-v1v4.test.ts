import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Keputusan user 2026-12-25: efek muncul V1/V4 diterapkan ke semua
// template versi baru — tiap elemen di dalam section muncul satu
// per satu saat masuk layar dengan jeda berurutan, bukan section
// utuh yang muncul serentak. Resep V1/V4: durasi 1 detik ease-out,
// varian up (naik 30px) / scale (0,97) / fade, pemicu threshold
// 0.1 + rootMargin bawah -20%, jeda 0,1 detik antar elemen, angka
// tanggal card acara count-up. V1 dan V4 tidak diubah.
const BODIES: Array<[string, string]> = [
  ["AnginBody", "anginBody"],
  ["BeludruBody", "beludruBody"],
  ["EditorialBody", "editorialBody"],
  ["HongBody", "hongBody"],
  ["IlustrasiBody", "ilustrasiBody"],
  ["KambojaBody", "kambojaBody"],
  ["KapelBody", "kapelBody"],
  ["MihrabBody", "mihrabBody"],
  ["NoirBody", "noirBody"],
  ["PastelBody", "pastelBody"],
  ["PrianganBody", "prianganBody"],
  ["PucukBody", "pucukBody"],
  ["SakinahBody", "sakinahBody"],
  ["SoganBody", "soganBody"],
  ["SongketBody", "songketBody"],
  ["SuratBody", "suratBody"],
  ["TamanKacaBody", "tamanKacaBody"],
  ["TamanSageBody", "tamanSageBody"],
  ["TerakotaBody", "terakotaBody"],
  ["UlosBody", "ulosBody"],
];

test("CSS reveal 20 template versi baru + engine generik pola V1/V4", () => {
  assert.equal(BODIES.length, 20);
  for (const [, css] of BODIES) {
    const styles = read(`components/templates/${css}.module.css`);
    // Durasi 1 detik ease-out, naik 30px, jeda dari --reveal-delay.
    assert.match(styles, /transform: translateY\(30px\);/, css);
    assert.match(styles, /transition: opacity 1s ease-out, transform 1s ease-out;/, css);
    assert.match(styles, /transition-delay: var\(--reveal-delay, 0s\);/, css);
    // Varian scale dan fade seperti V1/V4.
    assert.match(styles, /\[data-reveal="scale"\]\)? \{\s*transform: scale\(0\.97\);/, css);
    assert.match(styles, /\[data-reveal="fade"\]\)? \{\s*transform: none;/, css);
    // Ritme lama 0,65 detik / 18px sudah tidak ada.
    assert.doesNotMatch(styles, /0\.65s|translateY\(18px\)/, css);
    // Demo publik berperilaku seperti tamu: tidak dipaksa terlihat
    // seperti preview katalog/admin.
    assert.match(styles, /\[data-preview="true"\]:not\(\[data-demo="true"\]\)/, css);
    // Reduced-motion tetap menampilkan semua tanpa animasi.
    assert.match(styles, /prefers-reduced-motion: reduce/, css);
  }
  const pilots = read("components/templates/pilots.module.css");
  assert.match(pilots, /transform: translateY\(30px\);/);
  assert.match(pilots, /transition: opacity 1s ease-out, transform 1s ease-out;/);
  assert.match(pilots, /transition-delay: var\(--reveal-delay, 0s\);/);
  assert.match(pilots, /\[data-reveal="scale"\]\)? \{\s*transform: scale\(0\.97\);/);
  assert.match(pilots, /\[data-reveal="fade"\]\)? \{\s*transform: none;/);
  assert.match(pilots, /\[data-preview="true"\]:not\(\[data-demo="true"\]\)/);
  assert.doesNotMatch(pilots, /translateY\(18px\)/);
});

test("engine menandai tiap elemen per section dengan jeda berurutan", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  // Penandaan per section/header/footer di dalam main, bukan
  // section utuh: section kutipan lama dilepas tandanya.
  assert.match(engine, /main\.querySelectorAll\(":scope > header, :scope > section, :scope > footer"\)/);
  assert.match(engine, /section\.removeAttribute\("data-reveal"\)/);
  assert.match(engine, /collect\(section\)/);
  // Jeda berurutan 0,1 detik per elemen, dibatasi 0,6 detik.
  assert.match(engine, /--reveal-delay/);
  assert.match(engine, /Math\.min\(step, 6\) \/ 10/);
  // Pemicu persis V1/V4: threshold 0.1 + rootMargin bawah -20%.
  assert.match(engine, /\{ threshold: 0\.1, rootMargin: "0px 0px -20% 0px" \}/);
  // Pengamatan hanya setelah undangan terbuka dan opening selesai;
  // preview katalog/admin tidak ditandai.
  assert.match(engine, /if \(!root \|\| \(preview && !demo\)\) return;/);
  assert.match(engine, /if \(!opened \|\| \(ta && !taUnlocked\)\) return;/);
  // Count-up angka tanggal card acara 1,2 detik seperti V1/V4.
  assert.match(engine, /data-countup/);
  assert.match(engine, /\(now - start\) \/ 1200/);
  // Card profil engine generik memakai varian scale.
  assert.match(engine, /styles\.personCard\} data-reveal="scale"/);
  // Pengaman ujung halaman (audit footer 2026-12-25): kredit
  // footer "Undangan digital oleh" + logo berada di 20% terbawah
  // layar saat scroll mentok, di luar zona pemicu rootMargin -20%,
  // jadi scroll mentok harus memunculkan elemen yang tersisa agar
  // kredit itu tidak terkunci opacity 0.
  assert.match(engine, /const revealAtBottom = \(\) => \{/);
  assert.match(
    engine,
    /window\.innerHeight \+ window\.scrollY < doc\.scrollHeight - 2/
  );
  assert.match(
    engine,
    /querySelectorAll<HTMLElement>\("\[data-reveal\]:not\(\[data-visible='true'\]\)"\)/
  );
  assert.match(engine, /window\.addEventListener\("scroll", revealAtBottom/);
  assert.match(engine, /window\.removeEventListener\("scroll", revealAtBottom\)/);
});

test("card profil scale dan angka tanggal count-up di 20 body", () => {
  for (const [body] of BODIES) {
    const tsx = read(`components/templates/${body}.tsx`);
    assert.match(tsx, /styles\.personCard\}`\} data-reveal="scale"/, body);
    assert.match(tsx, /styles\.eventDayBig\} data-countup>/, body);
  }
});
