"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LandingContent } from "@/lib/landing-content";
import styles from "./page.module.css";

// Chrome bersama landing + halaman turunan (/katalog, /vendor, /blog, /about-us,
// /contact-us): navbar pill melayang, CTA penutup, footer (pita teks
// melengkung + tulisan raksasa), dan tombol WhatsApp melayang.
// Sebelumnya ketiganya hanya hidup di dalam LandingClient, sehingga
// halaman turunan yang dibuat terpisah tampil tanpa navbar/CTA/footer.
// Isi tetap dari dokumen CMS yang sama dan nomor WhatsApp yang sama;
// tautan section memakai path absolut (/#...) agar bekerja dari
// halaman mana pun, bukan hanya dari landing.

const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");

export const LANDING_NAV_LINKS = [
  { href: "/katalog", label: "Katalog" },
  { href: "/#harga", label: "Harga" },
  { href: "/vendor", label: "Vendor" },
  { href: "/blog", label: "Blog" },
  { href: "/about-us", label: "Tentang" },
  { href: "/#faq", label: "FAQ" },
  { href: "/contact-us", label: "Kontak" },
];

function useWhatsapp(content: LandingContent) {
  const whatsapp = content.contact.whatsapp || ENV_WHATSAPP;
  const waHref = (message?: string) =>
    whatsapp
      ? `https://wa.me/${whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`
      : "/#cara-pesan";
  const waTarget = whatsapp ? "_blank" : undefined;
  const waRel = whatsapp ? "noopener noreferrer" : undefined;
  return { whatsapp, waHref, waTarget, waRel };
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export function LandingNav({ content }: { content: LandingContent }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { waHref, waTarget, waRel } = useWhatsapp(content);
  const navLinks = LANDING_NAV_LINKS;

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

  return (
      <header className={`${styles.nav} ${scrolled ? styles.navScrolled : ""}`}>
        <div className={styles.navInner}>
          <Link href="/" className={styles.logo} aria-label="Nimantra — beranda">
            <Image src="/Nimantra S - Gold.png" alt="Nimantra" width={132} height={38} priority className={styles.logoImg} />
          </Link>
          <nav className={styles.navLinks} aria-label="Navigasi utama">
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href}>{link.label}</Link>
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
              <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>{link.label}</Link>
            ))}
            <a href={waHref()} target={waTarget} rel={waRel} className={styles.btnPrimary} onClick={() => setMenuOpen(false)}>
              Pesan via WhatsApp
            </a>
          </nav>
        )}
      </header>
  );
}

export function LandingCta({
  content,
  title,
  subtitle,
  message = "Halo Nimantra, saya ingin membuat undangan digital.",
  chips = ["✓ RSVP & ucapan", "Amplop digital QRIS", "24 template pilihan"],
}: {
  content: LandingContent;
  title?: string;
  subtitle?: string;
  message?: string;
  chips?: [string, string, string];
}) {
  const { whatsapp, waHref, waTarget, waRel } = useWhatsapp(content);
  title = title ?? content.cta.title;
  subtitle = subtitle ?? content.cta.subtitle;
  return (
        <section className={styles.section}>
          <div className={styles.container}>
            <div className={styles.ctaPanel}>
              <div className={styles.ctaCopy}>
                <h2>{title}</h2>
                <p>{subtitle}</p>
                <a href={waHref(message)} target={waTarget} rel={waRel} className={`${styles.btnCream} ${styles.ctaBtn}`}>
                  {whatsapp ? "Chat WhatsApp" : "Lihat Cara Pesan"} <span aria-hidden="true">↗</span>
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
                <span className={`${styles.ctaChip} ${styles.ctaChipA}`}>{chips[0]}</span>
                <span className={`${styles.ctaChip} ${styles.ctaChipB}`}>{chips[1]}</span>
                <span className={`${styles.ctaChip} ${styles.ctaChipC}`}>{chips[2]}</span>
              </div>
            </div>
          </div>
        </section>
  );
}

export function LandingFooter({ content }: { content: LandingContent }) {
  const { whatsapp, waHref, waTarget, waRel } = useWhatsapp(content);
  const navLinks = LANDING_NAV_LINKS;
  return (
    <>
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
                <Link key={link.href} href={link.href}>{link.label}</Link>
              ))}
              <Link href="/#testimoni">Testimoni</Link>
            </nav>
            <nav aria-label="Fitur undangan">
              <h3>Fitur</h3>
              <Link href="/#fitur">RSVP &amp; ucapan</Link>
              <Link href="/#fitur">Amplop digital QRIS</Link>
              <Link href="/#fitur">Galeri foto &amp; video</Link>
              <Link href="/#fitur">Peta &amp; kalender</Link>
              <Link href="/katalog">{content.templates.length} template desain</Link>
            </nav>
            <nav aria-label="Paket harga">
              <h3>Paket</h3>
              {content.packages.map((pkg, i) => (
                <Link key={i} href="/#harga">{pkg.name}</Link>
              ))}
              <Link href="/#harga">Bandingkan paket</Link>
            </nav>
            <nav aria-label="Bantuan">
              <h3>Bantuan</h3>
              <Link href="/#cara-pesan">Cara pesan</Link>
              <Link href="/vendor">Vendor &amp; Reseller</Link>
              <Link href="/blog">Blog</Link>
              <Link href="/about-us">About Us</Link>
              <Link href="/contact-us">Contact Us</Link>
              <Link href="/#faq">Sering ditanyakan</Link>
              <Link href="/katalog">Lihat katalog</Link>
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
    </>
  );
}
