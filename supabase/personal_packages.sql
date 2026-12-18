-- Nimantra Tahap 5: paket pribadi, upgrade undangan, share terpersonalisasi.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH
-- accounts_foundation.sql + backfill, trial_enforcement.sql, dan
-- vendor_credits.sql. Aman dijalankan ulang.
--
-- Model: order paket pribadi memakai tabel orders yang sama dengan
-- kredit vendor. Harga dan fitur adalah snapshot server dari
-- lib/plans.ts (Sederhana 99k/6 bln/galeri 10, Favorit 149k/12 bln/30,
-- Premium 249k/24 bln/50 + video; musik, nama tamu, QRIS di semua
-- paket berbayar). Konfirmasi admin utama mengaktifkan target undangan
-- (trial atau paket lebih rendah, bayar selisih) secara atomik, atau
-- menerbitkan hak buat 1 undangan yang dikonsumsi atomik saat undangan
-- dibuat. Retry konfirmasi/pembuatan tidak menggandakan aktivasi.
--
-- Share terpersonalisasi: daftar nama tamu disimpan di tabel khusus,
-- BUKAN di content undangan, karena content dikirim ke halaman tamu.
-- RLS aktif tanpa policy publik; hanya route server service-role
-- setelah kepemilikan diperiksa yang bisa membaca/menulis.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Perluas orders untuk paket pribadi + snapshot fitur
-- ---------------------------------------------------------------------
alter table public.orders
  add column if not exists package_active_months integer,
  add column if not exists package_gallery_max integer,
  add column if not exists package_background_video boolean,
  add column if not exists previous_package_code text,
  add column if not exists consumed_at timestamptz,
  add column if not exists consumed_invitation_id uuid
    references public.invitations(id) on delete set null;

do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass
      and contype = 'c'
      and (pg_get_constraintdef(oid) like '%product_type%'
        or pg_get_constraintdef(oid) like '%product_code%'
        or pg_get_constraintdef(oid) like '%credits%')
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
  alter table public.orders
    add constraint orders_product_type_check
      check (product_type in ('vendor_credit', 'personal_package')),
    add constraint orders_product_code_check
      check (product_code in ('starter', 'bronze', 'silver', 'gold',
                              'sederhana', 'favorit', 'premium')),
    add constraint orders_credits_check
      check (credits >= 0),
    add constraint orders_personal_snapshot_check
      check (product_type <> 'personal_package'
        or (package_active_months in (6, 12, 24)
          and package_gallery_max in (10, 30, 50)
          and package_background_video is not null));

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
      or current_plan_code in ('starter', 'bronze', 'silver', 'gold', 'manual',
                               'sederhana', 'favorit', 'premium'));
end $$;

create index if not exists orders_personal_entitlement_idx
  on public.orders (account_id, created_at)
  where product_type = 'personal_package'
    and payment_status = 'paid'
    and invitation_id is null
    and consumed_at is null;

