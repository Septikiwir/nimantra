# Tahap 7 Batch 3 — Multi-Staf Vendor, Operator, Impersonasi

Batch ini bertumpuk di atas Batch 2 (PR #74,
`feat/tahap7-template-branding-storage`). Urutan merge: Batch 1,
Batch 2, lalu Batch 3. Jangan merge sebelum persetujuan user dan
SQL manual siap.

## Operator internal

Peran baru `operator` di samping `super_admin`/`member`, dipromosikan
hanya oleh admin utama dari `/admin/users` dengan alasan wajib +
audit; operator tidak bisa promosi diri (route + RPC memeriksa aktor
super_admin aktif). Pengaman admin utama terakhir tetap berlaku.

Operator BOLEH: dashboard operasional, lihat semua undangan/tamu/
analitik, lihat kiriman masuk (WhatsApp tersamar, baca-saja), dan
membantu EDIT undangan yang sudah ada termasuk upload ke slug yang
sudah ada (izin eksplisit batch ini; tercatat audit aktor).

Operator TIDAK BOLEH (ditolak server, bukan hanya menu): CMS Konten
Website, daftar/ekspor pengguna, ubah role/plan/kredit/paket,
konfirmasi/refund order, suspend akun, release klaim WhatsApp,
impersonasi, buat/hapus undangan, moderasi tamu, tulis share,
ubah/hapus/undang leads, rekonsiliasi storage, melihat secret.

## Multi-staf vendor

Workspace = akun vendor pemilik. Kredit, storage, tier template,
dan branding selalu milik owner; audit mencatat `actor_user_id` +
`owner_account_id` + `workspace_role`.

| Peran | Hak |
|---|---|
| Viewer | Baca undangan, tamu, share, analitik, branding, storage, daftar tim (email tersamar) |
| Editor | Viewer + buat/edit undangan (kredit owner), upload, moderasi RSVP/ucapan, tulis share |
| Admin staf | Editor + kelola staf non-owner, branding, lihat kredit & order (tanpa tautan bayar) |
| Owner | Semua, termasuk checkout, hapus undangan, kelola tim |

Admin staf tidak bisa checkout/konfirmasi pembayaran, mengubah
owner, menghapus workspace, transfer ownership, mengubah slug,
menghapus undangan, atau mengubah/mencabut dirinya sendiri.

Seat termasuk owner: Starter 2, Bronze 5, Silver 10, Gold 20,
manual 5, vendor tanpa plan 2. Akun pribadi tidak multi-staf.
Seat ditegakkan atomik di RPC dengan kunci baris owner (undangan
invited yang belum kedaluwarsa ikut menghitung seat).

Undang staf dari panel Tim Workspace di dashboard: akun baru
menerima email Supabase Auth (set-password), akun yang sudah ada
menerima notifikasi in-app. Undangan kedaluwarsa 7 hari, diklaim
otomatis saat login (Google/email) hanya bila email sesi sama
persis dengan email undangan. Token undangan hanya disimpan hash
dan bukan bearer credential. Revoke berlaku segera pada request
berikutnya karena membership diperiksa server setiap request.

Switcher workspace tampil bila user owner/staf beberapa vendor.
Pilihan di browser hanya petunjuk: header workspace divalidasi ke
membership aktif setiap request, dan route per-undangan menentukan
workspace dari `owner_id` undangan itu sendiri (anti-IDOR antar
vendor). Trial dan paket pribadi hanya dibuat pemilik akun; staf
hanya membuat undangan vendor berplan memakai kredit owner lewat
RPC `create_vendor_invitation_as_actor` (ledger mencatat aktor).

Notifikasi tetap milik akun aktor; undangan/pencabutan tim membuat
notifikasi untuk staf terkait.

## Impersonasi baca-saja

Hanya admin utama, dari detail pengguna ("Lihat sebagai Pengguna"),
alasan wajib, target member pribadi/vendor. Grant DB maks 15 menit,
satu grant aktif per admin utama, token acak hanya hash yang
disimpan, token mentah hanya dikembalikan sekali dan disimpan
browser di sessionStorage lalu dikirim lewat header (tidak pernah
di URL/log).

Selama impersonasi: banner kuning jelas + hitung mundur + tombol
Akhiri di semua halaman admin. Semua mutasi API ditolak server
(POST/PUT/PATCH/DELETE, termasuk mark-read notifikasi, upload,
share kirim, pembayaran, perubahan akun, kiriman tamu/leads),
kecuali mengakhiri impersonasi itu sendiri. API khusus admin utama
(termasuk ekspor CSV dan memulai impersonasi berantai) ditolak
selama header impersonasi terpasang. Token tidak memberi role
super_admin dan tidak berguna tanpa sesi admin utama asal yang
sama. Baca dashboard/undangan/tamu/analitik/order/kredit target
boleh, dengan email/WhatsApp target tersamar dan order tanpa
tautan bayar/referensi. Audit mencatat start/end dan akses
sensitif (tamu, order, dashboard/kredit).

## SQL manual

Jalankan utuh di Supabase SQL Editor project nimantra, setelah SQL
tahap sebelumnya termasuk `stage7_template_branding_storage.sql`:

```text
supabase/stage7_staff_operator_impersonation.sql
```

Idempoten, RLS tanpa policy publik, RPC service-role saja.
Verifikasi di akhir file: `anggota_tim`, `staf_aktif`,
`grant_impersonasi`, `impersonasi_aktif`, `peran_operator`,
`rls_tim`, `rls_impersonasi`. Saat pertama jalan diharapkan
hitungan 0 dan kedua RLS `true`.

## Perilaku sebelum SQL dijalankan

- Akun lama dan workspace sendiri tetap jalan seperti sebelumnya.
- Panel tim menampilkan status belum diaktifkan; undang/ubah/cabut
  staf, buat undangan sebagai staf, dan impersonasi menjawab 503
  jujur berisi petunjuk SQL.
- Peran operator belum bisa diberikan sebelum SQL (constraint lama
  menolak), sehingga tidak ada operator setengah aktif.

## Risiko / catatan

- Admin staf boleh mengundang admin staf lain (delegasi owner);
  batasi dengan mencabut admin yang tidak dipercaya. Checkout dan
  hapus undangan tetap owner.
- Staf yang diundang saat plan turun di bawah jumlah seat: undangan
  yang sudah terbit tetap bisa diklaim (seat sudah direservasi),
  undangan baru ditolak sampai seat bebas.
- Impersonasi tidak menotifikasi target; jejaknya ada di audit log
  admin utama. Token hilang saat tab ditutup; grant kedaluwarsa
  sendiri maks 15 menit.
- Google signup tetap tertutup; klaim tim bekerja untuk login
  Google/email yang sudah ada begitu signup dibuka.
