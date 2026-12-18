-- Nimantra Tahap 4: kredit vendor prabayar, order manual, ledger, audit.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH
-- accounts_foundation.sql + backfill dan trial_enforcement.sql.
-- Aman dijalankan ulang.
--
-- Model Opsi A: kredit TIDAK hangus bulanan. Setiap pembelian menjadi
-- satu "lot" kredit yang berlaku 12 bulan; pemakaian mengambil lot yang
-- paling dulu kedaluwarsa (FIFO). Undangan klien aktif 12 bulan sejak
-- dibuat/diupgrade, terlepas dari sisa kredit vendor.
--
-- Semua mutasi kredit/order berjalan lewat fungsi RPC di bawah yang
-- hanya boleh dieksekusi service role dari route server. Browser tidak
-- pernah memegang service role dan tidak bisa memanggil fungsi ini
-- dengan anon key / token member.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Order pembayaran manual
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(user_id) on delete restrict,
  product_type text not null default 'vendor_credit'
    check (product_type in ('vendor_credit')),
  product_code text not null
    check (product_code in ('starter', 'bronze', 'silver', 'gold')),
  credits integer not null check (credits > 0),
  amount_idr integer not null check (amount_idr > 0),
  -- Undangan trial target upgrade (opsional). Saat pembayaran
  -- dikonfirmasi, 1 kredit langsung dipakai menghidupkan undangan ini.
  invitation_id uuid references public.invitations(id) on delete set null,
  payment_method text not null default 'manual_transfer'
    check (payment_method in ('manual_transfer', 'qris_manual')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'rejected', 'expired', 'cancelled')),
  payment_reference text,
  idempotency_key text not null,
  confirmed_by uuid references public.accounts(user_id) on delete set null,
  confirmed_at timestamptz,
  rejected_by uuid references public.accounts(user_id) on delete set null,
  rejected_at timestamptz,
  decision_note text,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, idempotency_key)
);

