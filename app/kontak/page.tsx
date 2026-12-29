import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import styles from "../page.module.css";
import kontak from "./kontak.module.css";
import { TrackedExternalAnchor, TrackedLink } from "../TrackedAction";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildPageJsonLd,
  buildPageMetadata,
  serializeJsonLd,
} from "@/lib/seo-schema";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "kontak");
}

/**
 * Landing tautan bio /kontak: satu kolom sempit yang mengarahkan
 * pengunjung ke chat admin WhatsApp atau katalog undangan, dengan
 * keunggulan, fitur, Portal Pengantin, dan langkah pemesanan sebagai
 * pendukung dua tombol itu. Bukan halaman Contact Us (/contact-us).
 * Identitas visual, warna, dan font mengikuti homepage persis
 * (token .root di page.module.css, Fraunces + Plus Jakarta Sans);
 * isi fitur/langkah/kontak membaca konten CMS yang sama dengan
 * beranda, tanpa klaim yang belum terbukti.
 */
const COVER_TRIO = [
  { src: "/orbit-covers/taman-sage.webp", alt: "Cover tema Taman Sage", tilt: kontak.coverLeft },
  { src: "/orbit-covers/sogan-keraton.webp", alt: "Cover tema Sogan Keraton", tilt: kontak.coverCenter },
  { src: "/orbit-covers/editorial-gading.webp", alt: "Cover tema Editorial Gading", tilt: kontak.coverRight },
];

const PORTAL_POINTS = [
  {
    title: "Daftar tamu rapi",
    description: "Susun nama tamu yang akan menerima undangan dari satu tempat.",
  },
  {
    title: "Tautan per nama tamu",
    description: "Setiap tamu menerima tautan dengan namanya sendiri di sampul undangan.",
  },
  {
    title: "Kirim lewat WhatsApp",
    description: "Pesan pengantar siap kirim, tinggal ketuk untuk membagikannya ke tamu.",
  },
];

