# Nimantra

Platform undangan pernikahan digital. Admin membuat undangan per pasangan
(slug + pilihan template); tamu membuka undangan, mengisi RSVP dan ucapan,
serta melihat amplop digital (transfer/QRIS manual).

Dibangun dengan Next.js, React, TypeScript, Tailwind CSS, dan Supabase
(database, storage, dan autentikasi admin).

## Menjalankan lokal

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Isi `.env.local` dengan nilai Supabase project kamu, lalu buka
[http://localhost:3001](http://localhost:3001).

## Environment

| Variabel | Keterangan |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase (publik) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key Supabase (publik) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role key, **server saja** — jangan pernah diekspos ke browser atau di-commit |

Lihat `.env.example`. Jangan commit nilai secret asli; bila sebuah kunci
pernah ter-commit, anggap bocor dan rotasi di dashboard Supabase.

## Pemeriksaan

```bash
npm run lint
npm run typecheck
npm run build
```

CI (GitHub Actions) menjalankan ketiganya pada push ke `main`, pull request,
dan manual lewat workflow dispatch. Build di CI memakai env placeholder
non-secret.