-- ---------------------------------------------------------------------
-- Lot kredit: satu baris per pembelian/pemberian, FIFO saat dipakai
-- ---------------------------------------------------------------------
create table if not exists public.vendor_credit_lots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(user_id) on delete restrict,
  plan_code text not null
    check (plan_code in ('starter', 'bronze', 'silver', 'gold', 'manual')),
  source text not null
    check (source in ('order', 'manual_grant', 'manual_adjustment')),
  order_id uuid unique references public.orders(id) on delete restrict,
  credits_total integer not null check (credits_total > 0),
  credits_remaining integer not null
    check (credits_remaining >= 0 and credits_remaining <= credits_total),
  price_idr integer not null default 0 check (price_idr >= 0),
  expires_at timestamptz not null,
  created_by uuid references public.accounts(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Ledger kredit: jejak permanen, tidak hilang saat undangan dihapus
-- ---------------------------------------------------------------------
create table if not exists public.vendor_credit_ledger (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(user_id) on delete restrict,
  lot_id uuid references public.vendor_credit_lots(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  invitation_id uuid references public.invitations(id) on delete restrict,
  delta integer not null check (delta <> 0),
  source text not null
    check (source in ('purchase', 'create', 'trial_upgrade', 'manual_grant', 'manual_adjustment')),
  actor_id uuid references public.accounts(user_id) on delete set null,
  reason text,
  idempotency_key text,
  created_at timestamptz not null default now()
);

create unique index if not exists vendor_credit_ledger_invitation_source_key
  on public.vendor_credit_ledger (invitation_id, source)
  where invitation_id is not null and source in ('create', 'trial_upgrade');
create unique index if not exists vendor_credit_ledger_order_source_key
  on public.vendor_credit_ledger (order_id, source)
  where order_id is not null and source = 'purchase';
create unique index if not exists vendor_credit_ledger_idempotency_key
  on public.vendor_credit_ledger (idempotency_key)
  where idempotency_key is not null;

-- ---------------------------------------------------------------------
-- Audit log perubahan akun oleh admin utama / sistem
-- ---------------------------------------------------------------------
create table if not exists public.account_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.accounts(user_id) on delete set null,
  account_id uuid not null references public.accounts(user_id) on delete restrict,
  action text not null,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);

-- Kolom undangan untuk kredit + idempotensi pembuatan.
alter table public.invitations
  add column if not exists credit_lot_id uuid
    references public.vendor_credit_lots(id) on delete set null,
  add column if not exists idempotency_key text;

create unique index if not exists invitations_owner_idempotency_key
  on public.invitations (owner_id, idempotency_key)
  where owner_id is not null and idempotency_key is not null;

-- Perluas kode plan yang sah: starter (Opsi A) dan manual (kredit
-- penyesuaian admin tanpa plan). Constraint lama diganti, bukan ditumpuk.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.accounts'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%current_plan_code%'
  loop
    execute format('alter table public.accounts drop constraint %I', c.conname);
  end loop;
  alter table public.accounts
    add constraint accounts_current_plan_code_check
    check (current_plan_code is null
      or current_plan_code in ('starter', 'bronze', 'silver', 'gold', 'manual'));

  for c in
    select conname from pg_constraint
    where conrelid = 'public.invitations'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%package_code%'
  loop
    execute format('alter table public.invitations drop constraint %I', c.conname);
  end loop;
  alter table public.invitations
    add constraint invitations_package_code_check
    check (package_code is null
      or package_code in ('trial', 'sederhana', 'favorit', 'premium',
                          'starter', 'bronze', 'silver', 'gold', 'manual', 'internal'));
end $$;

create index if not exists orders_account_status_idx
  on public.orders (account_id, payment_status, created_at desc);
create index if not exists orders_status_created_idx
  on public.orders (payment_status, created_at desc);
create index if not exists vendor_credit_lots_account_expiry_idx
  on public.vendor_credit_lots (account_id, expires_at)
  where credits_remaining > 0;
create index if not exists vendor_credit_ledger_account_created_idx
  on public.vendor_credit_ledger (account_id, created_at desc);
create index if not exists account_audit_log_account_created_idx
  on public.account_audit_log (account_id, created_at desc);

-- RLS aktif TANPA policy publik di semua tabel tahap ini: saldo kredit,
-- order, dan audit tidak boleh dibaca anon key maupun token member.
-- Akses hanya lewat route server service-role setelah hak diperiksa.
alter table public.orders enable row level security;
alter table public.vendor_credit_lots enable row level security;
alter table public.vendor_credit_ledger enable row level security;
alter table public.account_audit_log enable row level security;

revoke all on public.orders, public.vendor_credit_lots,
  public.vendor_credit_ledger, public.account_audit_log
  from public, anon, authenticated;
grant all on public.orders, public.vendor_credit_lots,
  public.vendor_credit_ledger, public.account_audit_log
  to service_role;

-- =====================================================================
-- Fungsi transaksional. Pola kunci yang konsisten untuk menghindari
-- deadlock: baris accounts pemilik dikunci lebih dulu, baru lot/order/
-- undangan. Dua request bersamaan untuk akun yang sama antre di kunci
-- accounts, jadi saldo tidak bisa ditembus.
-- =====================================================================

-- Buat undangan vendor memakai tepat 1 kredit (FIFO).
create or replace function public.create_vendor_invitation(
  p_account_id uuid,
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
  v_account public.accounts%rowtype;
  v_lot public.vendor_credit_lots%rowtype;
  v_invitation public.invitations%rowtype;
  v_gallery_count integer;
begin
  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if v_account.role <> 'member' or v_account.account_kind is distinct from 'vendor' then
    raise exception 'NOT_VENDOR: hanya akun vendor yang memakai kredit';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;
  if v_account.status <> 'active' then
    raise exception 'ACCOUNT_NOT_ACTIVE: akun belum aktif';
  end if;

  -- Idempotensi: retry dengan kunci yang sama mengembalikan undangan
  -- asal tanpa memotong kredit lagi.
  if p_idempotency_key is not null then
    select * into v_invitation from public.invitations
    where owner_id = p_account_id and idempotency_key = p_idempotency_key;
    if found then
      return to_jsonb(v_invitation) || jsonb_build_object('idempotent_replay', true);
    end if;
  end if;

  -- Pertahanan berlapis: batas galeri vendor 50 foto juga di database.
  v_gallery_count := case
    when jsonb_typeof(p_content -> 'media' -> 'gallery') = 'array'
      then jsonb_array_length(p_content -> 'media' -> 'gallery')
    else 0
  end;
  if v_gallery_count > 50 then
    raise exception 'GALLERY_LIMIT: galeri maksimal 50 foto per undangan';
  end if;

  -- Slug tidak boleh dipakai ulang, termasuk undangan terhapus, agar
  -- tautan lama tidak berpindah pemilik. Dicek sebelum kredit dipotong.
  if exists (select 1 from public.invitations where slug = p_slug) then
    raise exception 'SLUG_TAKEN: slug sudah dipakai';
  end if;

  select * into v_lot from public.vendor_credit_lots
  where account_id = p_account_id
    and credits_remaining > 0
    and expires_at > now()
  order by expires_at asc, created_at asc
  limit 1
  for update;
  if not found then
    raise exception 'INSUFFICIENT_CREDIT: kredit undangan habis atau kedaluwarsa';
  end if;

  begin
    insert into public.invitations (
      slug, template_version, content, is_active, owner_id,
      entitlement_type, package_code, expires_at, published_at,
      guest_submissions_enabled, credit_lot_id, idempotency_key
    ) values (
      p_slug, p_template_version, p_content, coalesce(p_is_active, true),
      p_account_id, 'vendor_plan', v_lot.plan_code,
      now() + interval '12 months', now(), true, v_lot.id, p_idempotency_key
    )
    returning * into v_invitation;
  exception when unique_violation then
    -- Slug bentrok (atau kunci idempotensi balapan): transaksi batal,
    -- kredit tidak terpotong.
    raise exception 'SLUG_TAKEN: slug sudah dipakai';
  end;

  update public.vendor_credit_lots
  set credits_remaining = credits_remaining - 1, updated_at = now()
  where id = v_lot.id;

  insert into public.vendor_credit_ledger (
    account_id, lot_id, invitation_id, delta, source, actor_id
  ) values (p_account_id, v_lot.id, v_invitation.id, -1, 'create', p_account_id);

  return to_jsonb(v_invitation);
end;
$$;

-- Upgrade undangan trial vendor memakai 1 kredit yang sudah dimiliki.
create or replace function public.upgrade_trial_with_credit(
  p_account_id uuid,
  p_invitation_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_lot public.vendor_credit_lots%rowtype;
  v_invitation public.invitations%rowtype;
begin
  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if v_account.status <> 'active' then
    raise exception 'ACCOUNT_NOT_ACTIVE: akun belum aktif';
  end if;

  select * into v_invitation from public.invitations
  where id = p_invitation_id for update;
  if not found or v_invitation.deleted_at is not null
     or v_invitation.owner_id is distinct from p_account_id then
    raise exception 'INVITATION_NOT_FOUND: undangan tidak ditemukan';
  end if;
  -- Idempoten: sudah ter-upgrade berarti kredit sudah pernah terpotong
  -- (ledger unik invitation+source menjaganya), jangan potong lagi.
  if v_invitation.entitlement_type = 'vendor_plan' then
    return to_jsonb(v_invitation) || jsonb_build_object('idempotent_replay', true);
  end if;
  if v_invitation.entitlement_type <> 'trial' then
    raise exception 'NOT_TRIAL: hanya undangan trial yang bisa di-upgrade dengan kredit';
  end if;

  select * into v_lot from public.vendor_credit_lots
  where account_id = p_account_id
    and credits_remaining > 0
    and expires_at > now()
  order by expires_at asc, created_at asc
  limit 1
  for update;
  if not found then
    raise exception 'INSUFFICIENT_CREDIT: kredit undangan habis atau kedaluwarsa';
  end if;

  update public.vendor_credit_lots
  set credits_remaining = credits_remaining - 1, updated_at = now()
  where id = v_lot.id;

  update public.invitations
  set entitlement_type = 'vendor_plan',
      package_code = v_lot.plan_code,
      expires_at = now() + interval '12 months',
      guest_submissions_enabled = true,
      is_active = true,
      credit_lot_id = v_lot.id
  where id = p_invitation_id
  returning * into v_invitation;

  update public.accounts
  set trial_state = 'upgraded', updated_at = now()
  where user_id = p_account_id;

  insert into public.vendor_credit_ledger (
    account_id, lot_id, invitation_id, delta, source, actor_id
  ) values (p_account_id, v_lot.id, p_invitation_id, -1, 'trial_upgrade', p_account_id);

  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (p_account_id, p_account_id, 'trial_upgraded_with_credit',
          jsonb_build_object('invitation_id', p_invitation_id, 'lot_id', v_lot.id));

  return to_jsonb(v_invitation);
end;
$$;

-- Konfirmasi pembayaran order oleh admin utama: lot kredit terbit,
-- akun aktif, dan bila order menargetkan undangan trial, 1 kredit
-- langsung dipakai menghidupkannya. Idempoten untuk order paid.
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
  v_invitation public.invitations%rowtype;
  v_upgraded boolean := false;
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

  select * into v_account from public.accounts
  where user_id = v_order.account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun pembeli tidak ditemukan';
  end if;

  insert into public.vendor_credit_lots (
    account_id, plan_code, source, order_id, credits_total,
    credits_remaining, price_idr, expires_at, created_by
  ) values (
    v_order.account_id, v_order.product_code, 'order', v_order.id,
    v_order.credits, v_order.credits, v_order.amount_idr,
    now() + interval '12 months', p_actor_id
  )
  returning * into v_lot;

  insert into public.vendor_credit_ledger (
    account_id, lot_id, order_id, delta, source, actor_id
  ) values (v_order.account_id, v_lot.id, v_order.id, v_order.credits,
            'purchase', p_actor_id);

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

  -- Target upgrade trial: pakai 1 kredit dari lot yang baru terbit.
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
                             'credits', v_order.credits, 'amount_idr', v_order.amount_idr,
                             'trial_upgraded', v_upgraded),
          nullif(btrim(coalesce(p_note, '')), ''));

  return jsonb_build_object('order', to_jsonb(v_order), 'lot', to_jsonb(v_lot),
                            'trial_upgraded', v_upgraded);
end;
$$;

-- Tolak pembayaran order. Idempoten untuk order rejected.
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

  -- Akun yang menunggu pembayaran order ini kembali bisa memakai trial /
  -- memilih plan lain, kecuali masih ada order pending lain.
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
          jsonb_build_object('order_id', v_order.id, 'product_code', v_order.product_code),
          nullif(btrim(coalesce(p_note, '')), ''));

  return jsonb_build_object('order', to_jsonb(v_order));
