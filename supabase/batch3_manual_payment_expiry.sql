-- =====================================================================
-- Batch 3 audit C-03: instruksi pembayaran manual + kedaluwarsa order
-- pending. Jalankan SEKALI di Supabase SQL Editor (aman diulang).
-- Prasyarat: vendor_credits, personal_packages, stage7_promo_prorata.
--
-- Isi:
-- 1. Kolom klaim "sudah transfer" pada orders.
-- 2. expire_pending_orders: sweep global order pending melewati
--    deadline (lepas reservasi kupon, audit, pulihkan pending_payment),
--    kecuali order manual yang diklaim sebelum deadline.
-- 3. nimantra_expire_stale_pending_orders disamakan aturannya.
-- 4. claim_manual_payment: klaim idempoten owner sebelum deadline.
-- 5. confirm_vendor_order/confirm_personal_order: klaim tepat waktu
--    tetap bisa dikonfirmasi admin setelah deadline.
-- Tujuan transfer TIDAK disimpan di SQL/CMS; pemilik mengisinya lewat
-- env server-only MANUAL_PAYMENT_* di Vercel.
-- =====================================================================

alter table public.orders
  add column if not exists manual_payment_claimed_at timestamptz,
  add column if not exists manual_payment_claim_note text;

create index if not exists orders_pending_expires_idx
  on public.orders (expires_at)
  where payment_status = 'pending';

-- Pemulihan status akun pending_payment bila tidak ada pending lain.
create or replace function public.nimantra_restore_pending_payment_account(
  p_account_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.accounts a
  set status = 'active', updated_at = now()
  where a.user_id = p_account_id
    and a.status = 'pending_payment'
    and not exists (
      select 1 from public.orders o
      where o.account_id = p_account_id and o.payment_status = 'pending'
    );
end;
$$;

create or replace function public.expire_pending_orders(
  p_limit integer default 500,
  p_account_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_expired integer := 0;
  v_ids uuid[] := '{}';
begin
  for v_order in
    select o.* from public.orders o
    where o.payment_status = 'pending'
      and o.expires_at <= now()
      and (p_account_id is null or o.account_id = p_account_id)
      and not (o.manual_payment_claimed_at is not null
               and o.manual_payment_claimed_at <= o.expires_at)
    order by o.expires_at asc
    limit greatest(1, least(coalesce(p_limit, 500), 2000))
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
    perform public.nimantra_restore_pending_payment_account(v_order.account_id);
    v_expired := v_expired + 1;
    v_ids := v_ids || v_order.id;
  end loop;
  return jsonb_build_object('expired', v_expired, 'order_ids', to_jsonb(v_ids));
end;
$$;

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
      and not (o.manual_payment_claimed_at is not null
               and o.manual_payment_claimed_at <= o.expires_at)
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
    perform public.nimantra_restore_pending_payment_account(v_order.account_id);
  end loop;
end;
$$;

create or replace function public.claim_manual_payment(
  p_order_id uuid,
  p_account_id uuid,
  p_note text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders
  where id = p_order_id and account_id = p_account_id
  for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: order tidak ditemukan';
  end if;
  if v_order.manual_payment_claimed_at is not null then
    return jsonb_build_object('order', to_jsonb(v_order),
                              'idempotent_replay', true);
  end if;
  if v_order.payment_status <> 'pending' then
    raise exception 'ORDER_NOT_PENDING: order sudah diputuskan';
  end if;
  if v_order.payment_method not in ('manual_transfer', 'qris_manual') then
    raise exception 'ORDER_NOT_MANUAL: order ini bukan pembayaran manual';
  end if;
  if v_order.expires_at <= now() then
    raise exception 'ORDER_EXPIRED: batas pembayaran sudah lewat, buat order baru';
  end if;
  update public.orders
  set manual_payment_claimed_at = now(),
      manual_payment_claim_note = nullif(btrim(coalesce(p_note, '')), ''),
      updated_at = now()
  where id = p_order_id
  returning * into v_order;
  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (p_account_id, p_account_id, 'manual_payment_claimed',
          jsonb_build_object('order_id', v_order.id,
                             'product_code', v_order.product_code,
                             'claimed_at', v_order.manual_payment_claimed_at));
  return jsonb_build_object('order', to_jsonb(v_order),
                            'idempotent_replay', false);
end;
$$;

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
  -- Batch 3: klaim transfer sebelum deadline tidak hangus hanya
  -- karena admin mengonfirmasi setelah deadline.
  if v_order.expires_at <= now()
     and not (v_order.manual_payment_claimed_at is not null
              and v_order.manual_payment_claimed_at <= v_order.expires_at) then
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
  -- Batch 3: klaim transfer sebelum deadline tidak hangus hanya
  -- karena admin mengonfirmasi setelah deadline.
  if v_order.expires_at <= now()
     and not (v_order.manual_payment_claimed_at is not null
              and v_order.manual_payment_claimed_at <= v_order.expires_at) then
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

revoke all on function public.nimantra_restore_pending_payment_account(uuid),
  public.expire_pending_orders(integer, uuid),
  public.nimantra_expire_stale_pending_orders(uuid, text),
  public.claim_manual_payment(uuid, uuid, text),
  public.confirm_vendor_order(uuid, uuid, text),
  public.confirm_personal_order(uuid, uuid, text)
from public, anon, authenticated;
grant execute on function public.nimantra_restore_pending_payment_account(uuid),
  public.expire_pending_orders(integer, uuid),
  public.nimantra_expire_stale_pending_orders(uuid, text),
  public.claim_manual_payment(uuid, uuid, text),
  public.confirm_vendor_order(uuid, uuid, text),
  public.confirm_personal_order(uuid, uuid, text)
to service_role;

-- Verifikasi: pending lewat deadline tanpa klaim harus 0 setelah sweep
-- pertama; kolom klaim ada; fungsi hanya service_role.
select
  (select count(*) from public.orders
   where payment_status = 'pending' and expires_at <= now()
     and manual_payment_claimed_at is null) as pending_lewat_deadline,
  (select count(*) from public.orders
   where manual_payment_claimed_at is not null) as order_diklaim_manual,
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'orders'
     and column_name in ('manual_payment_claimed_at', 'manual_payment_claim_note')
  ) as kolom_klaim;
