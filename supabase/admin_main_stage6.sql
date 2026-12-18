-- Nimantra Tahap 6: admin utama lengkap dan corong konversi.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH
-- accounts_foundation.sql + backfill, accounts_onboarding.sql,
-- trial_enforcement.sql, vendor_credits.sql, dan personal_packages.sql.
-- Aman dijalankan ulang, tidak menghapus data.
--
-- Isi:
-- 1. Kolom undangan akun dari leads + penanda konversi lead.
-- 2. Kunci idempotensi pada audit log: retry aksi sensitif admin utama
--    tidak menggandakan perubahan hak.
-- 3. RPC transaksional service-role saja: perpanjang trial, trial ulang,
--    alih kepemilikan undangan, aktif/nonaktif/perpanjang undangan,
--    beri paket pribadi manual, dan pengaman state akun yang diperketat
--    (alasan wajib, ubah jenis tidak memutus kredit/hak yang hidup,
--    admin utama terakhir dan akun sendiri tetap terlindungi).
-- Semua perubahan hak tercatat di account_audit_log: siapa (actor_id),
-- kapan (created_at), dan alasannya (reason).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Kolom tambahan
-- ---------------------------------------------------------------------
alter table public.accounts
  add column if not exists signup_intent text,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists source_lead_id uuid
    references public.lead_submissions(id) on delete set null,
  add column if not exists invited_by uuid
    references public.accounts(user_id) on delete set null,
  add column if not exists invited_at timestamptz,
  add column if not exists trial_grant_count integer not null default 0;

alter table public.lead_submissions
  add column if not exists invite_claim_email text,
  add column if not exists invite_claimed_at timestamptz,
  add column if not exists converted_account_id uuid
    references public.accounts(user_id) on delete set null,
  add column if not exists converted_at timestamptz,
  add column if not exists converted_by uuid
    references public.accounts(user_id) on delete set null;

alter table public.account_audit_log
  add column if not exists idempotency_key text;

create unique index if not exists account_audit_log_idempotency_key
  on public.account_audit_log (idempotency_key)
  where idempotency_key is not null;
create unique index if not exists accounts_source_lead_key
  on public.accounts (source_lead_id)
  where source_lead_id is not null;
create unique index if not exists lead_submissions_converted_account_key
  on public.lead_submissions (converted_account_id)
  where converted_account_id is not null;

create index if not exists accounts_created_idx
  on public.accounts (created_at desc);
create index if not exists accounts_kind_status_created_idx
  on public.accounts (account_kind, status, created_at desc);
create index if not exists accounts_trial_state_idx
  on public.accounts (trial_state, created_at desc);
create index if not exists invitations_entitlement_expires_idx
  on public.invitations (entitlement_type, expires_at)
  where deleted_at is null;
create index if not exists orders_paid_created_idx
  on public.orders (payment_status, created_at desc);

-- Order pemberian manual admin utama bernilai 0 dan metode manual_grant;
-- order checkout biasa tetap > 0 dari snapshot server.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass
      and contype = 'c'
      and (pg_get_constraintdef(oid) like '%amount_idr%'
        or pg_get_constraintdef(oid) like '%payment_method%')
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
  alter table public.orders
    add constraint orders_amount_idr_check
      check (amount_idr >= 0),
    add constraint orders_payment_method_check
      check (payment_method in ('manual_transfer', 'qris_manual', 'manual_grant'));
end $$;

-- RLS tetap tanpa policy publik; tabel baru tidak dibuat di tahap ini.
revoke all on public.accounts, public.lead_submissions,
  public.account_audit_log
  from public, anon, authenticated;
grant all on public.accounts, public.lead_submissions,
  public.account_audit_log
  to service_role;

