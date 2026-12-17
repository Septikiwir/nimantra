import type { Metadata } from "next";
import Link from "next/link";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";

// Halaman Contact Us: kontak dari dokumen CMS yang sama
// (content.contact + content.contactPage). Nomor WhatsApp tidak
// dikarang — tombol chat hanya mengarah ke nomor CMS/env, dan bila
// kosong mengarah ke Cara Pesan. Navbar, CTA, footer bersama landing.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Contact Us — Nimantra",
  description:
    "Hubungi Nimantra lewat WhatsApp, email, Instagram, atau TikTok untuk bertanya dan memesan undangan pernikahan digital.",
};

export default async function ContactPage() {
  const content = await loadLandingContent();
  const { contact, contactPage } = content;
  const whatsapp = contact.whatsapp || ENV_WHATSAPP;
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(
        "Halo Nimantra, saya ingin bertanya tentang undangan digital."
      )}`
    : "/#cara-pesan";

  const channels = [
    whatsapp && {
      label: "WhatsApp",
      value: `+${whatsapp}`,
      hint: "Cara tercepat bertanya dan memesan. Balasan pada jam layanan.",
      href: waHref,
      external: true,
    },
    contact.email && {
      label: "Email",
      value: contact.email,
      hint: "Untuk pertanyaan tertulis, kerja sama, dan vendor/reseller.",
      href: `mailto:${contact.email}`,
      external: false,
    },
    contact.instagram && {
      label: "Instagram",
      value: "Lihat portofolio dan desain terbaru",
      hint: "Contoh undangan, promo, dan inspirasi tema pernikahan.",
      href: contact.instagram,
      external: true,
    },
    contact.tiktok && {
      label: "TikTok",
      value: "Lihat video demo template",
      hint: "Animasi pembuka dan detail template dalam video singkat.",
      href: contact.tiktok,
      external: true,
    },
  ].filter(Boolean) as Array<{
    label: string;
    value: string;
    hint: string;
    href: string;
    external: boolean;
  }>;

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.section} style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className={styles.container}>
            <div className={styles.catalogPageHead}>
              <p className={styles.eyebrow}>Contact Us</p>
              <h1 className={styles.sectionTitle}>{contactPage.title}</h1>
              <p className={styles.sectionSub}>{contactPage.subtitle}</p>
              <div className={styles.partnerCtasCenter}>
                <a
                  href={waHref}
                  target={whatsapp ? "_blank" : undefined}
                  rel={whatsapp ? "noopener noreferrer" : undefined}
                  className={styles.btnPrimary}
                >
                  {whatsapp ? "Chat WhatsApp" : "Lihat Cara Pesan"}
                </a>
                <Link href="/katalog" className={styles.btnOutline}>
                  Lihat Katalog Dulu
                </Link>
              </div>
            </div>

            <div className={styles.valueGrid}>
              {channels.map((channel) => (
                <a
                  key={channel.label}
                  href={channel.href}
                  target={channel.external ? "_blank" : undefined}
                  rel={channel.external ? "noopener noreferrer" : undefined}
                  className={`${styles.partnerCard} ${styles.contactCard}`}
                >
                  <span className={styles.partnerCardNum} aria-hidden="true">
                    {channel.label.charAt(0)}
                  </span>
                  <div>
                    <h2>{channel.label}</h2>
                    <p className={styles.contactValue}>{channel.value}</p>
                    <p>{channel.hint}</p>
                  </div>
                </a>
              ))}
              {(contact.address || contact.hours) && (
                <article className={styles.partnerCard}>
                  <span className={styles.partnerCardNum} aria-hidden="true">⌖</span>
                  <div>
                    <h2>Alamat &amp; jam layanan</h2>
                    {contact.address && <p className={styles.contactValue}>{contact.address}</p>}
                    {contact.hours && <p>{contact.hours}</p>}
                  </div>
                </article>
              )}
            </div>

            <div className={styles.partnerFaq}>
              <p className={styles.eyebrow}>Sebelum chat</p>
              <h2 className={styles.sectionTitle}>Siapkan ini, balasannya lebih cepat.</h2>
              <div className={styles.valueGrid} style={{ marginTop: 36 }}>
                {contactPage.checklist.map((item, i) => (
                  <article key={i} className={styles.partnerCard}>
                    <span className={styles.partnerCardNum} aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h2>{item.title}</h2>
                      <p>{item.description}</p>
                    </div>
                  </article>
                ))}
              </div>
              {contactPage.note && <p className={styles.contactNote}>{contactPage.note}</p>}
            </div>
          </div>
        </section>
        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