-- ---------------------------------------------------------------------
-- Share terpersonalisasi: template teks + daftar tamu per undangan
-- ---------------------------------------------------------------------
create table if not exists public.invitation_share_settings (
  invitation_id uuid primary key
    references public.invitations(id) on delete cascade,
  message_template text not null check (char_length(message_template) <= 2000),
  updated_by uuid references public.accounts(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invitation_share_guests (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null
    references public.invitations(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Satu nama satu baris per undangan (tidak peka huruf besar/kecil),
-- jadi tempel daftar yang sama dua kali tidak menggandakan tamu.
create unique index if not exists invitation_share_guests_name_key
  on public.invitation_share_guests (invitation_id, lower(btrim(name)));
create index if not exists invitation_share_guests_invitation_idx
  on public.invitation_share_guests (invitation_id, created_at);

alter table public.invitation_share_settings enable row level security;
alter table public.invitation_share_guests enable row level security;

revoke all on public.invitation_share_settings,
  public.invitation_share_guests
  from public, anon, authenticated;
grant all on public.invitation_share_settings,
  public.invitation_share_guests
  to service_role;

-- =====================================================================
-- Fungsi transaksional paket pribadi. Pola kunci konsisten dengan
-- Tahap 4: order/akun dikunci sebelum undangan disentuh, jadi
-- konfirmasi bersamaan dan retry tidak menggandakan aktivasi.
-- =====================================================================

-- Konfirmasi pembayaran paket pribadi oleh admin utama.
-- - Target undangan: trial atau paket lebih rendah menjadi paket baru,
--   masa aktif dihitung ulang sejak aktivasi, RSVP/ucapan terbuka.
-- - Tanpa target: order paid menjadi hak buat 1 undangan (belum
--   dikonsumsi) sampai create_personal_invitation memakainya.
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
    raise exception 'ORDER_EXPIRED: order kedaluwarsa, minta pembeli membuat order baru';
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

    -- Isi undangan tidak boleh melampaui paket baru (data lama/manual).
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
                             'amount_idr', v_order.amount_idr,
                             'invitation_id', v_order.invitation_id,
                             'activated', v_activated),
          nullif(btrim(coalesce(p_note, '')), ''));

  return jsonb_build_object('order', to_jsonb(v_order),
                            'activated', v_activated);
end;
$$;

-- Buat undangan pribadi memakai tepat 1 hak paket yang sudah lunas dan
-- belum dikonsumsi (paling lama dulu). Slug bentrok membatalkan
-- transaksi sebelum hak terpakai; retry idempoten mengembalikan
-- undangan yang sama tanpa memakai hak kedua.
create or replace function public.create_personal_invitation(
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
  v_order public.orders%rowtype;
  v_invitation public.invitations%rowtype;
  v_gallery_count integer;
begin
  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if v_account.role <> 'member' or v_account.account_kind is distinct from 'personal' then
    raise exception 'NOT_PERSONAL: hanya akun pribadi yang memakai paket pribadi';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;
  if v_account.status <> 'active' then
    raise exception 'ACCOUNT_NOT_ACTIVE: akun belum aktif';
  end if;

  if p_idempotency_key is not null then
    select * into v_invitation from public.invitations
    where owner_id = p_account_id and idempotency_key = p_idempotency_key;
    if found then
      return to_jsonb(v_invitation) || jsonb_build_object('idempotent_replay', true);
    end if;
  end if;

  select * into v_order from public.orders
  where account_id = p_account_id
    and product_type = 'personal_package'
    and payment_status = 'paid'
    and invitation_id is null
    and consumed_at is null
  order by created_at asc
  limit 1
  for update;
  if not found then
    raise exception 'NO_PERSONAL_ENTITLEMENT: belum ada paket lunas yang bisa dipakai';
  end if;

  v_gallery_count := case
    when jsonb_typeof(p_content #> '{media,gallery}') = 'array'
      then jsonb_array_length(p_content #> '{media,gallery}')
    else 0 end;
  if v_gallery_count > v_order.package_gallery_max then
    raise exception 'GALLERY_LIMIT: galeri melebihi batas paket';
  end if;
  if not v_order.package_background_video and (
    coalesce(btrim(p_content #>> '{media,heroVideo}'), '') <> ''
    or coalesce(btrim(p_content #>> '{media,galleryVideo}'), '') <> ''
  ) then
    raise exception 'VIDEO_NOT_ALLOWED: video hanya tersedia di Paket Premium';
  end if;

  if exists (select 1 from public.invitations where slug = p_slug) then
    raise exception 'SLUG_TAKEN: slug sudah dipakai';
  end if;

  insert into public.invitations (
    slug, template_version, content, is_active, owner_id,
    entitlement_type, package_code, expires_at, published_at,
    guest_submissions_enabled, idempotency_key
  ) values (
    p_slug, p_template_version, p_content, coalesce(p_is_active, true),
    p_account_id, 'personal_package', v_order.product_code,
    now() + make_interval(months => v_order.package_active_months), now(),
    true, p_idempotency_key
  )
  returning * into v_invitation;

  update public.orders
  set consumed_at = now(), consumed_invitation_id = v_invitation.id,
      updated_at = now()
  where id = v_order.id;

  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (p_account_id, p_account_id, 'personal_entitlement_consumed',
          jsonb_build_object('order_id', v_order.id,
                             'product_code', v_order.product_code,
                             'invitation_id', v_invitation.id,
                             'slug', v_invitation.slug));

  return to_jsonb(v_invitation);
end;
$$;

revoke all on function public.confirm_personal_order(uuid, uuid, text),
  public.create_personal_invitation(uuid, text, text, jsonb, boolean, text)
  from public, anon, authenticated;
grant execute on function public.confirm_personal_order(uuid, uuid, text),
  public.create_personal_invitation(uuid, text, text, jsonb, boolean, text)
  to service_role;

-- Verifikasi: order pribadi, hak belum terpakai, daftar share.
select
  (select count(*) from public.orders where product_type = 'personal_package')
    as order_pribadi,
  (select count(*) from public.orders
    where product_type = 'personal_package' and payment_status = 'paid'
      and invitation_id is null and consumed_at is null)
    as hak_paket_belum_terpakai,
  (select count(*) from public.invitation_share_guests) as tamu_share;
