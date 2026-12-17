"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { LandingContent } from "@/lib/landing-content";
import styles from "./page.module.css";
import CatalogGrid from "./CatalogGrid";
import { LandingCta, LandingFooter, LandingNav } from "./LandingChrome";

const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");


// Gaya font frasa aksen hero, bergantian tiap 1,5 detik. Semua font sudah
// dimuat proyek (layout + @font-face), tidak ada font baru yang ditambah.
const ACCENT_FONT_STYLES = [
  styles.accentSerifItalic,
  styles.accentDreamAvenue,
  styles.accentSmallCaps,
  styles.accentSansItalic,
  styles.accentJostCaps,
];

// Kartu orbit hero: representasi ringan template (gradasi adegan + nama),
// bukan render template penuh, supaya hero tetap ringan dan nol media
// Storage. 12 kartu mengelilingi judul seperti galeri SaaS (pola saaspo).
const ORBIT_CARDS = [
  { name: "Sage Romantis", couple: "Alya & Bima", bg: "linear-gradient(160deg,#eef4e6,#a8c3a0)", ink: "#2c4630" },
  { name: "Sogan Keraton", couple: "Raras & Galih", bg: "linear-gradient(160deg,#f4e8d4,#b08954)", ink: "#2e1f12" },
  { name: "Noir Sinematik", couple: "Celine & Nathan", bg: "linear-gradient(160deg,#23232a,#111114)", ink: "#f4efe6" },
  { name: "Kamboja Bali", couple: "Ayu & Made", bg: "linear-gradient(160deg,#faf5ea,#a9c6a4)", ink: "#22392a" },
  { name: "Hong Emas", couple: "Mei & Kevin", bg: "linear-gradient(160deg,#a31621,#5d0a12)", ink: "#fff6e5" },
  { name: "Pastel Seoul", couple: "Sasa & Galih", bg: "linear-gradient(160deg,#fdf2f4,#cfe3f5)", ink: "#4a3b47" },
  { name: "Mihrab Zamrud", couple: "Aisyah & Hamzah", bg: "linear-gradient(160deg,#14532d,#0c3527)", ink: "#f8f3e7" },
  { name: "Surat Sepia", couple: "Anindya & Bara", bg: "linear-gradient(160deg,#f4ead2,#c2a878)", ink: "#33241b" },
  { name: "Angin Samudra", couple: "Nayla & Raka", bg: "linear-gradient(160deg,#d9eef2,#1f5f73)", ink: "#123f4e" },
  { name: "Beludru Burgundy", couple: "Aurelia & Dimas", bg: "linear-gradient(160deg,#6e1423,#3d0a14)", ink: "#f7ead2" },
  { name: "Taman Kaca", couple: "Luna & Arga", bg: "linear-gradient(160deg,#eef6ee,#7fae94)", ink: "#1e3d34" },
  { name: "Terakota Rustic", couple: "Rara & Bara", bg: "linear-gradient(160deg,#f6e3d3,#c47b58)", ink: "#4a2c1c" },
];

// Potongan tampilan produk untuk kartu bento fitur (mock UI jujur,
// tanpa angka/klaim dummy): RSVP, ucapan, QRIS, galeri, peta, tautan.
const FEATURE_SNIPPETS = ["rsvp", "wishes", "qris", "gallery", "map", "link"] as const;

