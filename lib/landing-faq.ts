/**
 * Helper FAQ landing yang kecil dan bebas data (Lighthouse Tahap 5).
 *
 * Sengaja terpisah dari `lib/landing-content.ts`: modul itu memuat
 * DEFAULT_LANDING_CONTENT (~1.300 baris dummy CMS), dan komponen
 * client yang hanya butuh `filterVisibleFaqs`/`buildFaqSchema`
 * (LandingChrome di semua halaman marketing) sebelumnya menyeret
 * seluruh data dummy itu ke bundle JS awal pengunjung. Di sini hanya
 * tipe + fungsi murni; `landing-content.ts` dan `seo-schema.ts`
 * me-re-export nama yang sama agar import lama tidak berubah.
 */

export type LandingFaq = {
  /** Kategori tab FAQ, diedit di CMS (bukan dari urutan). */
  category: string;
  question: string;
  answer: string;
  /** Tampilkan item FAQ ini di halaman beranda dan schema JSON-LD `FAQPage`. */
  visible?: boolean;
};

export const FAQ_IDEAL_MIN_WORDS = 40;
export const FAQ_IDEAL_MAX_WORDS = 80;

export function countFaqWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function filterVisibleFaqs(faqs: LandingFaq[]): LandingFaq[] {
  return faqs.filter(
    (faq) =>
      faq.visible !== false &&
      faq.question.trim().length > 0 &&
      faq.answer.trim().length > 0
  );
}

/** Node FAQPage JSON-LD dari FAQ yang tampil; sama persis seperti sebelumnya. */
export function buildFaqSchema(faqs: LandingFaq[], pageUrl?: string) {
  const visibleFaqs = filterVisibleFaqs(faqs);
  return {
    "@type": "FAQPage",
    ...(pageUrl ? { "@id": `${pageUrl}#faq` } : {}),
    mainEntity: visibleFaqs.map((faq) => ({
      "@type": "Question",
      name: faq.question.trim(),
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer.trim(),
      },
    })),
  };
}

/**
 * FAQ ganti tema satu sumber (keputusan pemilik 2027-01-01): tema
 * tidak diganti setelah dipilih, isi bebas diubah sebelum hari H.
 * Dipakai FAQ beranda (default + normalisasi CMS) dan FAQ katalog.
 */
export const THEME_CHANGE_QUESTION = "Bisakah mengganti tema setelah undangan jadi?";
export const THEME_CHANGE_ANSWER =
  "Tema yang dipilih akan digunakan untuk undangan Anda, jadi silakan lihat demonya dulu sebelum memesan. Isi undangan dapat diubah kapan saja sebelum hari H.";
