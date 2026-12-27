-- Nimantra Tahap 8: Role Admin Website (website_admin) — khusus Promo & Konten Website.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH SQL tahap
-- sebelumnya (`stage7_staff_operator_impersonation.sql` dan `stage7_promo_prorata.sql`).
-- Aman dijalankan ulang (idempoten).
--
-- Model:
-- - accounts.role bertambah 'website_admin'.
--   Admin Website hanya mengelola /admin/promo dan /admin/landing (Konten Website
--   termasuk foto blog), tidak bisa mengakses undangan klien, pengguna, order,
--   leads, analitik, impersonasi, atau ekspor.
-- - admin_set_account_state menerima role 'website_admin' dari aktor super_admin aktif.
-- - admin_upsert_promo_coupon membuka akses mutasi kupon promo untuk
--   super_admin aktif maupun website_admin aktif (operator & member tetap ditolak).

-- ---------------------------------------------------------------------
-- 1. Constraint role pada accounts (tambah 'website_admin')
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
      and pg_get_constraintdef(oid) not like '%website_admin%'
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
      check (role in ('super_admin', 'operator', 'website_admin', 'member'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. State akun: tambah dukungan role website_admin pada admin_set_account_state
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
  select * into v_actor from public.accounts where user_id = p_actor_id;
  if not found or v_actor.role <> 'super_admin' or v_actor.status <> 'active' then
    raise exception 'FORBIDDEN: hanya admin utama aktif yang mengubah state akun';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan wajib diisi untuk perubahan akun';
  end if;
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
    if p_value not in ('super_admin', 'operator', 'website_admin', 'member') then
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
        status = case when p_value in ('super_admin', 'operator', 'website_admin') then 'active' else status end,
        suspended_at = case when p_value in ('super_admin', 'operator', 'website_admin') then null else suspended_at end,
        suspend_reason = case when p_value in ('super_admin', 'operator', 'website_admin') then null else suspend_reason end,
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
    if v_account.role in ('operator', 'website_admin') and p_value <> 'active' then
      raise exception 'INVALID_STATUS: peran admin hanya aktif atau suspended';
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
-- 3. Promo RPC: buka akses admin_upsert_promo_coupon ke website_admin aktif
-- ---------------------------------------------------------------------
create or replace function public.admin_upsert_promo_coupon(
  p_actor_id uuid,
  p_coupon_id uuid,
  p_definition jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.accounts%rowtype;
  v_before public.promo_coupons%rowtype;
  v_coupon public.promo_coupons%rowtype;
  v_code text := upper(btrim(coalesce(p_definition ->> 'code', '')));
  v_type text := p_definition ->> 'discountType';
  v_value integer := nullif(p_definition ->> 'discountValue', '')::integer;
  v_scope text := coalesce(p_definition ->> 'scope', 'all');
  v_products text[] := coalesce(
    array(select jsonb_array_elements_text(
      coalesce(p_definition -> 'productCodes', '[]'::jsonb))), '{}');
  v_action text;
begin
  select * into v_actor from public.accounts where user_id = p_actor_id;
  if not found
     or v_actor.role not in ('super_admin', 'website_admin')
     or v_actor.status <> 'active' then
    raise exception 'NOT_PROMO_ADMIN: khusus admin utama atau admin website aktif';
  end if;
  if v_code !~ '^[A-Z0-9][A-Z0-9_-]{2,31}$' then
    raise exception 'INVALID_COUPON: kode kupon 3-32 karakter huruf/angka/strip/underscore';
  end if;
  if v_type not in ('percent', 'fixed') or v_value is null or v_value <= 0
     or (v_type = 'percent' and v_value > 100) then
    raise exception 'INVALID_COUPON: diskon tidak valid';
  end if;
  if v_scope not in ('all', 'personal', 'vendor') then
    raise exception 'INVALID_COUPON: scope tidak valid';
  end if;
  if exists (
    select 1 from unnest(v_products) as product_code
    where not (
      (v_scope = 'personal' and product_code in ('sederhana', 'favorit', 'premium'))
      or (v_scope = 'vendor' and product_code in ('starter', 'bronze', 'silver', 'gold'))
      or (v_scope = 'all' and product_code in
            ('sederhana', 'favorit', 'premium', 'starter', 'bronze', 'silver', 'gold')))
  ) then
    raise exception 'INVALID_COUPON: kode produk tidak cocok dengan scope';
  end if;

  if p_coupon_id is not null then
    select * into v_before from public.promo_coupons
    where id = p_coupon_id for update;
    if not found then
      raise exception 'COUPON_NOT_FOUND: kupon tidak ditemukan';
    end if;
  end if;
  if exists (
    select 1 from public.promo_coupons
    where code = v_code
      and (p_coupon_id is null or id <> p_coupon_id)
  ) then
    raise exception 'COUPON_CODE_TAKEN: kode kupon sudah dipakai kupon lain';
  end if;

  if p_coupon_id is null then
    insert into public.promo_coupons (
      code, discount_type, discount_value, scope, product_codes,
      min_spend_idr, max_discount_idr, starts_at, ends_at,
      total_quota, per_account_quota, is_active, internal_note, created_by
    ) values (
      v_code, v_type, v_value, v_scope, v_products,
      coalesce(nullif(p_definition ->> 'minSpendIdr', '')::integer, 0),
      nullif(p_definition ->> 'maxDiscountIdr', '')::integer,
      nullif(p_definition ->> 'startsAt', '')::timestamptz,
      nullif(p_definition ->> 'endsAt', '')::timestamptz,
      nullif(p_definition ->> 'totalQuota', '')::integer,
      nullif(p_definition ->> 'perAccountQuota', '')::integer,
      coalesce((p_definition ->> 'isActive')::boolean, true),
      nullif(btrim(coalesce(p_definition ->> 'internalNote', '')), ''),
      p_actor_id
    )
    returning * into v_coupon;
    v_action := 'promo_created';
  else
    update public.promo_coupons
    set code = v_code,
        discount_type = v_type,
        discount_value = v_value,
        scope = v_scope,
        product_codes = v_products,
        min_spend_idr = coalesce(
          nullif(p_definition ->> 'minSpendIdr', '')::integer, 0),
        max_discount_idr = nullif(p_definition ->> 'maxDiscountIdr', '')::integer,
        starts_at = nullif(p_definition ->> 'startsAt', '')::timestamptz,
        ends_at = nullif(p_definition ->> 'endsAt', '')::timestamptz,
        total_quota = nullif(p_definition ->> 'totalQuota', '')::integer,
        per_account_quota = nullif(p_definition ->> 'perAccountQuota', '')::integer,
        is_active = coalesce((p_definition ->> 'isActive')::boolean, true),
        internal_note = nullif(
          btrim(coalesce(p_definition ->> 'internalNote', '')), ''),
        updated_at = now()
    where id = p_coupon_id
    returning * into v_coupon;
    v_action := case
      when v_before.is_active and not v_coupon.is_active then 'promo_deactivated'
      when not v_before.is_active and v_coupon.is_active then 'promo_reactivated'
      else 'promo_updated' end;
  end if;

  insert into public.promo_audit_log (coupon_id, actor_id, action, before, after)
  values (v_coupon.id, p_actor_id, v_action,
          case when p_coupon_id is null then null else to_jsonb(v_before) end,
          to_jsonb(v_coupon));
  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (p_actor_id, p_actor_id, v_action,
          jsonb_build_object('coupon_id', v_coupon.id, 'code', v_coupon.code,
                             'is_active', v_coupon.is_active));

  return jsonb_build_object('coupon', to_jsonb(v_coupon), 'action', v_action);
end;
$$;

revoke all on function
  public.admin_set_account_state(uuid, uuid, text, text, text),
  public.admin_upsert_promo_coupon(uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function
  public.admin_set_account_state(uuid, uuid, text, text, text),
  public.admin_upsert_promo_coupon(uuid, uuid, jsonb)
  to service_role;

select
  (select count(*) from public.accounts where role = 'website_admin') as peran_admin_website,
  conname as constraint_role
from pg_constraint
where conrelid = 'public.accounts'::regclass
  and conname = 'accounts_role_check';
