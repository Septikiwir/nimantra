export const BRAND_NAME = "Ulemika";
export const BRAND_WORDMARK = "ulemika";

/** Logo ulemika nomor 1 (monogram U + dua cincin bertaut). */
export const BRAND_LOGO = {
  berwarna: "/brand/ulemika-berwarna.svg",
  putih: "/brand/ulemika-putih.svg",
  hitam: "/brand/ulemika-hitam.svg",
  negatif: "/brand/ulemika-negatif.svg",
} as const;

export const BRAND_MARK = {
  berwarna: "/brand/ulemika-mark-berwarna.svg",
  putih: "/brand/ulemika-mark-putih.svg",
  hitam: "/brand/ulemika-mark-hitam.svg",
  negatif: "/brand/ulemika-mark-negatif.svg",
} as const;

export type BrandTone = keyof typeof BRAND_LOGO;
