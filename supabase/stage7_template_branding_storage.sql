-- Nimantra Tahap 7 Batch 2: tier template, watermark/branding vendor,
-- dan batas storage per akun.
-- Jalankan di Supabase SQL Editor (project nimantra) SETELAH
-- accounts_foundation.sql, trial_enforcement.sql, vendor_credits.sql,
-- personal_packages.sql, admin_main_stage6.sql, dan
-- stage7_whatsapp_notifications.sql. Aman dijalankan ulang (idempoten).
--
-- Keputusan default yang ditegakkan file ini (cermin lib/entitlements.ts):
-- 1. Tier template Standard/Premium/Signature. Trial+Sederhana =
--    Standard; Favorit + vendor Starter/Bronze/manual =
--    Standard+Premium; Premium + vendor Silver/Gold + internal/legacy
--    = semua. Trigger di invitations menegakkan saat buat dan saat
--    GANTI template, termasuk lewat RPC kredit/paket/trial (transaksi
--    batal, kredit/hak tidak terbakar).
-- 2. Grandfather: template yang tidak berubah selalu boleh, walau di
--    atas hak plan sekarang. Undangan lama tetap tampil dan bisa
--    diedit kontennya; hanya pindah ke template terkunci yang ditolak.
-- 3. Branding vendor: profil per akun di vendor_branding_profiles;
--    snapshot per undangan dibekukan server di content.brandingSnapshot
--    saat dibuat/dipilih. Starter/Bronze/manual boleh logo+nama dengan
--    kredit Nimantra tetap tampil; Silver/Gold white-label.
-- 4. Storage per akun: metadata tiap file di storage_objects.
--    Reservasi atomik (kunci baris akun) sebelum file naik, commit
--    setelah upload terkonfirmasi, release bila gagal, deleted hanya
--    setelah file benar-benar terhapus dari bucket. Media lama tanpa
--    metadata dicatat legacy_unmetered dan TIDAK dihitung kuota.
--
-- Sebelum SQL ini dijalankan: undangan lama dan halaman tamu tidak
-- berubah; upload member dan simpan branding menjawab 503 jujur dari
-- aplikasi; tier tetap ditegakkan aplikasi saat buat/ganti template.

create extension if not exists pgcrypto;

-- Audit log (bentuk sama dengan vendor_credits.sql; tidak menimpa).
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

-- Override kuota storage oleh admin utama (beralasan + audit).
alter table public.accounts
  add column if not exists storage_quota_override_bytes bigint
    check (storage_quota_override_bytes is null
           or storage_quota_override_bytes >= 0),
  add column if not exists storage_override_reason text,
  add column if not exists storage_override_by uuid
    references public.accounts(user_id) on delete set null,
  add column if not exists storage_override_at timestamptz;

