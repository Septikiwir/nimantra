-- Hapus template V2 Zamrud Klasik & V3 Krem Minimalis (keputusan user
-- 2026-12-24). Registry kode (lib/templates.ts) sudah tidak memuat
-- v2/v3; fungsi tier database disamakan di sini. Jalankan manual di
-- Supabase SQL Editor project nimantra. Idempoten: aman dijalankan
-- ulang. Undangan lama bertemplate v2/v3 tidak diubah datanya;
-- route tamu kini 404 untuk segmen /v2 dan /v3.

create or replace function public.nimantra_template_tier(p_template text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_template in (
      'v1', 'monogram-sakinah', 'priangan-teduh',
      'ilustrasi-berdua', 'pastel-seoul', 'terakota-rustic'
    ) then 'standard'
    when p_template in (
      'editorial-gading', 'sogan-keraton', 'songket-minang',
      'kamboja-bali', 'ulos-danau', 'pucuk-melayu', 'mihrab-zamrud',
      'hong-emas', 'surat-sepia', 'kapel-putih', 'angin-samudra'
    ) then 'premium'
    when p_template in (
      'v4', 'taman-sage', 'noir-sinematik', 'beludru-burgundy',
      'taman-kaca'
    ) then 'signature'
    else null
  end;
$$;
