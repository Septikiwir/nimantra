-- Nimantra landing CMS storage.
-- Run once in the Supabase SQL Editor (project nimantra), then edit the
-- content from /admin/landing. Safe to re-run.

create table if not exists public.landing_content (
  id text primary key,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.landing_content enable row level security;

-- The public landing page reads the content with the anon key.
-- Writes only happen through the authenticated admin API (service role),
-- so there are deliberately no anon/authenticated write policies.
drop policy if exists "landing_content anon read" on public.landing_content;
create policy "landing_content anon read"
  on public.landing_content
  for select
  to anon, authenticated
  using (id = 'main');
