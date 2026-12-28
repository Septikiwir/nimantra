import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
  UlemikaOrderForm,
} from "../LandingChrome";
import styles from "../page.module.css";
import { CONTACT_FAQS } from "@/lib/page-faqs";
import { TrackedExternalAnchor } from "../TrackedAction";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildPageJsonLd,
  buildPageMetadata,
  serializeJsonLd,
} from "@/lib/seo-schema";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "contact");
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ paket?: string; template?: string }>;
}) {
  const { paket, template } = await searchParams;
  const content = await loadLandingContent();
  const { contact, contactPage } = content;
  const jsonLd = buildPageJsonLd(content, "contact", {
    faqs: CONTACT_FAQS,
    breadcrumb: [
      { name: "Beranda", path: "/" },
      { name: "Contact Us", path: "/contact-us" },
    ],
  });
  const whatsapp = ENV_WHATSAPP || contact.whatsapp;
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(
        "Halo Ulemika, saya ingin bertanya tentang undangan digital."
      )}`
    : "/#cara-pesan";

  // Tampilan kontak: nomor terformat +62 851-3886-3221 dan handle
  // @ulemika.id, diturunkan dari nilai kontak yang sama dengan tautannya
  // agar yang terlihat selalu sama dengan tujuan kliknya.
  const whatsappDisplay = whatsapp.startsWith("62")
    ? `+62 ${whatsapp.slice(2).replace(/(\d{3})(\d{4})(\d+)/, "$1-$2-$3")}`
    : `+${whatsapp}`;
  const handleOf = (url: string) => {
    const path = url.replace(/^https?:\/\/(www\.)?[^/]+\//, "").replace(/\/$/, "");
    return path ? (path.startsWith("@") ? path : `@${path}`) : url;
  };

  const channels = [
    whatsapp && {
      label: "WhatsApp",
      value: whatsappDisplay,
      hint: "Cara tercepat bertanya dan memesan. Balasan pada jam layanan.",
      href: waHref,
      external: true,
      trackKey: "contact-channel",
      icon: "/icons/whatsapp.svg",
    },
    contact.email && {
      label: "Email",
      value: contact.email,
      hint: "Untuk pertanyaan tertulis, kerja sama, dan vendor/reseller.",
      href: `mailto:${contact.email}`,
      external: false,
      icon: "/icons/gmail.svg",
    },
    contact.instagram && {
      label: "Instagram",
      value: handleOf(contact.instagram),
      hint: "Contoh undangan, promo, dan inspirasi tema pernikahan.",
      href: contact.instagram,
      external: true,
      icon: "/icons/instagram-color.svg",
    },
    contact.tiktok && {
      label: "TikTok",
      value: handleOf(contact.tiktok),
      hint: "Animasi pembuka dan detail template dalam video singkat.",
      href: contact.tiktok,
      external: true,
      icon: "/icons/tiktok.svg",
    },
  ].filter(Boolean) as Array<{
    label: string;
    value: string;
    hint: string;
    href: string;
    external: boolean;
    trackKey?: string;
    icon: string;
  }>;

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
          />
        )}
        <section className={styles.heroBlue}>
          <div className={`${styles.container} ${styles.heroBlueGrid}`}>
            <div>
              <p className={`${styles.eyebrow} ${styles.eyebrowWhite}`}>
                <span className={styles.eyebrowDot} /> Hubungi Ulemika
              </p>
              <h1 className={styles.heroBlueTitle}>{contactPage.title}</h1>
              <p className={styles.heroBlueSub}>{contactPage.subtitle}</p>
              <ul className={styles.heroBlueList}>
                <li>
                  <span className={styles.heroBlueIcon} aria-hidden="true">✓</span>
                  <span>Konsultasi pemilihan tema dan alur acara gratis</span>
                </li>
                <li>
                  <span className={styles.heroBlueIcon} aria-hidden="true">✓</span>
                  <span>Pengisian data, foto, musik, dan QRIS dibantu tim</span>
                </li>
                <li>
                  <span className={styles.heroBlueIcon} aria-hidden="true">✓</span>
                  <span>Revisi detail acara fleksibel sebelum dan sesudah terbit</span>
                </li>
              </ul>
              <Link href="/katalog" className={styles.btnSecondary}>
                Lihat Katalog Dulu →
              </Link>
            </div>

            <div className={styles.heroCreamCard}>
              <h2 style={{ fontSize: "1.75rem", margin: "0 0 8px" }}>Jadwalkan Konsultasi</h2>
              <p style={{ fontSize: "0.95rem", color: "#555c69", margin: "0 0 18px" }}>
                Lengkapi detail singkat di bawah agar tim kami bisa langsung menyiapkan rekomendasinya.
              </p>
              <UlemikaOrderForm
                content={content}
                source="contact-us"
                defaultPackage={
                  content.packages.find((p) =>
                    paket
                      ? p.name.toLowerCase() === paket.toLowerCase() ||
                        p.name.toLowerCase().endsWith(` ${paket.toLowerCase()}`)
                      : false
                  )?.name
                }
                defaultTemplate={template}
              />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.container}>
            <div className={styles.folderGrid4}>
              {channels.map((channel) => {
                const cardContent = (
                  <>
                  <span
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: 12,
                      background: "#ffffff",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 4px 12px rgba(2, 29, 85, 0.06)",
                    }}
                  >
                    <Image src={channel.icon} alt="" width={28} height={28} />
                  </span>
                  <h2 style={{ fontSize: "1.35rem", margin: 0 }}>{channel.label}</h2>
                  <strong style={{ fontSize: "0.95rem", color: "#0156fc" }}>{channel.value}</strong>
                  <p style={{ fontSize: "0.9rem", color: "#555c69", margin: 0 }}>{channel.hint}</p>
                  </>
                );
                return channel.trackKey ? (
                  <TrackedExternalAnchor
                    key={channel.label}
                    href={channel.href}
                    eventType="whatsapp_click"
                    targetKey={channel.trackKey}
                    sourcePath="/contact-us"
                    appendUtmToWaText
                    className={styles.folderCard}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    {cardContent}
                  </TrackedExternalAnchor>
                ) : (
                  <a
                    key={channel.label}
                    href={channel.href}
                    target={channel.external ? "_blank" : undefined}
                    rel={channel.external ? "noopener noreferrer" : undefined}
                    className={styles.folderCard}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    {cardContent}
                  </a>
                );
              })}
              {(contact.address || contact.hours) && (
                <article className={styles.folderCard}>
                  <span
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: 12,
                      background: "#ffffff",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 4px 12px rgba(2, 29, 85, 0.06)",
                    }}
                  >
                    <Image src="/icons/google-maps.svg" alt="" width={28} height={28} />
                  </span>
                  <h2 style={{ fontSize: "1.35rem", margin: 0 }}>Studio &amp; Jam Layanan</h2>
                  {contact.address && <strong style={{ fontSize: "0.95rem" }}>{contact.address}</strong>}
                  {contact.hours && <p style={{ fontSize: "0.9rem", color: "#555c69", margin: 0 }}>{contact.hours}</p>}
                </article>
              )}
            </div>
          </div>
        </section>

        <LandingFaqSection
          includeSchema={false}
          id="faq-kontak"
          surface="white"
          eyebrow="FAQ Konsultasi & Pemesanan"
          title="Sebelum menghubungi tim kami"
          subtitle="Ketahui data awal yang perlu disiapkan, jam operasional admin, dan alur pembayaran sekali bayar."
          contactTitle="Langsung chat admin?"
          contactSubtitle="Kirim tanggal acaramu lewat WhatsApp agar tim kami segera memeriksa jadwal dan kebutuhan datamu."
          whatsapp={whatsapp}
          whatsappMessage="Halo Ulemika, saya ingin konsultasi pemesanan undangan pernikahan digital."
          faqs={CONTACT_FAQS}
          showTabs={false}
        />

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
