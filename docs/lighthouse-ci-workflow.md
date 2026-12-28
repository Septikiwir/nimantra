# Lighthouse Tahap 6 — Kunci Hasil

Dua gerbang menjaga hasil optimasi Lighthouse Tahap 1–5 agar tidak mundur
diam-diam:

1. **Anggaran bundle per route (sudah aktif, tanpa workflow baru).**
   `scripts/perf-budget.mjs` mengukur JS/CSS awal (gzip) dari HTML hasil
   build untuk `/`, `/katalog`, `/demo/sogan-keraton`, `/demo/v4`, dan
   `/fizah-hanif` (proksi undangan V1), lalu membandingkannya dengan
   `perf-budget.config.json`. Ia berjalan otomatis sesudah `next build`
   lewat `postbuild` di `package.json`, tetapi hanya menegakkan di CI
   GitHub (env `CI` terisi dan bukan Vercel), jadi gerbangnya adalah CI
   existing pada setiap PR, sedangkan build Production Vercel dan build
   lokal biasa tidak ikut gagal. Route live `/raymond-lusi/v4` tidak
   dianggarkan di sini karena dengan env dummy CI halaman itu hanya shell
   generik; route itu dijaga gerbang kedua.
2. **Lighthouse CI 5 halaman produksi (butuh satu file workflow manual).**
   `.lighthouserc.json` sudah siap: mengaudit `https://ulemika.id/`,
   `/katalog`, `/demo/sogan-keraton`, `/demo/v4`, dan
   `/raymond-lusi/v4` (mobile, median 3 run) dengan ambang target plan —
   homepage Performance ≥ 90, katalog/demo versi-baru ≥ 85, V4/live ≥ 75;
   LCP ≤ 2,5 detik (V4 ≤ 3,5), CLS ≤ 0,1, TBT ≤ 200/300/400 ms;
   Accessibility/Best Practices/SEO ≥ 95 sebagai error di halaman
   marketing (`/`, `/katalog`) dan warn di demo/live (demo noindex,
   jadi SEO tidak diasertakan di sana). Laporan disimpan sebagai
   artifact workflow (`.lighthouseci/`), tidak diunggah ke penyimpanan
   publik karena salah satu halamannya undangan live pelanggan.

## Yang harus ditambah manual oleh pemilik repo

Aplikasi GitHub yang dipakai agent tidak punya izin `workflows`, jadi
file workflow tidak bisa didorong lewat agent. Tambahkan sendiri lewat
web GitHub (sekali saja, ±2 menit):

1. Buka https://github.com/Septikiwir/nimantra → tab **Actions** →
   **New workflow** → **set up a workflow yourself**.
   (Atau: tab **Code** → folder `.github/workflows` → **Add file** →
   **Create new file**.)
2. Nama file persis: `.github/workflows/lighthouse.yml`
   (bila lewat Actions, ganti nama `main.yml` menjadi `lighthouse.yml`).
3. Hapus isi contoh, tempel isi lengkap di bawah ini apa adanya.
4. **Commit changes** langsung ke `main` (atau ke branch lalu PR —
   workflow terjadwal hanya berjalan dari branch default `main`).
5. Verifikasi: tab **Actions** → workflow **Lighthouse CI** muncul →
   **Run workflow** → tunggu selesai (±5–10 menit untuk 5 halaman × 3
   run). Hijau berarti semua ambang terpenuhi; merah berarti ada ambang
   yang dilanggar — buka log langkah *Lighthouse CI* untuk melihat
   halaman dan metriknya, dan unduh artifact laporan HTML-nya.

```yaml
name: Lighthouse CI

on:
  workflow_dispatch:
  schedule:
    # Senin 02:00 WIB (Minggu 19:00 UTC) — cek regresi mingguan produksi.
    - cron: "0 19 * * 0"
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: lighthouse-ci
  cancel-in-progress: false

jobs:
  lighthouse:
    name: Lighthouse 5 halaman produksi
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - name: Check out repository
        uses: actions/checkout@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 24

      # Push ke main memicu audit produksi; beri waktu deploy Vercel
      # selesai dulu. Jadwal mingguan dan Run workflow manual adalah
      # hasil yang otoritatif bila deploy ternyata lebih lama.
      - name: Tunggu deploy produksi (khusus push ke main)
        if: github.event_name == 'push'
        run: |
          sleep 180
          curl --fail --retry 10 --retry-delay 15 --retry-all-errors -o /dev/null https://ulemika.id/

      - name: Lighthouse CI
        uses: treosh/lighthouse-ci-action@v12
        with:
          configPath: ./.lighthouserc.json
          uploadArtifacts: true
```

Catatan jujur soal pemicu `push`: auditnya terhadap produksi, bukan
terhadap kode PR, karena `/raymond-lusi/v4` butuh data undangan asli dan
Preview deployment non-main dimatikan. Gerbang per-PR yang menguji kode
sebelum merge adalah anggaran bundle di CI existing (gerbang 1 di atas);
workflow ini adalah penjaga regresi sesudah deploy + mingguan. Bila
run `push` terasa berisik, hapus blok `push:` — jadwal dan manual tetap
menjaga.

## Menjalankan sendiri

```bash
npm run build && npm run perf:budget   # anggaran bundle (lokal)
npx --yes @lhci/cli autorun            # Lighthouse 5 halaman produksi
```

## Aturan mengubah anggaran/ambang

- Menaikkan anggaran di `perf-budget.config.json` atau melonggarkan
  ambang di `.lighthouserc.json` wajib disertai alasan di PR dan
  perubahan yang sama di `tests/lighthouse-tahap6.test.ts` (test itu
  mengunci angka-angkanya agar tidak longgar diam-diam).
- Setiap optimasi yang menurunkan angka terukur: turunkan juga
  anggarannya (ratchet) supaya kemajuannya terkunci.
- Sebulan sekali cek data lapangan CrUX/PageSpeed Insights untuk 5
  halaman yang sama; data pengunjung asli adalah penentu akhir, lab
  hanya penjaga regresi.
