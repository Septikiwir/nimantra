# Gateway Pembayaran Xendit — Langkah Manual Admin Utama

Checkout paket pribadi dan kredit vendor bisa dibayar lewat Xendit.
Konfirmasi manual admin utama tetap tersedia sebagai cadangan di menu
Pengguna. **Jangan pernah menempelkan secret key / callback token di
chat, repo, atau screenshot.** Nilai asli hanya diisi di Vercel env dan
dashboard Xendit.

## 1. Jalankan SQL

Di Supabase SQL Editor project nimantra, jalankan
`supabase/xendit_gateway.sql` (aman diulang). Sebelum SQL ini jalan,
checkout Xendit menjawab 503 dan pembayaran manual tetap berjalan.

## 2. Buat akun Xendit dan uji sandbox dulu

1. Daftar di dashboard.xendit.co, selesaikan verifikasi bisnis yang
   diminta Xendit untuk mode live nanti.
2. Aktifkan **Test Mode** (sandbox) di dashboard.
3. Settings → Developers → API Keys: buat **secret key** dengan izin
   Money-in / invoice. Kuncinya berawalan `xnd_development_`.
4. Settings → Developers → Webhooks: salin **webhook verification
   token**, lalu set URL webhook invoice (invoice paid) ke:
   `https://nimantra.vercel.app/api/webhooks/xendit`
5. Di Vercel project nimantra → Settings → Environment Variables
   (Production), isi:
   - `XENDIT_SECRET_KEY` = secret key sandbox
   - `XENDIT_CALLBACK_TOKEN` = token webhook sandbox
   - `XENDIT_MODE` = `test`
   - `NEXT_PUBLIC_SITE_URL` = `https://nimantra.vercel.app`
6. Redeploy Production, lalu uji dengan akun member uji: beli paket
   pribadi atau kredit vendor → diarahkan ke halaman pembayaran Xendit
   sandbox → bayar dengan metode simulasi → kembali ke dashboard dan
   order menjadi Lunas otomatis (webhook), kredit/paket aktif tanpa
   konfirmasi manual.
7. Uji juga: biarkan invoice kedaluwarsa (order menjadi Kedaluwarsa),
   dan batalkan pembayaran (order tetap menunggu, bisa Bayar Xendit
   lagi atau order manual).

## 3. Pindah ke live

1. Matikan Test Mode di dashboard Xendit.
2. Buat secret key live (awalan `xnd_production_`) dan salin token
   webhook live; set URL webhook live ke alamat yang sama.
3. Ganti env Vercel: `XENDIT_SECRET_KEY`, `XENDIT_CALLBACK_TOKEN`,
   `XENDIT_MODE=live`, lalu redeploy.
4. Lakukan satu transaksi live nominal terkecil yang bisa dibeli untuk
   memastikan webhook live mengaktifkan order, lalu refund dari
   dashboard Xendit bila perlu dan periksa order menjadi
   "Dikembalikan (refund)".

## Perilaku yang sudah ditegakkan kode

- Satu order = satu invoice (`external_id` = `nimantra-<order_id>`);
  klik ganda/retry tidak menggandakan order, invoice, atau aktivasi.
- Webhook diverifikasi tokennya (constant-time); token salah ditolak.
- Nominal terbayar harus persis sama dengan nominal order server;
  selisih nominal dicatat di audit dan tidak diaktifkan.
- Aktivasi memakai RPC konfirmasi yang sama dengan konfirmasi manual.
- Pembayaran terlambat setelah order kedaluwarsa/dibatalkan tetap
  mengaktifkan karena uang sudah diterima, tercatat di audit.
- Invoice kedaluwarsa → order Kedaluwarsa. Gagal bayar → order tetap
  menunggu, bisa mencoba lagi.
- Refund penuh → order refunded, sisa kredit ditarik, undangan yang
  teraktivasi order itu dinonaktifkan. Refund sebagian hanya dicatat
  untuk keputusan admin utama.
- Bila webhook terlewat, tombol Bayar Xendit pada order pending
  merekonsiliasi status invoice langsung dari API Xendit.
