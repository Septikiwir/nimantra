# Klaim WhatsApp Trial & Notifikasi In-App (Tahap 7 Batch 1)

Status: kode di branch `feat/tahap7-wa-notifikasi`. Belum live sampai
SQL + env di bawah selesai dan PR di-merge atas persetujuan user.

## Keputusan yang ditegakkan

- Verifikasi hanya untuk klaim trial. Checkout paket/plan berbayar
  tidak wajib klaim nomor.
- Satu nomor WhatsApp = satu trial, selamanya, lintas akun pribadi
  dan vendor.
- Tanpa biaya: tidak ada OTP, tidak ada provider, tidak ada gateway
  unofficial. Ini **klaim unik nomor**, bukan bukti kepemilikan —
  UI mengatakannya apa adanya ("kami tidak mengirim kode OTP").
  Kelemahan yang diterima: orang bisa mengklaim nomor orang lain
  lebih dulu; pemilik asli dibantu pelepasan klaim admin utama.
  Bukti kepemilikan (verifikasi terbalik via Meta Cloud API resmi)
  adalah tahap lanjutan bila data penyalahgunaan membuktikannya.
- Trial tetap: 1 undangan, aktif 7 hari, galeri 10 foto, tanpa
  video/musik/nama tamu opening, RSVP & ucapan mati, tanda trial.
- Pendaftaran Google tetap tertutup flag `NEXT_PUBLIC_SIGNUP_ENABLED`.

## Cara kerja klaim

1. Onboarding mencatat nomor kontak (normalisasi ketat seluler
   Indonesia: `08…`, `628…`, `+628…`). Belum ada klaim, dan konflik
   nomor tidak diperiksa di sini agar onboarding bukan alat enumerasi.
2. Saat undangan trial dibuat, RPC `create_trial_invitation`
   menjalankan satu transaksi: kunci akun → periksa trial tersedia
   dan batas isi → klaim hash nomor → buat undangan trial 7 hari →
   tandai trial aktif → audit (tanpa nomor/hash). Slug bentrok atau
   konflik nomor membatalkan semuanya: trial tidak terbakar.
3. Yang disimpan di `trial_whatsapp_claims` hanya HMAC-SHA256 nomor
   dengan pepper server. Nomor mentah tidak masuk log/audit/UI admin
   (admin melihat tersamar 4 digit terakhir; hash tidak pernah
   dikirim ke browser).
4. Retry akun yang sama dengan slug yang sama mengembalikan undangan
   asal. Akun lain dengan nomor sama menerima penolakan generik
   tanpa pemilik/jenis akun/waktu klaim.
5. Ganti nomor kontak selalu boleh (termasuk nomor bersama/berbayar)
   lewat panel dashboard. Itu tidak memberi trial baru dan tidak
   mengklaim nomor kedua. Bila trial akun sudah terpakai sebelum
   fitur ini (trial lama) dan nomor bebas, klaim dicatat saat nomor
   disimpan; konflik tidak menghalangi akses lama.
6. Admin utama melepas klaim di `/admin/users` → Detail → Lepas
   Klaim Nomor, alasan wajib + audit. Melepas klaim **tidak**
   mengembalikan jatah trial akun itu; pemberian ulang trial adalah
   aksi Tahap 6 terpisah. Setelah dilepas, nomor boleh diklaim akun
   lain (kasus nomor daur ulang/salah ketik/pindah tangan).

Rate limit persisten di database (`api_rate_limits` +
`consume_rate_limit`): ganti nomor 5/jam per akun dan 15/jam per IP
hash, buat trial 20/jam per akun dan 60/jam per IP, onboarding
10/jam per akun dan 30/jam per IP. Lewat batas = 429 + Retry-After.

## Notifikasi in-app

Tersimpan di `account_notifications`, tampil di lonceng dashboard
(desktop + mobile) dengan status dibaca. **Tidak ada email/WhatsApp
yang dikirim** — belum ada provider, dan tidak ada outbox yang
berpura-pura terkirim.

Aturan (dedupe key stabil, generator idempoten):

| Kejadian | Ambang |
|---|---|
| Trial hampir berakhir | sisa ≤ 48 jam, belum upgrade |
| Trial kedaluwarsa | lewat, maks 14 hari pertama, belum upgrade |
| Kredit vendor rendah | saldo 1–2 (pernah punya lot) |
| Kredit vendor habis | saldo 0 (pernah punya lot) |
| Lot kredit kedaluwarsa | sisa > 0 dan ≤ 30 hari |
| Undangan berbayar | sisa ≤ 30 hari, lalu ≤ 7 hari |
| Order pending lama | menunggu > 24 jam dan belum kedaluwarsa |

Generator jalan oportunistik saat lonceng dimuat (maks 1×/15 menit
per akun) dan berkala lewat `GET/POST /api/cron/notifications`
dengan `Authorization: Bearer <CRON_SECRET>` (jadwal Vercel Cron
harian 01.00 UTC / 08.00 WIB di `vercel.json`, maks 500 akun per
jalan; sisanya tertangani jalan berikutnya/oportunistik).

## Langkah manual user (sebelum/saat merge)

1. Jalankan `supabase/stage7_whatsapp_notifications.sql` utuh di
   Supabase SQL Editor project nimantra. Aman dijalankan ulang.
   Hasil verifikasi akhir: hitungan klaim/notifikasi/bucket (awal 0)
   dan `rowsecurity = true` untuk tiga tabel baru.
2. Di Vercel (Production) atur env server-only:
   - `WHATSAPP_CLAIM_PEPPER`: acak ≥ 32 karakter, dibuat sekali.
     **Jangan diganti** setelah ada klaim — hash lama tidak cocok
     lagi. Simpan cadangannya di password manager, bukan di chat/repo.
   - `CRON_SECRET`: acak ≥ 16 karakter (disarankan 32+).
   Lalu redeploy (merge ke main memicu deployment Production).
3. Uji dengan akun uji: onboarding trial → buat undangan trial →
   dashboard menampilkan nomor tersamar "sudah diklaim"; akun uji
   kedua dengan nomor sama ditolak generik; checkout berbayar tanpa
   klaim tetap jalan; lonceng tampil; di `/admin/users` detail akun
   uji menunjukkan klaim aktif dan pelepasan beralasan tercatat audit.

Sebelum SQL/env selesai, perilaku kode jujur: pembuatan trial 503,
lonceng tidak tampil, ganti nomor kontak tetap tersimpan, jalur
berbayar dan undangan lama tidak berubah.

## Risiko & catatan

- Pepper hilang/berubah = klaim lama tidak dikenali (nomor bisa
  diklaim ulang). Rotasi butuh migrasi dual-hash manual, bukan ganti
  env begitu saja.
- Klaim tanpa bukti kepemilikan bisa mengunci pemilik asli bila
  nomornya diklaim orang lain; jalur pelepasan admin adalah
  mitigasinya. Pantau keluhan sebelum menaikkan ke verifikasi
  terbalik resmi.
- Endpoint ganti nomor memberi peringatan dini konflik (generik) dan
  karena itu di-rate-limit paling ketat; onboarding sengaja tidak
  memeriksa konflik.
- Funnel admin Tahap 6 masih menampilkan tautan `wa.me` nomor penuh
  untuk tindak lanjut trial; daftar/detail akun kini tersamar.
  Menyelaraskan funnel adalah keputusan terpisah.