end;
$$;

-- Batalkan order pending milik sendiri. Idempoten untuk cancelled.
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
          jsonb_build_object('order_id', v_order.id, 'product_code', v_order.product_code));

  return jsonb_build_object('order', to_jsonb(v_order));
end;
$$;

-- Penyesuaian kredit manual admin utama. Delta positif membuat lot
-- manual 12 bulan; delta negatif memotong FIFO dan tidak boleh
-- membuat saldo minus. Alasan wajib, tercatat di ledger + audit.
create or replace function public.adjust_vendor_credit(
  p_account_id uuid,
  p_actor_id uuid,
  p_delta integer,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_lot public.vendor_credit_lots%rowtype;
  v_remaining integer;
  v_take integer;
  v_balance integer;
begin
  if p_delta = 0 or abs(p_delta) > 1000 then
    raise exception 'INVALID_DELTA: penyesuaian harus 1..1000 kredit';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan penyesuaian wajib diisi';
  end if;

  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;

  -- Penyesuaian negatif menulis kunci per lot (kunci:lot_id), jadi
  -- replay dikenali dari kunci persis maupun turunannya.
  if p_idempotency_key is not null and exists (
    select 1 from public.vendor_credit_ledger
    where idempotency_key = p_idempotency_key
       or idempotency_key like p_idempotency_key || ':%'
  ) then
    select coalesce(sum(credits_remaining), 0) into v_balance
    from public.vendor_credit_lots
    where account_id = p_account_id and expires_at > now();
    return jsonb_build_object('balance', v_balance, 'idempotent_replay', true);
  end if;

  if p_delta > 0 then
    insert into public.vendor_credit_lots (
      account_id, plan_code, source, credits_total, credits_remaining,
      price_idr, expires_at, created_by
    ) values (
      p_account_id, 'manual', 'manual_adjustment', p_delta, p_delta,
      0, now() + interval '12 months', p_actor_id
    )
    returning * into v_lot;

    insert into public.vendor_credit_ledger (
      account_id, lot_id, delta, source, actor_id, reason, idempotency_key
    ) values (p_account_id, v_lot.id, p_delta, 'manual_adjustment',
              p_actor_id, btrim(p_reason), p_idempotency_key);

    update public.accounts
    set current_plan_code = coalesce(current_plan_code, 'manual'),
        status = case when status = 'pending_payment' then 'active' else status end,
        updated_at = now()
    where user_id = p_account_id;
  else
    v_remaining := -p_delta;
    select coalesce(sum(credits_remaining), 0) into v_balance
    from public.vendor_credit_lots
    where account_id = p_account_id and expires_at > now();
    if v_balance < v_remaining then
      raise exception 'INSUFFICIENT_CREDIT: saldo kredit tidak cukup untuk dikurangi';
    end if;
    while v_remaining > 0 loop
      select * into v_lot from public.vendor_credit_lots
      where account_id = p_account_id
        and credits_remaining > 0
        and expires_at > now()
      order by expires_at asc, created_at asc
      limit 1
      for update;
      v_take := least(v_lot.credits_remaining, v_remaining);
      update public.vendor_credit_lots
      set credits_remaining = credits_remaining - v_take, updated_at = now()
      where id = v_lot.id;
      insert into public.vendor_credit_ledger (
        account_id, lot_id, delta, source, actor_id, reason, idempotency_key
      ) values (p_account_id, v_lot.id, -v_take, 'manual_adjustment',
                p_actor_id, btrim(p_reason),
                case when p_idempotency_key is null then null
                     else p_idempotency_key || ':' || v_lot.id::text end);
      v_remaining := v_remaining - v_take;
    end loop;
  end if;

  select coalesce(sum(credits_remaining), 0) into v_balance
  from public.vendor_credit_lots
  where account_id = p_account_id and expires_at > now();

  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (p_actor_id, p_account_id, 'credit_adjusted',
          jsonb_build_object('delta', p_delta, 'balance', v_balance), btrim(p_reason));

  return jsonb_build_object('balance', v_balance);
end;
$$;

-- Beri plan manual (tanpa order): lot kredit sesuai plan + audit.
-- Harga/kredit diteruskan route server dari lib/plans.ts, bukan browser.
create or replace function public.grant_vendor_plan(
  p_account_id uuid,
  p_actor_id uuid,
  p_plan_code text,
  p_credits integer,
  p_price_idr integer,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_lot public.vendor_credit_lots%rowtype;
  v_balance integer;
begin
  if p_plan_code not in ('starter', 'bronze', 'silver', 'gold')
     or p_credits <= 0 or p_credits > 1000 then
    raise exception 'INVALID_PLAN: plan tidak valid';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'REASON_REQUIRED: alasan pemberian plan wajib diisi';
  end if;

  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;

  if p_idempotency_key is not null then
    select * into v_lot from public.vendor_credit_lots
    where id in (
      select lot_id from public.vendor_credit_ledger
      where idempotency_key = p_idempotency_key
    );
    if found then
      select coalesce(sum(credits_remaining), 0) into v_balance
      from public.vendor_credit_lots
      where account_id = p_account_id and expires_at > now();
      return jsonb_build_object('lot', to_jsonb(v_lot), 'balance', v_balance,
                                'idempotent_replay', true);
    end if;
  end if;

  insert into public.vendor_credit_lots (
    account_id, plan_code, source, credits_total, credits_remaining,
    price_idr, expires_at, created_by
  ) values (
    p_account_id, p_plan_code, 'manual_grant', p_credits, p_credits,
    greatest(p_price_idr, 0), now() + interval '12 months', p_actor_id
  )
  returning * into v_lot;

  insert into public.vendor_credit_ledger (
    account_id, lot_id, delta, source, actor_id, reason, idempotency_key
  ) values (p_account_id, v_lot.id, p_credits, 'manual_grant',
            p_actor_id, btrim(p_reason), p_idempotency_key);

  update public.accounts
  set current_plan_code = p_plan_code,
      plan_expires_at = greatest(coalesce(plan_expires_at, v_lot.expires_at), v_lot.expires_at),
      status = case when status = 'pending_payment' then 'active' else status end,
      account_kind = coalesce(account_kind, 'vendor'),
      updated_at = now()
  where user_id = p_account_id;

  select coalesce(sum(credits_remaining), 0) into v_balance
  from public.vendor_credit_lots
  where account_id = p_account_id and expires_at > now();

  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (p_actor_id, p_account_id, 'plan_granted',
          jsonb_build_object('plan_code', p_plan_code, 'credits', p_credits,
                             'balance', v_balance),
          btrim(p_reason));

  return jsonb_build_object('lot', to_jsonb(v_lot), 'balance', v_balance);
end;
$$;

-- Ubah status/role/jenis akun oleh admin utama dengan pengaman:
-- tidak bisa mengubah diri sendiri menjadi member/suspended, dan
-- super_admin terakhir tidak bisa diturunkan/dinonaktifkan.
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
begin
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
    if length(btrim(coalesce(p_reason, ''))) < 3 then
      raise exception 'REASON_REQUIRED: alasan suspend wajib diisi';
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
        updated_at = now()
    where user_id = p_account_id
    returning * into v_account;
  elsif p_action = 'set_kind' then
    if p_value not in ('personal', 'vendor') then
      raise exception 'INVALID_KIND: jenis akun tidak valid';
    end if;
    update public.accounts
    set account_kind = p_value, updated_at = now()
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
          nullif(btrim(coalesce(p_reason, '')), ''));

  return to_jsonb(v_account);
end;
$$;

-- Fungsi hanya untuk service role (route server). Cabut dari publik.
revoke all on function public.create_vendor_invitation(uuid, text, text, jsonb, boolean, text)
  from public, anon, authenticated;
revoke all on function public.upgrade_trial_with_credit(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.confirm_vendor_order(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.reject_vendor_order(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.cancel_vendor_order(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.adjust_vendor_credit(uuid, uuid, integer, text, text)
  from public, anon, authenticated;
revoke all on function public.grant_vendor_plan(uuid, uuid, text, integer, integer, text, text)
  from public, anon, authenticated;
revoke all on function public.admin_set_account_state(uuid, uuid, text, text, text)
  from public, anon, authenticated;

grant execute on function public.create_vendor_invitation(uuid, text, text, jsonb, boolean, text)
  to service_role;
grant execute on function public.upgrade_trial_with_credit(uuid, uuid)
  to service_role;
grant execute on function public.confirm_vendor_order(uuid, uuid, text)
  to service_role;
grant execute on function public.reject_vendor_order(uuid, uuid, text)
  to service_role;
grant execute on function public.cancel_vendor_order(uuid, uuid)
  to service_role;
grant execute on function public.adjust_vendor_credit(uuid, uuid, integer, text, text)
  to service_role;
grant execute on function public.grant_vendor_plan(uuid, uuid, text, integer, integer, text, text)
  to service_role;
grant execute on function public.admin_set_account_state(uuid, uuid, text, text, text)
  to service_role;

-- Verifikasi setelah menjalankan:
select
  (select count(*) from public.orders) as orders,
  (select count(*) from public.vendor_credit_lots) as credit_lots,
  (select count(*) from public.vendor_credit_ledger) as credit_ledger,
  (select count(*) from public.account_audit_log) as audit_log;
