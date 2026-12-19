-- Nimantra Batch 2 privasi & keamanan (audit 2026-12-19, B-01).
--
-- PENTING: jalankan SETELAH PR Batch 2 ter-merge dan deployment
-- Production-nya tayang. Sebelum itu template V1-V4 versi lama
-- masih membaca wishes/rsvp langsung dengan anon key; mencabut
-- grant lebih dulu akan mengosongkan ucapan/statistik di V1-V4.
--
-- Setelah PR ini, semua template (V1-V4, template baru, fizah-hanif)
-- membaca ucapan + statistik RSVP lewat GET /api/wishes?slug=...
-- di server (service role, per slug, rate limit). Anon key publik
-- tidak lagi perlu akses tabel sama sekali, jadi unduh massal
-- nama tamu/kehadiran/pesan semua undangan ditutup total.
-- Aman dijalankan ulang.

alter table public.rsvp enable row level security;
alter table public.wishes enable row level security;

-- Cabut semua policy lama pada rsvp/wishes, apa pun namanya
-- (termasuk policy "guest read ... of open invitation" dari
-- isolation_hardening.sql versi sebelumnya).
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public' and tablename in ('rsvp', 'wishes')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

revoke all on public.rsvp from public, anon, authenticated;
revoke all on public.wishes from public, anon, authenticated;
grant all on public.rsvp to service_role;
grant all on public.wishes to service_role;

-- Verifikasi: RLS menyala, tidak ada policy tersisa, dan anon /
-- authenticated tidak punya privilege apa pun pada kedua tabel.
-- Hasil yang benar: rls_* true, policy_tersisa 0,
-- anon_bisa_baca_* false, authenticated_bisa_baca_* false.
select
  (select relrowsecurity from pg_class where oid = 'public.rsvp'::regclass) as rls_rsvp,
  (select relrowsecurity from pg_class where oid = 'public.wishes'::regclass) as rls_wishes,
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename in ('rsvp', 'wishes')) as policy_tersisa,
  has_table_privilege('anon', 'public.rsvp', 'select') as anon_bisa_baca_rsvp,
  has_table_privilege('anon', 'public.wishes', 'select') as anon_bisa_baca_wishes,
  has_table_privilege('authenticated', 'public.rsvp', 'select') as authenticated_bisa_baca_rsvp,
  has_table_privilege('authenticated', 'public.wishes', 'select') as authenticated_bisa_baca_wishes;