-- =====================================================================
-- 2. Pengaman state akun (menggantikan versi Tahap 4, signature sama)
-- =====================================================================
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
begin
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
    if p_value not in ('super_admin', 'member') then
      raise exception 'INVALID_ROLE: role tidak valid';
    end if;
    if p_account_id = p_actor_id and p_value <> 'super_admin' then
      raise exception 'SELF_ACTION: tidak bisa menurunkan role sendiri';
    end if;
    if v_account.role = 'super_admin' and p_value = 'member' then
      select count(*) into v_super_count from public.accounts
      where role = 'super_admin' and status <> 'suspended';
      if v_super_count <= 1 then
        raise exception 'LAST_SUPER_ADMIN: admin utama terakhir tidak bisa diturunkan';
      end if;
    end if;
    update public.accounts
    set role = p_value,
        status = case when p_value = 'super_admin' then 'active' else status end,
        suspended_at = case when p_value = 'super_admin' then null else suspended_at end,
        suspend_reason = case when p_value = 'super_admin' then null else suspend_reason end,
        updated_at = now()
    where user_id = p_account_id
    returning * into v_account;
  elsif p_action = 'set_kind' then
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

-- =====================================================================
-- 3. Trial: perpanjang dan trial ulang
-- =====================================================================
create or replace function public.admin_extend_trial(
  p_account_id uuid,
  p_actor_id uuid,
  p_days integer,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_invitation public.invitations%rowtype;
  v_before timestamptz;
  v_replay_after jsonb;
begin
  if p_days is null or p_days < 1 or p_days > 30 then
    raise exception 'INVALID_DAYS: perpanjangan trial harus 1-30 hari';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan wajib diisi';
  end if;
  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  select after into v_replay_after from public.account_audit_log
  where idempotency_key = p_idempotency_key;
  if found then
    if (v_replay_after ->> 'days')::integer is distinct from p_days then
      raise exception 'IDEMPOTENCY_CONFLICT: kunci sudah dipakai untuk perpanjangan berbeda';
    end if;
    return jsonb_build_object('idempotent_replay', true,
                              'account_id', p_account_id,
                              'expires_at', v_replay_after ->> 'expires_at');
  end if;
  if v_account.role <> 'member' then
    raise exception 'NOT_MEMBER: trial hanya untuk akun member';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;
  if v_account.trial_state = 'upgraded' then
    raise exception 'TRIAL_UPGRADED: trial sudah upgrade, tidak bisa diperpanjang';
  end if;

  select * into v_invitation from public.invitations
  where owner_id = p_account_id
    and entitlement_type = 'trial'
    and deleted_at is null
  order by created_at desc
  limit 1
  for update;
  if not found then
    raise exception 'TRIAL_NOT_FOUND: belum ada undangan trial yang bisa diperpanjang';
  end if;
  v_before := v_invitation.expires_at;

  update public.invitations
  set expires_at = greatest(coalesce(expires_at, now()), now())
        + make_interval(days => p_days),
      guest_submissions_enabled = false,
      is_active = true
  where id = v_invitation.id
  returning * into v_invitation;

  update public.accounts
  set trial_state = 'active',
      trial_invitation_id = v_invitation.id,
      trial_grant_count = trial_grant_count + 1,
      updated_at = now()
  where user_id = p_account_id;

  insert into public.account_audit_log
    (actor_id, account_id, action, before, after, reason, idempotency_key)
  values (p_actor_id, p_account_id, 'trial_extended',
          jsonb_build_object('invitation_id', v_invitation.id,
                             'expires_at', v_before),
          jsonb_build_object('invitation_id', v_invitation.id,
                             'expires_at', v_invitation.expires_at,
                             'days', p_days),
          btrim(p_reason), p_idempotency_key);

  return jsonb_build_object('invitation', to_jsonb(v_invitation),
                            'expires_at', v_invitation.expires_at);
end;
$$;

-- Trial ulang: undangan trial lama diarsipkan (soft delete + entitlement
-- internal agar unique index satu-trial-per-akun bebas), lalu akun boleh
-- membuat satu undangan trial baru. Akun yang sudah berbayar ditolak.
create or replace function public.admin_reset_trial(
  p_account_id uuid,
  p_actor_id uuid,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_archived integer := 0;
  v_before text;
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan wajib diisi';
  end if;
  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if exists (
    select 1 from public.account_audit_log
    where idempotency_key = p_idempotency_key
      and not (actor_id = p_actor_id and account_id = p_account_id
               and action = 'trial_reset')
  ) then
    raise exception 'IDEMPOTENCY_CONFLICT: kunci sudah dipakai untuk tindakan berbeda';
  end if;
  if exists (
    select 1 from public.account_audit_log
    where idempotency_key = p_idempotency_key
  ) then
    return jsonb_build_object('idempotent_replay', true,
                              'account_id', p_account_id);
  end if;
  if v_account.role <> 'member' then
    raise exception 'NOT_MEMBER: trial hanya untuk akun member';
  end if;
  if v_account.trial_state = 'upgraded' or v_account.current_plan_code is not null then
    raise exception 'TRIAL_UPGRADED: akun sudah berbayar, trial ulang tidak tersedia';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;
  v_before := v_account.trial_state;

  update public.invitations
  set entitlement_type = 'internal',
      package_code = 'internal',
      is_active = false,
      deleted_at = coalesce(deleted_at, now())
  where owner_id = p_account_id and entitlement_type = 'trial';
  get diagnostics v_archived = row_count;

  update public.accounts
  set trial_state = 'available',
      trial_started_at = null,
      trial_invitation_id = null,
      trial_grant_count = trial_grant_count + 1,
      status = case when status = 'pending_payment' then 'active' else status end,
      updated_at = now()
  where user_id = p_account_id
  returning * into v_account;

  insert into public.account_audit_log
    (actor_id, account_id, action, before, after, reason, idempotency_key)
  values (p_actor_id, p_account_id, 'trial_reset',
          jsonb_build_object('trial_state', v_before),
          jsonb_build_object('trial_state', 'available',
                             'archived_trial_invitations', v_archived),
          btrim(p_reason), p_idempotency_key);

  return jsonb_build_object('account', to_jsonb(v_account),
                            'archived_trial_invitations', v_archived);
end;
$$;

-- =====================================================================
-- 4. Undangan: aktif / nonaktif / perpanjang masa aktif
-- =====================================================================
create or replace function public.admin_set_invitation_state(
  p_invitation_id uuid,
  p_expected_owner_id uuid,
  p_actor_id uuid,
  p_action text,
  p_days integer,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invitation public.invitations%rowtype;
  v_before jsonb;
  v_replay_after jsonb;
  v_owner_id uuid;
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan wajib diisi';
  end if;
  -- Urutan kunci global: akun dulu, baru undangan (anti-deadlock).
  select owner_id into v_owner_id from public.invitations
  where id = p_invitation_id;
  if not found then
    raise exception 'INVITATION_NOT_FOUND: undangan tidak ditemukan';
  end if;
  if v_owner_id is not null then
    perform 1 from public.accounts where user_id = v_owner_id for update;
  end if;
  select * into v_invitation from public.invitations
  where id = p_invitation_id for update;
  if v_invitation.deleted_at is not null
     or v_invitation.owner_id is distinct from p_expected_owner_id then
    raise exception 'INVITATION_NOT_FOUND: undangan tidak ditemukan atau pemilik sudah berubah';
  end if;
  select after into v_replay_after from public.account_audit_log
  where idempotency_key = p_idempotency_key;
  if found then
    if (v_replay_after ->> 'invitation_id')::uuid is distinct from p_invitation_id
       or (v_replay_after ->> 'action') is distinct from p_action
       or (v_replay_after ->> 'days')::integer is distinct from p_days then
      raise exception 'IDEMPOTENCY_CONFLICT: kunci sudah dipakai untuk tindakan berbeda';
    end if;
    return jsonb_build_object('idempotent_replay', true,
                              'invitation', to_jsonb(v_invitation));
  end if;
  v_before := jsonb_build_object('is_active', v_invitation.is_active,
                                 'expires_at', v_invitation.expires_at);

  if p_action = 'activate' then
    if v_invitation.expires_at is not null and v_invitation.expires_at <= now() then
      raise exception 'INVITATION_EXPIRED: undangan sudah kedaluwarsa, perpanjang masa aktifnya';
    end if;
    update public.invitations set is_active = true
    where id = p_invitation_id returning * into v_invitation;
  elsif p_action = 'deactivate' then
    update public.invitations set is_active = false
    where id = p_invitation_id returning * into v_invitation;
  elsif p_action = 'extend' then
    if p_days is null or p_days < 1 or p_days > 366 then
      raise exception 'INVALID_DAYS: perpanjangan undangan harus 1-366 hari';
    end if;
    if v_invitation.expires_at is null then
      raise exception 'NO_EXPIRY: undangan ini tidak punya masa kedaluwarsa';
    end if;
    update public.invitations
    set expires_at = greatest(expires_at, now()) + make_interval(days => p_days),
        is_active = true,
        guest_submissions_enabled = case
          when entitlement_type = 'trial' then false
          else guest_submissions_enabled end
    where id = p_invitation_id returning * into v_invitation;
    if v_invitation.owner_id is not null then
      if v_invitation.entitlement_type = 'trial' then
        update public.accounts
        set trial_state = 'active',
            trial_grant_count = trial_grant_count + 1,
            updated_at = now()
        where user_id = v_invitation.owner_id and trial_state <> 'upgraded';
      else
        update public.accounts
        set plan_expires_at = greatest(coalesce(plan_expires_at, v_invitation.expires_at),
                                       v_invitation.expires_at),
            updated_at = now()
        where user_id = v_invitation.owner_id
          and current_plan_code = v_invitation.package_code;
      end if;
    end if;
  else
    raise exception 'INVALID_ACTION: aksi undangan tidak dikenal';
  end if;

  if v_invitation.owner_id is not null then
    insert into public.account_audit_log
      (actor_id, account_id, action, before, after, reason, idempotency_key)
    values (p_actor_id, v_invitation.owner_id, 'invitation_' || p_action,
            v_before,
            jsonb_build_object('invitation_id', v_invitation.id,
                               'action', p_action,
                               'slug', v_invitation.slug,
                               'is_active', v_invitation.is_active,
                               'expires_at', v_invitation.expires_at,
                               'days', p_days),
            btrim(p_reason), p_idempotency_key);
  end if;

  return jsonb_build_object('invitation', to_jsonb(v_invitation));
end;
$$;

-- =====================================================================
-- 5. Alih kepemilikan undangan
-- =====================================================================
-- RSVP, ucapan, dan daftar share mengikuti undangan (slug), jadi ikut
-- berpindah ke pemilik baru. Riwayat order/kredit pembayar lama tetap
-- milik pembayar lama sebagai jejak keuangan. Undangan trial hanya bisa
-- dialihkan ke akun yang trialnya masih tersedia, agar satu trial per
-- akun tidak dilanggar.
create or replace function public.admin_transfer_invitation(
  p_invitation_id uuid,
  p_expected_owner_id uuid,
  p_target_account_id uuid,
  p_actor_id uuid,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invitation public.invitations%rowtype;
  v_source public.accounts%rowtype;
  v_target public.accounts%rowtype;
  v_first uuid;
  v_second uuid;
  v_source_id uuid;
  v_replay_after jsonb;
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan wajib diisi';
  end if;
  -- Urutan kunci global: akun terurut UUID dulu, baru undangan.
  select owner_id into v_source_id from public.invitations
  where id = p_invitation_id;
  if not found then
    raise exception 'INVITATION_NOT_FOUND: undangan tidak ditemukan';
  end if;
  v_first := least(coalesce(v_source_id, p_target_account_id), p_target_account_id);
  v_second := greatest(coalesce(v_source_id, p_target_account_id), p_target_account_id);
  perform 1 from public.accounts where user_id = v_first for update;
  if v_second <> v_first then
    perform 1 from public.accounts where user_id = v_second for update;
  end if;
  select * into v_invitation from public.invitations
  where id = p_invitation_id for update;
  if v_invitation.deleted_at is not null
     or v_invitation.owner_id is distinct from p_expected_owner_id then
    raise exception 'INVITATION_NOT_FOUND: undangan tidak ditemukan atau pemilik sudah berubah';
  end if;
  if v_invitation.owner_id = p_target_account_id then
    return jsonb_build_object('invitation', to_jsonb(v_invitation),
                              'idempotent_replay', true);
  end if;

  select * into v_target from public.accounts
  where user_id = p_target_account_id;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tujuan tidak ditemukan';
  end if;
  if v_target.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun tujuan dinonaktifkan';
  end if;
  select after into v_replay_after from public.account_audit_log
  where idempotency_key = p_idempotency_key;
  if found then
    if (v_replay_after ->> 'invitation_id')::uuid is distinct from p_invitation_id
       or (v_replay_after ->> 'owner_id')::uuid is distinct from p_target_account_id then
      raise exception 'IDEMPOTENCY_CONFLICT: kunci sudah dipakai untuk alih kepemilikan berbeda';
    end if;
    return jsonb_build_object('idempotent_replay', true,
                              'invitation', to_jsonb(v_invitation));
  end if;
  if v_invitation.entitlement_type = 'vendor_plan'
     and v_target.role <> 'super_admin'
     and v_target.account_kind is distinct from 'vendor' then
    raise exception 'TRANSFER_KIND_MISMATCH: undangan vendor hanya bisa dialihkan ke akun vendor';
  end if;
  if v_invitation.entitlement_type = 'personal_package'
     and v_target.role <> 'super_admin'
     and v_target.account_kind is distinct from 'personal' then
    raise exception 'TRANSFER_KIND_MISMATCH: undangan paket pribadi hanya bisa dialihkan ke akun pribadi';
  end if;

  if v_invitation.entitlement_type = 'trial' then
    if v_target.role <> 'member' or v_target.trial_state <> 'available' then
      raise exception 'TRIAL_TARGET_UNAVAILABLE: undangan trial hanya bisa dialihkan ke member yang trialnya masih tersedia';
    end if;
    if exists (
      select 1 from public.invitations
      where owner_id = p_target_account_id and entitlement_type = 'trial'
    ) then
      raise exception 'TRIAL_TARGET_UNAVAILABLE: akun tujuan sudah punya undangan trial';
    end if;
  end if;

  if v_invitation.owner_id is not null then
    select * into v_source from public.accounts
    where user_id = v_invitation.owner_id;
  end if;

  update public.invitations
  set owner_id = p_target_account_id
  where id = p_invitation_id
  returning * into v_invitation;

  if v_invitation.entitlement_type = 'trial' then
    if v_source.user_id is not null then
      update public.accounts
      set trial_state = 'revoked', trial_invitation_id = null,
          updated_at = now()
      where user_id = v_source.user_id;
    end if;
    update public.accounts
    set trial_state = case when v_invitation.expires_at > now()
                           then 'active' else 'expired' end,
        trial_invitation_id = v_invitation.id,
        trial_started_at = coalesce(trial_started_at, now()),
        updated_at = now()
    where user_id = p_target_account_id;
  end if;

  if v_source.user_id is not null then
    insert into public.account_audit_log
      (actor_id, account_id, action, before, after, reason, idempotency_key)
    values (p_actor_id, v_source.user_id, 'invitation_transferred_out',
            jsonb_build_object('invitation_id', v_invitation.id,
                               'slug', v_invitation.slug,
                               'owner_id', v_source.user_id),
            jsonb_build_object('invitation_id', v_invitation.id,
                               'slug', v_invitation.slug,
                               'owner_id', p_target_account_id),
            btrim(p_reason), p_idempotency_key || ':out');
  end if;
  insert into public.account_audit_log
    (actor_id, account_id, action, before, after, reason, idempotency_key)
  values (p_actor_id, p_target_account_id, 'invitation_transferred_in',
          jsonb_build_object('invitation_id', v_invitation.id,
                             'slug', v_invitation.slug,
                             'owner_id', v_source.user_id),
          jsonb_build_object('invitation_id', v_invitation.id,
                             'slug', v_invitation.slug,
                             'owner_id', p_target_account_id),
          btrim(p_reason), p_idempotency_key);

  return jsonb_build_object('invitation', to_jsonb(v_invitation),
                            'from_account_id', v_source.user_id,
                            'to_account_id', p_target_account_id);
end;
$$;

-- =====================================================================
-- 6. Beri paket pribadi manual (tanpa order checkout)
-- =====================================================================
-- Snapshot fitur dikirim route server dari lib/plans.ts, tidak pernah
-- dari browser. Dengan target undangan: trial/paket lebih rendah naik
-- kelas dan masa aktif dihitung ulang. Tanpa target: menjadi hak buat
-- 1 undangan yang dikonsumsi atomik oleh create_personal_invitation.
create or replace function public.admin_grant_personal_package(
  p_account_id uuid,
  p_actor_id uuid,
  p_package_code text,
  p_active_months integer,
  p_gallery_max integer,
  p_background_video boolean,
  p_invitation_id uuid,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_invitation public.invitations%rowtype;
  v_order public.orders%rowtype;
  v_rank_current integer;
  v_rank_target integer;
  v_gallery_count integer;
  v_activated boolean := false;
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan wajib diisi';
  end if;
  if not (
    (p_package_code = 'sederhana' and p_active_months = 6
       and p_gallery_max = 10 and p_background_video = false)
    or (p_package_code = 'favorit' and p_active_months = 12
       and p_gallery_max = 30 and p_background_video = false)
    or (p_package_code = 'premium' and p_active_months = 24
       and p_gallery_max = 50 and p_background_video = true)
  ) then
    raise exception 'INVALID_PLAN: kombinasi paket pribadi tidak valid';
  end if;
  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  select * into v_order from public.orders
  where idempotency_key = p_idempotency_key
    and product_type = 'personal_package' and payment_method = 'manual_grant';
  if found then
    if v_order.account_id <> p_account_id
       or v_order.product_code <> p_package_code
       or v_order.invitation_id is distinct from p_invitation_id then
      raise exception 'IDEMPOTENCY_CONFLICT: kunci sudah dipakai untuk pemberian paket berbeda';
    end if;
    return jsonb_build_object('order', to_jsonb(v_order),
                              'activated', v_order.consumed_invitation_id is not null,
                              'idempotent_replay', true);
  end if;
  if v_account.role <> 'member'
     or v_account.account_kind is distinct from 'personal' then
    raise exception 'NOT_PERSONAL: hanya akun pribadi yang memakai paket pribadi';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;

  v_rank_target := case p_package_code
    when 'sederhana' then 1 when 'favorit' then 2 when 'premium' then 3
    else 0 end;

  if p_invitation_id is not null then
    select * into v_invitation from public.invitations
    where id = p_invitation_id for update;
    if not found or v_invitation.deleted_at is not null
       or v_invitation.owner_id is distinct from p_account_id then
      raise exception 'INVITATION_NOT_FOUND: undangan target tidak ditemukan';
    end if;
    v_rank_current := case v_invitation.package_code
      when 'sederhana' then 1 when 'favorit' then 2 when 'premium' then 3
      else 0 end;
    if not (v_invitation.entitlement_type = 'trial'
            or (v_invitation.entitlement_type = 'personal_package'
                and v_rank_target > v_rank_current)) then
      raise exception 'TARGET_CHANGED: undangan target tidak bisa naik ke paket ini';
    end if;
    v_gallery_count := case
      when jsonb_typeof(v_invitation.content #> '{media,gallery}') = 'array'
        then jsonb_array_length(v_invitation.content #> '{media,gallery}')
      else 0 end;
    if v_gallery_count > p_gallery_max then
      raise exception 'GALLERY_LIMIT: galeri undangan melebihi batas paket';
    end if;
    if not p_background_video and (
      coalesce(btrim(v_invitation.content #>> '{media,heroVideo}'), '') <> ''
      or coalesce(btrim(v_invitation.content #>> '{media,galleryVideo}'), '') <> ''
    ) then
      raise exception 'VIDEO_NOT_ALLOWED: video hanya tersedia di Paket Premium';
    end if;
  end if;

  insert into public.orders (
    account_id, product_type, product_code, credits, amount_idr,
    invitation_id, payment_method, payment_status, payment_reference,
    idempotency_key, confirmed_by, confirmed_at, decision_note,
    package_active_months, package_gallery_max, package_background_video,
    previous_package_code, consumed_at, consumed_invitation_id, expires_at
  ) values (
    p_account_id, 'personal_package', p_package_code, 0, 0,
    p_invitation_id, 'manual_grant', 'paid', 'pemberian admin utama',
    p_idempotency_key, p_actor_id, now(), btrim(p_reason),
    p_active_months, p_gallery_max, p_background_video,
    case when p_invitation_id is not null then v_invitation.package_code end,
    case when p_invitation_id is not null then now() end,
    p_invitation_id, now() + interval '7 days'
  )
  returning * into v_order;

  if p_invitation_id is not null then
    update public.invitations
    set entitlement_type = 'personal_package',
        package_code = p_package_code,
        expires_at = now() + make_interval(months => p_active_months),
        guest_submissions_enabled = true,
        is_active = true,
        published_at = coalesce(published_at, now())
    where id = p_invitation_id
    returning * into v_invitation;
    v_activated := true;
    if v_account.trial_invitation_id = p_invitation_id then
      update public.accounts
      set trial_state = 'upgraded', updated_at = now()
      where user_id = p_account_id;
    end if;
  end if;

  update public.accounts
  set status = case when status = 'pending_payment' then 'active' else status end,
      current_plan_code = case
        when current_plan_code = 'premium' and p_package_code <> 'premium'
          then current_plan_code
        when current_plan_code = 'favorit' and p_package_code = 'sederhana'
          then current_plan_code
        else p_package_code end,
      plan_expires_at = greatest(
        coalesce(plan_expires_at, now() + make_interval(months => p_active_months)),
        now() + make_interval(months => p_active_months)),
      updated_at = now()
  where user_id = p_account_id;

  insert into public.account_audit_log
    (actor_id, account_id, action, after, reason, idempotency_key)
  values (p_actor_id, p_account_id, 'personal_package_granted',
          jsonb_build_object('order_id', v_order.id,
                             'product_code', p_package_code,
                             'invitation_id', p_invitation_id,
                             'activated', v_activated),
          btrim(p_reason), p_idempotency_key);

  return jsonb_build_object('order', to_jsonb(v_order),
                            'activated', v_activated);
end;
$$;

-- Fungsi hanya untuk service role (route server). Cabut dari publik.
revoke all on function public.admin_set_account_state(uuid, uuid, text, text, text),
  public.admin_extend_trial(uuid, uuid, integer, text, text),
  public.admin_reset_trial(uuid, uuid, text, text),
  public.admin_set_invitation_state(uuid, uuid, uuid, text, integer, text, text),
  public.admin_transfer_invitation(uuid, uuid, uuid, uuid, text, text),
  public.admin_grant_personal_package(uuid, uuid, text, integer, integer, boolean, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_set_account_state(uuid, uuid, text, text, text),
  public.admin_extend_trial(uuid, uuid, integer, text, text),
  public.admin_reset_trial(uuid, uuid, text, text),
  public.admin_set_invitation_state(uuid, uuid, uuid, text, integer, text, text),
  public.admin_transfer_invitation(uuid, uuid, uuid, uuid, text, text),
  public.admin_grant_personal_package(uuid, uuid, text, integer, integer, boolean, uuid, text, text)
  to service_role;

-- Verifikasi setelah menjalankan.
select
  (select count(*) from public.accounts) as akun,
  (select count(*) from public.accounts where trial_state = 'active') as trial_aktif,
  (select count(*) from public.lead_submissions
    where converted_account_id is not null) as lead_terkonversi,
  (select count(*) from public.account_audit_log) as audit_log;
