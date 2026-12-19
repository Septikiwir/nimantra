# Tahap 7 Batch 2 — Tier Template, Watermark, Branding Vendor, Storage

Batch ini bertumpuk di atas Batch 1 (PR #73, `feat/tahap7-wa-notifikasi`).
Urutan merge: Batch 1 dulu, lalu Batch 2. Jangan merge sebelum persetujuan
user dan SQL manual siap.

## Keputusan default yang diterapkan

### Tier template (24 template)

| Tier | Template |
|---|---|
| Standard (8) | V1 Sage Romantis, V2 Zamrud Klasik, V3 Krem Minimalis, Monogram Sakinah, Priangan Teduh, Ilustrasi Berdua, Pastel Seoul, Terakota Rustic |
| Premium (11) | Editorial Gading, Sogan Keraton, Songket Minang, Kamboja Bali, Ulos Danau, Pucuk Melayu, Mihrab Zamrud, Hong Emas, Surat Sepia, Kapel Putih, Angin Samudra |
| Signature (5) | V4 Emerald Premium, Taman Sage, Noir Sinematik, Beludru Burgundy, Taman Kaca |

Akses: trial + Paket Sederhana = Standard; Paket Favorit + vendor
Starter/Bronze = Standard+Premium; Paket Premium + vendor Silver/Gold =
semua; super admin/internal/legacy = semua. Vendor `manual` (kredit
pemberian admin) setara Bronze untuk tier, watermark, branding, storage.

Penegakan berlapis: form (opsi terkunci + alasan upgrade), katalog (pill
tier + paket minimum), API buat/ganti template, trigger database
`invitations_template_tier_guard`, dan route tamu (mengganti segmen URL
template ke tier terkunci diarahkan ke template tersimpan).

**Grandfather:** undangan lama yang sudah memakai template di atas haknya
tetap tampil lewat URL template tersimpannya dan tetap bisa diedit
kontennya. Hanya ganti ke template terkunci *lain* yang ditolak.

### Watermark

- Trial: tanda trial yang sudah ada (tidak ditambah kredit kedua).
- Paket Sederhana dan vendor Starter/Bronze/manual: kredit kecil
  “Dibuat dengan Nimantra” di shell tamu (pil kiri bawah, safe-area,
  tidak menutupi nama/cover/tombol).
- Paket Favorit/Premium dan vendor Silver/Gold: tanpa watermark.
- Komponen/CSS V1–V4 tidak diubah; watermark/branding hidup di wrapper
  route tamu. Preview katalog/admin tidak menambah watermark palsu.

### Branding vendor

- Profil per akun vendor di dashboard: nama brand, logo (upload,
  dikompresi WebP, dihitung storage), warna aksen (wajib kontras
  ≥ 4,5:1 di latar putih), tautan opsional (https domain publik saja).
- Pilihan per undangan di form buat/edit: memakai branding atau tidak.
- Starter/Bronze/manual: logo + nama tampil berdampingan dengan kredit
  Nimantra. Silver/Gold: white-label penuh menggantikan kredit.
- Personal dan trial tidak white-label.
- **Snapshot:** branding dibekukan di `content.brandingSnapshot` saat
  undangan dibuat/dipilih, ditulis server (browser tidak bisa memalsukan
  snapshot). Mengubah profil tidak mengubah undangan klien lama;
  menyalakan ulang toggle di form edit membekukan snapshot profil terbaru.

### Storage per akun

Kuota default: trial 100 MB, Sederhana 250 MB, Favorit 750 MB, Premium
2 GB; vendor Starter 2 GB, Bronze 5 GB, Silver 10 GB, Gold 20 GB
(manual 5 GB); super admin/internal tanpa batas praktis.

- Metadata tiap file di `storage_objects` (akun, undangan, path, byte
  aktual setelah konversi, mime, status).
- Alur atomik: reservasi byte aktual (kunci baris akun) → upload →
  commit. Gagal upload/commit melepas reservasi; upload bersamaan tidak
  menembus kuota; retry idempoten tidak menghitung dua kali.
- Hapus media (tombol hapus foto galeri di form) menghapus file dari
  bucket dulu, baru kuota dibebaskan. Menghapus undangan (soft delete)
  tidak menghapus file; media tetap dihitung sampai dihapus.
- URL eksternal tidak dihitung. Content yang merujuk file storage
  Nimantra milik akun lain / tanpa metadata ditolak (anti bypass/IDOR);
  path media lama yang sudah ada di content tetap boleh saat edit.
- Media lama tanpa metadata: tidak memblokir. Admin utama menjalankan
  **Rekonsiliasi Storage Legacy** di `/admin/users` untuk mencatatnya
  sebagai `legacy_unmetered` (tidak dihitung kuota) beserta laporannya.
- Dashboard menampilkan terpakai/sisa; error upload penuh menyebut angka
  terpakai, sisa, dan ukuran file setelah kompresi.
- Admin utama melihat usage di daftar/detail Pengguna dan bisa override
  kuota per akun dengan alasan wajib + audit log.

## SQL manual (wajib sebelum/saat merge)

Jalankan utuh di Supabase SQL Editor project nimantra, setelah SQL
tahap sebelumnya termasuk `stage7_whatsapp_notifications.sql`:

```text
supabase/stage7_template_branding_storage.sql
```

Idempoten, RLS tanpa policy publik, RPC service-role only. Verifikasi di
akhir file: `profil_branding`, `objek_storage`, `objek_legacy_unmetered`,
`override_storage`, `rls_branding`, `rls_storage`. Saat pertama jalan
diharapkan profil/objek 0 dan kedua RLS `true`. Setelah itu jalankan
Rekonsiliasi Storage Legacy sekali dari `/admin/users`.

## Perilaku sebelum SQL dijalankan

- Undangan lama dan halaman tamu tidak berubah; tier tetap ditegakkan
  aplikasi saat buat/ganti template dan di route tamu.
- Upload member dan simpan branding menjawab 503 jujur berisi petunjuk
  SQL. Upload admin utama lama tetap jalan (tidak terukur) agar
  operasional tidak berhenti.
- Dashboard storage/branding menampilkan status belum diaktifkan.

## Risiko / catatan

- Demo katalog yang slug-nya memakai entitlement berbayar rendah tetapi
  URL demo menunjuk template Signature akan diarahkan ke template
  tersimpan demo itu. Pastikan undangan demo berstatus internal/legacy
  atau template tersimpannya sesuai demo.
- File yang dihapus dari galeri hilang permanen walau perubahan form
  kemudian dibatalkan (ada konfirmasi sebelum hapus).
- Reservasi kedaluwarsa setelah 15 menit; commit sesudahnya memeriksa
  ulang kuota secara atomik.
