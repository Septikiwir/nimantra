-- Nimantra Tahap 7 Batch 3: operator internal, multi-staf vendor,
-- impersonasi baca-saja teraudit.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH SQL tahap
-- sebelumnya termasuk stage7_template_branding_storage.sql.
-- Aman dijalankan ulang (idempoten).
--
-- Model:
-- - accounts.role bertambah 'operator' (staf Nimantra terbatas).
--   Promosi/demosi hanya super_admin aktif, alasan + audit, pengaman
--   admin utama terakhir tetap berlaku.
-- - vendor_team_members: staf workspace vendor. Owner implisit dari
--   accounts (tidak disimpan sebagai membership agar tidak bisa
--   dipalsukan), peran tersimpan admin/editor/viewer. Seat termasuk
--   owner: Starter 2, Bronze 5, Silver 10, Gold 20, manual 5,
--   vendor tanpa plan 2. Personal tidak multi-staf.
-- - impersonation_grants: grant baca-saja maks 15 menit, hanya hash
--   token yang disimpan, terikat aktor super_admin asal.
-- - Semua tabel RLS tanpa policy publik; RPC service-role saja.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Peran operator pada accounts
-- ---------------------------------------------------------------------
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.accounts'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%role%'
      and pg_get_constraintdef(oid) like '%super_admin%'
      and pg_get_constraintdef(oid) not like '%operator%'
  loop
    execute format('alter table public.accounts drop constraint %I', c.conname);
  end loop;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.accounts'::regclass
      and conname = 'accounts_role_check'
  ) then
    alter table public.accounts
      add constraint accounts_role_check
      check (role in ('super_admin', 'operator', 'member'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Membership staf vendor
-- ---------------------------------------------------------------------
create table if not exists public.vendor_team_members (
  id uuid primary key default gen_random_uuid(),
  owner_account_id uuid not null references public.accounts(user_id) on delete restrict,
  member_user_id uuid references public.accounts(user_id) on delete set null,
  invited_email text not null
    check (invited_email = lower(btrim(invited_email)) and char_length(invited_email) between 5 and 254),
  role text not null check (role in ('admin', 'editor', 'viewer')),
  status text not null default 'invited'
    check (status in ('invited', 'active', 'revoked')),
  invite_token_hash text check (invite_token_hash is null or char_length(invite_token_hash) = 64),
  expires_at timestamptz,
  invited_by uuid references public.accounts(user_id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references public.accounts(user_id) on delete set null,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (member_user_id is null or member_user_id <> owner_account_id),
  check (status <> 'active' or member_user_id is not null),
  check (status <> 'revoked' or revoked_at is not null)
);

create unique index if not exists vendor_team_members_owner_email_live_key
  on public.vendor_team_members (owner_account_id, invited_email)
  where status in ('invited', 'active');
create unique index if not exists vendor_team_members_owner_member_live_key
  on public.vendor_team_members (owner_account_id, member_user_id)
  where status in ('invited', 'active') and member_user_id is not null;
create unique index if not exists vendor_team_members_idempotency_key
  on public.vendor_team_members (owner_account_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists vendor_team_members_member_status_idx
  on public.vendor_team_members (member_user_id, status);
create index if not exists vendor_team_members_owner_status_idx
  on public.vendor_team_members (owner_account_id, status);

-- ---------------------------------------------------------------------
-- 3. Grant impersonasi baca-saja
-- ---------------------------------------------------------------------
create table if not exists public.impersonation_grants (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.accounts(user_id) on delete restrict,
  target_account_id uuid not null references public.accounts(user_id) on delete restrict,
  token_hash text not null unique check (char_length(token_hash) = 64),
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  expires_at timestamptz not null,
  ended_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (actor_id <> target_account_id),
  check (expires_at <= created_at + interval '15 minutes')
);

create index if not exists impersonation_grants_actor_active_idx
  on public.impersonation_grants (actor_id, expires_at desc)
  where ended_at is null and revoked_at is null;
create index if not exists impersonation_grants_target_idx
  on public.impersonation_grants (target_account_id, created_at desc);

-- ---------------------------------------------------------------------
-- 4. Jenis notifikasi tim
-- ---------------------------------------------------------------------
do $$
declare
  c record;
begin
  if to_regclass('public.account_notifications') is not null then
    for c in
      select conname from pg_constraint
      where conrelid = 'public.account_notifications'::regclass
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%kind%'
        and pg_get_constraintdef(oid) like '%trial_expiring_48h%'
        and pg_get_constraintdef(oid) not like '%team_invited%'
    loop
      execute format(
        'alter table public.account_notifications drop constraint %I', c.conname
      );
    end loop;
    if not exists (
      select 1 from pg_constraint
      where conrelid = 'public.account_notifications'::regclass
        and conname = 'account_notifications_kind_check'
    ) then
      alter table public.account_notifications
        add constraint account_notifications_kind_check
        check (kind in (
          'trial_expiring_48h', 'trial_expired', 'credit_low', 'credit_empty',
          'credit_lot_expiring_30d', 'invitation_expiring_30d',
          'invitation_expiring_7d', 'order_pending_old',
          'team_invited', 'team_revoked'
        ));
    end if;
  end if;
end $$;

-- RLS tertutup: tidak ada policy anon/authenticated pada tabel baru.
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('vendor_team_members', 'impersonation_grants')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

alter table public.vendor_team_members enable row level security;
alter table public.impersonation_grants enable row level security;
revoke all on public.vendor_team_members, public.impersonation_grants
  from public, anon, authenticated;
grant all on public.vendor_team_members, public.impersonation_grants
  to service_role;

-- ---------------------------------------------------------------------
-- 5. Helper seat + otorisasi pengelola tim
-- ---------------------------------------------------------------------
create or replace function public.nimantra_team_seat_limit(
  p_account_kind text,
  p_plan_code text
) returns integer
language sql
immutable
set search_path = public
as $$
  select case
    when p_account_kind is distinct from 'vendor' then 0
    when p_plan_code = 'starter' then 2
    when p_plan_code = 'bronze' then 5
    when p_plan_code = 'silver' then 10
    when p_plan_code = 'gold' then 20
    when p_plan_code = 'manual' then 5
    else 2
  end;
$$;

create or replace function public.nimantra_team_seats_used(
  p_owner_account_id uuid
) returns integer
language sql
stable
set search_path = public
as $$
  select 1 + count(*)::integer
  from public.vendor_team_members
  where owner_account_id = p_owner_account_id
    and (
      status = 'active'
      or (status = 'invited' and (expires_at is null or expires_at > now()))
    );
$$;

-- Kembalikan peran pengelola ('owner'/'admin') atau raise.
-- Baris owner dikunci pemanggil untuk serialisasi seat.
create or replace function public.nimantra_assert_team_manager(
  p_actor_id uuid,
  p_owner_account_id uuid
) returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if p_actor_id = p_owner_account_id then
    return 'owner';
  end if;
  select role into v_role
  from public.vendor_team_members
  where owner_account_id = p_owner_account_id
    and member_user_id = p_actor_id
    and status = 'active';
  if v_role = 'admin' then
    return 'admin';
  end if;
  raise exception 'FORBIDDEN: hanya pemilik atau admin staf yang mengelola tim';
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Undang staf (seat atomik: kunci baris owner)
-- ---------------------------------------------------------------------
create or replace function public.invite_team_member(
  p_actor_id uuid,
  p_owner_account_id uuid,
  p_email text,
  p_role text,
  p_token_hash text,
  p_expires_at timestamptz,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner public.accounts%rowtype;
  v_target public.accounts%rowtype;
  v_member public.vendor_team_members%rowtype;
  v_actor_role text;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_limit integer;
begin
  if p_role not in ('admin', 'editor', 'viewer') then
    raise exception 'INVALID_ROLE: peran staf tidak valid';
  end if;
  if v_email = '' or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_EMAIL: email staf tidak valid';
  end if;
  if p_expires_at is null or p_expires_at <= now()
     or p_expires_at > now() + interval '14 days' then
    raise exception 'INVALID_EXPIRY: undangan tim maks 14 hari';
  end if;

  select * into v_owner from public.accounts
  where user_id = p_owner_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: workspace tidak ditemukan';
  end if;
  if v_owner.role <> 'member' or v_owner.account_kind is distinct from 'vendor' then
    raise exception 'NOT_VENDOR: multi-staf hanya untuk akun vendor';
  end if;
  if v_owner.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: workspace sedang dinonaktifkan';
  end if;
  v_actor_role := public.nimantra_assert_team_manager(p_actor_id, p_owner_account_id);

  if v_email = lower(btrim(v_owner.email)) then
    raise exception 'TEAM_OWNER: pemilik sudah menjadi owner workspace';
  end if;

  -- Replay idempoten mengembalikan membership yang sama.
  if p_idempotency_key is not null then
    select * into v_member from public.vendor_team_members
    where owner_account_id = p_owner_account_id
      and idempotency_key = p_idempotency_key;
    if found then
      return to_jsonb(v_member) || jsonb_build_object('idempotent_replay', true);
    end if;
  end if;

  select * into v_target from public.accounts
  where lower(btrim(email)) = v_email
  limit 1;
  if found then
    if v_target.role <> 'member' then
      raise exception 'FORBIDDEN: staf internal tidak bisa menjadi staf vendor';
    end if;
    if v_target.status = 'suspended' then
      raise exception 'ACCOUNT_SUSPENDED: akun tujuan dinonaktifkan';
    end if;
    if v_target.user_id = p_owner_account_id then
      raise exception 'TEAM_OWNER: pemilik sudah menjadi owner workspace';
    end if;
  end if;

  select * into v_member from public.vendor_team_members
  where owner_account_id = p_owner_account_id
    and invited_email = v_email
    and status in ('invited', 'active')
  for update;
  if found then
    if v_member.status = 'active'
       or (v_member.expires_at is not null and v_member.expires_at > now()) then
      raise exception 'TEAM_DUPLICATE: email ini sudah menjadi staf atau sedang diundang';
    end if;
    -- Undangan kedaluwarsa dihidupkan kembali pada baris yang sama
    -- (seat dihitung ulang di bawah karena sebelumnya tidak terpakai).
    v_limit := public.nimantra_team_seat_limit(v_owner.account_kind, v_owner.current_plan_code);
    if public.nimantra_team_seats_used(p_owner_account_id) >= v_limit then
      raise exception 'SEAT_LIMIT: seat tim penuh (% dari % termasuk pemilik)',
        public.nimantra_team_seats_used(p_owner_account_id), v_limit;
    end if;
    update public.vendor_team_members
    set role = p_role,
        status = 'invited',
        member_user_id = v_target.user_id,
        invite_token_hash = p_token_hash,
        expires_at = p_expires_at,
        invited_by = p_actor_id,
        accepted_at = null,
        revoked_at = null,
        revoked_by = null,
        idempotency_key = p_idempotency_key,
        updated_at = now()
    where id = v_member.id
    returning * into v_member;
  else
    v_limit := public.nimantra_team_seat_limit(v_owner.account_kind, v_owner.current_plan_code);
    if public.nimantra_team_seats_used(p_owner_account_id) >= v_limit then
      raise exception 'SEAT_LIMIT: seat tim penuh (% dari % termasuk pemilik)',
        public.nimantra_team_seats_used(p_owner_account_id), v_limit;
    end if;
    insert into public.vendor_team_members (
      owner_account_id, member_user_id, invited_email, role, status,
      invite_token_hash, expires_at, invited_by, idempotency_key
    ) values (
      p_owner_account_id, v_target.user_id, v_email, p_role, 'invited',
      p_token_hash, p_expires_at, p_actor_id, p_idempotency_key
    )
    returning * into v_member;
  end if;

  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (
    p_actor_id, p_owner_account_id, 'team_member_invited',
    jsonb_build_object(
      'member_id', v_member.id, 'email', v_email, 'role', p_role,
      'actor_user_id', p_actor_id, 'owner_account_id', p_owner_account_id,
      'workspace_role', v_actor_role, 'expires_at', p_expires_at
    )
  );
  return to_jsonb(v_member);
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Ubah peran / cabut staf (berlaku segera)
-- ---------------------------------------------------------------------
create or replace function public.set_team_member_role(
  p_actor_id uuid,
  p_owner_account_id uuid,
  p_member_id uuid,
  p_role text,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member public.vendor_team_members%rowtype;
  v_actor_role text;
  v_before text;
begin
  if p_role not in ('admin', 'editor', 'viewer') then
    raise exception 'INVALID_ROLE: peran staf tidak valid';
  end if;
  perform 1 from public.accounts where user_id = p_owner_account_id for update;
  v_actor_role := public.nimantra_assert_team_manager(p_actor_id, p_owner_account_id);
  select * into v_member from public.vendor_team_members
  where id = p_member_id and owner_account_id = p_owner_account_id
  for update;
  if not found or v_member.status = 'revoked' then
    raise exception 'TEAM_NOT_FOUND: staf tidak ditemukan';
  end if;
  if v_actor_role = 'admin' and v_member.member_user_id = p_actor_id then
    raise exception 'FORBIDDEN: admin staf tidak mengubah perannya sendiri';
  end if;
  v_before := v_member.role;
  update public.vendor_team_members
  set role = p_role, updated_at = now()
  where id = p_member_id
  returning * into v_member;
  insert into public.account_audit_log (actor_id, account_id, action, before, after, reason)
  values (
    p_actor_id, p_owner_account_id, 'team_member_role_changed',
    jsonb_build_object('role', v_before),
    jsonb_build_object(
      'member_id', v_member.id, 'email', v_member.invited_email, 'role', p_role,
      'actor_user_id', p_actor_id, 'owner_account_id', p_owner_account_id,
      'workspace_role', v_actor_role
    ),
    nullif(btrim(coalesce(p_reason, '')), '')
  );
  return to_jsonb(v_member);
end;
$$;

create or replace function public.revoke_team_member(
  p_actor_id uuid,
  p_owner_account_id uuid,
  p_member_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member public.vendor_team_members%rowtype;
  v_actor_role text;
begin
  perform 1 from public.accounts where user_id = p_owner_account_id for update;
  v_actor_role := public.nimantra_assert_team_manager(p_actor_id, p_owner_account_id);
  select * into v_member from public.vendor_team_members
  where id = p_member_id and owner_account_id = p_owner_account_id
  for update;
  if not found then
    raise exception 'TEAM_NOT_FOUND: staf tidak ditemukan';
  end if;
  if v_member.status = 'revoked' then
    return to_jsonb(v_member) || jsonb_build_object('idempotent_replay', true);
  end if;
  if v_actor_role = 'admin' and v_member.member_user_id = p_actor_id then
    raise exception 'FORBIDDEN: admin staf tidak mencabut aksesnya sendiri';
  end if;
  update public.vendor_team_members
  set status = 'revoked', revoked_at = now(), revoked_by = p_actor_id,
      invite_token_hash = null, updated_at = now()
  where id = p_member_id
  returning * into v_member;
  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (
    p_actor_id, p_owner_account_id, 'team_member_revoked',
    jsonb_build_object(
      'member_id', v_member.id, 'email', v_member.invited_email,
      'role', v_member.role, 'actor_user_id', p_actor_id,
      'owner_account_id', p_owner_account_id, 'workspace_role', v_actor_role
    ),
    nullif(btrim(coalesce(p_reason, '')), '')
  );
  return to_jsonb(v_member);
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Klaim undangan saat login (email sesi harus sama persis)
-- ---------------------------------------------------------------------
create or replace function public.claim_team_invites(
  p_member_user_id uuid,
  p_email text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_member public.vendor_team_members%rowtype;
  v_claimed integer := 0;
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  select * into v_account from public.accounts
  where user_id = p_member_user_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if v_account.role <> 'member' or v_account.status = 'suspended' then
    return jsonb_build_object('claimed', 0);
  end if;
  if v_email = '' or lower(btrim(v_account.email)) <> v_email then
    raise exception 'FORBIDDEN: email sesi tidak cocok dengan akun';
  end if;

  for v_member in
    select * from public.vendor_team_members
    where invited_email = v_email
      and status = 'invited'
      and (expires_at is null or expires_at > now())
      and owner_account_id <> p_member_user_id
    order by created_at asc
    for update
  loop
    -- Seat sudah direservasi saat undangan dibuat; klaim tidak
    -- menambah seat sehingga downgrade plan tidak menelantarkan
    -- undangan yang sudah terbit.
    update public.vendor_team_members
    set status = 'active', member_user_id = p_member_user_id,
        accepted_at = now(), invite_token_hash = null, updated_at = now()
    where id = v_member.id;
    insert into public.account_audit_log (actor_id, account_id, action, after)
    values (
      p_member_user_id, v_member.owner_account_id, 'team_member_claimed',
      jsonb_build_object(
        'member_id', v_member.id, 'role', v_member.role,
        'actor_user_id', p_member_user_id,
        'owner_account_id', v_member.owner_account_id,
        'workspace_role', v_member.role
      )
    );
    v_claimed := v_claimed + 1;
  end loop;

  if v_claimed > 0 and v_account.status = 'pending_onboarding' then
    update public.accounts
    set status = 'active',
        account_kind = coalesce(account_kind, 'personal'),
        updated_at = now()
    where user_id = p_member_user_id;
  end if;
  return jsonb_build_object('claimed', v_claimed);
end;
$$;

-- ---------------------------------------------------------------------
-- 9. Impersonasi: mulai/akhiri (audit, maks 15 menit, satu aktif)
-- ---------------------------------------------------------------------
create or replace function public.start_impersonation(
  p_actor_id uuid,
  p_target_account_id uuid,
  p_token_hash text,
  p_reason text,
  p_expires_at timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.accounts%rowtype;
  v_target public.accounts%rowtype;
  v_grant public.impersonation_grants%rowtype;
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan impersonasi wajib diisi';
  end if;
  if p_expires_at is null or p_expires_at <= now()
     or p_expires_at > now() + interval '15 minutes' then
    raise exception 'INVALID_EXPIRY: impersonasi maks 15 menit';
  end if;
  select * into v_actor from public.accounts where user_id = p_actor_id for update;
  if not found or v_actor.role <> 'super_admin' or v_actor.status <> 'active' then
    raise exception 'FORBIDDEN: impersonasi hanya admin utama aktif';
  end if;
  select * into v_target from public.accounts where user_id = p_target_account_id;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: target tidak ditemukan';
  end if;
  if v_target.role <> 'member' then
    raise exception 'FORBIDDEN: target impersonasi harus member';
  end if;
  if p_actor_id = p_target_account_id then
    raise exception 'FORBIDDEN: tidak bisa impersonasi diri sendiri';
  end if;
  -- Satu grant aktif per aktor: grant lama dicabut langsung.
  update public.impersonation_grants
  set revoked_at = now()
  where actor_id = p_actor_id and ended_at is null and revoked_at is null;
  insert into public.impersonation_grants (
    actor_id, target_account_id, token_hash, reason, expires_at
  ) values (
    p_actor_id, p_target_account_id, p_token_hash, btrim(p_reason), p_expires_at
  )
  returning * into v_grant;
  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (
    p_actor_id, p_target_account_id, 'impersonation_started',
    jsonb_build_object(
      'grant_id', v_grant.id, 'expires_at', v_grant.expires_at,
      'actor_user_id', p_actor_id, 'owner_account_id', p_target_account_id,
      'workspace_role', 'impersonation', 'read_only', true
    ),
    btrim(p_reason)
  );
  return to_jsonb(v_grant) - 'token_hash';
end;
$$;

create or replace function public.end_impersonation(
  p_actor_id uuid,
  p_grant_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grant public.impersonation_grants%rowtype;
begin
  select * into v_grant from public.impersonation_grants
  where id = p_grant_id for update;
  if not found then
    raise exception 'GRANT_NOT_FOUND: grant impersonasi tidak ditemukan';
  end if;
  if v_grant.actor_id <> p_actor_id then
    raise exception 'FORBIDDEN: grant milik admin utama lain';
  end if;
  if v_grant.ended_at is not null or v_grant.revoked_at is not null then
    return jsonb_build_object('ended', true, 'idempotent_replay', true);
  end if;
  update public.impersonation_grants
  set ended_at = now()
  where id = p_grant_id
  returning * into v_grant;
  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (
    p_actor_id, v_grant.target_account_id, 'impersonation_ended',
    jsonb_build_object(
      'grant_id', v_grant.id, 'actor_user_id', p_actor_id,
      'owner_account_id', v_grant.target_account_id,
      'workspace_role', 'impersonation'
    ),
    v_grant.reason
  );
  return jsonb_build_object('ended', true, 'grant_id', v_grant.id);
end;
$$;

-- ---------------------------------------------------------------------
-- 10. Buat undangan vendor oleh staf (kredit owner, aktor tercatat)
-- ---------------------------------------------------------------------
create or replace function public.create_vendor_invitation_as_actor(
  p_actor_id uuid,
  p_owner_account_id uuid,
  p_slug text,
  p_template_version text,
  p_content jsonb,
  p_is_active boolean,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_result jsonb;
  v_invitation_id uuid;
begin
  if p_actor_id = p_owner_account_id then
    v_role := 'owner';
  else
    select role into v_role
    from public.vendor_team_members
    where owner_account_id = p_owner_account_id
      and member_user_id = p_actor_id
      and status = 'active';
    if v_role is null or v_role not in ('admin', 'editor') then
      raise exception 'FORBIDDEN: hanya editor/admin staf yang membuat undangan workspace';
    end if;
  end if;
  -- Logika kredit FIFO/idempoten/tier yang sudah ada tidak diubah;
  -- wrapper hanya memeriksa membership lalu mencatat aktor asli.
  v_result := public.create_vendor_invitation(
    p_owner_account_id, p_slug, p_template_version, p_content,
    p_is_active, p_idempotency_key
  );
  if coalesce((v_result ->> 'idempotent_replay')::boolean, false) then
    return v_result;
  end if;
  v_invitation_id := (v_result ->> 'id')::uuid;
  update public.vendor_credit_ledger
  set actor_id = p_actor_id
  where invitation_id = v_invitation_id and source = 'create';
  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (
    p_actor_id, p_owner_account_id, 'invitation_created_by_actor',
    jsonb_build_object(
      'invitation_id', v_invitation_id, 'slug', p_slug,
      'actor_user_id', p_actor_id, 'owner_account_id', p_owner_account_id,
      'workspace_role', v_role
    )
  );
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------
-- 11. State akun: operator + aktor super_admin wajib (menggantikan
--     versi Tahap 6, signature sama)
-- ---------------------------------------------------------------------
create or replace function public.admin_set_account_state(
  p_account_id uuid,
  p_actor_id uuid,
  p_action text,
  p_value text,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_before jsonb;
  v_super_count integer;
  v_credit_balance integer;
  v_unused_entitlements integer;
  v_actor public.accounts%rowtype;
begin
  -- Batch 3: aktor wajib admin utama aktif di database juga, bukan
  -- hanya route. Operator tidak bisa promosi/demosi siapa pun,
  -- termasuk dirinya sendiri.
  select * into v_actor from public.accounts where user_id = p_actor_id;
  if not found or v_actor.role <> 'super_admin' or v_actor.status <> 'active' then
    raise exception 'FORBIDDEN: hanya admin utama aktif yang mengubah state akun';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan wajib diisi untuk perubahan akun';
  end if;
  -- Kunci advisory agar dua transaksi bersamaan tidak sama-sama lolos
  -- hitungan admin utama terakhir (lockout 0 super admin aktif).
  if p_action in ('suspend', 'set_role') then
    perform pg_advisory_xact_lock(726001);
  end if;
  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  v_before := jsonb_build_object('role', v_account.role, 'status', v_account.status,
                                 'account_kind', v_account.account_kind);

  if p_action = 'suspend' then
    if p_account_id = p_actor_id then
      raise exception 'SELF_ACTION: tidak bisa menonaktifkan akun sendiri';
    end if;
    if v_account.role = 'super_admin' then
      select count(*) into v_super_count from public.accounts
      where role = 'super_admin' and status <> 'suspended';
      if v_super_count <= 1 then
        raise exception 'LAST_SUPER_ADMIN: admin utama terakhir tidak bisa dinonaktifkan';
      end if;
    end if;
    update public.accounts
    set status = 'suspended', suspended_at = now(),
        suspend_reason = btrim(p_reason), updated_at = now()
    where user_id = p_account_id
    returning * into v_account;
  elsif p_action = 'activate' then
    update public.accounts
    set status = 'active', suspended_at = null, suspend_reason = null,
        updated_at = now()
    where user_id = p_account_id
    returning * into v_account;
  elsif p_action = 'set_role' then
    if p_value not in ('super_admin', 'operator', 'member') then
      raise exception 'INVALID_ROLE: role tidak valid';
    end if;
    if p_account_id = p_actor_id and p_value <> 'super_admin' then
      raise exception 'SELF_ACTION: tidak bisa menurunkan role sendiri';
    end if;
    if v_account.role = 'super_admin' and p_value <> 'super_admin' then
      select count(*) into v_super_count from public.accounts
      where role = 'super_admin' and status <> 'suspended';
      if v_super_count <= 1 then
        raise exception 'LAST_SUPER_ADMIN: admin utama terakhir tidak bisa diturunkan';
      end if;
    end if;
    update public.accounts
    set role = p_value,
        status = case when p_value in ('super_admin', 'operator') then 'active' else status end,
        suspended_at = case when p_value in ('super_admin', 'operator') then null else suspended_at end,
        suspend_reason = case when p_value in ('super_admin', 'operator') then null else suspend_reason end,
        updated_at = now()
    where user_id = p_account_id
    returning * into v_account;
  elsif p_action = 'set_kind' then
    if v_account.role <> 'member' then
      raise exception 'INVALID_KIND: jenis akun hanya untuk member';
    end if;
    if p_value not in ('personal', 'vendor') then
      raise exception 'INVALID_KIND: jenis akun tidak valid';
    end if;
    -- Ubah jenis tidak boleh memutus hak yang sedang hidup: kredit vendor
    -- yang masih bisa dipakai, atau hak paket pribadi yang belum dipakai.
    if v_account.account_kind = 'vendor' and p_value = 'personal' then
      select coalesce(sum(credits_remaining), 0) into v_credit_balance
      from public.vendor_credit_lots
      where account_id = p_account_id
        and credits_remaining > 0 and expires_at > now();
      if v_credit_balance > 0 then
        raise exception 'KIND_CHANGE_BLOCKED: akun masih punya % kredit vendor aktif', v_credit_balance;
      end if;
    end if;
    if v_account.account_kind = 'personal' and p_value = 'vendor' then
      select count(*) into v_unused_entitlements
      from public.orders
      where account_id = p_account_id
        and product_type = 'personal_package'
        and payment_status = 'paid'
        and invitation_id is null and consumed_at is null;
      if v_unused_entitlements > 0 then
        raise exception 'KIND_CHANGE_BLOCKED: akun masih punya % hak paket pribadi belum terpakai', v_unused_entitlements;
      end if;
    end if;
    if exists (
      select 1 from public.orders
      where account_id = p_account_id and payment_status = 'pending'
        and ((v_account.account_kind = 'vendor' and product_type = 'vendor_credit')
          or (v_account.account_kind = 'personal' and product_type = 'personal_package'))
    ) then
      raise exception 'KIND_CHANGE_BLOCKED: masih ada order menunggu pembayaran untuk jenis akun lama';
    end if;
    update public.accounts
    set account_kind = p_value,
        current_plan_code = case
          when p_value = 'personal'
               and current_plan_code in ('starter','bronze','silver','gold','manual')
            then null
          when p_value = 'vendor'
               and current_plan_code in ('sederhana','favorit','premium')
            then null
          else current_plan_code end,
        plan_expires_at = case
          when (p_value = 'personal'
               and current_plan_code in ('starter','bronze','silver','gold','manual'))
            or (p_value = 'vendor'
               and current_plan_code in ('sederhana','favorit','premium'))
            then null
          else plan_expires_at end,
        updated_at = now()
    where user_id = p_account_id
    returning * into v_account;
  elsif p_action = 'set_status' then
    if p_value not in ('pending_onboarding', 'pending_payment', 'active') then
      raise exception 'INVALID_STATUS: status tidak valid (suspend lewat aksi suspend)';
    end if;
    if p_account_id = p_actor_id then
      raise exception 'SELF_ACTION: tidak bisa mengubah status akun sendiri';
    end if;
    if v_account.role = 'operator' and p_value <> 'active' then
      raise exception 'INVALID_STATUS: operator hanya aktif atau suspended';
    end if;
    update public.accounts
    set status = p_value, suspended_at = null, suspend_reason = null,
        updated_at = now()
    where user_id = p_account_id
    returning * into v_account;
  else
    raise exception 'INVALID_ACTION: aksi tidak dikenal';
  end if;

  insert into public.account_audit_log (actor_id, account_id, action, before, after, reason)
  values (p_actor_id, p_account_id, 'account_' || p_action, v_before,
          jsonb_build_object('role', v_account.role, 'status', v_account.status,
                             'account_kind', v_account.account_kind),
          btrim(p_reason));

  return to_jsonb(v_account);
end;
$$;
-- ---------------------------------------------------------------------
-- 12. Hak eksekusi: service-role saja
-- ---------------------------------------------------------------------
revoke all on function public.nimantra_team_seat_limit(text, text),
  public.nimantra_team_seats_used(uuid),
  public.nimantra_assert_team_manager(uuid, uuid),
  public.invite_team_member(uuid, uuid, text, text, text, timestamptz, text),
  public.set_team_member_role(uuid, uuid, uuid, text, text),
  public.revoke_team_member(uuid, uuid, uuid, text),
  public.claim_team_invites(uuid, text),
  public.start_impersonation(uuid, uuid, text, text, timestamptz),
  public.end_impersonation(uuid, uuid),
  public.create_vendor_invitation_as_actor(uuid, uuid, text, text, jsonb, boolean, text),
  public.admin_set_account_state(uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.nimantra_team_seat_limit(text, text),
  public.nimantra_team_seats_used(uuid),
  public.nimantra_assert_team_manager(uuid, uuid),
  public.invite_team_member(uuid, uuid, text, text, text, timestamptz, text),
  public.set_team_member_role(uuid, uuid, uuid, text, text),
  public.revoke_team_member(uuid, uuid, uuid, text),
  public.claim_team_invites(uuid, text),
  public.start_impersonation(uuid, uuid, text, text, timestamptz),
  public.end_impersonation(uuid, uuid),
  public.create_vendor_invitation_as_actor(uuid, uuid, text, text, jsonb, boolean, text),
  public.admin_set_account_state(uuid, uuid, text, text, text)
  to service_role;

-- Verifikasi: saat pertama jalan anggota_tim/grant_impersonasi 0,
-- kedua RLS true, peran_operator 0.
select
  (select count(*) from public.vendor_team_members) as anggota_tim,
  (select count(*) from public.vendor_team_members where status = 'active') as staf_aktif,
  (select count(*) from public.impersonation_grants) as grant_impersonasi,
  (select count(*) from public.impersonation_grants
    where ended_at is null and revoked_at is null and expires_at > now()) as impersonasi_aktif,
  (select count(*) from public.accounts where role = 'operator') as peran_operator,
  (select relrowsecurity from pg_class
    where oid = 'public.vendor_team_members'::regclass) as rls_tim,
  (select relrowsecurity from pg_class
    where oid = 'public.impersonation_grants'::regclass) as rls_impersonasi;
