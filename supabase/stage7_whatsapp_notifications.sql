-- Nimantra Tahap 7 (Batch 1): klaim nomor WhatsApp untuk trial tanpa
-- biaya + notifikasi in-app trial/kredit/plan hampir habis.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH
-- accounts_foundation.sql, trial_enforcement.sql, vendor_credits.sql,
-- dan personal_packages.sql. Aman dijalankan ulang (idempoten).
--
-- Keputusan user yang ditegakkan file ini:
-- 1. Verifikasi hanya untuk klaim trial. Akun berbayar tidak wajib
--    klaim nomor untuk checkout.
-- 2. Satu nomor = satu trial, selamanya, lintas akun pribadi/vendor.
-- 3. Tanpa OTP/provider berbayar: ini klaim unik nomor, BUKAN bukti
--    kepemilikan. Tidak ada kode yang dikirim ke WhatsApp siapa pun.
-- 4. Nomor mentah tidak disimpan di tabel klaim: hanya hash HMAC
--    SHA-256 dari server (WHATSAPP_CLAIM_PEPPER). Hash tidak pernah
--    dikirim ke browser/admin UI.
-- 5. Notifikasi hanya in-app. Tidak ada email/WhatsApp terkirim.
--
-- Prasyarat env server (Vercel, sebelum/saat merge):
-- WHATSAPP_CLAIM_PEPPER (acak >=32 karakter, jangan diganti setelah
-- ada klaim) dan CRON_SECRET untuk endpoint generator notifikasi.
-- Sebelum SQL ini dijalankan, pembuatan trial menjawab 503 jujur dan
-- jalur berbayar/undangan lama tidak berubah.

create extension if not exists pgcrypto;

-- Audit log sudah dibuat vendor_credits.sql; dibuat ulang di sini
-- dengan bentuk sama agar file ini tidak gagal bila urutan jalan
-- berbeda. Tidak menimpa tabel yang sudah ada.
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

-- ---------------------------------------------------------------------
-- Klaim nomor WhatsApp untuk trial: satu baris per klaim.
-- Baris dilepas (released) tetap disimpan sebagai riwayat; nomor yang
-- sama boleh diklaim lagi setelah dilepas admin utama.
-- ---------------------------------------------------------------------
create table if not exists public.trial_whatsapp_claims (
  id uuid primary key default gen_random_uuid(),
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  account_id uuid not null references public.accounts(user_id) on delete restrict,
  status text not null default 'active'
    check (status in ('active', 'released')),
  source text not null
    check (source in ('trial_create', 'legacy_record')),
  claimed_at timestamptz not null default now(),
  released_at timestamptz,
  released_by uuid references public.accounts(user_id) on delete set null,
  release_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status = 'active' and released_at is null)
    or (status = 'released' and released_at is not null)
  )
);

-- Inti aturan: satu hash nomor hanya punya satu klaim aktif.
create unique index if not exists trial_whatsapp_claims_active_hash_key
  on public.trial_whatsapp_claims (phone_hash)
  where status = 'active';

-- Satu akun hanya punya satu klaim aktif: ganti nomor kontak tidak
-- mengklaim nomor kedua dan tidak memberi trial baru.
create unique index if not exists trial_whatsapp_claims_active_account_key
  on public.trial_whatsapp_claims (account_id)
  where status = 'active';

create index if not exists trial_whatsapp_claims_account_idx
  on public.trial_whatsapp_claims (account_id, claimed_at desc);

-- ---------------------------------------------------------------------
-- Rate limit persisten jendela tetap. Bucket akun memakai UUID akun;
-- bucket IP memakai hash IP dari server. IP/nomor mentah tidak masuk.
-- ---------------------------------------------------------------------
create table if not exists public.api_rate_limits (
  bucket_key text not null check (char_length(bucket_key) between 1 and 200),
  window_start timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (bucket_key, window_start)
);

create index if not exists api_rate_limits_window_idx
  on public.api_rate_limits (window_start);

