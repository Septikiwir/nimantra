-- =====================================================================
-- Kredit vendor & undangan klien aktif SELAMANYA (keputusan pemilik
-- 2027-01-01). Jalankan SETELAH PR perbaikan 1 Jan ter-merge dan
-- Production live (kode baru membaca expires_at null = selamanya;
-- kode lama menyaring expires_at > now() sehingga lot null belum
-- terbaca sebelum deploy).
--
-- Isi:
-- 1. vendor_credit_lots.expires_at boleh null (null = selamanya).
-- 2. Semua lot lama dan undangan klien vendor lama dinaikkan ke
--    selamanya; plan_expires_at akun vendor dikosongkan.
-- 3. Trigger penjaga: lot baru dan undangan vendor_plan selalu
--    expires_at null, apa pun fungsi yang menulisnya.
-- 4. Fungsi yang menyaring/menulis kedaluwarsa lot diganti versi
--    selamanya (salinan definisi terakhir di repo dengan hanya
--    perubahan kedaluwarsa): create_vendor_invitation,
--    upgrade_trial_with_credit, adjust_vendor_credit,
--    grant_vendor_plan, confirm_vendor_order (versi batch3),
--    create_checkout_order (stage7), admin_set_account_state
--    (stage8), summarize_accounts_metrics (perf).
-- Idempoten: aman dijalankan ulang.
-- =====================================================================

alter table public.vendor_credit_lots
  alter column expires_at drop not null;

update public.vendor_credit_lots
set expires_at = null, updated_at = now()
where expires_at is not null;

update public.invitations
set expires_at = null
where entitlement_type = 'vendor_plan' and expires_at is not null;

update public.accounts
set plan_expires_at = null, updated_at = now()
where account_kind = 'vendor' and plan_expires_at is not null;

create or replace function public.nimantra_vendor_forever_lot()
returns trigger
language plpgsql
as $$
begin
  new.expires_at := null;
  return new;
end;
$$;

drop trigger if exists vendor_credit_lots_forever on public.vendor_credit_lots;
create trigger vendor_credit_lots_forever
  before insert or update on public.vendor_credit_lots
  for each row execute function public.nimantra_vendor_forever_lot();

create or replace function public.nimantra_vendor_forever_invitation()
returns trigger
language plpgsql
as $$
begin
  if new.entitlement_type = 'vendor_plan' then
    new.expires_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists invitations_vendor_forever on public.invitations;
create trigger invitations_vendor_forever
  before insert or update on public.invitations
  for each row execute function public.nimantra_vendor_forever_invitation();