function FeatureSnippet({ kind }: { kind: (typeof FEATURE_SNIPPETS)[number] }) {
  if (kind === "rsvp")
    return (
      <div className={styles.snippet} aria-hidden="true">
        <div className={styles.snippetRow}><span>Keluarga besar</span><b className={styles.snippetOk}>Hadir</b></div>
        <div className={styles.snippetRow}><span>Teman kantor</span><b className={styles.snippetOk}>Hadir</b></div>
        <div className={styles.snippetRow}><span>Kerabat jauh</span><b className={styles.snippetWait}>Menunggu</b></div>
      </div>
    );
  if (kind === "wishes")
    return (
      <div className={styles.snippet} aria-hidden="true">
        <div className={styles.snippetWish}>“Selamat menempuh hidup baru!”</div>
        <div className={styles.snippetWish}>“Semoga lancar sampai hari H.”</div>
      </div>
    );
  if (kind === "qris")
    return (
      <div className={`${styles.snippet} ${styles.snippetCenter}`} aria-hidden="true">
        <span className={styles.snippetQr}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8h3v3H7zM14 8h3v3h-3zM7 14h3v3H7zM14 14h3M17 17h.01" />
          </svg>
        </span>
        <span className={styles.snippetCaption}>Pindai untuk mengirim tanda kasih</span>
      </div>
    );
  if (kind === "gallery")
    return (
      <div className={`${styles.snippet} ${styles.snippetGallery}`} aria-hidden="true">
        <span /><span /><span /><span />
      </div>
    );
  if (kind === "map")
    return (
      <div className={`${styles.snippet} ${styles.snippetCenter}`} aria-hidden="true">
        <span className={styles.snippetPin}>⌖</span>
        <span className={styles.snippetCaption}>Petunjuk arah &amp; simpan ke kalender</span>
      </div>
    );
  return (
    <div className={`${styles.snippet} ${styles.snippetLink}`} aria-hidden="true">
      <span>nimantra.vercel.app/nama-kalian</span>
    </div>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

const FEATURE_ICONS = [
  "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  "M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z",
  "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  "M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
];

// Ikon langkah Cara Pesan: pilih desain, chat, kirim data, bagikan tautan.
const STEP_ICONS = [
  "M3 3h18v18H3zM3 9h18M9 21V9",
  "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z",
  "m22 2-7 20-4-9-9-4Z M22 2 11 13",
];

export default function LandingClient({ content }: { content: LandingContent }) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [accentStyle, setAccentStyle] = useState(0);

  // Frasa aksen hero berganti gaya font tiap 1,5 detik. Pengguna
  // prefers-reduced-motion tetap pada satu gaya (serif miring awal).
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden || motion.matches) return;
      setAccentStyle((i) => (i + 1) % ACCENT_FONT_STYLES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  const whatsapp = content.contact.whatsapp || ENV_WHATSAPP;
  const waHref = (message?: string) =>
    whatsapp
      ? `https://wa.me/${whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`
      : "/#cara-pesan";
  const waTarget = whatsapp ? "_blank" : undefined;
  const waRel = whatsapp ? "noopener noreferrer" : undefined;

  return (
    <div className={styles.root}>
      <LandingNav content={content} />

      <main>
        {/* ─── Hero ─── */}
        <section className={styles.hero}>
          <div className={styles.orbit} aria-hidden="true">
            {ORBIT_CARDS.map((card, i) => (
              <div
                key={card.name}
                className={styles.orbitCard}
                style={{
                  background: card.bg,
                  color: card.ink,
                  animationDelay: `${(-90 / ORBIT_CARDS.length) * i}s`,
                }}
              >
                <span className={styles.orbitEyebrow}>The Wedding of</span>
                <span className={styles.orbitCouple}>{card.couple}</span>
                <span className={styles.orbitRule} />
                <span className={styles.orbitName}>{card.name}</span>
              </div>
            ))}
          </div>
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <p className={styles.badge}>{content.hero.badge}</p>
              <h1 className={styles.heroTitle}>
                {content.hero.title}{" "}
                <em className={styles.heroAccent}>
                  {ACCENT_FONT_STYLES.map((fontClass, i) => (
                    <span
                      key={fontClass}
                      aria-hidden={i !== accentStyle}
                      className={`${styles.heroAccentWord} ${fontClass} ${
                        i === accentStyle ? styles.accentActive : ""
                      }`}
                    >
                      {content.hero.titleAccent}
                    </span>
                  ))}
                </em>
              </h1>
              <p className={styles.heroSub}>{content.hero.subtitle}</p>
              <div className={styles.heroCtas}>
                <a href="#katalog" className={styles.btnPrimary}>Lihat Katalog</a>
                <a href={waHref("Halo Nimantra, saya ingin bertanya tentang undangan digital.")} target={waTarget} rel={waRel} className={styles.btnOutline}>
                  Chat WhatsApp
                </a>
              </div>
              {/* Tablet/mobile: orbit disembunyikan, 12 kartu yang sama
                  berjalan horizontal (marquee) di bawah tombol hero.
                  Set kartu digandakan agar putarannya mulus tanpa lompat. */}
              <div className={styles.marquee} aria-hidden="true">
                <div className={styles.marqueeTrack}>
                  {[...ORBIT_CARDS, ...ORBIT_CARDS].map((card, i) => (
                    <div
                      key={`${card.name}-${i}`}
                      className={styles.marqueeCard}
                      style={{ background: card.bg, color: card.ink }}
                    >
                      <span className={styles.orbitEyebrow}>The Wedding of</span>
                      <span className={styles.orbitCouple}>{card.couple}</span>
                      <span className={styles.orbitRule} />
                      <span className={styles.orbitName}>{card.name}</span>
                    </div>
                  ))}
                </div>
              </div>
              <ul className={styles.heroFacts}>
                <li>RSVP &amp; ucapan</li>
                <li>Amplop digital QRIS</li>
                <li>Dibuatkan sampai jadi</li>
              </ul>
            </div>
          </div>
        </section>

        {/* ─── Katalog ─── */}
        <section id="katalog" className={styles.section}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>Katalog</p>
            <h2 className={styles.sectionTitle}>Setiap desain bisa kamu lihat langsung.</h2>
            <p className={styles.sectionSub}>
              Setiap kartu menampilkan pratinjau langsung template aslinya — statis, tanpa bisa mengisi
              RSVP atau ucapan. Di sini ditampilkan 12 template — saring per kategori, atau buka View All untuk semua template.
            </p>
            <CatalogGrid templates={content.templates} whatsapp={whatsapp} limit={12} showViewAll />
          </div>
        </section>

        {/* ─── Fitur ─── */}
        <section id="fitur" className={`${styles.section} ${styles.sectionSage}`}>
          <div className={styles.container}>
            <p className={`${styles.eyebrow} ${styles.eyebrowLeft}`}>Fitur</p>
            <h2 className={`${styles.sectionTitle} ${styles.bentoTitle}`}>Semua yang tamu dan kamu butuhkan, <span>dalam satu tautan.</span></h2>
            <div className={styles.bento}>
              {content.features.map((feature, i) => (
                <article
                  key={i}
                  className={`${styles.featureCard} ${i === 0 ? styles.featureDark : ""} ${
                    i < 2 ? styles.featureHalf : i === content.features.length - 1 ? styles.featureStrip : styles.featureThird
                  }`}
                >
                  <div className={styles.featureCopy}>
                    <span className={styles.featureIcon}>
                      <Icon path={FEATURE_ICONS[i % FEATURE_ICONS.length]} />
                    </span>
                    <h3>{feature.title}</h3>
                    <p>{feature.description}</p>
                  </div>
                  <FeatureSnippet kind={FEATURE_SNIPPETS[i % FEATURE_SNIPPETS.length]} />
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Harga ─── */}
        <section id="harga" className={styles.section}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>Harga</p>
            <h2 className={styles.sectionTitle}>Satu harga, tanpa biaya tersembunyi.</h2>
            <p className={styles.sectionSub}>Data paket di bawah ini masih contoh dan akan diganti harga asli.</p>
            <div className={styles.packageGrid}>
              {content.packages.map((pkg, i) => (
                <article key={i} className={`${styles.packageCard} ${pkg.highlighted ? styles.packageHot : ""}`}>
                  {pkg.highlighted && (
                    <span className={styles.packageBadge} aria-label="Paket paling dipilih">
                      <span>Paling dipilih</span>
                    </span>
                  )}
                  <h3>{pkg.name}</h3>
                  <p className={styles.packagePrice}>
                    {pkg.price}
                    {pkg.period && <span className={styles.packagePeriod}>{pkg.period}</span>}
                  </p>
                  <p className={styles.packageDesc}>{pkg.description}</p>
                  <a
                    href={waHref(`Halo Nimantra, saya tertarik dengan ${pkg.name}. Boleh minta info lebih lanjut?`)}
                    target={waTarget}
                    rel={waRel}
                    className={`${pkg.highlighted ? styles.btnPrimary : styles.btnOutline} ${styles.packageCta}`}
                  >
                    Pesan Paket Ini <span aria-hidden="true">›</span>
                  </a>
                  {i > 0 && (
                    <p className={styles.packageInherit}>
                      Semua fitur {content.packages[i - 1].name}, plus…
                    </p>
                  )}
                  <ul className={styles.packageList}>
                    {pkg.features
                      .filter((f) => i === 0 || !/^semua fitur/i.test(f.trim()))
                      .map((f, j) => (
                        <li key={j}>{f}</li>
                      ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

                {/* ─── Vendor & Reseller ─── */}
        {/* Section khusus mitra: copy kiri, kartu sorotan kanan, CTA ke
            halaman detail /vendor dan WhatsApp nomor yang sama. Isi dari
            CMS (content.partner); komisi tidak dijanjikan di sini. */}
        <section id="vendor" className={`${styles.section} ${styles.sectionSage}`}>
          <div className={styles.container}>
            <div className={styles.partnerPanel}>
              <div className={styles.partnerCopy}>
                <p className={`${styles.eyebrow} ${styles.eyebrowLeft}`}>Vendor &amp; Reseller</p>
                <h2 className={`${styles.sectionTitle} ${styles.bentoTitle}`}>{content.partner.title}</h2>
                <p className={`${styles.sectionSub} ${styles.sectionSubLeft}`}>{content.partner.subtitle}</p>
                <div className={styles.partnerCtas}>
                  <Link href="/vendor" className={styles.btnPrimary}>
                    Lihat Detail Kemitraan <span aria-hidden="true">›</span>
                  </Link>
                  <a
                    href={waHref("Halo Nimantra, saya vendor/reseller dan ingin bertanya tentang kemitraan undangan digital.")}
                    target={waTarget}
                    rel={waRel}
                    className={styles.btnOutline}
                  >
                    Chat WhatsApp
                  </a>
                </div>
              </div>
              <div className={styles.partnerCards}>
                {content.partner.highlights.map((item, i) => (
                  <article key={i} className={styles.partnerCard}>
                    <span className={styles.partnerCardNum} aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ─── Cara pesan ─── */}
        {/* Pola contoh user (roommaster): kartu langkah besar bertingkat
            menurun diagonal, warna pastel bergradasi makin kuat tiap
            langkah (sage ke emerald), lingkaran nomor di kanan atas,
            teks serif besar di bawah kartu, latar garis tipis samar.
            Isi langkah tetap dari CMS. */}
        <section id="cara-pesan" className={`${styles.section} ${styles.sectionSage} ${styles.stepsSection}`}>
          <div className={styles.container}>
            <p className={`${styles.eyebrow} ${styles.eyebrowLeft}`}>Cara Pesan</p>
            <h2 className={`${styles.sectionTitle} ${styles.bentoTitle}`}>Kamu tidak perlu <span>bisa desain.</span></h2>
            <ol className={styles.steps}>
              {content.steps.map((step, i) => (
                <li
                  key={i}
                  data-num={String(i + 1).padStart(2, "0")}
                  className={styles.step}
                >
                  <div className={styles.stepTop}>
                    <span className={styles.stepIcon}>
                      <Icon path={STEP_ICONS[i % STEP_ICONS.length]} />
                    </span>
                    <span className={styles.stepNum}>{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ─── Testimoni ─── */}
        {/* Kartu membulat besar seirama bento: tanda kutip serif besar,
            kartu pertama panel emerald gelap, avatar inisial. Isi dan
            label contoh tetap dari CMS apa adanya. */}
        <section id="testimoni" className={styles.section}>
          <div className={styles.container}>
            <p className={`${styles.eyebrow} ${styles.eyebrowLeft}`}>Testimoni</p>
            <h2 className={`${styles.sectionTitle} ${styles.bentoTitle}`}>Kata mereka yang <span>sudah memakai.</span></h2>
            <p className={`${styles.sectionSub} ${styles.sectionSubLeft}`}>Testimoni di bawah ini masih contoh dan akan diganti testimoni asli.</p>
            <div className={styles.testimonialGrid}>
              {content.testimonials.map((t, i) => (
                <figure
                  key={i}
                  className={`${styles.testimonialCard} ${i === 0 ? styles.testimonialDark : ""}`}
                >
                  <span className={styles.testimonialMark} aria-hidden="true">&ldquo;</span>
                  <blockquote>{t.quote}</blockquote>
                  <figcaption>
                    <span className={styles.testimonialAvatar} aria-hidden="true">{t.name.charAt(0)}</span>
                    <span className={styles.testimonialWho}>
                      <strong>{t.name}</strong>
                      {t.detail && <span>{t.detail}</span>}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ─── FAQ ─── */}
        {/* Pola contoh user (Saaspo): judul besar di kiri, daftar
            pertanyaan akordeon di kanan berupa kartu membulat terpisah
            dengan ikon + yang berputar menjadi × saat dibuka. Isi tetap
            dari CMS; panel emerald gelap menjaga tema hijau nimantra. */}
        <section id="faq" className={`${styles.section} ${styles.faqSection}`}>
          <div className={`${styles.container} ${styles.faqLayout}`}>
            <div className={styles.faqIntro}>
              <p className={`${styles.eyebrow} ${styles.faqEyebrow}`}>FAQ</p>
              <h2 className={styles.faqTitle}>Sering ditanyakan.</h2>
              <p className={styles.faqSub}>
                Pertanyaan yang paling sering diajukan sebelum memesan undangan digital.
              </p>
              <a
                href={waHref("Halo Nimantra, saya ingin bertanya tentang undangan digital.")}
                target={waTarget}
                rel={waRel}
                className={styles.faqAsk}
              >
                Masih ada pertanyaan? Chat WhatsApp
                <span aria-hidden="true">↗</span>
              </a>
            </div>
            <div className={styles.faqList}>
              {content.faqs.map((faq, i) => {
                const open = openFaq === i;
                return (
                  <div key={i} className={`${styles.faqItem} ${open ? styles.faqItemOpen : ""}`}>
                    <h3 className={styles.faqHeading}>
                      <button
                        type="button"
                        id={`faq-button-${i}`}
                        className={styles.faqBtn}
                        aria-expanded={open}
                        aria-controls={`faq-panel-${i}`}
                        onClick={() => setOpenFaq(open ? null : i)}
                      >
                        <span>{faq.question}</span>
                        <span
                          className={`${styles.faqPlus} ${open ? styles.faqPlusOpen : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </h3>
                    <div
                      id={`faq-panel-${i}`}
                      role="region"
                      aria-labelledby={`faq-button-${i}`}
                      className={`${styles.faqPanel} ${open ? styles.faqPanelOpen : ""}`}
                    >
                      <div className={styles.faqPanelInner}>
                        <p className={styles.faqAnswer}>{faq.answer}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <LandingCta content={content} />
      </main>

      <LandingFooter content={content} />
    </div>
  );
}
