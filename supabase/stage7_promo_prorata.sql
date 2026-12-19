-- Nimantra Tahap 7 Batch 4: promo/kupon + prorata upgrade.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH
-- vendor_credits.sql, personal_packages.sql, xendit_gateway.sql, dan
-- stage7_whatsapp_notifications.sql (rate limit kode promo).
-- Aman dijalankan ulang. Tidak ada kupon dummy yang dibuat file ini.
--
-- Prinsip:
-- - Satu order = subtotal harga snapshot server - kredit prorata
--   - diskon kupon = total bayar (amount_idr), tidak pernah negatif.
--   Semua angka snapshot tersimpan di order (breakdown + quote_snapshot).
-- - Reservasi redemption kupon atomik saat order dibuat (baris kupon
--   dikunci), jadi kuota total/per akun tidak bisa ditembus balapan.
--   Batal/tolak/kedaluwarsa melepas reservasi; lunas mengonsumsi;
--   refund penuh menandai refunded dan TETAP menghabiskan kuota agar
--   kode tidak bisa dipakai ulang secara curang; refund sebagian tidak
--   melepas apa pun.
-- - Prorata pribadi: nilai sisa paket lama = sisa masa aktif / total
--   masa aktif x basis harga snapshot paket lama (subtotal - diskon
--   kupon saat pembelian lama), floor IDR, dibatasi harga paket baru.
--   Masa aktif hasil upgrade selalu durasi paket baru penuh sejak
--   aktivasi, termasuk bila total bayar Rp0.
-- - Prorata vendor: upgrade ke bundle lebih besar mengonversi semua
--   kredit belum terpakai dari lot order aktif (nilai per lot = basis
--   lot x sisa/total kredit lot). Saat lunas lot lama ditarik dan lot
--   bundle tujuan diterbitkan 12 bulan dalam transaksi yang sama,
--   sehingga tidak double-count. Plan sama/lebih kecil atau mode
--   topup = pembelian biasa tanpa konversi.
-- - Quote basi ditolak: checkout menghitung ulang dari database dan
--   menolak bila total berbeda dari quote UI; konfirmasi manual/Xendit
--   memvalidasi ulang snapshot lot/paket, perubahan saldo membuat
--   order pending tidak bisa dikonfirmasi pada angka lama.
-- - Xendit tetap nominal total akhir persis; order Rp0 tidak dibuatkan
--   invoice, langsung diaktifkan route lewat RPC konfirmasi yang sama.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Kupon promo (dikelola admin utama saja)
-- ---------------------------------------------------------------------
create table if not exists public.promo_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    check (code = upper(btrim(code))
      and code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  scope text not null default 'all'
    check (scope in ('all', 'personal', 'vendor')),
  product_codes text[] not null default '{}',
  min_spend_idr integer not null default 0 check (min_spend_idr >= 0),
  max_discount_idr integer check (max_discount_idr is null or max_discount_idr > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  total_quota integer check (total_quota is null or total_quota > 0),
  per_account_quota integer
    check (per_account_quota is null or per_account_quota > 0),
  is_active boolean not null default true,
  internal_note text,
  created_by uuid references public.accounts(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  check (total_quota is null or per_account_quota is null
    or per_account_quota <= total_quota),
  check (product_codes <@ array['sederhana', 'favorit', 'premium',
                                 'starter', 'bronze', 'silver', 'gold'])
);

create table if not exists public.promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.promo_coupons(id) on delete restrict,
  order_id uuid not null unique references public.orders(id) on delete restrict,
  account_id uuid not null references public.accounts(user_id) on delete restrict,
  status text not null default 'reserved'
    check (status in ('reserved', 'consumed', 'released', 'refunded')),
  discount_idr integer not null check (discount_idr >= 0),
  reserved_at timestamptz not null default now(),
  consumed_at timestamptz,
  released_at timestamptz,
  release_reason text,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists promo_redemptions_coupon_status_idx
  on public.promo_redemptions (coupon_id, status);
create index if not exists promo_redemptions_account_idx
  on public.promo_redemptions (account_id, created_at desc);

create table if not exists public.promo_audit_log (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid references public.promo_coupons(id) on delete set null,
  actor_id uuid references public.accounts(user_id) on delete set null,
  action text not null,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists promo_audit_log_coupon_idx
  on public.promo_audit_log (coupon_id, created_at desc);

-- ---------------------------------------------------------------------
-- Breakdown harga pada orders
-- ---------------------------------------------------------------------
alter table public.orders
  add column if not exists subtotal_idr integer,
  add column if not exists prorata_credit_idr integer not null default 0,
  add column if not exists discount_idr integer not null default 0,
  add column if not exists coupon_id uuid
    references public.promo_coupons(id) on delete set null,
  add column if not exists coupon_code_snapshot text,
  add column if not exists value_basis_idr integer,
  add column if not exists quote_snapshot jsonb,
  add column if not exists conversion_snapshot jsonb,
  add column if not exists refund_review_required boolean not null default false;

-- Harga daftar server (cerminan lib/plans.ts) untuk validasi RPC dan
-- backfill order lama. Browser tidak pernah menentukan nominal.
create or replace function public.nimantra_product_price_idr(p_product_code text)
returns integer
language sql
immutable
as $$
  select case p_product_code
    when 'sederhana' then 99000
    when 'favorit' then 149000
    when 'premium' then 249000
    when 'starter' then 199000
    when 'bronze' then 449000
    when 'silver' then 799000
    when 'gold' then 1199000
    else null
  end;
$$;

create or replace function public.nimantra_vendor_plan_credits(p_product_code text)
returns integer
language sql
immutable
as $$
  select case p_product_code
    when 'starter' then 5
    when 'bronze' then 15
    when 'silver' then 30
    when 'gold' then 50
    else null
  end;
$$;

create or replace function public.nimantra_vendor_plan_rank(p_product_code text)
returns integer
language sql
immutable
as $$
  select case p_product_code
    when 'starter' then 1
    when 'bronze' then 2
    when 'silver' then 3
    when 'gold' then 4
    else 0
  end;
$$;

-- Backfill order lama: subtotal = harga daftar produk; upgrade pribadi
-- lama membayar selisih, jadi prorata implisitnya subtotal - amount dan
-- basis nilainya dibiarkan null (fallback harga daftar paket lama).
update public.orders
set subtotal_idr = coalesce(
      public.nimantra_product_price_idr(product_code), amount_idr),
    prorata_credit_idr = case
      when product_type = 'personal_package'
        and previous_package_code is not null
      then greatest(0,
        coalesce(public.nimantra_product_price_idr(product_code), amount_idr)
        - amount_idr)
      else 0 end,
    discount_idr = 0,
    value_basis_idr = case
      when product_type = 'personal_package'
        and previous_package_code is not null
      then null
      else amount_idr end
where subtotal_idr is null;

-- Total boleh Rp0 (prorata/kupon menutup penuh) tetapi breakdown wajib
-- konsisten: amount = subtotal - prorata - diskon, semua >= 0.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass
      and contype = 'c'
      and (pg_get_constraintdef(oid) like '%amount_idr%'
        or pg_get_constraintdef(oid) like '%subtotal_idr%')
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
  alter table public.orders
    add constraint orders_amount_idr_check check (amount_idr >= 0),
    add constraint orders_breakdown_check check (
      subtotal_idr is null
      or (subtotal_idr >= 0
        and prorata_credit_idr >= 0
        and prorata_credit_idr <= subtotal_idr
        and discount_idr >= 0
        and discount_idr <= subtotal_idr - prorata_credit_idr
        and amount_idr = subtotal_idr - prorata_credit_idr - discount_idr)
    );
end $$;

create index if not exists orders_coupon_idx
  on public.orders (coupon_id) where coupon_id is not null;
create index if not exists orders_pending_conversion_idx
  on public.orders (account_id)
  where payment_status = 'pending' and conversion_snapshot is not null;

-- Ledger menerima mutasi konversi prorata dan pembalikannya.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.vendor_credit_ledger'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%source%'
      and pg_get_constraintdef(oid) like '%purchase%'
  loop
    execute format(
      'alter table public.vendor_credit_ledger drop constraint %I', c.conname);
  end loop;
  alter table public.vendor_credit_ledger
    add constraint vendor_credit_ledger_source_check
    check (source in ('purchase', 'create', 'trial_upgrade',
                      'manual_grant', 'manual_adjustment', 'refund',
                      'prorata_conversion', 'prorata_reversal'));
end $$;

-- RLS aktif TANPA policy publik: kupon, redemption, dan audit promo
-- hanya diakses route server service-role setelah hak diperiksa.
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('promo_coupons', 'promo_redemptions', 'promo_audit_log')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

alter table public.promo_coupons enable row level security;
alter table public.promo_redemptions enable row level security;
alter table public.promo_audit_log enable row level security;

revoke all on public.promo_coupons, public.promo_redemptions,
  public.promo_audit_log
  from public, anon, authenticated;
grant all on public.promo_coupons, public.promo_redemptions,
  public.promo_audit_log
  to service_role;

-- =====================================================================
-- Helper internal (service-role only, dipanggil RPC di bawah).
-- =====================================================================

-- Lepas reservasi kupon order yang batal/tolak/kedaluwarsa.
create or replace function public.nimantra_release_promo_redemption(
  p_order_id uuid,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.promo_redemptions
  set status = 'released', released_at = now(),
      release_reason = p_reason, updated_at = now()
  where order_id = p_order_id and status = 'reserved';
end;
$$;

-- Konsumsi redemption saat order lunas. Pembayaran terlambat yang
-- reservasinya sudah dilepas karena kedaluwarsa tetap dihormati (uang
-- sudah diterima dengan diskon itu) tetapi dicatat audit bila kuota
-- sudah terpakai order lain, agar admin utama melihat kelebihannya.
create or replace function public.nimantra_consume_promo_redemption(
  p_order_id uuid,
  p_account_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_redemption public.promo_redemptions%rowtype;
  v_coupon public.promo_coupons%rowtype;
  v_total_used integer;
  v_account_used integer;
begin
  select * into v_redemption from public.promo_redemptions
  where order_id = p_order_id for update;
  if not found or v_redemption.status = 'consumed' then
    return;
  end if;
  if v_redemption.status = 'refunded' then
    raise exception 'ORDER_NOT_PENDING: order sudah di-refund';
  end if;
  if v_redemption.status = 'released' then
    select * into v_coupon from public.promo_coupons
    where id = v_redemption.coupon_id for update;
    select count(*) into v_total_used from public.promo_redemptions
    where coupon_id = v_redemption.coupon_id
      and status in ('reserved', 'consumed', 'refunded');
    select count(*) into v_account_used from public.promo_redemptions
    where coupon_id = v_redemption.coupon_id
      and account_id = p_account_id
      and status in ('reserved', 'consumed', 'refunded');
    if (v_coupon.total_quota is not null and v_total_used >= v_coupon.total_quota)
       or (v_coupon.per_account_quota is not null
           and v_account_used >= v_coupon.per_account_quota) then
      insert into public.account_audit_log (actor_id, account_id, action, after, reason)
      values (null, p_account_id, 'promo_over_quota_late_payment',
              jsonb_build_object('order_id', p_order_id,
                                 'coupon_code', v_coupon.code,
                                 'total_used', v_total_used,
                                 'account_used', v_account_used),
              'Pembayaran terlambat memakai kupon yang reservasinya sudah dilepas dan kuotanya terpakai; tetap dihormati, perlu diketahui admin utama.');
    end if;
  end if;
  update public.promo_redemptions
  set status = 'consumed', consumed_at = now(), updated_at = now()
  where id = v_redemption.id;
end;
$$;

-- Kedaluwarsakan order pending yang lewat batas dan lepas reservasinya.
-- Dipanggil checkout sebelum menghitung kuota/pending agar reservasi
-- basi tidak mengunci kupon selamanya.
create or replace function public.nimantra_expire_stale_pending_orders(
  p_account_id uuid,
  p_coupon_code text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  for v_order in
    select o.* from public.orders o
    where o.payment_status = 'pending'
      and o.expires_at <= now()
      and (o.account_id = p_account_id
           or (p_coupon_code is not null
               and o.coupon_code_snapshot = p_coupon_code))
    for update of o skip locked
  loop
    update public.orders
    set payment_status = 'expired', updated_at = now()
    where id = v_order.id;
    perform public.nimantra_release_promo_redemption(
      v_order.id, 'order kedaluwarsa');
    insert into public.account_audit_log (actor_id, account_id, action, after)
    values (null, v_order.account_id, 'order_expired',
            jsonb_build_object('order_id', v_order.id,
                               'product_code', v_order.product_code));
  end loop;
end;
$$;

-- =====================================================================
-- Checkout atomik: quote dihitung ulang dari database, reservasi kupon
-- dan snapshot prorata/konversi ditulis dalam transaksi yang sama.
-- Browser hanya memilih produk/target/mode/kode; nominal dari browser
-- (p_expected_total_idr) hanya penjaga quote basi.
-- =====================================================================
create or replace function public.create_checkout_order(
  p_account_id uuid,
  p_product_type text,
  p_product_code text,
  p_invitation_id uuid,
  p_payment_method text,
  p_payment_reference text,
  p_idempotency_key text,
  p_coupon_code text,
  p_vendor_mode text,
  p_expected_total_idr integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_order public.orders%rowtype;
  v_invitation public.invitations%rowtype;
  v_coupon public.promo_coupons%rowtype;
  v_subtotal integer;
  v_credits integer := 0;
  v_prorata integer := 0;
  v_discount integer := 0;
  v_payable integer;
  v_total integer;
  v_previous_package text := null;
  v_personal_snapshot jsonb := null;
  v_vendor_snapshot jsonb := null;
  v_conversion_snapshot jsonb := null;
  v_quote_snapshot jsonb;
  v_pending_count integer;
  v_total_used integer;
  v_account_used integer;
  v_basis integer;
  v_started_at timestamptz;
  v_old_months integer;
  v_total_ms numeric;
  v_remaining_ms numeric;
  v_remaining_value integer;
  v_lot record;
  v_current_rank integer := 0;
  v_current_plan text := null;
  v_conversion boolean := false;
  v_lots_json jsonb := '[]'::jsonb;
  v_credits_converted integer := 0;
  v_lot_value integer;
begin
  if p_product_type not in ('personal_package', 'vendor_credit') then
    raise exception 'INVALID_PLAN: jenis produk tidak valid';
  end if;
  if p_payment_method not in ('manual_transfer', 'qris_manual', 'xendit') then
    raise exception 'INVALID_PLAN: metode pembayaran tidak valid';
  end if;
  v_subtotal := public.nimantra_product_price_idr(p_product_code);
  if v_subtotal is null then
    raise exception 'INVALID_PLAN: produk tidak valid';
  end if;
  if p_product_type = 'vendor_credit' then
    v_credits := public.nimantra_vendor_plan_credits(p_product_code);
    if v_credits is null then
      raise exception 'INVALID_PLAN: plan vendor tidak valid';
    end if;
  elsif p_product_code not in ('sederhana', 'favorit', 'premium') then
    raise exception 'INVALID_PLAN: paket pribadi tidak valid';
  end if;

  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if v_account.role <> 'member' then
    raise exception 'NOT_MEMBER: hanya akun member yang bisa checkout';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;
  if v_account.status = 'pending_onboarding' then
    raise exception 'ACCOUNT_NOT_ACTIVE: selesaikan onboarding terlebih dahulu';
  end if;
  if (p_product_type = 'personal_package'
        and v_account.account_kind is distinct from 'personal')
     or (p_product_type = 'vendor_credit'
        and v_account.account_kind is distinct from 'vendor') then
    raise exception 'INVALID_PLAN: produk tidak cocok dengan jenis akun';
  end if;

  -- Retry idempoten: order yang sama dikembalikan, reservasi kupon dan
  -- snapshot konversi tidak digandakan.
  select * into v_order from public.orders
  where account_id = p_account_id and idempotency_key = p_idempotency_key
  for update;
  if found then
    if v_order.product_type <> p_product_type
       or v_order.product_code <> p_product_code
       or v_order.invitation_id is distinct from p_invitation_id
       or v_order.coupon_code_snapshot is distinct from p_coupon_code then
      raise exception 'IDEMPOTENCY_CONFLICT: kunci idempotensi sudah dipakai untuk order berbeda';
    end if;
    return jsonb_build_object('order', to_jsonb(v_order),
                              'idempotent_replay', true);
  end if;

  perform public.nimantra_expire_stale_pending_orders(
    p_account_id, p_coupon_code);

  select count(*) into v_pending_count from public.orders
  where account_id = p_account_id and payment_status = 'pending';
  if v_pending_count >= 5 then
    raise exception 'TOO_MANY_PENDING_ORDERS: terlalu banyak order menunggu pembayaran';
  end if;
  if p_invitation_id is not null and exists (
    select 1 from public.orders
    where account_id = p_account_id
      and invitation_id = p_invitation_id
      and payment_status = 'pending'
  ) then
    raise exception 'TARGET_PENDING_EXISTS: sudah ada order menunggu pembayaran untuk undangan ini';
  end if;

  -- Target undangan + prorata.
  if p_invitation_id is not null then
    select * into v_invitation from public.invitations
    where id = p_invitation_id for update;
    if not found or v_invitation.deleted_at is not null
       or v_invitation.owner_id is distinct from p_account_id then
      raise exception 'INVITATION_NOT_FOUND: undangan tidak ditemukan';
    end if;
  end if;

  if p_product_type = 'personal_package' then
    if p_invitation_id is not null then
      if not (
        v_invitation.entitlement_type = 'trial'
        or (v_invitation.entitlement_type = 'personal_package'
            and (case p_product_code
                   when 'sederhana' then 1 when 'favorit' then 2
                   when 'premium' then 3 else 0 end)
                > (case v_invitation.package_code
                     when 'sederhana' then 1 when 'favorit' then 2
                     when 'premium' then 3 else 0 end))
      ) then
        raise exception 'TARGET_CHANGED: undangan tidak bisa di-upgrade ke paket ini, turun paket ditolak';
      end if;
      if v_invitation.entitlement_type = 'personal_package' then
        v_previous_package := v_invitation.package_code;
        v_old_months := case v_previous_package
          when 'sederhana' then 6 when 'favorit' then 12
          when 'premium' then 24 else 0 end;
        -- Basis + awal masa aktif dari order pengaktif undangan ini.
        select case when payment_method = 'manual_grant' then 0
                    else coalesce(value_basis_idr,
                        subtotal_idr - coalesce(discount_idr, 0)) end,
               coalesce(confirmed_at, created_at)
          into v_basis, v_started_at
        from public.orders
        where account_id = p_account_id
          and product_type = 'personal_package'
          and payment_status = 'paid'
          and consumed_invitation_id = p_invitation_id
        order by confirmed_at desc nulls last
        limit 1;
        if v_basis is null then
          v_basis := public.nimantra_product_price_idr(v_previous_package);
        end if;
        if v_started_at is null
           or v_invitation.expires_at is null
           or v_started_at >= v_invitation.expires_at then
          v_started_at := coalesce(v_invitation.expires_at, now())
            - make_interval(months => v_old_months);
        end if;
        v_total_ms := greatest(0,
          extract(epoch from (coalesce(v_invitation.expires_at, now())
                              - v_started_at)) * 1000);
        v_remaining_ms := least(v_total_ms, greatest(0,
          extract(epoch from (coalesce(v_invitation.expires_at, now())
                              - now())) * 1000));
        v_remaining_value := case when v_total_ms > 0
          then floor(v_basis * v_remaining_ms / v_total_ms)::integer
          else 0 end;
        v_prorata := least(v_remaining_value, v_subtotal);
        v_personal_snapshot := jsonb_build_object(
          'previousPackageCode', v_previous_package,
          'basisIdr', v_basis,
          'startedAt', v_started_at,
          'expiresAt', v_invitation.expires_at,
          'totalDays', round((v_total_ms / 86400000)::numeric, 1),
          'remainingDays', round((v_remaining_ms / 86400000)::numeric, 1),
          'remainingValueIdr', v_remaining_value,
          'creditIdr', v_prorata,
          'forfeitedIdr', v_remaining_value - v_prorata);
      end if;
    end if;
  else
    if p_invitation_id is not null
       and v_invitation.entitlement_type <> 'trial' then
      raise exception 'NOT_TRIAL: hanya undangan trial yang bisa menjadi target upgrade';
    end if;
    -- Lot order aktif yang belum terpakai (FIFO tampil, semua ikut
    -- konversi). Lot manual admin tidak ikut: nilainya bukan pembelian.
    for v_lot in
      select * from public.vendor_credit_lots
      where account_id = p_account_id
        and source = 'order'
        and credits_remaining > 0
        and expires_at > now()
      order by expires_at asc, created_at asc
      for update
    loop
      if public.nimantra_vendor_plan_rank(v_lot.plan_code) > v_current_rank then
        v_current_rank := public.nimantra_vendor_plan_rank(v_lot.plan_code);
        v_current_plan := v_lot.plan_code;
      end if;
      v_lot_value := floor(
        v_lot.price_idr::numeric * v_lot.credits_remaining
        / v_lot.credits_total)::integer;
      v_remaining_value := coalesce(v_remaining_value, 0) + v_lot_value;
      v_credits_converted := v_credits_converted + v_lot.credits_remaining;
      v_lots_json := v_lots_json || jsonb_build_object(
        'lotId', v_lot.id,
        'planCode', v_lot.plan_code,
        'creditsConverted', v_lot.credits_remaining,
        'creditsTotal', v_lot.credits_total,
        'basisIdr', v_lot.price_idr,
        'valueIdr', v_lot_value,
        'expiresAt', v_lot.expires_at);
    end loop;
    v_conversion := coalesce(p_vendor_mode, 'upgrade') = 'upgrade'
      and v_current_plan is not null
      and public.nimantra_vendor_plan_rank(p_product_code) > v_current_rank;
    if v_conversion then
      if exists (
        select 1 from public.orders
        where account_id = p_account_id
          and payment_status = 'pending'
          and conversion_snapshot is not null
      ) then
        raise exception 'PENDING_CONVERSION_EXISTS: sudah ada order upgrade kredit menunggu pembayaran';
      end if;
      v_prorata := least(coalesce(v_remaining_value, 0), v_subtotal);
      v_conversion_snapshot := jsonb_build_object(
        'currentPlanCode', v_current_plan,
        'targetPlanCode', p_product_code,
        'creditsConverted', v_credits_converted,
        'remainingValueIdr', coalesce(v_remaining_value, 0),
        'creditIdr', v_prorata,
        'forfeitedIdr', coalesce(v_remaining_value, 0) - v_prorata,
        'lots', v_lots_json);
      v_vendor_snapshot := v_conversion_snapshot;
    else
      v_vendor_snapshot := jsonb_build_object(
        'currentPlanCode', v_current_plan,
        'creditsConverted', 0,
        'remainingValueIdr', 0,
        'creditIdr', 0,
        'forfeitedIdr', 0,
        'lots', '[]'::jsonb);
    end if;
  end if;

  v_payable := v_subtotal - v_prorata;

  -- Kupon: baris dikunci agar kuota tidak ditembus balapan. Pesan
  -- keberadaan/status/scope generik (anti-enumerasi).
  if p_coupon_code is not null then
    select * into v_coupon from public.promo_coupons
    where code = p_coupon_code for update;
    if not found
       or not v_coupon.is_active
       or (v_coupon.starts_at is not null and v_coupon.starts_at > now())
       or (v_coupon.ends_at is not null and v_coupon.ends_at <= now())
       or not (v_coupon.scope = 'all'
               or (v_coupon.scope = 'personal'
                   and p_product_type = 'personal_package')
               or (v_coupon.scope = 'vendor'
                   and p_product_type = 'vendor_credit'))
       or (cardinality(v_coupon.product_codes) > 0
           and not (p_product_code = any (v_coupon.product_codes))) then
      raise exception 'COUPON_UNUSABLE: kode promo tidak dapat digunakan untuk order ini';
    end if;
    if v_payable <= 0 then
      raise exception 'COUPON_ZERO_PAYABLE: sisa bayar sudah Rp0, kode promo tidak diperlukan';
    end if;
    if v_payable < v_coupon.min_spend_idr then
      raise exception 'COUPON_MIN_SPEND: sisa bayar belum mencapai minimum kode promo';
    end if;
    select count(*) into v_total_used from public.promo_redemptions
    where coupon_id = v_coupon.id
      and status in ('reserved', 'consumed', 'refunded');
    if v_coupon.total_quota is not null
       and v_total_used >= v_coupon.total_quota then
      raise exception 'COUPON_QUOTA_EXHAUSTED: kuota kode promo sudah habis';
    end if;
    select count(*) into v_account_used from public.promo_redemptions
    where coupon_id = v_coupon.id
      and account_id = p_account_id
      and status in ('reserved', 'consumed', 'refunded');
    if v_coupon.per_account_quota is not null
       and v_account_used >= v_coupon.per_account_quota then
      raise exception 'COUPON_ACCOUNT_LIMIT: kode promo sudah mencapai batas pemakaian akun ini';
    end if;
    v_discount := case v_coupon.discount_type
      when 'percent' then floor(v_payable * v_coupon.discount_value / 100.0)::integer
      else v_coupon.discount_value end;
    if v_coupon.max_discount_idr is not null then
      v_discount := least(v_discount, v_coupon.max_discount_idr);
    end if;
    v_discount := greatest(0, least(v_discount, v_payable));
  end if;

  v_total := v_payable - v_discount;
  if p_expected_total_idr is not null
     and p_expected_total_idr <> v_total then
    raise exception 'QUOTE_STALE: total berubah sejak quote dibuat, muat ulang rincian';
  end if;

  v_quote_snapshot := jsonb_build_object(
    'productType', p_product_type,
    'productCode', p_product_code,
    'subtotalIdr', v_subtotal,
    'prorataCreditIdr', v_prorata,
    'payableBeforeDiscountIdr', v_payable,
    'discountIdr', v_discount,
    'totalIdr', v_total,
    'couponCode', p_coupon_code,
    'vendorConversion', v_conversion,
    'personalProrata', v_personal_snapshot,
    'vendorProrata', v_vendor_snapshot,
    'quotedAt', now());

  insert into public.orders (
    account_id, product_type, product_code, credits, amount_idr,
    subtotal_idr, prorata_credit_idr, discount_idr, coupon_id,
    coupon_code_snapshot, value_basis_idr, quote_snapshot,
    conversion_snapshot, invitation_id, payment_method,
    payment_reference, idempotency_key, expires_at,
    package_active_months, package_gallery_max,
    package_background_video, previous_package_code
  ) values (
    p_account_id, p_product_type, p_product_code, v_credits, v_total,
    v_subtotal, v_prorata, v_discount,
    case when p_coupon_code is null then null else v_coupon.id end,
    p_coupon_code, v_subtotal - v_discount, v_quote_snapshot,
    v_conversion_snapshot, p_invitation_id, p_payment_method,
    nullif(btrim(coalesce(p_payment_reference, '')), ''),
    p_idempotency_key,
    now() + case when p_coupon_code is not null or v_prorata > 0
                 then interval '24 hours' else interval '7 days' end,
    case when p_product_type = 'personal_package' then
      case p_product_code when 'sederhana' then 6
        when 'favorit' then 12 when 'premium' then 24 end end,
    case when p_product_type = 'personal_package' then
      case p_product_code when 'sederhana' then 10
        when 'favorit' then 30 when 'premium' then 50 end end,
    case when p_product_type = 'personal_package'
      then p_product_code = 'premium' end,
    v_previous_package
  )
  returning * into v_order;

  if p_coupon_code is not null then
    insert into public.promo_redemptions (
      coupon_id, order_id, account_id, status, discount_idr
    ) values (v_coupon.id, v_order.id, p_account_id, 'reserved', v_discount);
  end if;

  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (p_account_id, p_account_id, 'order_created',
          jsonb_build_object(
            'order_id', v_order.id,
            'product_type', p_product_type,
            'product_code', p_product_code,
            'credits', v_credits,
            'subtotal_idr', v_subtotal,
            'prorata_credit_idr', v_prorata,
            'discount_idr', v_discount,
            'amount_idr', v_total,
            'coupon_code', p_coupon_code,
            'vendor_conversion', v_conversion,
            'invitation_id', p_invitation_id));

  return jsonb_build_object('order', to_jsonb(v_order));
end;
$$;

-- =====================================================================
-- Konfirmasi vendor promo/prorata-aware. Menggantikan definisi
-- vendor_credits.sql; perilaku lama dipertahankan, ditambah:
-- order kedaluwarsa ditandai + reservasi dilepas (bukan exception agar
-- pelepasan tidak ikut rollback), snapshot konversi divalidasi ulang,
-- lot lama ditarik atomik, basis lot baru = subtotal - diskon kupon.
-- =====================================================================
create or replace function public.confirm_vendor_order(
  p_order_id uuid,
  p_actor_id uuid,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_account public.accounts%rowtype;
  v_lot public.vendor_credit_lots%rowtype;
  v_old_lot public.vendor_credit_lots%rowtype;
  v_invitation public.invitations%rowtype;
  v_upgraded boolean := false;
  v_snapshot_lot jsonb;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: order tidak ditemukan';
  end if;
  if v_order.payment_status = 'paid' then
    select * into v_lot from public.vendor_credit_lots where order_id = p_order_id;
    return jsonb_build_object('order', to_jsonb(v_order), 'lot', to_jsonb(v_lot),
                              'idempotent_replay', true);
  end if;
  if v_order.payment_status <> 'pending' then
    raise exception 'ORDER_NOT_PENDING: order sudah diputuskan';
  end if;
  if v_order.expires_at <= now() then
    update public.orders
    set payment_status = 'expired', updated_at = now()
    where id = p_order_id
    returning * into v_order;
    perform public.nimantra_release_promo_redemption(
      p_order_id, 'order kedaluwarsa sebelum konfirmasi');
    insert into public.account_audit_log (actor_id, account_id, action, after)
    values (p_actor_id, v_order.account_id, 'order_expired',
            jsonb_build_object('order_id', v_order.id,
                               'product_code', v_order.product_code));
    return jsonb_build_object('order', to_jsonb(v_order),
                              'result', 'expired');
  end if;

  select * into v_account from public.accounts
  where user_id = v_order.account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun pembeli tidak ditemukan';
  end if;

  -- Revalidasi snapshot konversi: saldo lot lama harus persis seperti
  -- saat quote/order. Berubah = quote basi, order tetap pending dan
  -- pembeli/admin harus batal + quote ulang (tidak dikonfirmasi pada
  -- angka lama).
  if v_order.conversion_snapshot is not null then
    for v_snapshot_lot in
      select value from jsonb_array_elements(
        coalesce(v_order.conversion_snapshot -> 'lots', '[]'::jsonb))
    loop
      select * into v_old_lot from public.vendor_credit_lots
      where id = (v_snapshot_lot ->> 'lotId')::uuid for update;
      if not found
         or v_old_lot.account_id is distinct from v_order.account_id
         or v_old_lot.source <> 'order'
         or v_old_lot.credits_remaining
              <> (v_snapshot_lot ->> 'creditsConverted')::integer
         or v_old_lot.expires_at <= now() then
        raise exception 'QUOTE_STALE: saldo kredit lama berubah sejak order dibuat, batalkan dan buat quote ulang';
      end if;
    end loop;
  end if;

  perform public.nimantra_consume_promo_redemption(
    p_order_id, v_order.account_id);

  insert into public.vendor_credit_lots (
    account_id, plan_code, source, order_id, credits_total,
    credits_remaining, price_idr, expires_at, created_by
  ) values (
    v_order.account_id, v_order.product_code, 'order', v_order.id,
    v_order.credits, v_order.credits,
    coalesce(v_order.value_basis_idr, v_order.amount_idr),
    now() + interval '12 months', p_actor_id
  )
  returning * into v_lot;

  insert into public.vendor_credit_ledger (
    account_id, lot_id, order_id, delta, source, actor_id
  ) values (v_order.account_id, v_lot.id, v_order.id, v_order.credits,
            'purchase', p_actor_id);

  -- Tarik lot lama yang dikonversi dalam transaksi yang sama.
  if v_order.conversion_snapshot is not null then
    for v_snapshot_lot in
      select value from jsonb_array_elements(
        coalesce(v_order.conversion_snapshot -> 'lots', '[]'::jsonb))
    loop
      update public.vendor_credit_lots
      set credits_remaining = credits_remaining
            - (v_snapshot_lot ->> 'creditsConverted')::integer,
          updated_at = now()
      where id = (v_snapshot_lot ->> 'lotId')::uuid
      returning * into v_old_lot;
      insert into public.vendor_credit_ledger (
        account_id, lot_id, order_id, delta, source, actor_id, reason
      ) values (
        v_order.account_id, v_old_lot.id, v_order.id,
        -(v_snapshot_lot ->> 'creditsConverted')::integer,
        'prorata_conversion', p_actor_id,
        'Kredit lama dikonversi ke bundle ' || v_order.product_code
          || ' (prorata upgrade).');
    end loop;
    insert into public.account_audit_log (actor_id, account_id, action, after, reason)
    values (p_actor_id, v_order.account_id, 'vendor_prorata_converted',
            jsonb_build_object(
              'order_id', v_order.id,
              'conversion', v_order.conversion_snapshot,
              'new_lot_id', v_lot.id),
            'Konversi prorata vendor: lot lama ditarik, lot bundle tujuan diterbitkan 12 bulan.');
  end if;

  update public.orders
  set payment_status = 'paid', confirmed_by = p_actor_id,
      confirmed_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), ''),
      updated_at = now()
  where id = p_order_id
  returning * into v_order;

  update public.accounts
  set status = case when status = 'pending_payment' then 'active' else status end,
      current_plan_code = v_order.product_code,
      plan_expires_at = greatest(coalesce(plan_expires_at, v_lot.expires_at), v_lot.expires_at),
      updated_at = now()
  where user_id = v_order.account_id;

  if v_order.invitation_id is not null then
    select * into v_invitation from public.invitations
    where id = v_order.invitation_id for update;
    if found and v_invitation.deleted_at is null
       and v_invitation.owner_id = v_order.account_id
       and v_invitation.entitlement_type = 'trial' then
      update public.vendor_credit_lots
      set credits_remaining = credits_remaining - 1, updated_at = now()
      where id = v_lot.id
      returning * into v_lot;

      update public.invitations
      set entitlement_type = 'vendor_plan',
          package_code = v_order.product_code,
          expires_at = now() + interval '12 months',
          guest_submissions_enabled = true,
          is_active = true,
          credit_lot_id = v_lot.id
      where id = v_invitation.id
      returning * into v_invitation;

      update public.accounts
      set trial_state = 'upgraded', updated_at = now()
      where user_id = v_order.account_id;

      insert into public.vendor_credit_ledger (
        account_id, lot_id, order_id, invitation_id, delta, source, actor_id
      ) values (v_order.account_id, v_lot.id, v_order.id, v_invitation.id,
                -1, 'trial_upgrade', p_actor_id);
      v_upgraded := true;
    end if;
  end if;

  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (p_actor_id, v_order.account_id, 'order_confirmed',
          jsonb_build_object('order_id', v_order.id, 'product_code', v_order.product_code,
                             'credits', v_order.credits,
                             'subtotal_idr', v_order.subtotal_idr,
                             'prorata_credit_idr', v_order.prorata_credit_idr,
                             'discount_idr', v_order.discount_idr,
                             'coupon_code', v_order.coupon_code_snapshot,
                             'amount_idr', v_order.amount_idr,
                             'trial_upgraded', v_upgraded),
          nullif(btrim(coalesce(p_note, '')), ''));

  return jsonb_build_object('order', to_jsonb(v_order), 'lot', to_jsonb(v_lot),
                            'trial_upgraded', v_upgraded);
end;
$$;

-- Konfirmasi pribadi promo/prorata-aware. Masa aktif hasil upgrade
-- selalu durasi paket baru penuh sejak aktivasi, termasuk total Rp0.
create or replace function public.confirm_personal_order(
  p_order_id uuid,
  p_actor_id uuid,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_account public.accounts%rowtype;
  v_invitation public.invitations%rowtype;
  v_rank_current integer;
  v_rank_target integer;
  v_gallery_count integer;
  v_activated boolean := false;
  v_snapshot_expires timestamptz;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: order tidak ditemukan';
  end if;
  if v_order.product_type <> 'personal_package' then
    raise exception 'INVALID_PLAN: order ini bukan paket pribadi';
  end if;
  if v_order.payment_status = 'paid' then
    return jsonb_build_object('order', to_jsonb(v_order),
                              'idempotent_replay', true);
  end if;
  if v_order.payment_status <> 'pending' then
    raise exception 'ORDER_NOT_PENDING: order sudah diputuskan';
  end if;
  if v_order.expires_at <= now() then
    update public.orders
    set payment_status = 'expired', updated_at = now()
    where id = p_order_id
    returning * into v_order;
    perform public.nimantra_release_promo_redemption(
      p_order_id, 'order kedaluwarsa sebelum konfirmasi');
    insert into public.account_audit_log (actor_id, account_id, action, after)
    values (p_actor_id, v_order.account_id, 'order_expired',
            jsonb_build_object('order_id', v_order.id,
                               'product_code', v_order.product_code));
    return jsonb_build_object('order', to_jsonb(v_order),
                              'result', 'expired');
  end if;

  select * into v_account from public.accounts
  where user_id = v_order.account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun pembeli tidak ditemukan';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;

  v_rank_target := case v_order.product_code
    when 'sederhana' then 1 when 'favorit' then 2 when 'premium' then 3
    else 0 end;

  if v_order.invitation_id is not null then
    select * into v_invitation from public.invitations
    where id = v_order.invitation_id for update;
    if not found
       or v_invitation.deleted_at is not null
       or v_invitation.owner_id is distinct from v_order.account_id then
      raise exception 'INVITATION_NOT_FOUND: undangan target tidak ditemukan';
    end if;
    v_rank_current := case v_invitation.package_code
      when 'sederhana' then 1 when 'favorit' then 2 when 'premium' then 3
      else 0 end;
    if not (v_invitation.entitlement_type = 'trial'
            or (v_invitation.entitlement_type = 'personal_package'
                and v_rank_target > v_rank_current)) then
      raise exception 'TARGET_CHANGED: undangan target sudah berubah, order perlu ditolak dan dibuat ulang';
    end if;
    -- Snapshot prorata harus masih persis: paket lama dan kedaluwarsanya
    -- tidak berubah sejak order dibuat (mis. diperpanjang admin).
    if v_order.quote_snapshot -> 'personalProrata' is not null
       and v_order.quote_snapshot -> 'personalProrata' <> 'null'::jsonb then
      v_snapshot_expires :=
        (v_order.quote_snapshot #>> '{personalProrata,expiresAt}')::timestamptz;
      if v_invitation.package_code is distinct from v_order.previous_package_code
         or v_invitation.expires_at is distinct from v_snapshot_expires then
        raise exception 'QUOTE_STALE: paket lama berubah sejak order dibuat, batalkan dan buat quote ulang';
      end if;
    end if;

    v_gallery_count := case
      when jsonb_typeof(v_invitation.content #> '{media,gallery}') = 'array'
        then jsonb_array_length(v_invitation.content #> '{media,gallery}')
      else 0 end;
    if v_gallery_count > v_order.package_gallery_max then
      raise exception 'GALLERY_LIMIT: galeri undangan melebihi batas paket';
    end if;
    if not v_order.package_background_video and (
      coalesce(btrim(v_invitation.content #>> '{media,heroVideo}'), '') <> ''
      or coalesce(btrim(v_invitation.content #>> '{media,galleryVideo}'), '') <> ''
    ) then
      raise exception 'VIDEO_NOT_ALLOWED: video hanya tersedia di Paket Premium';
    end if;

    update public.invitations
    set entitlement_type = 'personal_package',
        package_code = v_order.product_code,
        expires_at = now() + make_interval(months => v_order.package_active_months),
        guest_submissions_enabled = true,
        is_active = true,
        published_at = coalesce(published_at, now())
    where id = v_invitation.id
    returning * into v_invitation;
    v_activated := true;

    if v_account.trial_invitation_id = v_invitation.id then
      update public.accounts
      set trial_state = 'upgraded', updated_at = now()
      where user_id = v_order.account_id;
    end if;
  end if;

  perform public.nimantra_consume_promo_redemption(
    p_order_id, v_order.account_id);

  update public.orders
  set payment_status = 'paid', confirmed_by = p_actor_id,
      confirmed_at = now(),
      decision_note = nullif(btrim(coalesce(p_note, '')), ''),
      consumed_at = case when v_activated then now() else consumed_at end,
      consumed_invitation_id = case when v_activated
        then v_invitation.id else consumed_invitation_id end,
      updated_at = now()
  where id = p_order_id
  returning * into v_order;

  update public.accounts
  set status = case when status = 'pending_payment' then 'active' else status end,
      current_plan_code = v_order.product_code,
      plan_expires_at = greatest(
        coalesce(plan_expires_at, now() + make_interval(months => v_order.package_active_months)),
        now() + make_interval(months => v_order.package_active_months)),
      updated_at = now()
  where user_id = v_order.account_id;

  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (p_actor_id, v_order.account_id, 'personal_order_confirmed',
          jsonb_build_object('order_id', v_order.id,
                             'product_code', v_order.product_code,
                             'previous_package_code', v_order.previous_package_code,
                             'subtotal_idr', v_order.subtotal_idr,
                             'prorata_credit_idr', v_order.prorata_credit_idr,
                             'discount_idr', v_order.discount_idr,
                             'coupon_code', v_order.coupon_code_snapshot,
                             'amount_idr', v_order.amount_idr,
                             'invitation_id', v_order.invitation_id,
                             'activated', v_activated),
          case when v_order.amount_idr = 0
               then 'Order Rp0 teraktivasi dari nilai prorata/kupon; masa aktif paket baru penuh sejak aktivasi.'
               else nullif(btrim(coalesce(p_note, '')), '') end);

  return jsonb_build_object('order', to_jsonb(v_order),
                            'activated', v_activated);
end;
$$;

-- Tolak order: reservasi kupon dilepas.
create or replace function public.reject_vendor_order(
  p_order_id uuid,
  p_actor_id uuid,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: order tidak ditemukan';
  end if;
  if v_order.payment_status = 'rejected' then
    return jsonb_build_object('order', to_jsonb(v_order), 'idempotent_replay', true);
  end if;
  if v_order.payment_status <> 'pending' then
    raise exception 'ORDER_NOT_PENDING: order sudah diputuskan';
  end if;

  update public.orders
  set payment_status = 'rejected', rejected_by = p_actor_id,
      rejected_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), ''),
      updated_at = now()
  where id = p_order_id
  returning * into v_order;

  perform public.nimantra_release_promo_redemption(
    p_order_id, 'order ditolak admin utama');

  update public.accounts a
  set status = 'active', updated_at = now()
  where a.user_id = v_order.account_id
    and a.status = 'pending_payment'
    and not exists (
      select 1 from public.orders o
      where o.account_id = a.user_id and o.payment_status = 'pending'
    );

  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (p_actor_id, v_order.account_id, 'order_rejected',
          jsonb_build_object('order_id', v_order.id, 'product_code', v_order.product_code,
                             'coupon_code', v_order.coupon_code_snapshot),
          nullif(btrim(coalesce(p_note, '')), ''));

  return jsonb_build_object('order', to_jsonb(v_order));
end;
$$;

-- Batalkan order sendiri: reservasi kupon dilepas.
create or replace function public.cancel_vendor_order(
  p_order_id uuid,
  p_account_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.account_id is distinct from p_account_id then
    raise exception 'ORDER_NOT_FOUND: order tidak ditemukan';
  end if;
  if v_order.payment_status = 'cancelled' then
    return jsonb_build_object('order', to_jsonb(v_order), 'idempotent_replay', true);
  end if;
  if v_order.payment_status <> 'pending' then
    raise exception 'ORDER_NOT_PENDING: order sudah diputuskan';
  end if;

  update public.orders
  set payment_status = 'cancelled', updated_at = now()
  where id = p_order_id
  returning * into v_order;

  perform public.nimantra_release_promo_redemption(
    p_order_id, 'order dibatalkan pembeli');

  update public.accounts a
  set status = 'active', updated_at = now()
  where a.user_id = p_account_id
    and a.status = 'pending_payment'
    and not exists (
      select 1 from public.orders o
      where o.account_id = a.user_id and o.payment_status = 'pending'
    );

  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (p_account_id, p_account_id, 'order_cancelled',
          jsonb_build_object('order_id', v_order.id, 'product_code', v_order.product_code,
                             'coupon_code', v_order.coupon_code_snapshot));

  return jsonb_build_object('order', to_jsonb(v_order));
end;
$$;

-- =====================================================================
-- Webhook Xendit promo/prorata-aware. Menggantikan definisi
-- xendit_gateway.sql; token, dedupe, nominal persis total akhir, dan
-- pembayaran terlambat dipertahankan. Ditambah: kedaluwarsa melepas
-- reservasi, refund penuh menandai redemption refunded (kuota tetap
-- terpakai) dan membalik konversi vendor secara aman, refund sebagian
-- tidak melepas apa pun, quote basi saat pembayaran masuk dicatat
-- untuk keputusan admin utama (tidak diaktifkan pada angka lama).
-- =====================================================================
create or replace function public.apply_xendit_webhook(
  p_event_key text,
  p_invoice_id text,
  p_external_id text,
  p_order_id uuid,
  p_status text,
  p_amount_idr integer,
  p_paid_amount_idr integer,
  p_refund_amount_idr integer,
  p_payment_method text,
  p_payment_channel text,
  p_is_refund boolean,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_event public.payment_webhook_events%rowtype;
  v_result text;
  v_late boolean := false;
  v_confirm jsonb;
  v_lot public.vendor_credit_lots%rowtype;
  v_old_lot public.vendor_credit_lots%rowtype;
  v_remaining integer;
  v_snapshot_lot jsonb;
  v_restored_expiry timestamptz;
begin
  insert into public.payment_webhook_events (
    gateway, event_key, order_id, invoice_id, external_id, status,
    amount_idr, paid_amount_idr, payload
  ) values (
    'xendit', p_event_key, p_order_id, p_invoice_id, p_external_id,
    p_status, p_amount_idr, p_paid_amount_idr, coalesce(p_payload, '{}'::jsonb)
  )
  on conflict (gateway, event_key) do nothing
  returning * into v_event;
  if not found then
    return jsonb_build_object('result', 'duplicate');
  end if;

  if p_order_id is null then
    v_result := 'unknown_order';
    update public.payment_webhook_events
    set result = v_result, processed_at = now() where id = v_event.id;
    return jsonb_build_object('result', v_result);
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    v_result := 'unknown_order';
    update public.payment_webhook_events
    set result = v_result, processed_at = now() where id = v_event.id;
    return jsonb_build_object('result', v_result);
  end if;

  if v_order.gateway_invoice_id is not null
     and p_invoice_id is not null
     and v_order.gateway_invoice_id <> p_invoice_id then
    v_result := 'amount_mismatch';
    insert into public.account_audit_log (actor_id, account_id, action, after, reason)
    values (null, v_order.account_id, 'xendit_webhook_invoice_mismatch',
            jsonb_build_object('order_id', v_order.id,
                               'expected_invoice_id', v_order.gateway_invoice_id,
                               'received_invoice_id', p_invoice_id),
            'Webhook Xendit untuk invoice yang tidak cocok; tidak diaktifkan.');
    update public.payment_webhook_events
    set result = v_result, processed_at = now() where id = v_event.id;
    return jsonb_build_object('result', v_result, 'order', to_jsonb(v_order));
  end if;

  update public.orders
  set gateway = 'xendit',
      gateway_invoice_id = coalesce(gateway_invoice_id, p_invoice_id),
      gateway_external_id = coalesce(gateway_external_id, p_external_id),
      gateway_status = p_status,
      gateway_payment_method = coalesce(p_payment_method, gateway_payment_method),
      gateway_payment_channel = coalesce(p_payment_channel, gateway_payment_channel),
      updated_at = now()
  where id = v_order.id
  returning * into v_order;

  if p_is_refund or p_status in ('REFUNDED', 'PARTIALLY_REFUNDED') then
    if v_order.payment_status = 'refunded' then
      v_result := 'refunded';
    elsif v_order.payment_status <> 'paid' then
      v_result := 'recorded';
    elsif coalesce(p_refund_amount_idr, v_order.amount_idr) < v_order.amount_idr then
      -- Refund sebagian: catat saja. Redemption tetap consumed dan
      -- konversi prorata tidak dibalik tanpa keputusan admin utama.
      update public.orders
      set refund_amount_idr = coalesce(refund_amount_idr, 0)
            + coalesce(p_refund_amount_idr, 0),
          decision_note = 'Refund sebagian dari Xendit; perlu keputusan admin utama.',
          refund_review_required = true,
          updated_at = now()
      where id = v_order.id
      returning * into v_order;
      insert into public.account_audit_log (actor_id, account_id, action, after, reason)
      values (null, v_order.account_id, 'xendit_partial_refund',
              jsonb_build_object('order_id', v_order.id,
                                 'refund_amount_idr', p_refund_amount_idr,
                                 'amount_idr', v_order.amount_idr,
                                 'coupon_code', v_order.coupon_code_snapshot),
              'Refund sebagian Xendit dicatat; hak, redemption kupon, dan konversi prorata tidak diubah otomatis.');
      v_result := 'partial_refund_recorded';
    else
      update public.orders
      set payment_status = 'refunded',
          refunded_at = now(),
          refund_amount_idr = coalesce(p_refund_amount_idr, amount_idr),
          updated_at = now()
      where id = v_order.id
      returning * into v_order;

      -- Redemption refund penuh tetap menghabiskan kuota: kode yang
      -- sama tidak bisa dipakai ulang setelah uang kembali.
      update public.promo_redemptions
      set status = 'refunded', refunded_at = now(), updated_at = now()
      where order_id = v_order.id and status = 'consumed';

      if v_order.product_type = 'vendor_credit' then
        select * into v_lot from public.vendor_credit_lots
        where order_id = v_order.id for update;
        if v_order.conversion_snapshot is not null then
          if found and v_lot.credits_remaining >= v_lot.credits_total then
            -- Lot tujuan belum dipakai: tarik penuh dan pulihkan lot
            -- lama dengan sisa masa berlaku saat konversi.
            v_remaining := v_lot.credits_remaining;
            update public.vendor_credit_lots
            set credits_remaining = 0, updated_at = now()
            where id = v_lot.id;
            insert into public.vendor_credit_ledger (
              account_id, lot_id, order_id, delta, source, actor_id, reason
            ) values (v_order.account_id, v_lot.id, v_order.id,
                      -v_remaining, 'refund', null,
                      'Refund penuh Xendit; lot bundle hasil konversi ditarik.');
            for v_snapshot_lot in
              select value from jsonb_array_elements(
                coalesce(v_order.conversion_snapshot -> 'lots', '[]'::jsonb))
            loop
              v_restored_expiry := greatest(
                (v_snapshot_lot ->> 'expiresAt')::timestamptz,
                now() + ((v_snapshot_lot ->> 'expiresAt')::timestamptz
                         - coalesce(v_order.confirmed_at, now())));
              update public.vendor_credit_lots
              set credits_remaining = credits_remaining
                    + (v_snapshot_lot ->> 'creditsConverted')::integer,
                  expires_at = greatest(expires_at, v_restored_expiry),
                  updated_at = now()
              where id = (v_snapshot_lot ->> 'lotId')::uuid
              returning * into v_old_lot;
              insert into public.vendor_credit_ledger (
                account_id, lot_id, order_id, delta, source, actor_id, reason
              ) values (
                v_order.account_id, v_old_lot.id, v_order.id,
                (v_snapshot_lot ->> 'creditsConverted')::integer,
                'prorata_reversal', null,
                'Refund penuh Xendit; konversi prorata dibalik, kredit lama dipulihkan.');
            end loop;
            insert into public.account_audit_log (actor_id, account_id, action, after, reason)
            values (null, v_order.account_id, 'vendor_prorata_reversed',
                    jsonb_build_object('order_id', v_order.id,
                                       'conversion', v_order.conversion_snapshot),
                    'Refund penuh membalik konversi prorata vendor secara atomik.');
          else
            -- Kredit tujuan sudah dipakai: jangan saldo negatif diam-
            -- diam, tandai perlu keputusan admin utama.
            update public.orders
            set refund_review_required = true,
                decision_note = 'Refund penuh Xendit tetapi kredit bundle hasil konversi sudah dipakai; perlu keputusan admin utama.',
                updated_at = now()
            where id = v_order.id
            returning * into v_order;
            insert into public.account_audit_log (actor_id, account_id, action, after, reason)
            values (null, v_order.account_id, 'vendor_prorata_refund_review',
                    jsonb_build_object('order_id', v_order.id,
                                       'conversion', v_order.conversion_snapshot,
                                       'lot_remaining', v_lot.credits_remaining,
                                       'lot_total', v_lot.credits_total),
                    'Kredit tujuan konversi sudah dipakai; saldo tidak diubah otomatis, perlu keputusan admin utama.');
          end if;
        elsif found and v_lot.credits_remaining > 0 then
          v_remaining := v_lot.credits_remaining;
          update public.vendor_credit_lots
          set credits_remaining = 0, updated_at = now()
          where id = v_lot.id;
          insert into public.vendor_credit_ledger (
            account_id, lot_id, order_id, delta, source, actor_id, reason
          ) values (v_order.account_id, v_lot.id, v_order.id,
                    -v_remaining, 'refund', null,
                    'Refund penuh Xendit; sisa kredit ditarik.');
        end if;
      elsif v_order.consumed_invitation_id is not null then
        update public.invitations
        set is_active = false, guest_submissions_enabled = false
        where id = v_order.consumed_invitation_id
          and owner_id = v_order.account_id;
      end if;

      insert into public.account_audit_log (actor_id, account_id, action, after, reason)
      values (null, v_order.account_id, 'xendit_refund',
              jsonb_build_object('order_id', v_order.id,
                                 'refund_amount_idr', v_order.refund_amount_idr,
                                 'amount_idr', v_order.amount_idr,
                                 'coupon_code', v_order.coupon_code_snapshot,
                                 'refund_review_required', v_order.refund_review_required),
              'Refund penuh Xendit; hak order ini ditarik dan redemption kupon tetap menghabiskan kuota.');
      v_result := 'refunded';
    end if;

  elsif p_status in ('PAID', 'SETTLED') then
    if v_order.payment_status = 'paid' then
      v_result := 'already_paid';
    elsif v_order.payment_status = 'refunded' then
      v_result := 'recorded';
    elsif coalesce(p_paid_amount_idr, p_amount_idr) is distinct from v_order.amount_idr then
      insert into public.account_audit_log (actor_id, account_id, action, after, reason)
      values (null, v_order.account_id, 'xendit_amount_mismatch',
              jsonb_build_object('order_id', v_order.id,
                                 'expected_amount_idr', v_order.amount_idr,
                                 'paid_amount_idr', p_paid_amount_idr),
              'Nominal webhook Xendit tidak sama dengan total akhir order; tidak diaktifkan.');
      v_result := 'amount_mismatch';
    else
      v_late := v_order.payment_status <> 'pending';
      if v_late or v_order.expires_at <= now() then
        update public.orders
        set payment_status = 'pending',
            expires_at = greatest(expires_at, now() + interval '1 day'),
            updated_at = now()
        where id = v_order.id
        returning * into v_order;
      end if;
      update public.orders
      set gateway_paid_amount_idr = coalesce(p_paid_amount_idr, p_amount_idr),
          payment_reference = coalesce(payment_reference, p_invoice_id)
      where id = v_order.id;

      begin
        if v_order.product_type = 'personal_package' then
          v_confirm := public.confirm_personal_order(
            v_order.id, null, 'Pembayaran Xendit terverifikasi webhook.');
        else
          v_confirm := public.confirm_vendor_order(
            v_order.id, null, 'Pembayaran Xendit terverifikasi webhook.');
        end if;
      exception when others then
        if sqlerrm like 'QUOTE_STALE:%' or sqlerrm like 'TARGET_CHANGED:%' then
          -- Uang masuk tetapi snapshot prorata/saldo berubah: jangan
          -- aktifkan pada angka lama, tandai untuk admin utama.
          update public.orders
          set decision_note = 'Pembayaran Xendit masuk tetapi quote prorata basi; perlu keputusan admin utama (quote ulang/refund).',
              refund_review_required = true,
              updated_at = now()
          where id = v_order.id
          returning * into v_order;
          insert into public.account_audit_log (actor_id, account_id, action, after, reason)
          values (null, v_order.account_id, 'xendit_paid_quote_stale',
                  jsonb_build_object('order_id', v_order.id,
                                     'amount_idr', v_order.amount_idr,
                                     'error', sqlerrm),
                  'Pembayaran Xendit terverifikasi tetapi snapshot prorata berubah; tidak diaktifkan pada angka lama.');
          v_result := 'quote_stale_needs_admin';
          update public.payment_webhook_events
          set result = v_result, processed_at = now() where id = v_event.id;
          return jsonb_build_object('result', v_result,
                                    'order', to_jsonb(v_order));
        end if;
        raise;
      end;
      select * into v_order from public.orders where id = v_order.id;
      if v_late then
        insert into public.account_audit_log (actor_id, account_id, action, after, reason)
        values (null, v_order.account_id, 'xendit_late_payment_activated',
                jsonb_build_object('order_id', v_order.id,
                                   'amount_idr', v_order.amount_idr),
                'Pembayaran Xendit diterima setelah order tidak pending; tetap diaktifkan.');
      end if;
      v_result := 'activated';
    end if;

  elsif p_status = 'EXPIRED' then
    if v_order.payment_status = 'pending' then
      update public.orders
      set payment_status = 'expired', updated_at = now()
      where id = v_order.id
      returning * into v_order;
      perform public.nimantra_release_promo_redemption(
        v_order.id, 'invoice Xendit kedaluwarsa');
      insert into public.account_audit_log (actor_id, account_id, action, after)
      values (null, v_order.account_id, 'xendit_invoice_expired',
              jsonb_build_object('order_id', v_order.id,
                                 'invoice_id', p_invoice_id));
      v_result := 'expired';
    else
      v_result := 'already_expired';
    end if;
  else
    v_result := 'recorded';
  end if;

  update public.payment_webhook_events
  set result = v_result, processed_at = now() where id = v_event.id;
  return jsonb_build_object('result', v_result, 'order', to_jsonb(v_order));
end;
$$;

-- =====================================================================
-- CRUD kupon admin utama (atomik + audit). Route memeriksa
-- requireSuperAdmin; RPC memvalidasi ulang definisi dan aktor.
-- =====================================================================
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
  if not found or v_actor.role <> 'super_admin' then
    raise exception 'NOT_SUPER_ADMIN: khusus admin utama';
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

-- Hanya service role yang boleh menjalankan RPC Batch 4.
revoke all on function public.nimantra_product_price_idr(text),
  public.nimantra_vendor_plan_credits(text),
  public.nimantra_vendor_plan_rank(text),
  public.nimantra_release_promo_redemption(uuid, text),
  public.nimantra_consume_promo_redemption(uuid, uuid),
  public.nimantra_expire_stale_pending_orders(uuid, text),
  public.create_checkout_order(uuid, text, text, uuid, text, text, text, text, text, integer),
  public.admin_upsert_promo_coupon(uuid, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.nimantra_product_price_idr(text),
  public.nimantra_vendor_plan_credits(text),
  public.nimantra_vendor_plan_rank(text),
  public.nimantra_release_promo_redemption(uuid, text),
  public.nimantra_consume_promo_redemption(uuid, uuid),
  public.nimantra_expire_stale_pending_orders(uuid, text),
  public.create_checkout_order(uuid, text, text, uuid, text, text, text, text, text, integer),
  public.admin_upsert_promo_coupon(uuid, uuid, jsonb)
  to service_role;
revoke all on function public.confirm_vendor_order(uuid, uuid, text),
  public.confirm_personal_order(uuid, uuid, text),
  public.reject_vendor_order(uuid, uuid, text),
  public.cancel_vendor_order(uuid, uuid),
  public.apply_xendit_webhook(text, text, text, uuid, text, integer, integer, integer, text, text, boolean, jsonb)
  from public, anon, authenticated;
grant execute on function public.confirm_vendor_order(uuid, uuid, text),
  public.confirm_personal_order(uuid, uuid, text),
  public.reject_vendor_order(uuid, uuid, text),
  public.cancel_vendor_order(uuid, uuid),
  public.apply_xendit_webhook(text, text, text, uuid, text, integer, integer, integer, text, text, boolean, jsonb)
  to service_role;

-- Verifikasi: kupon (harus 0 sebelum admin membuat), redemption per
-- status, order dengan breakdown, order konversi prorata.
select
  (select count(*) from public.promo_coupons) as kupon,
  (select count(*) from public.promo_coupons where is_active) as kupon_aktif,
  (select count(*) from public.promo_redemptions
    where status = 'reserved') as redemption_reservasi,
  (select count(*) from public.promo_redemptions
    where status = 'consumed') as redemption_terpakai,
  (select count(*) from public.orders
    where subtotal_idr is not null) as order_breakdown,
  (select count(*) from public.orders
    where conversion_snapshot is not null) as order_konversi_prorata,
  (select count(*) from public.orders
    where refund_review_required) as refund_perlu_keputusan_admin;