-- ---- create_vendor_invitation (versi selamanya) ----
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
    and (expires_at is null or expires_at > now())
  order by expires_at asc nulls last, created_at asc
  limit 1
  for update;
  if not found then
    raise exception 'INSUFFICIENT_CREDIT: kredit undangan habis';
  end if;

  begin
    insert into public.invitations (
      slug, template_version, content, is_active, owner_id,
      entitlement_type, package_code, expires_at, published_at,
      guest_submissions_enabled, credit_lot_id, idempotency_key
    ) values (
      p_slug, p_template_version, p_content, coalesce(p_is_active, true),
      p_account_id, 'vendor_plan', v_lot.plan_code,
      null, now(), true, v_lot.id, p_idempotency_key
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


-- ---- upgrade_trial_with_credit (versi selamanya) ----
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
    and (expires_at is null or expires_at > now())
  order by expires_at asc nulls last, created_at asc
  limit 1
  for update;
  if not found then
    raise exception 'INSUFFICIENT_CREDIT: kredit undangan habis';
  end if;

  update public.vendor_credit_lots
  set credits_remaining = credits_remaining - 1, updated_at = now()
  where id = v_lot.id;

  update public.invitations
  set entitlement_type = 'vendor_plan',
      package_code = v_lot.plan_code,
      expires_at = null,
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

-- ---- adjust_vendor_credit (versi selamanya) ----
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
    where account_id = p_account_id and (expires_at is null or expires_at > now());
    return jsonb_build_object('balance', v_balance, 'idempotent_replay', true);
  end if;

  if p_delta > 0 then
    insert into public.vendor_credit_lots (
      account_id, plan_code, source, credits_total, credits_remaining,
      price_idr, expires_at, created_by
    ) values (
      p_account_id, 'manual', 'manual_adjustment', p_delta, p_delta,
      0, null, p_actor_id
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
    where account_id = p_account_id and (expires_at is null or expires_at > now());
    if v_balance < v_remaining then
      raise exception 'INSUFFICIENT_CREDIT: saldo kredit tidak cukup untuk dikurangi';
    end if;
    while v_remaining > 0 loop
      select * into v_lot from public.vendor_credit_lots
      where account_id = p_account_id
        and credits_remaining > 0
        and (expires_at is null or expires_at > now())
      order by expires_at asc nulls last, created_at asc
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
  where account_id = p_account_id and (expires_at is null or expires_at > now());

  insert into public.account_audit_log (actor_id, account_id, action, after, reason)
  values (p_actor_id, p_account_id, 'credit_adjusted',
          jsonb_build_object('delta', p_delta, 'balance', v_balance), btrim(p_reason));

  return jsonb_build_object('balance', v_balance);
end;
$$;

-- Beri plan manual (tanpa order): lot kredit sesuai plan + audit.

-- ---- grant_vendor_plan (versi selamanya) ----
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
      where account_id = p_account_id and (expires_at is null or expires_at > now());
      return jsonb_build_object('lot', to_jsonb(v_lot), 'balance', v_balance,
                                'idempotent_replay', true);
    end if;
  end if;

  insert into public.vendor_credit_lots (
    account_id, plan_code, source, credits_total, credits_remaining,
    price_idr, expires_at, created_by
  ) values (
    p_account_id, p_plan_code, 'manual_grant', p_credits, p_credits,
    greatest(p_price_idr, 0), null, p_actor_id
  )
  returning * into v_lot;

  insert into public.vendor_credit_ledger (
    account_id, lot_id, delta, source, actor_id, reason, idempotency_key
  ) values (p_account_id, v_lot.id, p_credits, 'manual_grant',
            p_actor_id, btrim(p_reason), p_idempotency_key);

  update public.accounts
  set current_plan_code = p_plan_code,
      plan_expires_at = null,
      status = case when status = 'pending_payment' then 'active' else status end,
      account_kind = coalesce(account_kind, 'vendor'),
      updated_at = now()
  where user_id = p_account_id;

  select coalesce(sum(credits_remaining), 0) into v_balance
  from public.vendor_credit_lots
  where account_id = p_account_id and (expires_at is null or expires_at > now());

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

-- ---- confirm_vendor_order (versi selamanya) ----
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
              <> (v_snapshot_lot ->> 'creditsConverted')::integer then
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
    null, p_actor_id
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
            'Konversi prorata vendor: lot lama ditarik, lot bundle tujuan diterbitkan berlaku selamanya.');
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
      plan_expires_at = null,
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
          expires_at = null,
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

-- ---- create_checkout_order (versi selamanya) ----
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
        and (expires_at is null or expires_at > now())
      order by expires_at asc nulls last, created_at asc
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

-- ---- admin_set_account_state (versi selamanya) ----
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
        and credits_remaining > 0 and (expires_at is null or expires_at > now());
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

-- ---- summarize_accounts_metrics (versi selamanya) ----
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
      and (l.expires_at is null or l.expires_at > now())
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


-- Verifikasi: ketiganya harus 0.
select
  (select count(*) from public.vendor_credit_lots where expires_at is not null) as lot_masih_berbatas,
  (select count(*) from public.invitations where entitlement_type = 'vendor_plan' and expires_at is not null) as undangan_klien_masih_berbatas,
  (select count(*) from public.accounts where account_kind = 'vendor' and plan_expires_at is not null) as akun_vendor_masih_berbatas;
