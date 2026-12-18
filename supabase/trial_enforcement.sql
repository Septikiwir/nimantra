-- Nimantra Tahap 3: penegakan trial di database.
-- Jalankan di Supabase SQL Editor (project nimantra) setelah
-- accounts_foundation.sql. Aman dijalankan ulang.
--
-- Isi:
-- 1. Inspeksi policy SELECT anon pada invitations (hasil query pertama).
-- 2. Policy anon diganti agar menghormati expires_at dan deleted_at:
--    undangan trial yang kedaluwarsa tidak bisa dibaca langsung dengan
--    anon key. Halaman tamu membaca lewat server sehingga tetap bisa
--    menampilkan halaman kedaluwarsa yang sopan.
-- 3. Satu undangan trial per akun ditegakkan unique index, termasuk
--    bila undangan trial dihapus (soft delete) — trial tidak bisa
--    diulang dengan menghapus undangan.

-- 1. Inspeksi: policy yang ada sekarang.
select policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename = 'invitations';

-- 2. Ganti policy SELECT anon/public pada invitations.
--    Policy lama yang permisif harus dibuang, kalau tidak policy baru
--    tidak berpengaruh (policy SELECT digabung dengan OR).
do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'invitations'
      and cmd = 'SELECT'
      and ('anon' = any (roles) or 'public' = any (roles))
  loop
    execute format('drop policy %I on public.invitations', pol.policyname);
  end loop;
end $$;

create policy "public can read active unexpired invitations"
on public.invitations
for select
to anon
using (
  is_active = true
  and deleted_at is null
  and (expires_at is null or expires_at > now())
);

-- 3. Satu trial per akun.
create unique index if not exists invitations_one_trial_per_owner_idx
  on public.invitations (owner_id)
  where entitlement_type = 'trial' and owner_id is not null;

-- Verifikasi.
select policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename = 'invitations';

select count(*) as undangan_trial
from public.invitations
where entitlement_type = 'trial';
