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

## Gerbang flip MEDIA_BACKEND=r2

1. PR dual-write merge dengan CI hijau, flag masih `supabase`.
2. Upload uji baru muncul di kedua backend (cek objek di R2).
3. Skrip copy `--apply` selesai 0 gagal, sampel assets cocok.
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
