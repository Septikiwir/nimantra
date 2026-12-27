"use client";

/**
 * Landing Ulemika — brief 2026-12-25.
 *
 * Hero menjanjikan pembeda ("dibuatkan sampai siap dibagikan"), contoh
 * tema 8 kartu dengan tag filter dan View All (sisanya di katalog), fitur inti 4 dijelaskan
 * sekali, harga 3 paket dengan sticker segel BEST CHOICE di paket Favorit, cara pesan
 * 3 langkah, FAQ 5 pertanyaan dengan jawaban tampil sebagai teks +
 * schema FAQPage, lalu CTA penutup dan strip vendor satu baris.
 * Pita nama template berulang dan panel angka contoh dibuang.
 * Dua topik FAQ yang menunggu keputusan resmi sengaja tidak ditulis.
 */

import { useState } from "react";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import type { LandingContent, LandingFaq } from "@/lib/landing-content";
import CatalogGrid from "./CatalogGrid";
import { getDemoFeatureSnapshot } from "./CatalogPreview";
import { CoreFeatureStage, type CoreFeatureKey } from "./CoreFeatureShowcase";
import HeroOrbitShowcase from "./HeroOrbitShowcase";
import {
  CtaWhatsappForm,
  LandingFaqContent,
  LandingFooter,
  LandingNav,
  useWhatsapp,
} from "./LandingChrome";
import styles from "./page.module.css";

const HERO_FACTS = [
  "Sekali bayar mulai Rp99.000",
  "Jadi 1–2 hari kerja",
  "Tamu tanpa install aplikasi",
];

const SHOWCASE_TEMPLATE_IDS = [
  "sogan-keraton",
  "priangan-teduh",
  "songket-minang",
  "kamboja-bali",
  "monogram-sakinah",
  "editorial-gading",
  "angin-samudra",
  "kapel-putih",
];

const CORE_FEATURES: {
  key: CoreFeatureKey;
  title: string;
  description: string;
}[] = [
  {
    key: "rsvp",
    title: "RSVP & ucapan tamu",
    description:
      "Tamu mengonfirmasi kehadiran dan mengirim doa langsung dari undangan. Daftarnya terkumpul rapi, tanpa rekap manual dari chat yang tenggelam.",
  },
  {
    key: "gift",
    title: "Amplop digital & QRIS",
    description:
      "Tanda kasih bisa dikirim lewat transfer atau QRIS langsung dari undangan, dengan tombol salin nomor rekening sekali klik.",
  },
  {
    key: "media",
    title: "Galeri, kisah & musik",
    description:
      "Foto, kisah perjalanan kalian, dan musik latar menyambut tamu saat undangan dibuka — termasuk pilihan template tanpa foto wajah.",
  },
  {
    key: "event",
    title: "Peta, kalender & nama tamu",
    description:
      "Petunjuk arah dan simpan ke kalender membantu tamu datang tepat waktu, dan nama tiap tamu tampil personal di sampul undangan.",
  },
];

const ORDER_STEPS = [
  {
    title: "Pilih tema & konsultasi",
    description:
      "Buka demo tema yang kamu suka di katalog (harga mulai Rp99.000), lalu hubungi kami via form atau WhatsApp.",
  },
  {
    title: "Kirim data acaramu",
    description:
      "Kirim nama mempelai, tanggal dan lokasi acara, foto pilihan, serta rekening atau QRIS bila memakai amplop digital.",
  },
  {
    title: "Periksa, revisi, bagikan",
    description:
      "Undangan jadi 1–2 hari kerja dan pratinjaunya kamu periksa dulu. Setelah final, satu tautan siap dibagikan ke seluruh tamu.",
  },
];