-- ---------------------------------------------------------------------
-- Notifikasi in-app per akun. dedupe_key stabil membuat generator
-- idempoten. read_at null = belum dibaca.
-- ---------------------------------------------------------------------
create table if not exists public.account_notifications (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(user_id) on delete restrict,
  kind text not null check (kind in (
    'trial_expiring_48h', 'trial_expired', 'credit_low', 'credit_empty',
    'credit_lot_expiring_30d', 'invitation_expiring_30d',
    'invitation_expiring_7d', 'order_pending_old'
  )),
  severity text not null default 'info'
    check (severity in ('info', 'warning', 'critical')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 1 and 1000),
  href text not null default '/admin' check (href like '/%'),
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 200),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (account_id, dedupe_key)
);

create index if not exists account_notifications_account_created_idx
  on public.account_notifications (account_id, created_at desc);

create index if not exists account_notifications_unread_idx
  on public.account_notifications (account_id)
  where read_at is null;

-- RLS aktif TANPA policy publik: klaim, rate limit, dan notifikasi
-- hanya diakses route server service-role setelah hak diperiksa.
-- Policy apa pun pada tiga tabel ini dibuang agar menjalankan ulang
-- file ini selalu mengembalikan keadaan tertutup.
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'trial_whatsapp_claims', 'api_rate_limits', 'account_notifications'
      )
  loop
    execute format(
      'drop policy %I on public.%I', pol.policyname, pol.tablename
    );
  end loop;
end $$;

alter table public.trial_whatsapp_claims enable row level security;
alter table public.api_rate_limits enable row level security;
alter table public.account_notifications enable row level security;

revoke all on public.trial_whatsapp_claims, public.api_rate_limits,
  public.account_notifications
  from public, anon, authenticated;
grant all on public.trial_whatsapp_claims, public.api_rate_limits,
  public.account_notifications
  to service_role;

-- =====================================================================
-- Fungsi transaksional (service-role only).
-- =====================================================================

-- Konsumsi satu jatah rate limit secara atomik. Percobaan yang
-- ditolak tetap dihitung agar probing tidak gratis.
create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  if p_bucket_key is null or char_length(p_bucket_key) not between 1 and 200
     or p_limit not between 1 and 10000
     or p_window_seconds not between 60 and 86400 then
    raise exception 'INVALID_RATE_LIMIT: parameter rate limit tidak valid';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into public.api_rate_limits (bucket_key, window_start, request_count)
  values (p_bucket_key, v_window_start, 1)
  on conflict (bucket_key, window_start)
  do update set request_count = public.api_rate_limits.request_count + 1
  returning request_count into v_count;

  -- Bersih-bersih sesekali agar tabel tidak tumbuh tanpa batas.
  if random() < 0.01 then
    delete from public.api_rate_limits
    where window_start < now() - interval '7 days';
  end if;

  return jsonb_build_object(
    'allowed', v_count <= p_limit,
    'remaining', greatest(0, p_limit - v_count),
    'retry_after_seconds', greatest(
      1,
      ceil(extract(epoch from (v_window_start
        + make_interval(secs => p_window_seconds) - now())))::integer
    )
  );
end;
$$;

