import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase URL or Anon Key is missing. Please add them to your .env file ' +
      '(on Vercel: set them for Production AND Preview, otherwise Preview ' +
      'deployments build with a placeholder client and data will not load).'
  );
}

// createClient() throws when the URL/key are empty, and this module is
// imported while pages are prerendered at build time. That turned a missing
// Preview env var into a failed Vercel deployment even though the same
// commit deployed fine to Production (where the env vars exist). Fall back
// to inert placeholders so the build succeeds; real queries simply fail
// until the env vars are configured for that environment.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      // OAuth Google memakai PKCE; /auth/callback menukar code menjadi
      // session secara eksplisit, jadi deteksi URL otomatis dimatikan
      // agar tidak terjadi penukaran ganda.
      flowType: 'pkce',
      detectSessionInUrl: false,
    },
  }
);