const LANDING_FAQS: LandingFaq[] = [
  {
    category: "Pemesanan",
    question: "Apa beda dibuatkan tim dan buat sendiri?",
    answer:
      "Untuk pernikahanmu sendiri, undangan selalu dibuatkan tim Ulemika sampai siap dibagikan — cukup kirim data dan periksa pratinjau. Jalur buat sendiri dari dashboard tersedia khusus untuk Vendor Self-Serve (wedding organizer & mitra) memakai kredit prabayar.",
  },
  {
    category: "Pemesanan",
    question: "Berapa lama proses pembuatannya?",
    answer:
      "Umumnya 1–2 hari kerja setelah data dan foto lengkap kami terima. Pratinjau selalu dikirim untuk kamu periksa sebelum undangan dibagikan ke tamu.",
  },
  {
    category: "Pemesanan",
    question: "Data apa saja yang perlu saya siapkan?",
    answer:
      "Nama kedua mempelai beserta nama orang tua, tanggal dan lokasi akad/resepsi, foto pilihan, serta nomor rekening atau QRIS bila ingin memakai amplop digital. Bila belum lengkap, datanya bisa menyusul.",
  },
  {
    category: "Fitur & Foto",
    question: "Bagaimana tamu membuka undangannya?",
    answer:
      "Tamu cukup mengetuk tautan yang kamu bagikan. Undangan terbuka langsung di browser ponsel tanpa perlu memasang aplikasi, dan nama tamu bisa tampil di sampulnya agar terasa personal.",
  },
  {
    category: "Fitur & Foto",
    question: "Saya tidak punya foto prewedding, bisa tetap pesan?",
    answer:
      "Bisa. 20 tema di kategori Minimalis, Adat, serta Mewah mendukung mode Tanpa Foto (otomatis memakai monogram rapi tanpa foto wajah), dan kamu bisa langsung mencobanya lewat tombol Tanpa Foto di katalog.",
  },
];

