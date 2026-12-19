-- Nimantra: gateway pembayaran Xendit (Tahap 7).
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH
-- vendor_credits.sql dan personal_packages.sql. Aman dijalankan ulang.
--
-- Prinsip:
-- - Satu order nimantra = satu invoice Xendit (external_id
--   "nimantra-<order_id>"), jadi retry checkout/webhook idempoten.
-- - Aktivasi pembayaran Xendit memakai RPC konfirmasi yang SAMA dengan
--   konfirmasi manual admin utama (confirm_vendor_order /
--   confirm_personal_order), hanya aktornya sistem (null) dan alasannya
--   tercatat. Konfirmasi manual tetap tersedia sebagai cadangan.
-- - Webhook diverifikasi di route server (x-callback-token), lalu
--   diterapkan atomik di apply_xendit_webhook: nominal harus persis sama
--   dengan nominal order server, event yang sama tidak diterapkan dua
--   kali, pembayaran terlambat setelah order kedaluwarsa/dibatalkan
--   tetap mengaktifkan (uang sudah diterima) dengan audit khusus.
-- - Refund penuh: order menjadi refunded, sisa kredit vendor ditarik,
--   hak paket pribadi yang belum dipakai hilang, undangan yang
--   teraktivasi order ini dinonaktifkan. Refund sebagian hanya dicatat
--   untuk keputusan admin utama, hak tidak diubah diam-diam.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Kolom gateway pada orders
-- ---------------------------------------------------------------------
alter table public.orders
  add column if not exists gateway text,
  add column if not exists gateway_invoice_id text,
  add column if not exists gateway_external_id text,
  add column if not exists gateway_invoice_url text,
  add column if not exists gateway_status text,
  add column if not exists gateway_paid_amount_idr integer,
  add column if not exists gateway_payment_method text,
  add column if not exists gateway_payment_channel text,
  add column if not exists gateway_expires_at timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists refund_amount_idr integer;

create unique index if not exists orders_gateway_external_id_key
  on public.orders (gateway_external_id)
  where gateway_external_id is not null;
create unique index if not exists orders_gateway_invoice_id_key
  on public.orders (gateway_invoice_id)
  where gateway_invoice_id is not null;

-- Perluas metode/status pembayaran yang sah (constraint diganti, bukan
-- ditumpuk): metode xendit, status refunded.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%payment_method%'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
  alter table public.orders
    add constraint orders_payment_method_check
    check (payment_method in ('manual_transfer', 'qris_manual', 'xendit'));

  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%payment_status%'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
  alter table public.orders
    add constraint orders_payment_status_check
    check (payment_status in
      ('pending', 'paid', 'rejected', 'expired', 'cancelled', 'refunded'));
end $$;

-- Ledger kredit menerima sumber refund (penarikan sisa kredit).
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
                      'manual_grant', 'manual_adjustment', 'refund'));
end $$;

-- ---------------------------------------------------------------------
-- Jejak event webhook: dedupe + audit payload mentah
-- ---------------------------------------------------------------------
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  gateway text not null default 'xendit',
  event_key text not null,
  order_id uuid references public.orders(id) on delete set null,
  invoice_id text,
  external_id text,
  status text not null,
  amount_idr integer,
  paid_amount_idr integer,
  result text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (gateway, event_key)
);

alter table public.payment_webhook_events enable row level security;
-- Tanpa policy publik: hanya service role (route webhook) yang mengakses.

