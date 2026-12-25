"use client";

/**
 * Landing Ulemika — brief 2026-12-25.
 *
 * Hero menjanjikan pembeda ("dibuatkan sampai siap dibagikan"), contoh
 * tema 8 kartu dengan tag filter dan View All (sisanya di katalog), fitur inti 4 dijelaskan
 * sekali, harga 3 paket ringkas tanpa label pilihan terlaris, cara pesan
 * 3 langkah, FAQ 5 pertanyaan dengan jawaban tampil sebagai teks +
 * schema FAQPage, lalu CTA penutup dan strip vendor satu baris.
 * Pita nama template berulang dan panel angka contoh dibuang.
 * Dua topik FAQ yang menunggu keputusan resmi sengaja tidak ditulis.
 */

import Link from "next/link";
import { MotionConfig } from "framer-motion";
import type { LandingContent } from "@/lib/landing-content";
import CatalogGrid from "./CatalogGrid";
import { publicSignupEnabled } from "@/lib/onboarding";
import { LandingFooter, LandingNav, useWhatsapp } from "./LandingChrome";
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

const CORE_FEATURES = [
  {
    title: "RSVP & ucapan tamu",
    description:
      "Tamu mengonfirmasi kehadiran dan mengirim doa langsung dari undangan. Daftarnya terkumpul rapi, tanpa rekap manual dari chat yang tenggelam.",
  },
  {
    title: "Amplop digital & QRIS",
    description:
      "Tanda kasih bisa dikirim lewat transfer atau QRIS langsung dari undangan, dengan tombol salin nomor rekening sekali klik.",
  },
  {
    title: "Galeri, kisah & musik",
    description:
      "Foto, kisah perjalanan kalian, dan musik latar menyambut tamu saat undangan dibuka — termasuk pilihan template tanpa foto wajah.",
  },
  {
    title: "Peta, kalender & nama tamu",
    description:
      "Petunjuk arah dan simpan ke kalender membantu tamu datang tepat waktu, dan nama tiap tamu tampil personal di sampul undangan.",
  },
];

const PACKAGE_DIFFERENTIATORS = [
  "Semua fitur inti, masa aktif 6 bulan, template Standard.",
  "Template Premium terbuka, masa aktif 12 bulan, galeri lebih lega.",
  "Semua template termasuk Signature, video, masa aktif 24 bulan.",
];

