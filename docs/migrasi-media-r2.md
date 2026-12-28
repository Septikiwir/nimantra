# Migrasi media ke R2 (Tahap 3)

Bucket `ulemika-media` (Standard, APAC) disajikan lewat
`assets.ulemika.id`. Database dan Auth tetap Supabase pada tahap ini.

## Cara kerja kode

- Upload (`POST /api/upload`) dual-write: byte yang sama ke bucket
  Supabase `invitations` (jalur lama) dan salinan R2 dengan path yang
  sama persis. Kuota `reserve_storage`/`commit_storage` tidak berubah.
- `MEDIA_BACKEND=supabase` (default): URL yang dikembalikan dan
  disajikan tetap URL Supabase lama. Kegagalan salinan R2 hanya
  dicatat log, upload tetap sah.
- `MEDIA_BACKEND=r2`: URL upload baru menunjuk `assets.ulemika.id`,
  dan URL lama di konten undangan/CMS ditulis ulang saat disajikan
  (data tersimpan tidak diubah). Kegagalan salinan R2 menggagalkan
  upload agar tidak ada URL assets kosong.
- Hapus media menghapus dari kedua backend; kegagalan R2
  menggagalkan hapus dan kuota belum dibebaskan.
- `NEXT_PUBLIC_MEDIA_BACKEND` adalah cermin publik flag untuk demo
  katalog V4 di klien; set bersamaan dengan `MEDIA_BACKEND`.

## Salin media lama

Skrip tidak pernah menghapus sumber. Default dry-run:

```bash
node scripts/copy-media-to-r2.mjs                 # daftar + total saja
node scripts/copy-media-to-r2.mjs --apply         # salin + verifikasi
node scripts/copy-media-to-r2.mjs --apply --prefix raymond-lusi/
```

Env di shell lokal: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
`R2_BUCKET=ulemika-media`. Objek yang sudah ada di R2 dengan ukuran
sama dilewati, jadi skrip aman diulang. Setiap salinan diverifikasi
ukuran + checksum sha256, dan sampel diunduh ulang dari
`assets.ulemika.id` untuk dibandingkan hash-nya.

### Jalur endpoint admin sekali pakai (dipilih 2026-12-28)

Tanpa kredensial di shell lokal: login sebagai admin utama, buka
**Pengaturan → Salin Media Lama ke R2 (Sekali Pakai)**, klik
**Dry-run** untuk melihat jumlah/ukuran per folder, lalu **Salin ke
R2 sampai selesai**. Di belakangnya `POST /api/admin/storage/copy-to-r2`
hanya menerima super_admin terautentikasi server dan memakai env
Vercel yang sudah ada.

- Satu batch maks 25 file / 32 MiB dengan anggaran waktu 45 detik
  (fungsi `maxDuration = 60`); panel memanggil berulang dengan
  cursor `nextCursor` sampai `done`, menampilkan progres per batch.
- Idempoten dan bisa resume: objek R2 berukuran sama dilewati;
  menghentikan panel di tengah aman, jalankan lagi untuk melanjutkan.
  File yang gagal membuat cursor mundur ke sebelum kegagalan pertama
  dan panel berhenti menampilkan daftar gagal untuk dicoba ulang.
- Setiap salinan baru diverifikasi ukuran + metadata checksum
  sha256 lewat HEAD R2. Sumber Supabase tidak pernah dihapus.
- Log server satu baris per panggilan: aktor, dicoba/disalin/
  dilewati/gagal/sisa, tanpa kredensial.

**Replace fizah-hanif dulu (perintah user 2026-12-28):** dry-run
bucket menunjukkan fizah-hanif 61 file/265 MiB (folder lama Supabase
yang sengaja tidak disentuh saat set bersih repo 31 file/17,14 MiB
dipakai live/demo V1) dan raymond-lusi 36 file/23,5 MiB. Sebelum
salin R2, panel Pengaturan **Replace Folder Fizah-Hanif** di atas
panel salin menjalankan `POST /api/admin/storage/replace-fizah-hanif`
(super_admin, apply wajib confirm): dry-run membandingkan folder
lama vs manifest set bersih; apply mengunggah set bersih dari situs
sendiri ke Supabase+R2 per batch dengan verifikasi ukuran+sha256
terhadap manifest dan di kedua backend; file lama di luar manifest
hanya dihapus (R2 DELETE + Storage API `remove()`) setelah ke-31
file terverifikasi penuh. Idempoten/resume via cursor indeks.
Hasil akhir bucket: 67 file, sekitar 40,6 MiB, lalu dry-run salin
R2 diulang sebelum apply salin. Risiko: file lama di luar set bersih
hilang permanen dari kedua backend setelah verifikasi — itulah
tujuan replace; set bersih yang sama tetap ada di repo dan live.

**Rencana penghapusan:** setelah flip `MEDIA_BACKEND=r2` stabil
7 hari, hapus endpoint `app/api/admin/storage/copy-to-r2/` dan
`app/api/admin/storage/replace-fizah-hanif/`, panel
`app/admin/MediaCopyR2Panel.tsx` dan `app/admin/FizahReplacePanel.tsx`
beserta pemasangannya di Pengaturan, `lib/media-copy-r2.ts`,
`lib/server-media-copy-r2.ts`, `lib/fizah-replace.ts`,
`lib/server-fizah-replace.ts`, dan test-nya dalam satu PR pembersihan. Skrip lokal tetap disimpan sebagai alat audit ulang.

## Gerbang flip MEDIA_BACKEND=r2

1. PR dual-write merge dengan CI hijau, flag masih `supabase`.
2. Upload uji baru muncul di kedua backend (cek objek di R2).
3. Penyalinan media lama selesai 0 gagal (panel Pengaturan sampai
   "selesai, 0 gagal", atau skrip copy `--apply`), sampel assets cocok.
4. Buka beberapa `https://assets.ulemika.id/<path>` lama langsung:
   foto, video, musik, QRIS tampil.
5. Set di Vercel Production sekaligus: `MEDIA_BACKEND=r2` dan
   `NEXT_PUBLIC_MEDIA_BACKEND=r2`, satu redeploy.
6. Verifikasi live: undangan lama utuh, demo V4, katalog, upload
   baru ber-URL assets, hapus media uji hilang dari kedua backend.
7. Pantau 7 hari: error media dan egress Supabase berhenti naik.

Rollback kapan pun: kedua flag kembali `supabase`, satu redeploy.
Salinan R2 dibiarkan; bucket Supabase tidak dikosongkan sebelum
stabil 1–2 minggu dan ada keputusan eksplisit.