-- Buat undangan trial + klaim nomor dalam SATU transaksi.
-- Balapan dua akun dengan nomor sama: satu menang, yang lain menerima
-- WHATSAPP_CLAIM_CONFLICT generik (tanpa pemilik/jenis akun/waktu).
-- Slug bentrok membatalkan seluruh transaksi: trial dan klaim tidak
-- terbakar. Retry akun yang sama dengan slug yang sama mengembalikan
-- undangan asal (idempotent_replay).
create or replace function public.create_trial_invitation(
  p_account_id uuid,
  p_phone_hash text,
  p_slug text,
  p_template_version text,
  p_content jsonb,
  p_is_active boolean
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_claim public.trial_whatsapp_claims%rowtype;
  v_invitation public.invitations%rowtype;
  v_gallery_count integer;
  v_new_claim boolean := false;
begin
  if p_phone_hash is null or p_phone_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'WHATSAPP_REQUIRED: nomor WhatsApp trial tidak valid';
  end if;

  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if v_account.role <> 'member' then
    raise exception 'NOT_MEMBER: hanya member yang memakai trial';
  end if;
  if v_account.status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: akun dinonaktifkan';
  end if;
  if v_account.status <> 'active' then
    raise exception 'ACCOUNT_NOT_ACTIVE: akun belum aktif';
  end if;

  if v_account.trial_state <> 'available' then
    -- Retry persis pembuatan yang sudah berhasil (respons hilang):
    -- kembalikan undangan trial asal, jangan buat/klaim apa pun lagi.
    if v_account.trial_invitation_id is not null then
      select * into v_invitation from public.invitations
      where id = v_account.trial_invitation_id
        and owner_id = p_account_id
        and entitlement_type = 'trial'
        and slug = p_slug;
      if found then
        return to_jsonb(v_invitation)
          || jsonb_build_object('idempotent_replay', true);
      end if;
    end if;
    raise exception 'TRIAL_USED: trial sudah terpakai';
  end if;

  -- Pertahanan berlapis batas trial di database (route juga memeriksa):
  -- galeri maks 10, tanpa video hero/galeri, tanpa musik.
  v_gallery_count := case
    when jsonb_typeof(p_content -> 'media' -> 'gallery') = 'array'
      then jsonb_array_length(p_content -> 'media' -> 'gallery')
    else 0
  end;
  if v_gallery_count > 10 then
    raise exception 'GALLERY_LIMIT: galeri trial maksimal 10 foto';
  end if;
  if coalesce(nullif(trim(p_content -> 'media' ->> 'heroVideo'), ''), '') <> ''
     or coalesce(nullif(trim(p_content -> 'media' ->> 'galleryVideo'), ''), '') <> ''
     or coalesce(nullif(trim(p_content -> 'media' ->> 'music'), ''), '') <> '' then
    raise exception 'TRIAL_CONTENT: video dan musik tidak tersedia pada trial';
  end if;

  if exists (select 1 from public.invitations where slug = p_slug) then
    raise exception 'SLUG_TAKEN: slug sudah dipakai';
  end if;

  -- Klaim nomor. Bila akun ini sudah punya klaim aktif (mis. trial
  -- diberikan ulang admin setelah nomor berganti), klaim asal tetap
  -- berlaku dan nomor baru TIDAK ikut diklaim.
  select * into v_claim from public.trial_whatsapp_claims
  where account_id = p_account_id and status = 'active';
  if not found then
    insert into public.trial_whatsapp_claims (phone_hash, account_id, source)
    values (p_phone_hash, p_account_id, 'trial_create')
    on conflict (phone_hash) where status = 'active' do nothing
    returning * into v_claim;
    v_new_claim := found;
    if not v_new_claim then
      select * into v_claim from public.trial_whatsapp_claims
      where phone_hash = p_phone_hash and status = 'active';
      if not found or v_claim.account_id <> p_account_id then
        raise exception 'WHATSAPP_CLAIM_CONFLICT: nomor tidak bisa dipakai untuk trial';
      end if;
    end if;
  end if;

  begin
    insert into public.invitations (
      slug, template_version, content, is_active, owner_id,
      entitlement_type, package_code, expires_at, published_at,
      guest_submissions_enabled
    ) values (
      p_slug, p_template_version, p_content, coalesce(p_is_active, true),
      p_account_id, 'trial', 'trial',
      now() + interval '7 days', now(), false
    )
    returning * into v_invitation;
  exception when unique_violation then
    raise exception 'SLUG_TAKEN: slug sudah dipakai';
  end;

  update public.accounts
  set trial_state = 'active',
      trial_started_at = now(),
      trial_invitation_id = v_invitation.id,
      updated_at = now()
  where user_id = p_account_id;

  -- Audit tanpa hash dan tanpa nomor: cukup id klaim + sumber.
  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (
    p_account_id, p_account_id,
    case when v_new_claim then 'trial_whatsapp_claimed' else 'trial_created' end,
    jsonb_build_object(
      'claim_id', v_claim.id,
      'invitation_id', v_invitation.id,
      'source', 'trial_create'
    )
  );

  return to_jsonb(v_invitation)
    || jsonb_build_object('whatsapp_claimed', true);
end;
$$;

-- Catat klaim untuk trial lama (sebelum fitur ini) bila nomornya
-- bebas. Tidak mencabut/menghalangi akses lama: konflik hanya berarti
-- nomor tidak dicatat untuk akun ini. Akun yang trialnya masih
-- tersedia tidak dicatat di sini — klaim hanya saat trial dibuat.
create or replace function public.record_legacy_whatsapp_claim(
  p_account_id uuid,
  p_phone_hash text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.accounts%rowtype;
  v_claim public.trial_whatsapp_claims%rowtype;
begin
  if p_phone_hash is null or p_phone_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'WHATSAPP_REQUIRED: nomor WhatsApp tidak valid';
  end if;

  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if v_account.trial_state = 'available' then
    return jsonb_build_object('status', 'not_eligible');
  end if;

  select * into v_claim from public.trial_whatsapp_claims
  where account_id = p_account_id and status = 'active';
  if found then
    return jsonb_build_object('status', 'already_own');
  end if;

  insert into public.trial_whatsapp_claims (phone_hash, account_id, source)
  values (p_phone_hash, p_account_id, 'legacy_record')
  on conflict (phone_hash) where status = 'active' do nothing
  returning * into v_claim;
  if not found then
    select * into v_claim from public.trial_whatsapp_claims
    where phone_hash = p_phone_hash and status = 'active';
    if not found or v_claim.account_id <> p_account_id then
      return jsonb_build_object('status', 'conflict');
    end if;
    return jsonb_build_object('status', 'already_own');
  end if;

  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (
    p_account_id, p_account_id, 'trial_whatsapp_claimed',
    jsonb_build_object('claim_id', v_claim.id, 'source', 'legacy_record')
  );
  return jsonb_build_object('status', 'claimed');
end;
$$;

-- Lepas klaim oleh admin utama: alasan wajib + audit. Melepas klaim
-- TIDAK mengembalikan jatah trial akun itu (trial_state tidak diubah);
-- itu keputusan terpisah lewat pemberian ulang trial Tahap 6.
-- Replay aman: tanpa klaim aktif hasilnya released=false.
create or replace function public.release_whatsapp_claim(
  p_actor_id uuid,
  p_account_id uuid,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_claim public.trial_whatsapp_claims%rowtype;
begin
  if p_reason is null or char_length(trim(p_reason)) < 3
     or char_length(trim(p_reason)) > 500 then
    raise exception 'REASON_REQUIRED: alasan pelepasan wajib diisi (3-500 karakter)';
  end if;

  select role into v_actor_role from public.accounts
  where user_id = p_actor_id;
  if v_actor_role is distinct from 'super_admin' then
    raise exception 'NOT_SUPER_ADMIN: khusus admin utama';
  end if;

  select * into v_claim from public.trial_whatsapp_claims
  where account_id = p_account_id and status = 'active'
  for update;
  if not found then
    return jsonb_build_object('released', false, 'status', 'none');
  end if;

  update public.trial_whatsapp_claims
  set status = 'released',
      released_at = now(),
      released_by = p_actor_id,
      release_reason = trim(p_reason),
      updated_at = now()
  where id = v_claim.id;

  insert into public.account_audit_log (
    actor_id, account_id, action, after, reason
  ) values (
    p_actor_id, p_account_id, 'whatsapp_claim_released',
    jsonb_build_object('claim_id', v_claim.id),
    trim(p_reason)
  );

  return jsonb_build_object('released', true, 'status', 'released');
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;
revoke all on function public.create_trial_invitation(uuid, text, text, text, jsonb, boolean)
  from public, anon, authenticated;
revoke all on function public.record_legacy_whatsapp_claim(uuid, text)
  from public, anon, authenticated;
revoke all on function public.release_whatsapp_claim(uuid, uuid, text)
  from public, anon, authenticated;

grant execute on function public.consume_rate_limit(text, integer, integer)
  to service_role;
grant execute on function public.create_trial_invitation(uuid, text, text, text, jsonb, boolean)
  to service_role;
grant execute on function public.record_legacy_whatsapp_claim(uuid, text)
  to service_role;
grant execute on function public.release_whatsapp_claim(uuid, uuid, text)
  to service_role;

-- Verifikasi: hitungan awal + RLS menyala di tiga tabel baru.
select
  (select count(*) from public.trial_whatsapp_claims) as klaim_whatsapp,
  (select count(*) from public.trial_whatsapp_claims where status = 'active')
    as klaim_aktif,
  (select count(*) from public.account_notifications) as notifikasi,
  (select count(*) from public.api_rate_limits) as bucket_rate_limit;

select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in (
    'trial_whatsapp_claims', 'api_rate_limits', 'account_notifications'
  )
order by tablename;
