-- Batch 6 fondasi sebelum Xendit live (audit B-04 + C-10)
-- Aman dijalankan ulang di Supabase SQL Editor project nimantra.
-- Isi: baseline tabel inti (hanya membuat bila belum ada — di
-- produksi tabelnya sudah ada, jadi bagian ini no-op), indeks
-- analitik, dan RPC agregasi analitik di SQL agar route analitik
-- tidak lagi menarik maks 2.000 baris RSVP/ucapan ke memori.

-- ============================================================
-- 1. Baseline tabel inti invitations/rsvp/wishes
--    Rekonstruksi dari kode + SQL repo (bukan dump produksi).
--    Di environment baru: jalankan file ini DULU, lalu file SQL
--    lain sesuai urutan di supabase/README.md.
--    RLS aktif tanpa policy anon/authenticated: akses hanya lewat
--    server service-role (keadaan setelah Batch 2).
-- ============================================================

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  template_version text not null default 'v1',
  content jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rsvp (
  id uuid primary key default gen_random_uuid(),
  invitation_slug text not null,
  name text not null,
  attendance text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  invitation_slug text not null,
  name text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.invitations enable row level security;
alter table public.rsvp enable row level security;
alter table public.wishes enable row level security;

-- Slug unik: lewati diam-diam bila data lama masih punya slug ganda
-- (perbaiki datanya dulu, lalu jalankan ulang file ini).
do $$
begin
  create unique index if not exists invitations_slug_unique_idx
    on public.invitations (slug);
exception when others then
  raise notice 'invitations_slug_unique_idx dilewati: %', sqlerrm;
end $$;

-- ============================================================
-- 2. Indeks jalur analitik & tamu
-- ============================================================

create index if not exists rsvp_slug_attendance_idx
  on public.rsvp (invitation_slug, attendance);
create index if not exists rsvp_slug_created_idx
  on public.rsvp (invitation_slug, created_at desc);
create index if not exists wishes_slug_created_idx
  on public.wishes (invitation_slug, created_at desc);

-- invitations.owner_id ditambah accounts_foundation.sql; indeksnya
-- hanya dibuat bila kolomnya sudah ada (environment baru yang belum
-- menjalankan file itu tidak boleh gagal di sini).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'invitations'
      and column_name = 'owner_id'
  ) then
    create index if not exists invitations_owner_idx
      on public.invitations (owner_id) where deleted_at is null;
  end if;
exception when others then
  raise notice 'invitations_owner_idx dilewati: %', sqlerrm;
end $$;

-- ============================================================
-- 3. RPC agregasi analitik (service-role saja)
--    p_owner_id null = semua undangan (admin utama/operator);
--    selain itu hanya undangan pemilik itu (member/vendor/staf
--    workspace — isolasi ditegakkan pemanggil + filter di sini).
--    Mengembalikan satu baris per slug dengan hitungan GROUP BY,
--    tanpa batas 2.000 baris dan tanpa menarik nama/pesan tamu.
-- ============================================================

do $guard$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'invitations'
      and column_name in ('owner_id', 'deleted_at')
    group by table_name having count(*) = 2
  ) then
    execute $rpc$
create or replace function public.analytics_guest_counts(p_owner_id uuid default null)
returns table (
  slug text,
  hadir bigint,
  tidak_hadir bigint,
  wishes bigint
)
language sql
stable
security definer
set search_path = public
as $body$
  with scoped as (
    select i.slug
    from public.invitations i
    where i.deleted_at is null
      and (p_owner_id is null or i.owner_id = p_owner_id)
  ),
  rsvp_counts as (
    select
      r.invitation_slug as slug,
      count(*) filter (where r.attendance = 'Hadir') as hadir,
      count(*) filter (where r.attendance = 'Tidak Hadir') as tidak_hadir
    from public.rsvp r
    join scoped s on s.slug = r.invitation_slug
    group by r.invitation_slug
  ),
  wish_counts as (
    select w.invitation_slug as slug, count(*) as wishes
    from public.wishes w
    join scoped s on s.slug = w.invitation_slug
    group by w.invitation_slug
  )
  select
    s.slug,
    coalesce(rc.hadir, 0),
    coalesce(rc.tidak_hadir, 0),
    coalesce(wc.wishes, 0)
  from scoped s
  left join rsvp_counts rc on rc.slug = s.slug
  left join wish_counts wc on wc.slug = s.slug;
$body$;

revoke all on function public.analytics_guest_counts(uuid)
  from public, anon, authenticated;
grant execute on function public.analytics_guest_counts(uuid)
  to service_role;

    $rpc$;
  else
    raise notice 'analytics_guest_counts dilewati: jalankan accounts_foundation.sql dulu, lalu ulangi file ini';
  end if;
end $guard$;

-- ============================================================
-- Verifikasi: tempel tabel hasilnya kembali ke chat.
-- ============================================================
select
  (select relrowsecurity from pg_class where oid = 'public.invitations'::regclass) as rls_invitations,
  (select relrowsecurity from pg_class where oid = 'public.rsvp'::regclass) as rls_rsvp,
  (select relrowsecurity from pg_class where oid = 'public.wishes'::regclass) as rls_wishes,
  exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'rsvp_slug_attendance_idx'
  ) as indeks_rsvp,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'analytics_guest_counts'
  ) as rpc_analitik,
  case when exists (
      select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'analytics_guest_counts'
    )
    then not has_function_privilege('anon', 'public.analytics_guest_counts(uuid)', 'execute')
    else null end as anon_tidak_bisa_rpc;
