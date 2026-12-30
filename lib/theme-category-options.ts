/**
 * Empat kategori tema yang sama dengan chip katalog.
 * Nilai yang disimpan di lead memakai label yang dibaca pelanggan
 * ("Adat Nusantara"), sedangkan catalogCategory adalah kunci harga CMS
 * dan registry katalog ("Adat").
 */
export const THEME_CATEGORY_OPTIONS = [
  { value: "Minimalis", label: "Minimalis", catalogCategory: "Minimalis" },
  { value: "Adat Nusantara", label: "Adat Nusantara", catalogCategory: "Adat" },
  { value: "Mewah", label: "Mewah", catalogCategory: "Mewah" },
  {
    value: "Sinematik Video",
    label: "Sinematik Video",
    catalogCategory: "Sinematik Video",
  },
] as const;

export type ThemeCategoryValue =
  (typeof THEME_CATEGORY_OPTIONS)[number]["value"];
export type ThemeCatalogCategory =
  (typeof THEME_CATEGORY_OPTIONS)[number]["catalogCategory"];

export const DEFAULT_THEME_CATEGORY: ThemeCategoryValue = "Adat Nusantara";

const LEGACY_THEME_CATEGORY: Record<string, ThemeCategoryValue> = {
  minimalis: "Minimalis",
  "modern minimalis": "Minimalis",
  "islami & syar'i": "Minimalis",
  adat: "Adat Nusantara",
  "adat nusantara": "Adat Nusantara",
  mewah: "Mewah",
  "floral romantis": "Mewah",
  "klasik & vintage": "Mewah",
  "sinematik video": "Sinematik Video",
  "luxury & sinematik": "Sinematik Video",
  // Nama paket lama dipetakan ke kategori dengan harga yang sama agar
  // kiriman dari halaman lama yang masih terbuka tidak gagal tersimpan.
  "tanpa foto": "Minimalis",
  "paket tanpa foto": "Minimalis",
  sederhana: "Minimalis",
  "paket sederhana": "Minimalis",
  favorit: "Adat Nusantara",
  "paket favorit": "Adat Nusantara",
  premium: "Sinematik Video",
  "paket premium": "Sinematik Video",
};

export function normalizeThemeCategory(
  value: string | null | undefined
): ThemeCategoryValue | null {
  if (!value) return null;
  return LEGACY_THEME_CATEGORY[value.trim().toLowerCase()] ?? null;
}

export function themeCategoryOption(value: string | null | undefined) {
  const normalized = normalizeThemeCategory(value);
  return (
    THEME_CATEGORY_OPTIONS.find((option) => option.value === normalized) ??
    THEME_CATEGORY_OPTIONS[1]
  );
}

export function formatThemePrice(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}
