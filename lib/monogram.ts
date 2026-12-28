/**
 * Inisial monogram pasangan untuk logo otomatis V1/V4.
 * Urutan pria lalu wanita, mengikuti monogram terpilih Raymond & Lusi (RL).
 */
export function coupleInitials(groomName?: string, brideName?: string): [string, string] {
  const initial = (name?: string) => {
    const match = (name || "").match(/\p{L}/u);
    return match ? match[0].toLocaleUpperCase("id-ID") : "";
  };
  return [initial(groomName), initial(brideName)];
}

export type LogoMode = "auto" | "upload";

export function isLogoMode(value: unknown): value is LogoMode {
  return value === "auto" || value === "upload";
}

/** Data lama tanpa logoMode: ada URL logo berarti upload, kosong berarti otomatis. */
export function resolveLogoMode(mode: unknown, logo?: string): LogoMode {
  if (isLogoMode(mode)) return mode;
  return logo ? "upload" : "auto";
}

export const MONOGRAM_THEME = {
  v1: { fontFamily: "'Collina-Regular', serif", label: "Sage Romantis" },
  v4: { fontFamily: "'Dream-Avenue', serif", label: "Emerald Premium" },
} as const;
