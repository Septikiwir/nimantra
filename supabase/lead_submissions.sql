-- Ulemika lead submissions (pesanan, kemitraan vendor, newsletter).
-- Run once in the Supabase SQL Editor (project nimantra). Safe to re-run.
-- Until this runs, the forms honestly report that storage is not active
-- yet instead of pretending the data was recorded.

create table if not exists public.lead_submissions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('order', 'partner', 'newsletter')),
  status text not null default 'baru'
    check (status in ('baru', 'dihubungi', 'vendor', 'referal', 'won', 'lost')),
  name text not null,
  whatsapp text not null,
  source text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists lead_submissions_created_at_idx
  on public.lead_submissions (created_at desc);
create index if not exists lead_submissions_kind_status_idx
  on public.lead_submissions (kind, status);

alter table public.lead_submissions enable row level security;

-- Deliberately NO anon/authenticated policies: public submissions only
-- enter through the validated server route (service role), and only the
-- authenticated admin API (service role) reads/updates/deletes them.
-- Names and WhatsApp numbers of prospective customers must never be
-- readable with the anon key.
