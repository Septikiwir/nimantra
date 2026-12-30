-- Audit total jenis lead: samakan constraint jenis/status dan cegah
-- newsletter ganda. Jalankan sekali di Supabase SQL Editor; aman diulang.
-- Duplikat newsletter lama dihapus, yang paling awal dipertahankan.

alter table public.lead_submissions
  drop constraint if exists lead_submissions_kind_check;
alter table public.lead_submissions
  add constraint lead_submissions_kind_check
  check (kind in ('order', 'partner', 'newsletter'));

alter table public.lead_submissions
  drop constraint if exists lead_submissions_status_check;
update public.lead_submissions set status = 'won' where status = 'selesai';
update public.lead_submissions set status = 'lost' where status = 'arsip';
alter table public.lead_submissions
  add constraint lead_submissions_status_check
  check (status in ('baru', 'dihubungi', 'vendor', 'referal', 'won', 'lost'));

delete from public.lead_submissions a
using public.lead_submissions b
where a.kind = 'newsletter' and b.kind = 'newsletter'
  and lower(a.payload->>'email') = lower(b.payload->>'email')
  and (a.created_at, a.id) > (b.created_at, b.id);

create unique index if not exists lead_submissions_newsletter_email_key
  on public.lead_submissions (lower(payload->>'email'))
  where kind = 'newsletter';

select kind, status, count(*) as jumlah
from public.lead_submissions
group by kind, status
order by kind, status;
