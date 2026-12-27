-- Optimasi Performa & Indeks Database Ulemika (idempoten, aman dijalankan ulang).
-- Jalankan di Supabase SQL Editor setelah migrasi dasar (README.md langkah 1–19).
-- Seluruh RPC di bawah hanya dapat dieksekusi oleh service_role (server API).

-- =====================================================================
-- 1. Indeks parsial untuk daftar undangan aktif & filter pemilik
-- =====================================================================
create index if not exists invitations_active_created_idx
  on public.invitations (created_at desc)
  where deleted_at is null;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'invitations'
      and column_name = 'owner_id'
  ) then
    create index if not exists invitations_owner_active_created_idx
      on public.invitations (owner_id, created_at desc)
      where deleted_at is null;
  end if;
end $$;

-- Indeks covering untuk agregasi storage per akun tanpa heap scan penuh.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'storage_objects'
  ) then
    create index if not exists storage_objects_account_status_bytes_idx
      on public.storage_objects (account_id, status)
      include (bytes, reserved_until);
  end if;
end $$;

-- =====================================================================
-- 2. RPC ringkasan storage satu akun (menggantikan pull hingga 10.000 baris)
-- =====================================================================
do $guard$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'storage_objects'
  ) then
    execute $rpc$
create or replace function public.account_storage_summary(p_account_id uuid)
returns table (
  committed_bytes bigint,
  reserved_bytes bigint,
  legacy_bytes bigint,
  legacy_count bigint,
  object_count bigint
)
language sql
stable
security definer
set search_path = public
as $body$
  select
    coalesce(sum(bytes) filter (where status = 'committed'), 0)::bigint as committed_bytes,
    coalesce(sum(bytes) filter (where status = 'reserved' and reserved_until > now()), 0)::bigint as reserved_bytes,
    coalesce(sum(bytes) filter (where status = 'legacy_unmetered'), 0)::bigint as legacy_bytes,
    count(*) filter (where status = 'legacy_unmetered')::bigint as legacy_count,
    count(*) filter (where status = 'committed')::bigint as object_count
  from public.storage_objects
  where account_id = p_account_id;
$body$;

revoke all on function public.account_storage_summary(uuid)
  from public, anon, authenticated;
grant execute on function public.account_storage_summary(uuid)
  to service_role;
    $rpc$;
  end if;
end $guard$;

-- =====================================================================
-- 3. RPC ringkasan metrik halaman `/admin/users` (kredit + storage + undangan)
-- =====================================================================
do $guard$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'vendor_credit_lots'
  ) and exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'storage_objects'
  ) then
    execute $rpc$
create or replace function public.summarize_accounts_metrics(p_account_ids uuid[])
returns table (
  account_id uuid,
  credit_balance bigint,
  used_bytes bigint,
  legacy_bytes bigint,
  legacy_count bigint,
  invitation_count bigint
)
language sql
stable
security definer
set search_path = public
as $body$
  with target as (
    select unnest(coalesce(p_account_ids, '{}'::uuid[])) as account_id
  ),
  credits as (
    select
      l.account_id,
      coalesce(sum(greatest(0, l.credits_remaining)), 0)::bigint as credit_balance
    from public.vendor_credit_lots l
    join target t on t.account_id = l.account_id
    where l.credits_remaining > 0
      and l.expires_at > now()
    group by l.account_id
  ),
  storage_agg as (
    select
      s.account_id,
      coalesce(
        sum(s.bytes) filter (
          where s.status = 'committed'
             or (s.status = 'reserved' and s.reserved_until > now())
        ),
        0
      )::bigint as used_bytes,
      coalesce(sum(s.bytes) filter (where s.status = 'legacy_unmetered'), 0)::bigint as legacy_bytes,
      count(*) filter (where s.status = 'legacy_unmetered')::bigint as legacy_count
    from public.storage_objects s
    join target t on t.account_id = s.account_id
    group by s.account_id
  ),
  inv_agg as (
    select
      i.owner_id as account_id,
      count(*)::bigint as invitation_count
    from public.invitations i
    join target t on t.account_id = i.owner_id
    where i.deleted_at is null
    group by i.owner_id
  )
  select
    t.account_id,
    coalesce(c.credit_balance, 0)::bigint as credit_balance,
    coalesce(sa.used_bytes, 0)::bigint as used_bytes,
    coalesce(sa.legacy_bytes, 0)::bigint as legacy_bytes,
    coalesce(sa.legacy_count, 0)::bigint as legacy_count,
    coalesce(ia.invitation_count, 0)::bigint as invitation_count
  from target t
  left join credits c on c.account_id = t.account_id
  left join storage_agg sa on sa.account_id = t.account_id
  left join inv_agg ia on ia.account_id = t.account_id;
