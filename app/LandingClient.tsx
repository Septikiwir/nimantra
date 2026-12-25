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

import Link from "next/link";
import { MotionConfig } from "framer-motion";
import type { LandingContent } from "@/lib/landing-content";
import CatalogGrid from "./CatalogGrid";
import { publicSignupEnabled } from "@/lib/onboarding";
import { CtaWhatsappForm, LandingFooter, LandingNav, useWhatsapp } from "./LandingChrome";
import styles from "./page.module.css";

const HERO_FACTS = [
  "Sekali bayar mulai Rp99.000",
  "Jadi 1–2 hari kerja",
  "Tamu tanpa install aplikasi",
];

const BEST_CHOICE_STARBURST = Array.from({ length: 40 }, (_, i) => {
  const angle = (i * Math.PI) / 20 - Math.PI / 2;
  const radius = i % 2 === 0 ? 47 : 39.5;
  const x = (50 + radius * Math.cos(angle)).toFixed(2);
  const y = (50 + radius * Math.sin(angle)).toFixed(2);
  return `${i === 0 ? "M" : "L"}${x} ${y}`;
}).join(" ") + " Z";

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

// Pil singkat di atas ketiga kartu: isi yang sama di semua paket,
// tanpa panel card dan tanpa label (permintaan user 2026-12-26).
const ALL_PACKAGES_INCLUDED = [
  "RSVP & ucapan",
  "Amplop & QRIS",
  "Musik latar",
  "Nama tamu",
  "Peta & kalender",
  "Tanpa watermark",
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
                  Sekali bayar, siap undang tamu
                </h2>
              </div>

              <div className={styles.packageAll}>
                <ul className={styles.packageAllList}>
                  {ALL_PACKAGES_INCLUDED.map((item) => (
                    <li key={item} className={styles.packageAllItem}>
                      <span className={styles.packageAllCheck} aria-hidden="true">
                        ✓
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className={styles.packageGrid}>
                {content.packages.slice(0, 3).map((pkg) => {
                  const intent = ["sederhana", "favorit", "premium"].find((code) =>
                    pkg.name.toLowerCase().includes(code)
                  );
                  return (
                    <article
                      key={pkg.name}
                      className={`${styles.packageCard} ${pkg.highlighted ? styles.packageHot : ""}`}
                    >
                      {pkg.highlighted && (
                        <>
                          <div className={styles.packageShineWrap} aria-hidden="true">
                            <span className={styles.packageShineBeam} />
                          </div>
                          <div className={styles.bestChoiceSeal} aria-label="Best Choice">
                            <svg viewBox="0 0 100 100" className={styles.bestChoiceSvg} aria-hidden="true">
                              <defs>
                                <linearGradient id="best-choice-foil" x1="0%" y1="0%" x2="100%" y2="100%">
                                  <stop offset="0%" stopColor="#fff7cf" />
                                  <stop offset="35%" stopColor="#f7d165" />
                                  <stop offset="70%" stopColor="#c98e1e" />
                                  <stop offset="100%" stopColor="#ffefb0" />
                                </linearGradient>
                                <linearGradient id="best-choice-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
                                  <stop offset="0%" stopColor="rgba(255,255,255,0.75)" />
                                  <stop offset="55%" stopColor="rgba(255,255,255,0.12)" />
                                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                                </linearGradient>
                                <linearGradient id="best-choice-sweep" x1="0%" y1="0%" x2="100%" y2="0%">
                                  <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                                  <stop offset="45%" stopColor="rgba(255,255,255,0.75)" />
                                  <stop offset="55%" stopColor="rgba(255,252,224,0.9)" />
                                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                                </linearGradient>
                                <clipPath id="best-choice-clip">
                                  <path d={BEST_CHOICE_STARBURST} />
                                </clipPath>
                              </defs>
                              <path
                                d={BEST_CHOICE_STARBURST}
                                fill="url(#best-choice-foil)"
                                stroke="#fff7d6"
                                strokeWidth="1.5"
                                strokeLinejoin="round"
                              />
                              <circle cx="50" cy="50" r="35" fill="none" stroke="#6c4503" strokeWidth="1" strokeDasharray="2 2" opacity="0.55" />
                              <circle cx="50" cy="50" r="31.5" fill="none" stroke="#fff7d6" strokeWidth="0.9" opacity="0.8" />
                              <path d="M50 25 L51.8 29.2 L56.3 29.6 L52.8 32.6 L53.9 37 L50 34.6 L46.1 37 L47.2 32.6 L43.7 29.6 L48.2 29.2 Z" fill="#543300" />
                              <text
                                x="50"
                                y="50"
                                textAnchor="middle"
                                fontSize="10.5"
                                fontWeight="800"
                                letterSpacing="0.8"
                                fill="#4b2d00"
                                fontFamily="Arial, sans-serif"
                              >
                                BEST
                              </text>
                              <text
                                x="50"
                                y="63"
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="800"
                                letterSpacing="0.7"
                                fill="#4b2d00"
                                fontFamily="Arial, sans-serif"
                              >
                                CHOICE
                              </text>
                              <path d="M21 38 A31 31 0 0 1 79 38 Q50 50 21 38 Z" fill="url(#best-choice-gloss)" />
                              <g clipPath="url(#best-choice-clip)">
                                <rect
                                  x="-50"
                                  y="-20"
                                  width="34"
                                  height="140"
                                  fill="url(#best-choice-sweep)"
                                  className={styles.bestChoiceShineBeam}
                                />
                              </g>
                            </svg>
                          </div>
                        </>
                      )}
                      <h3 style={{ fontSize: "1.65rem", margin: 0, position: "relative", zIndex: 2 }}>{pkg.name}</h3>
                      <p className={styles.packagePrice} style={{ position: "relative", zIndex: 2 }}>
                        {pkg.price}
                        {pkg.period && <span className={styles.packagePeriod}>{pkg.period}</span>}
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
