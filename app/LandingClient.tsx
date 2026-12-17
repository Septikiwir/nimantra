"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LandingContent } from "@/lib/landing-content";
import styles from "./page.module.css";
import CatalogGrid from "./CatalogGrid";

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const whatsapp = content.contact.whatsapp || ENV_WHATSAPP;
  const waHref = (message?: string) =>
    whatsapp
      ? `https://wa.me/${whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`
      : "#cara-pesan";
  const waTarget = whatsapp ? "_blank" : undefined;
  const waRel = whatsapp ? "noopener noreferrer" : undefined;

  const navLinks = [
    { href: "#katalog", label: "Katalog" },
    { href: "#fitur", label: "Fitur" },
    { href: "#harga", label: "Harga" },
    { href: "#vendor", label: "Vendor" },
    { href: "#cara-pesan", label: "Cara Pesan" },
    { href: "#faq", label: "FAQ" },
  ];

  return (
    <div className={styles.root}>
      <header className={`${styles.nav} ${scrolled ? styles.navScrolled : ""}`}>
        <div className={styles.navInner}>
          <a href="#" className={styles.logo} aria-label="Nimantra — ke atas">
            <Image src="/Nimantra S - Gold.png" alt="Nimantra" width={132} height={38} priority className={styles.logoImg} />
          </a>
          <nav className={styles.navLinks} aria-label="Navigasi utama">
            {navLinks.map((link) => (
              <a key={link.href} href={link.href}>{link.label}</a>
            ))}
          </nav>
          <div className={styles.navActions}>
            <a href={waHref("Halo Nimantra, saya ingin bertanya tentang undangan digital.")} target={waTarget} rel={waRel} className={styles.btnPrimary}>
              Pesan via WhatsApp
            </a>
            <button
              type="button"
              className={styles.burger}
              aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span /><span /><span />
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className={styles.mobileMenu} aria-label="Menu seluler">
            {navLinks.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>{link.label}</a>
            ))}
            <a href={waHref()} target={waTarget} rel={waRel} className={styles.btnPrimary} onClick={() => setMenuOpen(false)}>
              Pesan via WhatsApp
            </a>
          </nav>
        )}
      </header>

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

        {/* ─── CTA penutup ─── */}
        {/* Pola contoh user (roommaster): panel besar membulat warna
            solid emerald nimantra, judul serif besar di kiri, paragraf
            pendukung, tombol pill putih, ilustrasi garis tipis undangan
            di kanan dengan chip kecil melayang berisi keunggulan jujur.
            Isi CTA tetap dari CMS, tanpa klaim dummy baru. */}
        <section className={styles.section}>
          <div className={styles.container}>
            <div className={styles.ctaPanel}>
              <div className={styles.ctaCopy}>
                <h2>{content.cta.title}</h2>
                <p>{content.cta.subtitle}</p>
                <a href={waHref("Halo Nimantra, saya ingin membuat undangan digital.")} target={waTarget} rel={waRel} className={`${styles.btnCream} ${styles.ctaBtn}`}>
                  Chat WhatsApp <span aria-hidden="true">↗</span>
                </a>
              </div>
              <div className={styles.ctaArt} aria-hidden="true">
                <svg viewBox="0 0 360 380" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                  <rect x="105" y="18" width="150" height="310" rx="26" />
                  <line x1="158" y1="38" x2="202" y2="38" />
                  <path d="M132 300 V150 a48 48 0 0 1 96 0 V300" />
                  <circle cx="180" cy="128" r="17" />
                  <path d="M132 252 q24-22 48 0 q24 22 48 0" />
                  <path d="M132 278 q24-22 48 0 q24 22 48 0" />
                  <circle cx="166" cy="206" r="11" />
                  <circle cx="194" cy="206" r="11" />
                  <path d="M60 92 q14-16 30-6 M270 66 q16-10 30 4 M52 286 q16 12 34 2 M276 300 q18 8 32-4" />
                  <path d="M84 176 l3 8 8 3-8 3-3 8-3-8-8-3 8-3z M282 150 l2.4 6.4 6.4 2.4-6.4 2.4-2.4 6.4-2.4-6.4-6.4-2.4 6.4-2.4z" />
                </svg>
                <span className={`${styles.ctaChip} ${styles.ctaChipA}`}>✓ RSVP &amp; ucapan</span>
                <span className={`${styles.ctaChip} ${styles.ctaChipB}`}>Amplop digital QRIS</span>
                <span className={`${styles.ctaChip} ${styles.ctaChipC}`}>24 template pilihan</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer id="kontak" className={styles.footer}>
        {/* Pita teks melengkung berjalan di atas footer (pola tastebase):
            teks nimantra sendiri mengikuti kurva gelombang SVG. Versi
            statis ditampilkan untuk prefers-reduced-motion. */}
        <div className={styles.footerRibbon} aria-hidden="true">
          <svg viewBox="0 0 1440 180" preserveAspectRatio="xMidYMid slice" focusable="false">
            <defs>
              <path id="nimantra-footer-ribbon" d="M -120 112 C 180 18, 430 196, 720 104 C 1010 12, 1260 188, 1560 84" fill="none" />
            </defs>
            <use href="#nimantra-footer-ribbon" className={styles.footerRibbonBand} />
            <text className={`${styles.footerRibbonText} ${styles.footerRibbonAnimated}`}>
              <textPath href="#nimantra-footer-ribbon">
                <animate attributeName="startOffset" from="0" to="-560" dur="18s" repeatCount="indefinite" />
                {[0, 1, 2, 3, 4].map((i) => (
                  <tspan key={i} textLength="560" lengthAdjust="spacingAndGlyphs">
                    {"UNDANGAN PERNIKAHAN DIGITAL "}
                    <tspan className={styles.footerRibbonStar}>✦</tspan>
                    {" NIMANTRA "}
                    <tspan className={styles.footerRibbonStar}>✦</tspan>
                    {" "}
                  </tspan>
                ))}
              </textPath>
            </text>
            <text className={`${styles.footerRibbonText} ${styles.footerRibbonStatic}`}>
              <textPath href="#nimantra-footer-ribbon" startOffset="-280">
                {[0, 1, 2, 3, 4].map((i) => (
                  <tspan key={i} textLength="560" lengthAdjust="spacingAndGlyphs">
                    {"UNDANGAN PERNIKAHAN DIGITAL "}
                    <tspan className={styles.footerRibbonStar}>✦</tspan>
                    {" NIMANTRA "}
                    <tspan className={styles.footerRibbonStar}>✦</tspan>
                    {" "}
                  </tspan>
                ))}
              </textPath>
            </text>
          </svg>
        </div>
        <div className={styles.container}>
          <div className={styles.footerTop}>
            <div className={styles.footerBrand}>
              <Image src="/Nimantra S - Gold.png" alt="Nimantra" width={132} height={38} className={styles.logoImg} />
              <p className={styles.footerTag}>
                Nimantra adalah layanan undangan pernikahan digital yang dibuatkan sampai siap
                dibagikan. Pilih desain, kirim data lewat WhatsApp, lalu bagikan satu tautan
                lengkap dengan RSVP, ucapan, dan amplop digital.
              </p>
            </div>
            <div className={styles.footerCta}>
              <p className={styles.footerCtaLabel}>♡ Mulai dari sini</p>
              <p>Sudah punya tanggal dan desain impian? Ceritakan kebutuhanmu, kami bantu pilihkan template yang tepat.</p>
              <a
                href={waHref("Halo Nimantra, saya ingin membuat undangan digital.")}
                target={waTarget}
                rel={waRel}
                className={styles.footerCtaBtn}
              >
                {whatsapp ? "Chat WhatsApp" : "Lihat Cara Pesan"}
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>

          <div className={styles.footerGrid}>
            <nav aria-label="Jelajahi">
              <h3>Jelajahi</h3>
              {navLinks.map((link) => (
                <a key={link.href} href={link.href}>{link.label}</a>
              ))}
              <a href="#testimoni">Testimoni</a>
            </nav>
            <nav aria-label="Fitur undangan">
              <h3>Fitur</h3>
              <a href="#fitur">RSVP &amp; ucapan</a>
              <a href="#fitur">Amplop digital QRIS</a>
              <a href="#fitur">Galeri foto &amp; video</a>
              <a href="#fitur">Peta &amp; kalender</a>
              <a href="#katalog">{content.templates.length} template desain</a>
            </nav>
            <nav aria-label="Paket harga">
              <h3>Paket</h3>
              {content.packages.map((pkg, i) => (
                <a key={i} href="#harga">{pkg.name}</a>
              ))}
              <a href="#harga">Bandingkan paket</a>
            </nav>
            <nav aria-label="Bantuan">
              <h3>Bantuan</h3>
              <a href="#cara-pesan">Cara pesan</a>
              <Link href="/vendor">Vendor &amp; Reseller</Link>
              <a href="#faq">Sering ditanyakan</a>
              <a href="#katalog">Lihat katalog</a>
              <a href={waHref("Halo Nimantra, saya ingin bertanya tentang undangan digital.")} target={waTarget} rel={waRel}>
                {whatsapp ? "Tanya lewat WhatsApp" : "Mulai pemesanan"}
              </a>
            </nav>
            <div className={styles.footerContact}>
              <h3>Kontak</h3>
              {whatsapp && (
                <a href={waHref()} target="_blank" rel="noopener noreferrer">WhatsApp +{whatsapp}</a>
              )}
              {content.contact.email && <a href={`mailto:${content.contact.email}`}>{content.contact.email}</a>}
              {content.contact.instagram && (
                <a href={content.contact.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
              )}
              {content.contact.tiktok && (
                <a href={content.contact.tiktok} target="_blank" rel="noopener noreferrer">TikTok</a>
              )}
              {content.contact.address && <p>{content.contact.address}</p>}
              {content.contact.hours && <p>{content.contact.hours}</p>}
              {!whatsapp && !content.contact.email && !content.contact.instagram && !content.contact.tiktok && (
                <p>Kontak akan segera ditampilkan di sini.</p>
              )}
            </div>
          </div>

          <div className={styles.footerBottom}>
            <p className={styles.copyright}>© {new Date().getFullYear()} Nimantra. Seluruh hak cipta dilindungi.</p>
            <div className={styles.footerSocials}>
              {whatsapp && (
                <a href={waHref()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Nimantra" title="WhatsApp">
                  <Icon path="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </a>
              )}
              {content.contact.instagram && (
                <a href={content.contact.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram Nimantra" title="Instagram">
                  <Icon path="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.5 6.5h.01" />
                </a>
              )}
              {content.contact.tiktok && (
                <a href={content.contact.tiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok Nimantra" title="TikTok">
                  <Icon path="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
                </a>
              )}
              {content.contact.email && (
                <a href={`mailto:${content.contact.email}`} aria-label="Email Nimantra" title="Email">
                  <Icon path="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6" />
                </a>
              )}
              <a href="#" aria-label="Kembali ke atas" title="Kembali ke atas">
                <Icon path="M12 19V5M5 12l7-7 7 7" />
              </a>
            </div>
          </div>
        </div>
        {/* Tulisan raksasa di bawah footer (pola saaspo): outline
            putus-putus aksen emas, terpotong di tepi bawah panel. */}
        <div className={styles.footerGiant} aria-hidden="true">
          <svg viewBox="0 0 1200 205" preserveAspectRatio="xMidYMax meet" focusable="false">
            <text x="600" y="292" textAnchor="middle" textLength="1140" lengthAdjust="spacingAndGlyphs">Nimantra</text>
          </svg>
        </div>
      </footer>

      {whatsapp && (
        <a href={waHref()} target="_blank" rel="noopener noreferrer" className={styles.waFloat} aria-label="Chat WhatsApp">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413" />
          </svg>
        </a>
      )}
    </div>
  );
}
