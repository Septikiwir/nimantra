-- Hasil akhir lead: jadi vendor / referal / won / lost.
-- Jalankan sekali di Supabase SQL Editor. Aman dijalankan ulang.
-- Status lama: selesai -> won, arsip -> lost.

alter table public.lead_submissions
  drop constraint if exists lead_submissions_status_check;

update public.lead_submissions set status = 'won' where status = 'selesai';
update public.lead_submissions set status = 'lost' where status = 'arsip';

alter table public.lead_submissions
  add constraint lead_submissions_status_check
  check (status in ('baru', 'dihubungi', 'vendor', 'referal', 'won', 'lost'));

-- Verifikasi: definisi harus memuat vendor, referal, won, lost.
select conname, pg_get_constraintdef(oid) as definisi
from pg_constraint
where conname = 'lead_submissions_status_check';
