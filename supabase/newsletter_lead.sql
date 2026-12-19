-- Newsletter footer landing: izinkan kind 'newsletter' pada
-- lead_submissions (email tersimpan di payload.email, name/whatsapp
-- kosong). Jalankan sekali di Supabase SQL Editor; aman diulang.
-- Sebelum SQL ini jalan, form newsletter menjawab jujur bahwa
-- penyimpanan belum aktif (tidak mengklaim email tercatat).

alter table public.lead_submissions
  drop constraint if exists lead_submissions_kind_check;

alter table public.lead_submissions
  add constraint lead_submissions_kind_check
  check (kind in ('order', 'partner', 'newsletter'));

select
  count(*) filter (where kind = 'newsletter') as newsletter,
  count(*) as total_kiriman
from public.lead_submissions;
