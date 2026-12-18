-- Nimantra fondasi role, kepemilikan undangan, dan masa aktif.
-- Jalankan di Supabase SQL Editor (project nimantra). Aman dijalankan ulang.
--
-- URUTAN:
-- 1. Jalankan seluruh file ini.
-- 2. Lihat hasil query terakhir: daftar user Supabase Auth (id + email).
-- 3. Jalankan blok BACKFILL di bagian bawah file ini setelah mengganti
--    UUID contoh dengan UUID akun utama yang benar.
--
-- Selama backfill belum dilakukan, kode aplikasi berada dalam mode
-- transisi legacy: akun lama yang sudah bisa login tetap berfungsi.
-- Begitu satu super_admin tercatat, akun login tanpa baris accounts
-- ditolak dari admin. Pendaftaran publik/Google BELUM dibuka tahap ini.

create table if not exists public.accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  account_kind text check (account_kind in ('personal', 'vendor')),
  role text not null default 'member'
    check (role in ('super_admin', 'member')),
  status text not null default 'pending_onboarding'
    check (status in ('pending_onboarding', 'pending_payment', 'active', 'suspended')),
  whatsapp text,
  business_name text,
  service_city text,
  auth_provider text not null default 'email'
    check (auth_provider in ('google', 'email')),
  trial_state text not null default 'available'
    check (trial_state in ('available', 'active', 'expired', 'upgraded', 'revoked')),
  trial_started_at timestamptz,
  trial_invitation_id uuid,
  quota_override integer check (quota_override is null or quota_override >= 0),
  current_plan_code text
    check (current_plan_code is null or current_plan_code in ('bronze', 'silver', 'gold')),
  plan_expires_at timestamptz,
  suspended_at timestamptz,
  suspend_reason text,
  notes text,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.invitations
  add column if not exists owner_id uuid references public.accounts(user_id),
  add column if not exists entitlement_type text not null default 'legacy',
  add column if not exists package_code text,
  add column if not exists expires_at timestamptz,
  add column if not exists guest_submissions_enabled boolean not null default true,
  add column if not exists quota_period text,
  add column if not exists published_at timestamptz,
  add column if not exists deleted_at timestamptz;

-- Constraint entitlement/package dipasang terpisah agar aman diulang.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'invitations_entitlement_type_check'
  ) then
    alter table public.invitations
      add constraint invitations_entitlement_type_check
      check (entitlement_type in ('trial', 'personal_package', 'vendor_plan', 'internal', 'legacy'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'invitations_package_code_check'
  ) then
    alter table public.invitations
      add constraint invitations_package_code_check
      check (
        package_code is null
        or package_code in ('trial', 'sederhana', 'favorit', 'premium', 'bronze', 'silver', 'gold', 'internal')
      );
  end if;
end $$;

alter table public.accounts enable row level security;

-- Sengaja TANPA policy anon/authenticated pada accounts:
-- email, WhatsApp, role, dan plan akun tidak boleh dibaca dengan anon key
-- maupun token member. Akses hanya lewat route server service-role
-- setelah token dan hak diperiksa.

create index if not exists accounts_role_status_idx
  on public.accounts (role, status);
create index if not exists invitations_owner_created_idx
  on public.invitations (owner_id, created_at desc);
create index if not exists invitations_expires_idx
  on public.invitations (expires_at)
  where expires_at is not null;
create index if not exists invitations_deleted_idx
  on public.invitations (deleted_at)
  where deleted_at is not null;

-- Daftar akun login yang ada sekarang. Pakai id akun utama untuk backfill.
select id, email, created_at
from auth.users
order by created_at;

-- ============================================================
-- BACKFILL (jalankan terpisah setelah mengganti UUID contoh)
-- ============================================================
-- Ganti 00000000-0000-0000-0000-000000000000 dengan UUID akun utama
-- dari hasil query di atas. Jangan menebak dari email.
--
-- insert into public.accounts (user_id, email, role, status, auth_provider)
-- select id, coalesce(email, ''), 'super_admin', 'active', 'email'
-- from auth.users
-- where id = '00000000-0000-0000-0000-000000000000'
-- on conflict (user_id) do update
--   set role = 'super_admin',
--       status = 'active',
--       email = excluded.email,
--       updated_at = now();
--
-- update public.invitations
-- set owner_id = '00000000-0000-0000-0000-000000000000',
--     entitlement_type = case
--       when entitlement_type = 'legacy' then 'internal'
--       else entitlement_type
--     end
-- where owner_id is null;
--
-- Verifikasi setelah backfill:
-- select user_id, email, role, status from public.accounts;
-- select count(*) as undangan_tanpa_pemilik
-- from public.invitations where owner_id is null and deleted_at is null;
