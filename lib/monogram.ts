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

export interface MonogramTheme { fontFamily: string; label: string; color: string; previewBg: string }
const t=(label:string,fontFamily:string,color:string,previewBg:string):MonogramTheme=>({label,fontFamily,color,previewBg});
export const MONOGRAM_THEME: Record<string, MonogramTheme> = {
  v1: t("Sage Romantis","'Collina-Regular', serif","#ffffff","linear-gradient(135deg,#7d8c74,#55624e)"),
  v4: t("Emerald Premium","'Dream-Avenue', serif","#ffffff","linear-gradient(135deg,#4a0e1a,#2a0810)"),
  "sogan-keraton": t("Sogan Keraton","'Dream-Avenue', var(--font-cormorant-garamond), Georgia, serif","#4a2812","linear-gradient(135deg,#f0e5cf,#dcc49a)"),
  "priangan-teduh": t("Priangan Teduh","var(--font-great-vibes, 'Great Vibes'), cursive","#24382b","linear-gradient(135deg,#f7f0df,#cfe0c8)"),
  "songket-minang": t("Songket Minang","'Dream-Avenue', var(--font-cormorant-garamond), Georgia, serif","#6e1423","linear-gradient(135deg,#f7ead2,#e8cfa0)"),
  "kamboja-bali": t("Kamboja Bali","var(--font-alex-brush, 'Alex Brush'), cursive","#2e3d31","linear-gradient(135deg,#faf5ea,#f3dfc8)"),
  "ulos-danau": t("Ulos Danau","var(--font-cormorant-garamond, 'Cormorant Garamond Variable'), Georgia, serif","#8c2b2e","linear-gradient(135deg,#f3e7d3,#cfe0e2)"),
  "pucuk-melayu": t("Pucuk Melayu","var(--font-cormorant-garamond, 'Cormorant Garamond Variable'), Georgia, serif","#175c46","linear-gradient(135deg,#f8f1df,#d8e8d2)"),
  "mihrab-zamrud": t("Mihrab Zamrud","var(--font-italiana, 'Italiana'), Georgia, serif","#14532d","linear-gradient(135deg,#f8f3e7,#d9ead8)"),
  "hong-emas": t("Hong Emas","'Collina-Regular', var(--font-cormorant-garamond), Georgia, serif","#a31621","linear-gradient(135deg,#fff6e5,#f3d9a4)"),
  "surat-sepia": t("Surat Sepia","var(--font-pinyon-script, 'Pinyon Script'), cursive","#7a3b3b","linear-gradient(135deg,#e8dcc4,#d8c39a)"),
  "kapel-putih": t("Kapel Putih","var(--font-pinyon-script, 'Pinyon Script'), cursive","#2e3a47","linear-gradient(135deg,#fbf8f1,#dfe8f2)"),
  "angin-samudra": t("Angin Samudra","'Collina-Regular', var(--font-cormorant-garamond), Georgia, serif","#22364b","linear-gradient(135deg,#f5f6f0,#cfe2e8)"),
  "ilustrasi-berdua": t("Ilustrasi Berdua","var(--font-alex-brush, 'Alex Brush'), cursive","#263238","linear-gradient(135deg,#fff6e9,#f8d8c8)"),
  "taman-sage": t("Taman Sage","var(--font-great-vibes, 'Great Vibes'), cursive","#35523b","linear-gradient(135deg,#fdf8ea,#dbe8d2)"),
  "noir-sinematik": t("Noir Sinematik","'Collina-Regular', var(--font-cormorant-garamond), Georgia, serif","#f4efe6","linear-gradient(135deg,#1c1c21,#111114)"),
  "beludru-burgundy": t("Beludru Burgundy","var(--font-pinyon-script, 'Pinyon Script'), cursive","#571c2a","linear-gradient(135deg,#f6ebdd,#e5c8c8)"),
  "pastel-seoul": t("Pastel Seoul","var(--font-alex-brush, 'Alex Brush'), cursive","#a83e63","linear-gradient(135deg,#fff9f5,#f8dbe6)"),
  "taman-kaca": t("Taman Kaca","var(--font-great-vibes, 'Great Vibes'), cursive","#42624c","linear-gradient(135deg,#fff8ee,#d8ead8)"),
  "terakota-rustic": t("Terakota Rustic","var(--font-great-vibes, 'Great Vibes'), cursive","#96482a","linear-gradient(135deg,#f6ebdd,#ecc9ae)"),
  "editorial-gading": t("Editorial Gading","var(--font-italiana, 'Italiana'), Georgia, serif","#3b2f28","linear-gradient(135deg,#faf6ee,#e8dcc4)"),
  "lengkung-krem": t("Lengkung Krem","var(--font-italiana, 'Italiana'), Georgia, serif","#2b2118","linear-gradient(135deg,#f7f2ea,#e4d8c6)"),
  "kelabu-bokeh": t("Kelabu Bokeh","var(--font-great-vibes, 'Great Vibes'), cursive","#ffffff","linear-gradient(135deg,#3a3a3a,#111111)"),
  "atelier-zaitun": t("Atelier Zaitun","'Dream-Avenue', var(--font-cormorant-garamond), Georgia, serif","#3f4632","linear-gradient(135deg,#f3efe3,#c9cdb4)"),
  "galeri-monokrom": t("Galeri Monokrom","var(--font-cormorant-garamond, 'Cormorant Garamond Variable'), Georgia, serif","#111111","linear-gradient(135deg,#ffffff,#e8e8e8)"),
  "panggung-noir": t("Panggung Noir","var(--font-alex-brush, 'Alex Brush'), cursive","#ffffff","linear-gradient(135deg,#1e1e1e,#0a0a0a)"),
  "monogram-sakinah": t("Monogram Sakinah","var(--font-italiana, 'Italiana'), Georgia, serif","#20241f","linear-gradient(135deg,#f7f2e9,#dfe8d8)"),
};
export function monogramTheme(template?: string): MonogramTheme { return MONOGRAM_THEME[template || ""] || MONOGRAM_THEME.v1; }