const ORDER_STEPS = [
  {
    title: "Pilih tema & paket",
    description:
      "Buka demo tema yang kamu suka, lalu tentukan paketnya. Harga sekali bayar mulai Rp99.000.",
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

const LANDING_FAQS = [
  {
    question: "Apa beda dibuatkan tim dan buat sendiri?",
    answer:
      "Dibuatkan tim berarti kamu mengirim data, memeriksa pratinjau, dan meminta revisi sesuai paket sampai undangan siap dibagikan. Buat sendiri berarti kamu mengatur undangan dari dashboard akun pribadi dengan paket yang sama. Ketentuan revisi hanya berlaku untuk jalur dibuatkan tim.",
  },
  {
    question: "Berapa lama proses pembuatannya?",
    answer:
      "Umumnya 1–2 hari kerja setelah data dan foto lengkap kami terima. Pratinjau selalu dikirim untuk kamu periksa sebelum undangan dibagikan ke tamu.",
  },
  {
    question: "Data apa saja yang perlu saya siapkan?",
    answer:
      "Nama kedua mempelai beserta nama orang tua, tanggal dan lokasi akad/resepsi, foto pilihan, serta nomor rekening atau QRIS bila ingin memakai amplop digital. Bila belum lengkap, datanya bisa menyusul.",
  },
  {
    question: "Bagaimana tamu membuka undangannya?",
    answer:
      "Tamu cukup mengetuk tautan yang kamu bagikan. Undangan terbuka langsung di browser ponsel tanpa perlu memasang aplikasi, dan nama tamu bisa tampil di sampulnya agar terasa personal.",
  },
  {
    question: "Saya tidak punya foto prewedding, bisa tetap pesan?",
    answer:
      "Bisa. Monogram Sakinah dan Ilustrasi Berdua dirancang tanpa foto wajah, dan template lain tetap tampil indah dengan foto sederhana dari ponsel.",
  },
];

export default function LandingClient({ content }: { content: LandingContent }) {
  const { whatsapp, waHref, waTarget, waRel } = useWhatsapp(content);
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
          {/* ─── Hero ─── */}
          <section className={styles.hero}>
            <div className={styles.container}>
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
                  Dari adat Jawa, Sunda, Minang, dan Bali sampai syar&apos;i tanpa foto,
                  editorial modern, samudra, dan kapel. Saring lewat tag, buka demonya,
                  rasakan animasi pembukanya.
                </p>
              </div>

              <CatalogGrid templates={catalogTemplates} whatsapp={whatsapp} limit={8} showViewAll />
            </div>
          </section>

          {/* ─── Fitur inti: 4, dijelaskan sekali ─── */}
          <section id="fitur" className={`${styles.section} ${styles.sectionWhite}`}>
            <div className={styles.container}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Fitur Inti
              </p>
              <h2 className={styles.sectionTitle}>Yang tamu dan kamu dapatkan</h2>
              <div className={styles.coreFeatureGrid}>
                {CORE_FEATURES.map((feature) => (
                  <article key={feature.title} className={styles.coreFeatureCard}>
                    <h3>{feature.title}</h3>
                    <p>{feature.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Harga: card paket seperti sebelumnya ─── */}
          <section id="harga" className={styles.section}>
            <div className={styles.container}>
              <div style={{ textAlign: "center" }}>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> Paket &amp; Harga
                </p>
                <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                  Sekali bayar, tanpa biaya bulanan
                </h2>
              </div>

              <div className={styles.packageGrid}>
                {content.packages.slice(0, 3).map((pkg, i) => {
                  const intent = ["sederhana", "favorit", "premium"].find((code) =>
                    pkg.name.toLowerCase().includes(code)
                  );
                  return (
                    <article
                      key={pkg.name}
                      className={`${styles.packageCard} ${pkg.highlighted ? styles.packageHot : ""}`}
                    >
                      {pkg.highlighted && (
                        <div className={styles.packageShineWrap} aria-hidden="true">
                          <span className={styles.packageShineBeam} />
                        </div>
                      )}
                      <h3 style={{ fontSize: "1.65rem", margin: 0, position: "relative", zIndex: 2 }}>{pkg.name}</h3>
                      <p className={styles.packagePrice} style={{ position: "relative", zIndex: 2 }}>
                        {pkg.price}
                        {pkg.period && <span className={styles.packagePeriod}>{pkg.period}</span>}
                      </p>
                      <p
                        className={`${styles.packageDesc} ${styles.packageDifferentiator}`}
                        style={{ position: "relative", zIndex: 2 }}
                      >
                        {PACKAGE_DIFFERENTIATORS[i] ?? pkg.description}
                      </p>
                      {intent && publicSignupEnabled() ? (
                        <a
                          href={`/login?intent=${intent}`}
                          className={pkg.highlighted ? styles.btnSecondary : styles.btnPrimary}
                          style={{ position: "relative", zIndex: 2 }}
                        >
                          Pesan Paket Ini →
                        </a>
                      ) : (
                        <a
                          href={
                            whatsapp
                              ? waHref(
                                  `Halo Ulemika, saya tertarik dengan ${pkg.name}. Boleh minta info lebih lanjut?`
                                )
                              : `/contact-us?paket=${encodeURIComponent(pkg.name)}`
                          }
                          target={whatsapp ? waTarget : undefined}
                          rel={whatsapp ? waRel : undefined}
                          className={pkg.highlighted ? styles.btnSecondary : styles.btnPrimary}
                          style={{ position: "relative", zIndex: 2 }}
                        >
                          Pesan Paket Ini →
                        </a>
                      )}
                      <ul className={styles.packageList} style={{ position: "relative", zIndex: 2 }}>
                        {pkg.features.map((f, j) => (
                          <li key={j}>{f}</li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ─── Cara pesan: 3 langkah ─── */}
          <section id="cara-pesan" className={`${styles.section} ${styles.sectionWhite}`}>
            <div className={styles.container}>
              <div style={{ textAlign: "center" }}>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> Cara Pesan
                </p>
                <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                  Tiga langkah sampai siap dibagikan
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

          {/* ─── FAQ: jawaban tampil sebagai teks + schema FAQPage ─── */}
          <section id="faq" className={styles.section}>
            <div className={styles.container}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Pertanyaan Umum
              </p>
              <h2 className={styles.sectionTitle}>Sering ditanyakan</h2>
              <div className={styles.faqStaticList}>
                {LANDING_FAQS.map((faq) => (
                  <article key={faq.question} className={styles.faqStaticItem}>
                    <h3>{faq.question}</h3>
                    <p>{faq.answer}</p>
                  </article>
                ))}
              </div>
            </div>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
            />
          </section>

          {/* ─── CTA penutup ─── */}
          <section className={`${styles.section} ${styles.sectionWhite}`}>
            <div className={styles.container} style={{ textAlign: "center" }}>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Siap dibuatkan sampai siap dibagikan?
              </h2>
              <a
                href={waHref("Halo Ulemika, saya ingin membuat undangan digital.")}
                target={waTarget}
                rel={waRel}
                className={styles.btnPrimary}
              >
                {whatsapp ? "Pesan via WhatsApp" : "Mulai Konsultasi"} →
              </a>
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
