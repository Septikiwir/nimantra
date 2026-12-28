/**
 * Serialisasi JSON-LD yang aman disisipkan ke <script> (Lighthouse
 * Tahap 5: modul satu fungsi agar komponen client yang merender
 * schema FAQ tidak menyeret `lib/blog-seo.ts` utuh ke bundle awal).
 * `blog-seo.ts` me-re-export nama yang sama untuk import lama.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