$body$;

revoke all on function public.summarize_accounts_metrics(uuid[])
  from public, anon, authenticated;
grant execute on function public.summarize_accounts_metrics(uuid[])
  to service_role;
    $rpc$;
  end if;
end $guard$;

-- =====================================================================
-- 4. RPC ringkasan corong konversi admin (`/api/admin/users/funnel`)
--    Menggantikan 11+ query & tarik hingga 30.000 baris ke Node.js.
-- =====================================================================
do $guard$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'orders'
  ) and exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'accounts'
      and column_name = 'onboarding_completed_at'
  ) then
    execute $rpc$
create or replace function public.admin_funnel_summary()
returns table (
  registered bigint,
  onboarding_completed bigint,
  trial_started bigint,
  trial_active bigint,
  trial_expired_not_upgraded bigint,
  upgraded bigint,
  paid_orders bigint,
  pending_orders bigint,
  suspended bigint,
  registered_30d bigint,
  personal_registered bigint,
  personal_upgraded bigint,
  vendor_registered bigint,
  vendor_upgraded bigint
)
language sql
stable
security definer
set search_path = public
as $body$
  with acc as (
    select
      count(*) filter (where role = 'member') as registered,
      count(*) filter (where status = 'suspended') as suspended,
      count(*) filter (where role = 'member' and created_at >= now() - interval '30 days') as registered_30d,
      count(*) filter (where role = 'member' and onboarding_completed_at is not null) as onboarding_completed,
      count(*) filter (where role = 'member' and account_kind = 'personal') as personal_registered,
      count(*) filter (where role = 'member' and account_kind = 'personal' and trial_state = 'upgraded') as personal_upgraded,
      count(*) filter (where role = 'member' and account_kind = 'vendor') as vendor_registered,
      count(*) filter (where role = 'member' and account_kind = 'vendor' and trial_state = 'upgraded') as vendor_upgraded
    from public.accounts
  ),
  inv as (
    select
      count(*) filter (where entitlement_type = 'trial' and deleted_at is null and expires_at > now()) as trial_active,
      count(*) filter (where entitlement_type = 'trial' and deleted_at is null and expires_at <= now()) as trial_expired_not_upgraded
    from public.invitations
  ),
  ord as (
    select
      count(*) filter (where payment_status = 'pending') as pending_orders,
      count(*) filter (where payment_status = 'paid' and amount_idr > 0) as paid_orders
    from public.orders
  ),
  trial_owners as (
    select count(*) as cnt from (
      select owner_id as uid from public.invitations where entitlement_type = 'trial' and owner_id is not null
      union
      select user_id as uid from public.accounts where role = 'member' and trial_state = 'upgraded'
    ) t
  ),
  upgraded_owners as (
    select count(*) as cnt from (
      select user_id as uid from public.accounts where role = 'member' and trial_state = 'upgraded'
      union
      select account_id as uid from public.orders where payment_status = 'paid' and amount_idr > 0
    ) u
  )
  select
    acc.registered::bigint,
    acc.onboarding_completed::bigint,
    trial_owners.cnt::bigint as trial_started,
    inv.trial_active::bigint,
    inv.trial_expired_not_upgraded::bigint,
    upgraded_owners.cnt::bigint as upgraded,
    ord.paid_orders::bigint,
    ord.pending_orders::bigint,
    acc.suspended::bigint,
    acc.registered_30d::bigint,
    acc.personal_registered::bigint,
    acc.personal_upgraded::bigint,
    acc.vendor_registered::bigint,
    acc.vendor_upgraded::bigint
  from acc, inv, ord, trial_owners, upgraded_owners;
$body$;

revoke all on function public.admin_funnel_summary()
  from public, anon, authenticated;
grant execute on function public.admin_funnel_summary()
  to service_role;
    $rpc$;
  end if;
end $guard$;
