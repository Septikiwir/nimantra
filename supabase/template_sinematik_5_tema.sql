-- Ulemika 2026-12-29: 5 template Sinematik Video baru masuk tier
-- Signature (cermin TEMPLATE_TIERS di lib/templates.ts).
-- Jalankan sekali di Supabase SQL Editor sebelum membuat undangan
-- dengan tema baru; tanpa ini trigger menolak TEMPLATE_UNKNOWN.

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

-- Verifikasi: kelimanya harus 'signature'.
select
  public.nimantra_template_tier('lengkung-krem') as lengkung_krem,
  public.nimantra_template_tier('kelabu-bokeh') as kelabu_bokeh,
  public.nimantra_template_tier('atelier-zaitun') as atelier_zaitun,
  public.nimantra_template_tier('galeri-monokrom') as galeri_monokrom,
  public.nimantra_template_tier('panggung-noir') as panggung_noir;
