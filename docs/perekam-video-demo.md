# Perekam Video Demo (Opsi A, skrip lokal)

Merekam satu tema demo utuh menjadi MP4 portrait 780×1388: cover
terkunci ditahan, Buka Undangan ditekan otomatis, scroll perlahan
sampai footer. Floating WhatsApp dan pill demo tidak tampil di video;
tombol musik tema tetap tampil dan musik demo ikut terdengar mulai
saat undangan dibuka.

## Sekali pasang di komputer perekam

```bash
npm i -D playwright
npx playwright install chromium
# ffmpeg harus ada di PATH
```

Playwright sengaja bukan dependensi produksi; skrip hanya jalan di
komputer yang merekam.

## Rekam

```bash
node scripts/record-demo.mjs v1 sogan-keraton lengkung-krem monogram-sakinah
node scripts/record-demo.mjs --duration 60 --out ~/video-demo v1
node scripts/record-demo.mjs --no-music v1
```

Hasil: `video-demo/demo-<tema>.mp4`. Skrip membuka demo live
`https://ulemika.id/demo/<tema>` sehingga media hasil edit tab Media
Demo yang sudah terbit ikut terekam, tanpa env produksi di lokal.
`--base` mengganti alamat dasar bila perlu.

## Mode Rekam resmi (token admin)

Tanpa token, skrip menyembunyikan pill/WA lewat CSS di halaman
rekaman lokal saja. Cara resmi memakai token bertanda tangan:

1. Atur env `DEMO_RECORD_SECRET` (nilai acak panjang, jangan di chat)
   di Vercel Production, lalu redeploy.
2. Admin utama meminta token:
   `POST /api/admin/landing/demo-record-token` dengan body
   `{"theme":"v1"}`. Token berumur 15 menit, satu tema.
3. Jalankan skrip dengan token itu:

```bash
ULEMIKA_RECORD_TOKEN=<token> node scripts/record-demo.mjs v1
```

URL mode rekam `noindex`; token salah/kedaluwarsa menampilkan demo
publik biasa (pill + floating WhatsApp tetap tampil).

## Catatan

- Durasi bawaan 45 detik termasuk tahan cover/hero/footer.
- Scroll berkecepatan merata (ramp singkat di awal/akhir). Skrip
  mematikan `scroll-behavior: smooth` global di halaman rekaman:
  tanpa itu penetapan posisi per frame memulai animasi baru terus,
  halaman tertahan merayap lalu melompat cepat ke footer.
- Musik bisa kena hak cipta di TikTok/Instagram; pakai `--no-music`
  untuk versi bisu lalu pasang audio tren di platform.
- Video bisa basi bila media demo diganti; rekam ulang tema itu.
