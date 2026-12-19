-- Nimantra: pengerasan isolasi data antar pengguna.
-- Jalankan di Supabase SQL Editor (project nimantra) setelah semua
-- SQL Tahap 7. Aman dijalankan ulang.
--
-- Latar: audit isolasi 2026-12-19 menemukan anon key (publik di
-- bundle browser) bisa mengunduh massal semua undangan aktif
-- termasuk owner_id + content, karena policy SELECT anon pada
-- invitations tidak bisa dibatasi per slug/kolom oleh RLS.
-- Halaman tamu membaca undangan lewat server (service role), dan
-- ucapan/RSVP template baru + fizah-hanif kini dibaca lewat
-- GET /api/wishes?slug=... (server), jadi akses langsung browser
-- ke tabel-tabel ini ditutup/dipersempit di sini.
--
-- Catatan template V1-V4 (dibekukan, tidak diubah): keduanya masih
-- membaca wishes/rsvp langsung dengan anon key, jadi SELECT
-- anon/authenticated pada dua tabel itu dipertahankan HANYA untuk
-- undangan aktif, belum kedaluwarsa, bukan trial, dan kiriman tamu
-- dibuka. Penutupan total menunggu persetujuan mengubah jalur
-- fetch V1-V4 (tanpa perubahan tampilan).

-- 1. invitations: cabut semua policy + grant anon/authenticated.
alter table public.invitations enable row level security;
do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'invitations'
  loop
    execute format('drop policy %I on public.invitations', pol.policyname);
  end loop;
end $$;
revoke all on public.invitations from public, anon, authenticated;
grant all on public.invitations to service_role;

-- 2. rsvp + wishes: hanya SELECT untuk undangan yang sedang terbuka
--    bagi tamu; tulis hanya lewat route server (service role).
alter table public.rsvp enable row level security;
alter table public.wishes enable row level security;
do $$
declare
  pol record;
begin
  for pol in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public' and tablename in ('rsvp', 'wishes')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;
revoke all on public.rsvp from public, anon, authenticated;
revoke all on public.wishes from public, anon, authenticated;
grant select on public.rsvp to anon, authenticated;
grant select on public.wishes to anon, authenticated;
grant all on public.rsvp to service_role;
grant all on public.wishes to service_role;

create policy "guest read rsvp of open invitation"
on public.rsvp
for select
to anon, authenticated
using (
  invitation_slug = 'fizah-hanif'
  or exists (
    select 1
    from public.invitations i
    where i.slug = rsvp.invitation_slug
      and i.is_active = true
      and i.deleted_at is null
      and (i.expires_at is null or i.expires_at > now())
      and coalesce(i.entitlement_type, '') <> 'trial'
      and i.guest_submissions_enabled is not false
  )
);

create policy "guest read wishes of open invitation"
on public.wishes
for select
to anon, authenticated
using (
  invitation_slug = 'fizah-hanif'
  or exists (
    select 1
    from public.invitations i
    where i.slug = wishes.invitation_slug
      and i.is_active = true
      and i.deleted_at is null
      and (i.expires_at is null or i.expires_at > now())
      and coalesce(i.entitlement_type, '') <> 'trial'
      and i.guest_submissions_enabled is not false
  )
);

-- 3. Slug unik di database (selama ini hanya dicek RPC/API).
--    Dilewati dengan pemberitahuan bila data lama masih punya slug
--    ganda, agar file ini tidak gagal di tengah.
do $$
begin
  if exists (
    select 1 from public.invitations group by slug having count(*) > 1
  ) then
    raise notice 'invitations_slug_unique_idx dilewati: masih ada slug ganda, bersihkan dulu lalu jalankan ulang file ini';
  else
    execute 'create unique index if not exists invitations_slug_unique_idx on public.invitations (slug)';
  end if;
end $$;

-- 4. NULL-check RPC staf: aktor bukan staf menghasilkan v_role NULL,
--    dan "NULL not in (...)" bernilai NULL sehingga penolakan lama
--    tidak jalan. Route sudah menjaga, ini pertahanan berlapis.
create or replace function public.create_vendor_invitation_as_actor(
  p_actor_id uuid,
  p_owner_account_id uuid,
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
  v_role text;
  v_result jsonb;
  v_invitation_id uuid;
begin
  if p_actor_id = p_owner_account_id then
    v_role := 'owner';
  else
    select role into v_role
    from public.vendor_team_members
    where owner_account_id = p_owner_account_id
      and member_user_id = p_actor_id
      and status = 'active';
    if v_role is null or v_role not in ('admin', 'editor') then
      raise exception 'FORBIDDEN: hanya editor/admin staf yang membuat undangan workspace';
    end if;
  end if;
  v_result := public.create_vendor_invitation(
    p_owner_account_id, p_slug, p_template_version, p_content,
    p_is_active, p_idempotency_key
  );
  if coalesce((v_result ->> 'idempotent_replay')::boolean, false) then
    return v_result;
  end if;
  v_invitation_id := (v_result ->> 'id')::uuid;
  update public.vendor_credit_ledger
  set actor_id = p_actor_id
  where invitation_id = v_invitation_id and source = 'create';
  insert into public.account_audit_log (actor_id, account_id, action, after)
  values (
    p_actor_id, p_owner_account_id, 'invitation_created_by_actor',
    jsonb_build_object(
      'invitation_id', v_invitation_id, 'slug', p_slug,
      'actor_user_id', p_actor_id, 'owner_account_id', p_owner_account_id,
      'workspace_role', v_role
    )
  );
  return v_result;
end;
$$;
revoke all on function public.create_vendor_invitation_as_actor(uuid, uuid, text, text, jsonb, boolean, text)
  from public, anon, authenticated;
grant execute on function public.create_vendor_invitation_as_actor(uuid, uuid, text, text, jsonb, boolean, text)
  to service_role;

-- Verifikasi: policy tersisa + RLS menyala + index slug.
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
  and tablename in ('invitations', 'rsvp', 'wishes')
order by tablename, policyname;

select
  (select relrowsecurity from pg_class where oid = 'public.invitations'::regclass) as rls_invitations,
  (select relrowsecurity from pg_class where oid = 'public.rsvp'::regclass) as rls_rsvp,
  (select relrowsecurity from pg_class where oid = 'public.wishes'::regclass) as rls_wishes,
  exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'invitations_slug_unique_idx'
  ) as slug_unik;
