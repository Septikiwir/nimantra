-- Ulemika Tahap 9: Draft & Riwayat Versi CMS (Fitur 5) + Analitik Inquiry Website Harian (Fitur 6).
-- Jalankan di Supabase SQL Editor SETELAH stage8_website_admin_role.sql dan landing_content.sql.
-- Aman dijalankan ulang (idempoten).

-- ---------------------------------------------------------------------
-- 1. Tabel Draft Konten CMS (hanya dibaca lewat Next.js draftMode() via service role)
-- ---------------------------------------------------------------------
create table if not exists public.landing_content_drafts (
  id text primary key default 'main',
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by_id uuid references public.accounts(user_id) on delete set null,
  updated_by_email text,
  updated_by_role text
);

alter table public.landing_content_drafts enable row level security;

-- Tidak ada policy anon/authenticated: draft privat hanya diakses oleh API admin & sesi pratinjau server.

-- ---------------------------------------------------------------------
-- 2. Tabel Riwayat Versi CMS (snapshot sebelum/sesudah terbit + aktor)
-- ---------------------------------------------------------------------
create table if not exists public.landing_content_revisions (
  id uuid primary key default gen_random_uuid(),
  landing_id text not null default 'main',
  actor_id uuid references public.accounts(user_id) on delete set null,
  actor_email text not null default '',
  actor_role text not null default '',
  action_type text not null default 'publish' check (action_type in ('publish', 'restore')),
  section_summary text not null default '',
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists landing_content_revisions_idx
  on public.landing_content_revisions (landing_id, created_at desc);

alter table public.landing_content_revisions enable row level security;

-- ---------------------------------------------------------------------
-- 3. Tabel Agregat Harian Analitik Inquiry Website (tanpa data PII tamu/pengunjung)
-- ---------------------------------------------------------------------
create table if not exists public.website_inquiry_daily (
  event_date date not null default current_date,
  event_type text not null check (event_type in ('page_view', 'demo_click', 'package_click', 'whatsapp_click')),
  source_path text not null,
  target_key text not null default '',
  utm_source text not null default '',
  hit_count integer not null default 1 check (hit_count >= 1),
  updated_at timestamptz not null default now(),
  primary key (event_date, event_type, source_path, target_key, utm_source)
);

create index if not exists website_inquiry_daily_date_idx
  on public.website_inquiry_daily (event_date desc, event_type);

alter table public.website_inquiry_daily enable row level security;

-- ---------------------------------------------------------------------
-- 4. RPC Atomik Increment Agregat Inquiry (service_role only)
-- ---------------------------------------------------------------------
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
