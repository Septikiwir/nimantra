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

export type MonogramOrnament = "diamond" | "leaf" | "ring" | "wave" | "star" | "arch";
export interface MonogramTheme { fontFamily: string; label: string; color: string; accent: string; previewBg: string; ornament: MonogramOrnament }
const t=(label:string,fontFamily:string,color:string,accent:string,previewBg:string,ornament:MonogramOrnament):MonogramTheme=>({label,fontFamily,color,accent,previewBg,ornament});
export const MONOGRAM_THEME: Record<string, MonogramTheme> = {
  v1: t("Sage Romantis","'Collina-Regular', serif","#ffffff","#b99b5f","linear-gradient(135deg,#7d8c74,#55624e)","leaf"),
  v4: t("Emerald Premium","'Dream-Avenue', serif","#ffffff","#d4ad68","linear-gradient(135deg,#4a0e1a,#2a0810)","ring"),
  "sogan-keraton": t("Sogan Keraton","'Dream-Avenue', var(--font-cormorant-garamond), Georgia, serif","#4a2812","#c48a2c","linear-gradient(135deg,#f0e5cf,#dcc49a)","diamond"),
  "priangan-teduh": t("Priangan Teduh","var(--font-great-vibes, 'Great Vibes'), cursive","#24382b","#d9b45b","linear-gradient(135deg,#f7f0df,#cfe0c8)","leaf"),
  "songket-minang": t("Songket Minang","'Dream-Avenue', var(--font-cormorant-garamond), Georgia, serif","#6e1423","#d4af37","linear-gradient(135deg,#f7ead2,#e8cfa0)","diamond"),
  "kamboja-bali": t("Kamboja Bali","var(--font-alex-brush, 'Alex Brush'), cursive","#2e3d31","#c7a15a","linear-gradient(135deg,#faf5ea,#f3dfc8)","leaf"),
  "ulos-danau": t("Ulos Danau","var(--font-cormorant-garamond, 'Cormorant Garamond Variable'), Georgia, serif","#8c2b2e","#315c6b","linear-gradient(135deg,#f3e7d3,#cfe0e2)","wave"),
  "pucuk-melayu": t("Pucuk Melayu","var(--font-cormorant-garamond, 'Cormorant Garamond Variable'), Georgia, serif","#175c46","#c8a24a","linear-gradient(135deg,#f8f1df,#d8e8d2)","arch"),
  "mihrab-zamrud": t("Mihrab Zamrud","var(--font-italiana, 'Italiana'), Georgia, serif","#14532d","#c9a45c","linear-gradient(135deg,#f8f3e7,#d9ead8)","arch"),
  "hong-emas": t("Hong Emas","'Collina-Regular', var(--font-cormorant-garamond), Georgia, serif","#a31621","#d4af37","linear-gradient(135deg,#fff6e5,#f3d9a4)","ring"),
  "surat-sepia": t("Surat Sepia","var(--font-pinyon-script, 'Pinyon Script'), cursive","#7a3b3b","#a98a54","linear-gradient(135deg,#e8dcc4,#d8c39a)","ring"),
  "kapel-putih": t("Kapel Putih","var(--font-pinyon-script, 'Pinyon Script'), cursive","#2e3a47","#cbb27a","linear-gradient(135deg,#fbf8f1,#dfe8f2)","arch"),
  "angin-samudra": t("Angin Samudra","'Collina-Regular', var(--font-cormorant-garamond), Georgia, serif","#22364b","#c85a32","linear-gradient(135deg,#f5f6f0,#cfe2e8)","wave"),
  "ilustrasi-berdua": t("Ilustrasi Berdua","var(--font-alex-brush, 'Alex Brush'), cursive","#263238","#e8836b","linear-gradient(135deg,#fff6e9,#f8d8c8)","star"),
  "taman-sage": t("Taman Sage","var(--font-great-vibes, 'Great Vibes'), cursive","#35523b","#c06b4a","linear-gradient(135deg,#fdf8ea,#dbe8d2)","leaf"),
  "noir-sinematik": t("Noir Sinematik","'Collina-Regular', var(--font-cormorant-garamond), Georgia, serif","#f4efe6","#d6be8a","linear-gradient(135deg,#1c1c21,#111114)","ring"),
  "beludru-burgundy": t("Beludru Burgundy","var(--font-pinyon-script, 'Pinyon Script'), cursive","#571c2a","#c6a15b","linear-gradient(135deg,#f6ebdd,#e5c8c8)","ring"),
  "pastel-seoul": t("Pastel Seoul","var(--font-alex-brush, 'Alex Brush'), cursive","#a83e63","#7fa8d9","linear-gradient(135deg,#fff9f5,#f8dbe6)","star"),
  "taman-kaca": t("Taman Kaca","var(--font-great-vibes, 'Great Vibes'), cursive","#42624c","#d8be8a","linear-gradient(135deg,#fff8ee,#d8ead8)","leaf"),
  "terakota-rustic": t("Terakota Rustic","var(--font-great-vibes, 'Great Vibes'), cursive","#96482a","#c47b58","linear-gradient(135deg,#f6ebdd,#ecc9ae)","leaf"),
  "editorial-gading": t("Editorial Gading","var(--font-italiana, 'Italiana'), Georgia, serif","#3b2f28","#be9a5e","linear-gradient(135deg,#faf6ee,#e8dcc4)","diamond"),
  "monogram-sakinah": t("Monogram Sakinah","var(--font-italiana, 'Italiana'), Georgia, serif","#20241f","#b99b5f","linear-gradient(135deg,#f7f2e9,#dfe8d8)","star"),
};
export function monogramTheme(template?: string): MonogramTheme { return MONOGRAM_THEME[template || ""] || MONOGRAM_THEME.v1; }
