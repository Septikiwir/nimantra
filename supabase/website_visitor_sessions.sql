-- Ulemika: jumlah pengunjung (sesi) di Inquiry Website.
-- Jalankan di Supabase SQL Editor SETELAH stage9_cms_revisions_and_inquiry.sql.
-- Aman dijalankan ulang (idempoten).
--
-- Yang berubah hanya daftar event_type yang diterima tabel agregat harian
-- website_inquiry_daily: ditambah 'page_view' untuk sesi pengunjung.
-- Tidak ada tabel/kolom baru dan tidak ada data pribadi yang disimpan:
-- yang tercatat hanya tanggal, halaman publik pertama, sumber UTM, dan
-- jumlahnya. Tanpa cookie, tanpa IP, tanpa identifier pengunjung.
-- Hitungan mulai sejak SQL ini dijalankan; kunjungan sebelumnya tidak
-- bisa diisi mundur.

alter table public.website_inquiry_daily
  drop constraint if exists website_inquiry_daily_event_type_check;

alter table public.website_inquiry_daily
  add constraint website_inquiry_daily_event_type_check
  check (event_type in ('page_view', 'demo_click', 'package_click', 'whatsapp_click'));

create or replace function public.record_website_inquiry(
  p_event_type text,
  p_source_path text,
  p_target_key text default '',
  p_utm_source text default '',
  p_event_date date default current_date
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := trim(coalesce(p_event_type, ''));
  v_source text := left(coalesce(nullif(trim(p_source_path), ''), '/'), 140);
  v_target text := left(trim(coalesce(p_target_key, '')), 120);
  v_utm text := left(trim(coalesce(p_utm_source, '')), 80);
begin
  if v_type not in ('page_view', 'demo_click', 'package_click', 'whatsapp_click') then
    raise exception 'invalid event_type';
  end if;

  insert into public.website_inquiry_daily (
    event_date, event_type, source_path, target_key, utm_source, hit_count, updated_at
  )
  values (
    coalesce(p_event_date, current_date), v_type, v_source, v_target, v_utm, 1, now()
  )
  on conflict (event_date, event_type, source_path, target_key, utm_source)
  do update set
    hit_count = website_inquiry_daily.hit_count + 1,
    updated_at = now();
end;
$$;

revoke all on function public.record_website_inquiry(text, text, text, text, date) from public;
revoke all on function public.record_website_inquiry(text, text, text, text, date) from anon, authenticated;
grant execute on function public.record_website_inquiry(text, text, text, text, date) to service_role;

-- Verifikasi: harus menampilkan constraint dengan 'page_view' di dalamnya.
select conname, pg_get_constraintdef(oid) as definisi
from pg_constraint
where conrelid = 'public.website_inquiry_daily'::regclass
  and conname = 'website_inquiry_daily_event_type_check';