-- ---------------------------------------------------------------------
-- Tempel invoice Xendit ke order pending. Idempoten: invoice yang sama
-- dikembalikan apa adanya; invoice berbeda untuk order yang sama
-- ditolak agar tidak ada dua tautan bayar aktif untuk satu order.
-- ---------------------------------------------------------------------
create or replace function public.attach_xendit_invoice(
  p_order_id uuid,
  p_account_id uuid,
  p_invoice_id text,
  p_external_id text,
  p_invoice_url text,
  p_gateway_status text,
  p_gateway_expires_at timestamptz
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
  if v_order.gateway_invoice_id is not null then
    if v_order.gateway_invoice_id = p_invoice_id then
      return jsonb_build_object('order', to_jsonb(v_order),
                                'idempotent_replay', true);
    end if;
    raise exception 'INVOICE_EXISTS: order ini sudah punya invoice Xendit';
  end if;
  if v_order.payment_status <> 'pending' then
    raise exception 'ORDER_NOT_PENDING: order sudah diputuskan';
  end if;
  update public.orders
  set gateway = 'xendit',
      gateway_invoice_id = p_invoice_id,
      gateway_external_id = p_external_id,
      gateway_invoice_url = p_invoice_url,
      gateway_status = p_gateway_status,
      gateway_expires_at = p_gateway_expires_at,
      payment_method = 'xendit',
      updated_at = now()
  where id = p_order_id
  returning * into v_order;
  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (p_account_id, p_account_id, 'xendit_invoice_created',
          jsonb_build_object('order_id', v_order.id,
                             'invoice_id', p_invoice_id,
                             'amount_idr', v_order.amount_idr));
  return jsonb_build_object('order', to_jsonb(v_order));
end;
$$;

-- ---------------------------------------------------------------------
-- Terapkan webhook Xendit yang sudah terverifikasi tokennya di route.
-- Mengembalikan result: activated | already_paid | expired |
-- already_expired | refunded | partial_refund_recorded |
-- amount_mismatch | unknown_order | recorded | duplicate.
-- ---------------------------------------------------------------------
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
  v_remaining integer;
begin
  -- Dedupe event lebih dulu: retry webhook yang sama berhenti di sini.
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

  -- Invoice harus cocok dengan yang ditempel saat checkout, bila ada.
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
      -- Refund sebagian: catat, hak tidak diubah tanpa keputusan admin.
      update public.orders
      set refund_amount_idr = coalesce(refund_amount_idr, 0)
            + coalesce(p_refund_amount_idr, 0),
          decision_note = 'Refund sebagian dari Xendit; perlu keputusan admin utama.',
          updated_at = now()
      where id = v_order.id
      returning * into v_order;
      insert into public.account_audit_log (actor_id, account_id, action, after, reason)
      values (null, v_order.account_id, 'xendit_partial_refund',
              jsonb_build_object('order_id', v_order.id,
                                 'refund_amount_idr', p_refund_amount_idr,
                                 'amount_idr', v_order.amount_idr),
              'Refund sebagian Xendit dicatat; hak tidak diubah otomatis.');
      v_result := 'partial_refund_recorded';
    else
      update public.orders
      set payment_status = 'refunded',
          refunded_at = now(),
          refund_amount_idr = coalesce(p_refund_amount_idr, amount_idr),
          updated_at = now()
      where id = v_order.id
      returning * into v_order;

      if v_order.product_type = 'vendor_credit' then
        select * into v_lot from public.vendor_credit_lots
        where order_id = v_order.id for update;
        if found and v_lot.credits_remaining > 0 then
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
        -- Undangan yang teraktivasi order ini dinonaktifkan; data tamu
        -- tidak dihapus dan admin utama bisa mengaktifkan kembali manual.
        update public.invitations
        set is_active = false, guest_submissions_enabled = false
        where id = v_order.consumed_invitation_id
          and owner_id = v_order.account_id;
      end if;

      insert into public.account_audit_log (actor_id, account_id, action, after, reason)
      values (null, v_order.account_id, 'xendit_refund',
              jsonb_build_object('order_id', v_order.id,
                                 'refund_amount_idr', v_order.refund_amount_idr,
                                 'amount_idr', v_order.amount_idr),
              'Refund penuh Xendit; hak order ini ditarik.');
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
              'Nominal webhook Xendit tidak sama dengan order; tidak diaktifkan.');
      v_result := 'amount_mismatch';
    else
      -- Pembayaran terlambat (order kedaluwarsa/dibatalkan/ditolak tetapi
      -- uang diterima) tetap mengaktifkan, dengan audit khusus.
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

      if v_order.product_type = 'personal_package' then
        v_confirm := public.confirm_personal_order(
          v_order.id, null, 'Pembayaran Xendit terverifikasi webhook.');
      else
        v_confirm := public.confirm_vendor_order(
          v_order.id, null, 'Pembayaran Xendit terverifikasi webhook.');
      end if;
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
      insert into public.account_audit_log (actor_id, account_id, action, after)
      values (null, v_order.account_id, 'xendit_invoice_expired',
              jsonb_build_object('order_id', v_order.id,
                                 'invoice_id', p_invoice_id));
      v_result := 'expired';
    else
      v_result := 'already_expired';
    end if;
  else
    -- PENDING / FAILED / status lain: dicatat, order tetap pending agar
    -- pembeli bisa mencoba lagi atau memakai pembayaran manual.
    v_result := 'recorded';
  end if;

  update public.payment_webhook_events
  set result = v_result, processed_at = now() where id = v_event.id;
  return jsonb_build_object('result', v_result, 'order', to_jsonb(v_order));
end;
$$;

-- Hanya service role yang boleh menjalankan RPC gateway.
revoke all on function public.attach_xendit_invoice(uuid, uuid, text, text, text, text, timestamptz)
  from public, anon, authenticated;
revoke all on function public.apply_xendit_webhook(text, text, text, uuid, text, integer, integer, integer, text, text, boolean, jsonb)
  from public, anon, authenticated;
grant execute on function public.attach_xendit_invoice(uuid, uuid, text, text, text, text, timestamptz)
  to service_role;
grant execute on function public.apply_xendit_webhook(text, text, text, uuid, text, integer, integer, integer, text, text, boolean, jsonb)
  to service_role;

-- Verifikasi: kolom gateway ada, tabel event ada.
select
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'orders'
     and column_name like 'gateway%') as kolom_gateway,
  (select count(*) from public.payment_webhook_events) as event_webhook,
  (select count(*) from public.orders where gateway = 'xendit') as order_xendit;
