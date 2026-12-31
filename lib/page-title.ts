/**
 * Judul tab halaman publik: brand "Ulemika" muncul tepat satu kali
 * (keputusan pemilik 2027-01-01). Template judul root ("%s | Ulemika")
 * sebelumnya menempelkan brand kedua pada judul CMS yang sudah
 * mengandung brand, mis. "Vendor & Mitra Undangan Digital | Ulemika
 * | Ulemika". Helper ini menghasilkan judul absolut: akhiran brand
 * berulang dibuang, brand yang sudah ada di judul dipertahankan apa
 * adanya, dan judul tanpa brand diberi akhiran " | Ulemika".
 */
export function brandTitle(title: string): string {
  let out = title.trim().replace(/\s+/g, " ");
  // Buang akhiran brand berulang: "… | Ulemika | Ulemika", "… — Ulemika | Ulemika".
  for (;;) {
    const stripped = out.replace(
      /\s*[|—–-]\s*Ulemika\s*[|—–-]\s*Ulemika$/i,
      " | Ulemika"
    );
    if (stripped === out) break;
    out = stripped;
  }
  if (/\bUlemika\b/i.test(out)) return out;
  return out ? `${out} | Ulemika` : "Ulemika";
}

/** Metadata title absolut agar template root tidak menambah brand lagi. */
export function absoluteBrandTitle(title: string): { absolute: string } {
  return { absolute: brandTitle(title) };
}