-- ---------------------------------------------------------------------
-- Profil branding vendor (satu per akun vendor).
-- ---------------------------------------------------------------------
create table if not exists public.vendor_branding_profiles (
  account_id uuid primary key
    references public.accounts(user_id) on delete restrict,
  brand_name text not null
    check (char_length(brand_name) between 2 and 60
           and brand_name !~ '[<>]'),
  logo_url text not null default ''
    check (logo_url = '' or (logo_url like 'https://%'
           and char_length(logo_url) <= 500)),
  accent_color text not null default '#0156fc'
    check (accent_color ~ '^#[0-9a-f]{6}$'),
  link_url text not null default ''
    check (link_url = '' or (link_url like 'https://%'
           and char_length(link_url) <= 300)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Metadata storage per file. status:
--   reserved          kuota sudah dikunci, file sedang diunggah
--   committed         file terkonfirmasi ada di bucket, dihitung kuota
--   released          reservasi dibatalkan (upload gagal), bebas
--   deleted           file terkonfirmasi terhapus dari bucket, bebas
--   legacy_unmetered  media lama hasil rekonsiliasi, tidak dihitung
-- ---------------------------------------------------------------------
create table if not exists public.storage_objects (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null
    references public.accounts(user_id) on delete restrict,
  invitation_id uuid
    references public.invitations(id) on delete set null,
  slug text not null check (char_length(slug) between 1 and 120),
  path text not null unique
    check (char_length(path) between 3 and 300 and path !~ '\.\.'),
  bytes bigint not null check (bytes >= 0),
  mime_type text not null default 'application/octet-stream'
    check (char_length(mime_type) between 1 and 120),
  status text not null default 'reserved'
    check (status in ('reserved', 'committed', 'released',
                      'deleted', 'legacy_unmetered')),
  source text not null default 'upload'
    check (source in ('upload', 'branding', 'legacy_reconcile')),
  idempotency_key text
    check (idempotency_key is null
           or char_length(idempotency_key) between 8 and 200),
  reserved_until timestamptz,
  committed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'reserved' or reserved_until is not null),
  check (status <> 'committed' or bytes > 0)
);

create unique index if not exists storage_objects_account_idempotency_key
  on public.storage_objects (account_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists storage_objects_account_status_idx
  on public.storage_objects (account_id, status);

create index if not exists storage_objects_slug_idx
  on public.storage_objects (slug);

create index if not exists storage_objects_invitation_idx
  on public.storage_objects (invitation_id)
  where invitation_id is not null;

-- RLS aktif TANPA policy publik: branding, metadata storage, dan audit
-- hanya diakses route server service-role setelah hak diperiksa.
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('vendor_branding_profiles', 'storage_objects')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

alter table public.vendor_branding_profiles enable row level security;
alter table public.storage_objects enable row level security;

revoke all on public.vendor_branding_profiles, public.storage_objects
  from public, anon, authenticated;
grant all on public.vendor_branding_profiles, public.storage_objects
  to service_role;

-- =====================================================================
-- Tier template (cermin TEMPLATE_TIERS di lib/templates.ts).
-- =====================================================================

create or replace function public.nimantra_template_tier(p_template text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_template in (
      'monogram-sakinah', 'ilustrasi-berdua'
    ) then 'standard'
    when p_template in (
      'v1', 'priangan-teduh', 'pastel-seoul', 'terakota-rustic',
      'editorial-gading', 'sogan-keraton', 'songket-minang',
      'kamboja-bali', 'ulos-danau', 'pucuk-melayu', 'mihrab-zamrud',
      'hong-emas', 'surat-sepia', 'kapel-putih', 'angin-samudra'
    ) then 'premium'
    when p_template in (
      'v4', 'taman-sage', 'noir-sinematik', 'beludru-burgundy',
      'taman-kaca', 'lengkung-krem', 'kelabu-bokeh',
      'atelier-zaitun', 'galeri-monokrom', 'panggung-noir'
    ) then 'signature'
    else null
  end;
$$;

create or replace function public.nimantra_plan_max_tier_rank(p_plan text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case p_plan
    when 'trial' then 1
    when 'sederhana' then 1
    when 'favorit' then 2
    when 'starter' then 2
    when 'bronze' then 2
    when 'manual' then 2
    when 'premium' then 3
    when 'silver' then 3
    when 'gold' then 3
    when 'internal' then 3
    when 'legacy' then 3
    else 1
  end;
$$;

-- Plan efektif dari entitlement + package_code baris undangan.
create or replace function public.nimantra_invitation_plan(
  p_entitlement text,
  p_package_code text
) returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_entitlement = 'trial' then 'trial'
    when p_entitlement = 'internal' then 'internal'
    when p_entitlement = 'personal_package' then
      case when p_package_code in ('favorit', 'premium')
           then p_package_code else 'sederhana' end
    when p_entitlement = 'vendor_plan' then
      case when p_package_code in ('starter', 'silver', 'gold', 'manual')
           then p_package_code else 'bronze' end
    else 'legacy'
  end;
$$;

create or replace function public.enforce_invitation_template_tier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_tier text;
  v_tier_rank integer;
begin
  -- Grandfather: template tidak berubah selalu boleh (edit konten,
  -- upgrade/downgrade paket, transfer pemilik tidak terblokir tier).
  if tg_op = 'UPDATE'
     and new.template_version is not distinct from old.template_version then
    return new;
  end if;

  v_tier := public.nimantra_template_tier(new.template_version);
  if v_tier is null then
    raise exception 'TEMPLATE_UNKNOWN: template tidak dikenal';
  end if;
  v_tier_rank := case v_tier
    when 'standard' then 1 when 'premium' then 2 else 3 end;
  v_plan := public.nimantra_invitation_plan(
    new.entitlement_type, new.package_code);

  if v_tier_rank > public.nimantra_plan_max_tier_rank(v_plan) then
    raise exception
      'TEMPLATE_TIER_LOCKED: template % terkunci untuk plan %',
      v_tier, v_plan;
  end if;
  return new;
end;
$$;

drop trigger if exists invitations_template_tier_guard
  on public.invitations;
create trigger invitations_template_tier_guard
  before insert or update of template_version, entitlement_type, package_code
  on public.invitations
  for each row execute function public.enforce_invitation_template_tier();

-- =====================================================================
-- Storage: reservasi / commit / release / delete atomik.
-- Pola kunci konsisten: baris accounts pemilik dikunci lebih dulu,
-- baru baris storage_objects. Upload bersamaan untuk akun yang sama
-- antre di kunci accounts, jadi kuota tidak bisa ditembus balapan.
-- =====================================================================

create or replace function public.reserve_storage(
  p_account_id uuid,
  p_invitation_id uuid,
  p_slug text,
  p_path text,
  p_bytes bigint,
  p_mime_type text,
  p_idempotency_key text,
  p_quota_bytes bigint,
  p_source text default 'upload'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.storage_objects%rowtype;
  v_used bigint;
  v_row public.storage_objects%rowtype;
begin
  perform 1 from public.accounts where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  if p_bytes is null or p_bytes <= 0 or p_bytes > 50 * 1024 * 1024 then
    raise exception 'STORAGE_INVALID_SIZE: ukuran file tidak valid';
  end if;
  if p_path is null or char_length(p_path) not between 3 and 300
     or p_path like '%..%' or p_slug is null
     or char_length(p_slug) not between 1 and 120 then
    raise exception 'STORAGE_INVALID_PATH: path storage tidak valid';
  end if;
  if p_source not in ('upload', 'branding') then
    raise exception 'STORAGE_INVALID_SOURCE: sumber upload tidak valid';
  end if;

  -- Idempotensi: retry reservasi yang sama mengembalikan baris asal.
  if p_idempotency_key is not null then
    select * into v_existing from public.storage_objects
    where account_id = p_account_id
      and idempotency_key = p_idempotency_key
    for update;
    if found then
      if v_existing.status in ('committed', 'reserved')
         and v_existing.reserved_until is not null
         and v_existing.reserved_until <= now()
         and v_existing.status = 'reserved' then
        -- Reservasi kedaluwarsa: boleh dipakai ulang di bawah.
        null;
      elsif v_existing.status in ('committed', 'reserved') then
        if v_existing.path <> p_path or v_existing.bytes <> p_bytes then
          raise exception
            'IDEMPOTENCY_CONFLICT: kunci idempotensi dipakai untuk file lain';
        end if;
        return to_jsonb(v_existing)
          || jsonb_build_object('idempotent_replay', true);
      end if;
      -- released/deleted/kedaluwarsa: reservasi ulang baris yang sama.
      update public.storage_objects
      set invitation_id = p_invitation_id, slug = p_slug, path = p_path,
          bytes = p_bytes, mime_type = p_mime_type, status = 'reserved',
          source = p_source,
          reserved_until = now() + interval '15 minutes',
          committed_at = null, deleted_at = null, updated_at = now()
      where id = v_existing.id
      returning * into v_row;
      -- Kuota tetap diperiksa setelah update; pelanggaran membatalkan
      -- transaksi sehingga baris lama tidak berubah.
      if p_quota_bytes is not null then
        select coalesce(sum(bytes), 0) into v_used
        from public.storage_objects
        where account_id = p_account_id
          and id <> v_row.id
          and (status = 'committed'
               or (status = 'reserved' and reserved_until > now()));
        if v_used + p_bytes > p_quota_bytes then
          raise exception
            'STORAGE_QUOTA_EXCEEDED: terpakai % dari % byte',
            v_used, p_quota_bytes;
        end if;
      end if;
      return to_jsonb(v_row);
    end if;
  end if;

  if p_quota_bytes is not null then
    select coalesce(sum(bytes), 0) into v_used
    from public.storage_objects
    where account_id = p_account_id
      and (status = 'committed'
           or (status = 'reserved' and reserved_until > now()));
    if v_used + p_bytes > p_quota_bytes then
      raise exception
        'STORAGE_QUOTA_EXCEEDED: terpakai % dari % byte',
        v_used, p_quota_bytes;
    end if;
  end if;

  begin
    insert into public.storage_objects (
      account_id, invitation_id, slug, path, bytes, mime_type,
      status, source, idempotency_key, reserved_until
    ) values (
      p_account_id, p_invitation_id, p_slug, p_path, p_bytes,
      coalesce(nullif(p_mime_type, ''), 'application/octet-stream'),
      'reserved', p_source, p_idempotency_key,
      now() + interval '15 minutes'
    )
    returning * into v_row;
  exception when unique_violation then
    raise exception 'STORAGE_PATH_CONFLICT: path storage sudah dipakai';
  end;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.commit_storage(
  p_account_id uuid,
  p_path text,
  p_bytes bigint,
  p_quota_bytes bigint
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.storage_objects%rowtype;
  v_used bigint;
begin
  perform 1 from public.accounts where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  select * into v_row from public.storage_objects
  where path = p_path for update;
  if not found or v_row.account_id <> p_account_id then
    raise exception 'STORAGE_NOT_FOUND: reservasi storage tidak ditemukan';
  end if;
  if p_bytes is null or p_bytes <= 0 then
    raise exception 'STORAGE_INVALID_SIZE: ukuran file tidak valid';
  end if;

  if v_row.status = 'committed' then
    if v_row.bytes <> p_bytes then
      raise exception
        'IDEMPOTENCY_CONFLICT: file sudah terkonfirmasi dengan ukuran lain';
    end if;
    return to_jsonb(v_row) || jsonb_build_object('idempotent_replay', true);
  end if;
  if v_row.status <> 'reserved' then
    raise exception 'STORAGE_NOT_RESERVED: file tidak dalam reservasi aktif';
  end if;

  -- Byte aktual hasil konversi boleh lebih kecil dari reservasi;
  -- lebih besar, atau reservasi yang sudah kedaluwarsa (tidak lagi
  -- dihitung selama upload berjalan), harus tetap muat kuota.
  if (p_bytes > v_row.bytes
      or (v_row.reserved_until is not null
          and v_row.reserved_until <= now()))
     and p_quota_bytes is not null then
    select coalesce(sum(bytes), 0) into v_used
    from public.storage_objects
    where account_id = p_account_id
      and id <> v_row.id
      and (status = 'committed'
           or (status = 'reserved' and reserved_until > now()));
    if v_used + p_bytes > p_quota_bytes then
      raise exception
        'STORAGE_QUOTA_EXCEEDED: terpakai % dari % byte',
        v_used, p_quota_bytes;
    end if;
  end if;

  update public.storage_objects
  set status = 'committed', bytes = p_bytes, committed_at = now(),
      reserved_until = null, updated_at = now()
  where id = v_row.id
  returning * into v_row;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.release_storage(
  p_account_id uuid,
  p_path text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.storage_objects%rowtype;
begin
  perform 1 from public.accounts where user_id = p_account_id for update;
  select * into v_row from public.storage_objects
  where path = p_path for update;
  if not found or v_row.account_id <> p_account_id then
    raise exception 'STORAGE_NOT_FOUND: reservasi storage tidak ditemukan';
  end if;
  if v_row.status = 'committed' then
    raise exception
      'STORAGE_ALREADY_COMMITTED: file terkonfirmasi hanya bebas lewat hapus media';
  end if;
  if v_row.status = 'reserved' then
    update public.storage_objects
    set status = 'released', reserved_until = null, updated_at = now()
    where id = v_row.id
    returning * into v_row;
  end if;
  return to_jsonb(v_row);
end;
$$;

-- Hanya dipanggil aplikasi SETELAH file terkonfirmasi terhapus dari
-- bucket; di sinilah kuota benar-benar bebas.
create or replace function public.mark_storage_deleted(
  p_account_id uuid,
  p_path text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.storage_objects%rowtype;
begin
  perform 1 from public.accounts where user_id = p_account_id for update;
  select * into v_row from public.storage_objects
  where path = p_path for update;
  if not found or v_row.account_id <> p_account_id then
    raise exception 'STORAGE_NOT_FOUND: metadata storage tidak ditemukan';
  end if;
  if v_row.status <> 'deleted' then
    update public.storage_objects
    set status = 'deleted', deleted_at = now(), reserved_until = null,
        updated_at = now()
    where id = v_row.id
    returning * into v_row;
  end if;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.storage_usage(p_account_id uuid)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'committed_bytes', coalesce(sum(bytes) filter (
      where status = 'committed'), 0),
    'reserved_bytes', coalesce(sum(bytes) filter (
      where status = 'reserved' and reserved_until > now()), 0),
    'legacy_bytes', coalesce(sum(bytes) filter (
      where status = 'legacy_unmetered'), 0),
    'legacy_count', count(*) filter (where status = 'legacy_unmetered'),
    'object_count', count(*) filter (where status = 'committed')
  )
  from public.storage_objects
  where account_id = p_account_id;
$$;

-- Rekonsiliasi media lama: dicatat legacy_unmetered, tidak dihitung
-- kuota dan tidak memblokir akun. Path yang sudah bermetadata tidak
-- diubah statusnya.
create or replace function public.register_legacy_storage(
  p_account_id uuid,
  p_invitation_id uuid,
  p_slug text,
  p_path text,
  p_bytes bigint,
  p_mime_type text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.storage_objects%rowtype;
begin
  perform 1 from public.accounts where user_id = p_account_id;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;
  insert into public.storage_objects (
    account_id, invitation_id, slug, path, bytes, mime_type,
    status, source
  ) values (
    p_account_id, p_invitation_id, p_slug, p_path,
    greatest(coalesce(p_bytes, 0), 0),
    coalesce(nullif(p_mime_type, ''), 'application/octet-stream'),
    'legacy_unmetered', 'legacy_reconcile'
  )
  on conflict (path) do nothing
  returning * into v_row;
  if v_row.id is null then
    select * into v_row from public.storage_objects where path = p_path;
    return to_jsonb(v_row) || jsonb_build_object('already_registered', true);
  end if;
  return to_jsonb(v_row);
end;
$$;

-- Override kuota oleh admin utama: alasan wajib, audit, idempoten.
create or replace function public.set_storage_quota_override(
  p_actor_id uuid,
  p_account_id uuid,
  p_quota_bytes bigint,
  p_reason text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.accounts%rowtype;
  v_account public.accounts%rowtype;
  v_before bigint;
begin
  select * into v_actor from public.accounts where user_id = p_actor_id;
  if not found or v_actor.role <> 'super_admin' then
    raise exception 'FORBIDDEN: hanya admin utama yang mengubah override storage';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then
    raise exception 'REASON_REQUIRED: alasan override wajib diisi';
  end if;
  if p_quota_bytes is not null and p_quota_bytes < 0 then
    raise exception 'STORAGE_INVALID_QUOTA: kuota override tidak valid';
  end if;

  select * into v_account from public.accounts
  where user_id = p_account_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND: akun tidak ditemukan';
  end if;

  if p_idempotency_key is not null and exists (
    select 1 from public.account_audit_log
    where account_id = p_account_id
      and action = 'storage_quota_override'
      and after ->> 'idempotency_key' = p_idempotency_key
  ) then
    return jsonb_build_object(
      'account_id', p_account_id,
      'storage_quota_override_bytes', v_account.storage_quota_override_bytes,
      'idempotent_replay', true);
  end if;

  v_before := v_account.storage_quota_override_bytes;
  update public.accounts
  set storage_quota_override_bytes = p_quota_bytes,
      storage_override_reason = trim(p_reason),
      storage_override_by = p_actor_id,
      storage_override_at = now(),
      updated_at = now()
  where user_id = p_account_id
  returning * into v_account;

  insert into public.account_audit_log (
    actor_id, account_id, action, before, after, reason
  ) values (
    p_actor_id, p_account_id, 'storage_quota_override',
    jsonb_build_object('storage_quota_override_bytes', v_before),
    jsonb_build_object(
      'storage_quota_override_bytes', p_quota_bytes,
      'idempotency_key', p_idempotency_key),
    trim(p_reason)
  );

  return jsonb_build_object(
    'account_id', p_account_id,
    'storage_quota_override_bytes', p_quota_bytes,
    'idempotent_replay', false);
end;
$$;

-- Semua RPC hanya untuk service-role (route server terverifikasi).
revoke all on function public.nimantra_template_tier(text)
  from public, anon, authenticated;
revoke all on function public.nimantra_plan_max_tier_rank(text)
  from public, anon, authenticated;
revoke all on function public.nimantra_invitation_plan(text, text)
  from public, anon, authenticated;
revoke all on function public.reserve_storage(
  uuid, uuid, text, text, bigint, text, text, bigint, text)
  from public, anon, authenticated;
revoke all on function public.commit_storage(uuid, text, bigint, bigint)
  from public, anon, authenticated;
revoke all on function public.release_storage(uuid, text)
  from public, anon, authenticated;
revoke all on function public.mark_storage_deleted(uuid, text)
  from public, anon, authenticated;
revoke all on function public.storage_usage(uuid)
  from public, anon, authenticated;
revoke all on function public.register_legacy_storage(
  uuid, uuid, text, text, bigint, text)
  from public, anon, authenticated;
revoke all on function public.set_storage_quota_override(
  uuid, uuid, bigint, text, text)
  from public, anon, authenticated;

grant execute on function public.reserve_storage(
  uuid, uuid, text, text, bigint, text, text, bigint, text)
  to service_role;
grant execute on function public.commit_storage(uuid, text, bigint, bigint)
  to service_role;
grant execute on function public.release_storage(uuid, text)
  to service_role;
grant execute on function public.mark_storage_deleted(uuid, text)
  to service_role;
grant execute on function public.storage_usage(uuid) to service_role;
grant execute on function public.register_legacy_storage(
  uuid, uuid, text, text, bigint, text)
  to service_role;
grant execute on function public.set_storage_quota_override(
  uuid, uuid, bigint, text, text)
  to service_role;

-- Verifikasi: hitungan awal + RLS aktif. Hasil yang diharapkan saat
-- pertama jalan: profil_branding 0, objek_storage 0 (media lama belum
-- direkonsiliasi), override_storage sesuai akun yang pernah diatur,
-- rls_branding true, rls_storage true.
select
  (select count(*) from public.vendor_branding_profiles)
    as profil_branding,
  (select count(*) from public.storage_objects) as objek_storage,
  (select count(*) from public.storage_objects
    where status = 'legacy_unmetered') as objek_legacy_unmetered,
  (select count(*) from public.accounts
    where storage_quota_override_bytes is not null) as override_storage,
  (select relrowsecurity from pg_class
    where oid = 'public.vendor_branding_profiles'::regclass)
    as rls_branding,
  (select relrowsecurity from pg_class
    where oid = 'public.storage_objects'::regclass) as rls_storage;
