-- Nimantra Tahap 2: kolom intent onboarding.
-- Jalankan di Supabase SQL Editor (project nimantra) sebelum mengaktifkan
-- pendaftaran Google. Aman dijalankan ulang, tidak menghapus data.
-- Kode aplikasi tetap berjalan bila file ini belum dijalankan (intent
-- tidak tersimpan), tetapi jalankan agar pilihan paket/plan tercatat.

alter table public.accounts
  add column if not exists signup_intent text,
  add column if not exists onboarding_completed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'accounts_signup_intent_check'
  ) then
    alter table public.accounts
      add constraint accounts_signup_intent_check
      check (
        signup_intent is null
        or signup_intent in (
          'trial', 'sederhana', 'favorit', 'premium',
          'bronze', 'silver', 'gold'
        )
      );
  end if;
end $$;

-- Verifikasi kolom tersedia.
select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'accounts'
  and column_name in ('signup_intent', 'onboarding_completed_at')
order by column_name;
