// Tahap 3 migrasi media (2026-12-28): satu sumber aturan backend media
// dan rewrite URL lama Supabase Storage -> assets.ulemika.id (R2).
// Modul murni tanpa secret: aman diimpor server maupun klien. Nilai
// MEDIA_BACKEND hanya dibaca server; klien menerima URL yang sudah
// ditulis ulang saat konten disajikan.

export type MediaBackend = "supabase" | "r2";

export const SUPABASE_MEDIA_MARKER =
  "/storage/v1/object/public/invitations/";
export const DEFAULT_ASSETS_URL = "https://assets.ulemika.id";

/** Default supabase; hanya nilai persis "r2" yang mengalihkan. */
export function mediaBackendFromEnv(
  env: Record<string, string | undefined> = process.env
): MediaBackend {
  return env.MEDIA_BACKEND === "r2" ? "r2" : "supabase";
}

export function assetsBaseUrl(
  env: Record<string, string | undefined> = process.env
): string {
  return (env.NEXT_PUBLIC_ASSETS_URL || DEFAULT_ASSETS_URL).replace(/\/+$/, "");
}

/**
 * Tulis ulang satu URL media lama ke domain asset R2. Hanya URL publik
 * bucket invitations yang disentuh; URL eksternal, aset repo, dan URL
 * yang sudah di assets dikembalikan apa adanya. Path dipertahankan
 * persis (termasuk encoding) karena salinan R2 memakai path yang sama.
 */
export function rewriteMediaUrl(
  value: string,
  backend: MediaBackend,
  baseUrl: string = DEFAULT_ASSETS_URL
): string {
  if (backend !== "r2") return value;
  const index = value.indexOf(SUPABASE_MEDIA_MARKER);
  if (index === -1) return value;
  const path = value.slice(index + SUPABASE_MEDIA_MARKER.length);
  if (!path) return value;
  return `${baseUrl.replace(/\/+$/, "")}/${path}`;
}

/**
 * Tulis ulang semua URL media lama di dalam struktur konten (JSON
 * undangan / CMS) tanpa mengubah data tersimpan. Mengembalikan salinan
 * baru; struktur asli tidak dimutasi. Rollback = flag kembali supabase.
 */
export function rewriteMediaUrlsDeep<T>(
  value: T,
  backend: MediaBackend,
  baseUrl: string = DEFAULT_ASSETS_URL
): T {
  if (backend !== "r2") return value;
  const walk = (node: unknown, depth: number): unknown => {
    if (depth > 12) return node;
    if (typeof node === "string") return rewriteMediaUrl(node, backend, baseUrl);
    if (Array.isArray(node)) return node.map((item) => walk(item, depth + 1));
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(node as Record<string, unknown>)) {
        out[key] = walk(item, depth + 1);
      }
      return out;
    }
    return node;
  };
  return walk(value, 0) as T;
}

/**
 * Origin media Ulemika yang sah: Supabase Storage proyek ini
 * (unggahan lama) dan domain asset R2 (unggahan baru sejak flip
 * MEDIA_BACKEND=r2). Satu sumber aturan untuk semua validator host
 * media; memin ke satu origin saja membuat unggahan baru ditolak /
 * dibuang saat publish (bug sampul blog & logo branding vendor).
 */
export function isOwnMediaOrigin(
  origin: string,
  supabaseOrigin: string,
  assetsUrl: string = DEFAULT_ASSETS_URL
): boolean {
  if (!origin) return false;
  let assetsOrigin = "";
  try {
    assetsOrigin = new URL(assetsUrl).origin;
  } catch {
    assetsOrigin = "";
  }
  return (
    (Boolean(supabaseOrigin) && origin === supabaseOrigin) ||
    (Boolean(assetsOrigin) && origin === assetsOrigin)
  );
}

/** True bila string adalah URL media Ulemika (Supabase lama atau R2). */
export function isUlemikaMediaUrl(value: unknown): boolean {
  return (
    typeof value === "string" &&
    (value.includes(SUPABASE_MEDIA_MARKER) ||
      value.startsWith(`${DEFAULT_ASSETS_URL}/`))
  );
}