export default async function KontakPage() {
  const content = await loadLandingContent();
  const { contact, hero } = content;
  const jsonLd = buildPageJsonLd(content, "kontak", {
    includeProduct: true,
    breadcrumb: [
      { name: "Beranda", path: "/" },
      { name: "Kontak Admin", path: "/kontak" },
    ],
  });
  const whatsapp = ENV_WHATSAPP || contact.whatsapp;
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(
        "Halo Ulemika, saya ingin konsultasi pemesanan undangan pernikahan digital."
      )}`
    : "/contact-us";

  const socials = [
    whatsapp && {
      label: "WhatsApp",
      href: waHref,
      icon: "/icons/whatsapp.svg",
      track: true,
    },
    contact.instagram && {
      label: "Instagram",
      href: contact.instagram,
      icon: "/icons/instagram-color.svg",
      track: false,
    },
    contact.tiktok && {
      label: "TikTok",
      href: contact.tiktok,
      icon: "/icons/tiktok.svg",
      track: false,
    },
  ].filter(Boolean) as Array<{
    label: string;
    href: string;
    icon: string;
    track: boolean;
  }>;

  return (
    <div className={styles.root}>
      <main>
        <div className={kontak.column}>
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
          />
        )}

        {/* Hero: logo, janji utama, cover tema, dua arah utama */}
        <section className={kontak.hero}>
          <Link href="/" className={kontak.logo} aria-label="Ulemika — beranda">
            <BrandLogo variant="mark" tone="berwarna" height={44} alt="" />
            <span className={styles.logoWordmark}>ulemika</span>
          </Link>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} /> {hero.badge}
          </p>
          <h1 className={kontak.title}>
            {hero.title}{" "}
            <em className={kontak.titleAccent}>{hero.titleAccent}</em>
          </h1>
          <p className={kontak.subtitle}>
            Sekali bayar mulai Rp99.000, jadi 1–2 hari kerja, dan tamu
            membukanya tanpa instal aplikasi.
          </p>

          <div className={kontak.covers} aria-hidden="true">
            {COVER_TRIO.map((cover) => (
              <span key={cover.src} className={`${kontak.cover} ${cover.tilt}`}>
                <Image
                  src={cover.src}
                  alt=""
                  width={320}
                  height={569}
                  sizes="(max-width: 560px) 34vw, 180px"
                  priority={cover.tilt === kontak.coverCenter}
                />
              </span>
            ))}
          </div>

          <div className={kontak.ctaStack}>
            <TrackedExternalAnchor
              href={waHref}
              eventType="whatsapp_click"
              targetKey="kontak-admin"
              sourcePath="/kontak"
              appendUtmToWaText
              className={`${styles.btnPrimary} ${kontak.cta}`}
            >
              <Image src="/icons/whatsapp.svg" alt="" width={20} height={20} />
              Chat Admin Sekarang
            </TrackedExternalAnchor>
            <TrackedLink
              href="/katalog"
              eventType="demo_click"
              targetKey="kontak-katalog"
              sourcePath="/kontak"
              className={`${styles.btnOutline} ${kontak.cta}`}
            >
              Lihat Katalog Undangan
            </TrackedLink>
          </div>
          {contact.hours && <p className={kontak.hours}>{contact.hours}</p>}
        </section>

        {/* Keunggulan & fitur: isi yang sama dengan beranda */}
        <section className={kontak.section} aria-labelledby="kontak-fitur">
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} /> Keunggulan Ulemika
          </p>
          <h2 id="kontak-fitur" className={kontak.sectionTitle}>
            Dilengkapi fitur untuk hari bahagiamu
          </h2>
          <div className={kontak.featureGrid}>
            {content.features.map((feature) => (
              <article key={feature.title} className={kontak.featureCard}>
                <span className={kontak.check} aria-hidden="true">✓</span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Portal Pengantin */}
        <section className={kontak.section} aria-labelledby="kontak-portal">
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} /> Kirim undangan lebih mudah dengan
          </p>
          <h2 id="kontak-portal" className={kontak.sectionTitle}>
            Portal Pengantin
          </h2>
          <p className={kontak.sectionSub}>
            Setelah undangan jadi, kamu menerima Portal Pengantin untuk
            menyusun daftar tamu dan membagikan tautan personalnya.
          </p>
          <div className={kontak.portalCard}>
            {PORTAL_POINTS.map((point) => (
              <div key={point.title} className={kontak.portalRow}>
                <span className={kontak.check} aria-hidden="true">✓</span>
                <div>
                  <h3>{point.title}</h3>
                  <p>{point.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Langkah pemesanan: isi yang sama dengan beranda */}
        <section className={kontak.section} aria-labelledby="kontak-langkah">
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} /> Pesan undangan digital
          </p>
          <h2 id="kontak-langkah" className={kontak.sectionTitle}>
            Kamu duduk manis, kami yang bereskan
          </h2>
          <ol className={kontak.steps}>
            {content.steps.map((step, index) => (
              <li key={step.title} className={kontak.step}>
                <span className={kontak.stepNum} aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Penutup: dua arah utama diulang + kanal resmi */}
        <section className={`${kontak.section} ${kontak.closing}`}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} /> Berbagi momen spesial dengan
          </p>
          <h2 className={kontak.sectionTitle}>
            Undangan digital, siap dibagikan
          </h2>
          <div className={kontak.ctaStack}>
            <TrackedExternalAnchor
              href={waHref}
              eventType="whatsapp_click"
              targetKey="kontak-admin-penutup"
              sourcePath="/kontak"
              appendUtmToWaText
              className={`${styles.btnPrimary} ${kontak.cta}`}
            >
              <Image src="/icons/whatsapp.svg" alt="" width={20} height={20} />
              Chat Admin Sekarang
            </TrackedExternalAnchor>
            <TrackedLink
              href="/katalog"
              eventType="demo_click"
              targetKey="kontak-katalog-penutup"
              sourcePath="/kontak"
              className={`${styles.btnOutline} ${kontak.cta}`}
            >
              Lihat Katalog Undangan
            </TrackedLink>
          </div>
          <nav className={kontak.socials} aria-label="Kanal resmi Ulemika">
            {socials.map((social) =>
              social.track ? (
                <TrackedExternalAnchor
                  key={social.label}
                  href={social.href}
                  eventType="whatsapp_click"
                  targetKey="kontak-sosial"
                  sourcePath="/kontak"
                  appendUtmToWaText
                  className={kontak.social}
                >
                  <Image src={social.icon} alt="" width={26} height={26} />
                  {social.label}
                </TrackedExternalAnchor>
              ) : (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={kontak.social}
                >
                  <Image src={social.icon} alt="" width={26} height={26} />
                  {social.label}
                </a>
              )
            )}
          </nav>
          <p className={kontak.footNote}>
            <Link href="/">ulemika.id</Link>
            {" · "}
            <Link href="/contact-us">Halaman kontak lengkap</Link>
          </p>
        </section>
        </div>
      </main>
    </div>
  );
}
