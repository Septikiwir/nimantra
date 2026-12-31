# Urutan SQL Supabase Nimantra

Audit B-04: sebelumnya tidak ada urutan resmi. File ini adalah
manifest-nya. Semua file idempoten (aman dijalankan ulang) kecuali
catatan khusus di bawah. Jalankan di Supabase SQL Editor project
nimantra, satu file sekali jalan, lalu tempel tabel verifikasinya
kembali ke chat bila diminta.

## Environment baru (staging / bangun ulang)

Jalankan berurutan:

1. `batch6_foundation.sql` — baseline tabel inti
   `invitations`/`rsvp`/`wishes` + RLS + indeks. (RPC analitik di
   file yang sama otomatis dilewati sampai langkah 4 selesai;
   jalankan ulang file ini di langkah terakhir.)
2. `landing_content.sql` — dokumen CMS Konten Website.
3. `lead_submissions.sql` — form order/kemitraan tersimpan.
4. `accounts_foundation.sql` — role, kepemilikan undangan.
   Setelah ini: backfill satu akun menjadi `super_admin` dan
   tetapkan `owner_id` undangan lama (lihat riwayat; tanpa ini
   login tanpa baris accounts ditolak — fail-closed).
5. `accounts_onboarding.sql`
6. `trial_enforcement.sql`
7. `vendor_credits.sql`
8. `personal_packages.sql`
9. `admin_main_stage6.sql`
10. `xendit_gateway.sql`
11. `stage7_whatsapp_notifications.sql`
12. `stage7_template_branding_storage.sql`
13. `stage7_staff_operator_impersonation.sql`
14. `stage7_promo_prorata.sql`
15. `isolation_hardening.sql`
16. `newsletter_lead.sql`
17. `lead_status_hasil.sql` — hasil vendor/referal/won/lost.
18. `lead_audit_total.sql` — constraint jenis/status + newsletter unik.
19. `batch2_privacy_security.sql` — hanya setelah kode Batch 2
    tayang (fetch V1–V4 sudah lewat server).
20. `batch3_manual_payment_expiry.sql`
21. `batch6_foundation.sql` (ulang) — kini RPC analitik dibuat.
22. `perf_optimization.sql` — indeks parsial undangan/storage serta RPC
    ringkasan storage, metrik akun, dan corong konversi admin.
23. `vendor_selamanya.sql` — kredit vendor & undangan klien aktif
    selamanya (keputusan 2027-01-01); jalankan SETELAH kode PR
    perbaikan 1 Jan live, karena kode lama belum membaca lot
    `expires_at` null.

Bucket storage `invitations` (publik) dibuat manual di dashboard
Supabase; policy list-nya periksa manual (daftar cek audit).

## Produksi saat ini

Status produksi per 2027-01-01: file sampai batch3 terkonfirmasi
2026-12-18/19; sesudahnya stage8/stage9, sesi pengunjung Inquiry,
lead audit total, dan tier 5 tema Sinematik terkonfirmasi dijalankan
pemilik pada 2026-12-30. `vendor_selamanya.sql` menunggu PR
perbaikan 1 Jan 2027 merge + Production live, lalu dijalankan pemilik
dan tabel verifikasinya (tiga angka 0) ditempel kembali ke chat.

Baseline di `batch6_foundation.sql` adalah rekonstruksi dari kode
+ SQL repo, **bukan dump struktur produksi**. Sebelum benar-benar
membangun environment baru dari nol, ambil dump struktur asli
(tanpa data) dari dashboard Supabase / `pg_dump --schema-only`
dan bandingkan; kolom lama di luar kode bisa saja ada di produksi.