export default function LandingClient({ content }: { content: LandingContent }) {
  const { whatsapp, waHref, waTarget, waRel } = useWhatsapp(content);
  const [demoSnapshot] = useState(() => getDemoFeatureSnapshot());
  // 8 tema pilihan tampil pertama; seluruh katalog tetap diteruskan
  // agar chip tag menampilkan hitungan semua template (Semua 22, dst.)
  // dan filter tag bekerja dari seluruh katalog. Grid membatasi
  // tampilan 8 kartu, sisanya lewat View All ke /katalog.
  const showcaseTemplates = SHOWCASE_TEMPLATE_IDS.flatMap((id) => {
    const tpl = content.templates.find((t) => t.version === id);
    return tpl ? [tpl] : [];
  });
  const catalogTemplates = [
    ...showcaseTemplates,
    ...content.templates.filter((t) => !SHOWCASE_TEMPLATE_IDS.includes(t.version)),
  ];
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: LANDING_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className={styles.root}>
        <LandingNav content={content} />

        <main id="konten-utama" tabIndex={-1}>
          {/* ─── Hero: orbit 3D template mengelilingi konten utama ─── */}
          <section className={styles.hero}>
            <HeroOrbitShowcase templates={catalogTemplates} />
            <div className={`${styles.container} ${styles.heroCore}`}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Undangan Digital Adat Nusantara
              </p>
              <h1 className={styles.displayHero}>
                Undangan pernikahan digital,{" "}
                <span className={styles.heroAccentBox}>dibuatkan sampai siap dibagikan.</span>
              </h1>
              <div className={styles.heroCtas}>
                <Link href="/katalog" className={styles.btnPrimary}>
                  Lihat Katalog Tema
                </Link>
                <a
                  href={waHref("Halo Ulemika, saya ingin konsultasi undangan digital.")}
                  target={waTarget}
                  rel={waRel}
                  className={styles.btnOutline}
                >
                  {whatsapp ? "Konsultasi WhatsApp" : "Konsultasi Gratis"}
                </a>
              </div>
              <ul className={styles.heroFacts}>
                {HERO_FACTS.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* ─── Contoh tema: 8 kartu + tag filter + View All ─── */}
          <section id="katalog" className={styles.section}>
            <div className={styles.container}>
              <div style={{ textAlign: "center" }}>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> Tema Pilihan
                </p>
                <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                  Delapan pilihan untukmu
                </h2>
                <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
                  Pilih dari 4 kategori gaya dan atur mode Dengan Foto atau Tanpa Foto —
                  kecuali 2 tema Sinematik Video, semua tema bisa tampil elegan tanpa foto wajah.
                </p>
              </div>

              <CatalogGrid templates={catalogTemplates} whatsapp={whatsapp} catalogPrices={content.catalogPrices} limit={8} showViewAll />
            </div>
          </section>

          {/* ─── Fitur inti: 4, dijelaskan sekali ─── */}
          <section id="fitur" className={`${styles.section} ${styles.sectionWhite}`}>
            <div className={styles.container}>
              <div style={{ textAlign: "center" }}>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> Fitur Inti
                </p>
                <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                  Yang tamu dan kamu dapatkan
                </h2>
                <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
                  Diambil langsung dari komponen dan data contoh undangan demo Ulemika — bisa kamu coba langsung di sini.
                </p>
              </div>
              <div className={styles.coreFeatureGrid}>
                {CORE_FEATURES.map((feature) => (
                  <article key={feature.title} className={styles.coreFeatureCard}>
                    <CoreFeatureStage kind={feature.key} snapshot={demoSnapshot} />
                    <div className={styles.coreFeatureBody}>
                      <h3>{feature.title}</h3>
                      <p>{feature.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Cara pesan: 3 langkah ─── */}
          <section id="cara-pesan" className={`${styles.section}`}>
            <div className={styles.container}>
              <div style={{ textAlign: "center" }}>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> Cara Pesan
                </p>
                <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                  Kamu duduk manis, kami yang bereskan
                </h2>
              </div>

              <div className={styles.stepsCascade} style={{ marginTop: 36 }}>
                {ORDER_STEPS.map((step, i) => (
                  <article key={step.title} className={styles.stepCard}>
                    <span className={styles.stepCircle}>{String(i + 1).padStart(2, "0")}</span>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* ─── FAQ: layout 2 kolom & accordion seperti halaman vendor + schema FAQPage ─── */}
          <section id="faq" className={`${styles.section} ${styles.sectionWhite}`}>
            <LandingFaqContent
              eyebrow="Pertanyaan Umum"
              title="Sering ditanyakan"
              subtitle="Semua hal penting soal alur pemesanan, persiapan data acara, dan cara tamu membuka undanganmu."
              contactTitle="Masih ada pertanyaan?"
              contactSubtitle="Ceritakan tanggal dan tema yang kamu inginkan, tim kami siap membantu memilihkan."
              contactHref={waHref("Halo Ulemika, saya ingin bertanya tentang undangan digital.")}
              contactExternal={Boolean(whatsapp)}
              contactIcon={whatsapp ? "/icons/whatsapp.svg" : undefined}
              contactLabel={whatsapp ? "Chat WhatsApp" : "Hubungi Kami →"}
              faqs={LANDING_FAQS}
              showTabs={false}
            />
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
            />
          </section>

          {/* ─── CTA penutup: style panel biru besar seperti halaman lain,
              tanpa ilustrasi; kata-kata dan form WhatsApp dipertahankan,
              form tampil sebagai kartu putih di dalam panel ─── */}
          <section id="konsultasi" className={styles.ctaFormSection}>
            <div className={styles.container}>
              <div className={styles.ctaFormPanel}>
                <div>
                  <h2 className={styles.ctaFormTitle}>
                    Siap dibuatkan sampai siap dibagikan?
                  </h2>
                  <p className={styles.ctaFormSub}>
                    Ceritakan tanggal, tema, dan kebutuhanmu lewat form ini.
                    Kami bantu pilihkan desain yang tepat dan buatkan
                    undangannya sampai siap dibagikan ke tamu-tamumu.
                  </p>
                </div>
                <div className={styles.ctaForm}>
                  <CtaWhatsappForm content={content} />
                </div>
              </div>
            </div>
          </section>

          {/* ─── Strip vendor satu baris ─── */}
          <section id="vendor" className={styles.vendorStrip}>
            <div className={styles.container}>
              <p className={styles.vendorStripText}>
                Punya klien yang akan menikah?{" "}
                <Link href="/vendor" className={styles.vendorStripLink}>
                  Lihat program vendor &amp; mitra Ulemika →
                </Link>
              </p>
            </div>
          </section>
        </main>

        <LandingFooter content={content} />
      </div>
    </MotionConfig>
  );
}
