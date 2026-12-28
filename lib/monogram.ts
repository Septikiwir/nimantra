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

export const MONOGRAM_THEME = {
  v1: { fontFamily: "'Collina-Regular', serif", label: "Sage Romantis" },
  v4: { fontFamily: "'Dream-Avenue', serif", label: "Emerald Premium" },
} as const;
