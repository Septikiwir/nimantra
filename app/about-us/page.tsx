import type { Metadata } from "next";
import Link from "next/link";
import AboutInteractive from "./AboutInteractive";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
  UlemikaOrderForm,
} from "../LandingChrome";
import styles from "../page.module.css";
import { ABOUT_FAQS } from "@/lib/page-faqs";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildBreadcrumbSchema,
  buildOrganizationSchema,
  buildPageMetadata,
  buildWebSiteSchema,
  serializeJsonLd,
} from "@/lib/seo-schema";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "about");
}

/*
 * About Us mengikuti pola halaman /vendor: hero berwarna dengan kartu
 * krem berisi form, grid kartu folder untuk nilai, lalu explorer
 * interaktif untuk cerita dan section. Isi tetap dari CMS; bahasa
 * warna biru merek yang sama dengan /vendor (kelas aboutHero /
 * aboutExplorer di page.module.css mengunci latar dan teks tiap
 * keadaan aktif agar kontrasnya tinggi).
 */
export default async function AboutPage() {
  const content = await loadLandingContent();
  const { about } = content;
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationSchema(content),
      buildWebSiteSchema(),
      buildBreadcrumbSchema([
        { name: "Beranda", path: "/" },
        { name: "About Us", path: "/about-us" },
      ]),
    ],
  };

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <section className={`${styles.heroBlue} ${styles.aboutHero}`}>
          <div className={`${styles.container} ${styles.heroBlueGrid}`}>
            <div>
              <p className={`${styles.eyebrow} ${styles.eyebrowWhite}`}>
                <span className={styles.eyebrowDot} /> Tentang Ulemika
              </p>
              <h1 className={styles.heroBlueTitle}>{about.title}</h1>
              <p className={styles.heroBlueSub}>{about.subtitle}</p>
              <ul className={styles.heroBlueList}>
                {about.values.slice(0, 3).map((value) => (
                  <li key={value.title}>
                    <span className={styles.heroBlueIcon} aria-hidden="true">✓</span>
                    <span>{value.title}</span>
                  </li>
                ))}
              </ul>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <Link href="/katalog" className={styles.btnSecondary}>
                  Lihat Katalog Template →
                </Link>
                <Link href="/contact-us" className={styles.btnOutline}>
                  Hubungi Kami
                </Link>
              </div>
            </div>

            <div className={styles.heroCreamCard}>
              <h2 style={{ fontSize: "1.75rem", margin: "0 0 8px" }}>Mulai Undanganmu</h2>
              <p style={{ fontSize: "0.95rem", color: "#555c69", margin: "0 0 18px" }}>
                Isi data singkat di bawah, lalu kami bantu buatkan undanganmu sampai siap dibagikan.
              </p>
              <UlemikaOrderForm
                content={content}
                submitLabel="Mulai Buat Undangan"
                defaultPackage={content.packages.find((p) => p.highlighted)?.name}
                source="about-us"
              />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.container}>
            <h2 className={styles.sectionTitle}>{about.valuesTitle}</h2>
            <div className={`${styles.folderGrid4} ${styles.aboutValuesGrid}`} style={{ marginTop: 28 }}>
              {about.values.map((value, i) => (
                <article key={i} className={styles.folderCard}>
                  <span className={styles.folderCardNum}>{String(i + 1).padStart(2, "0")}</span>
                  <h2 style={{ fontSize: "1.35rem", margin: 0 }}>{value.title}</h2>
                  <p style={{ fontSize: "0.95rem", color: "#555c69", margin: 0 }}>
                    {value.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <AboutInteractive about={about} />
          </div>
        </section>

        <LandingFaqSection
          id="faq-tentang"
          surface="beige"
          eyebrow="FAQ Tentang Ulemika"
          title="Pertanyaan seputar layanan kami"
          subtitle="Kenali cara kerja tim Ulemika, keamanan data acaramu, hingga opsi kemitraan untuk wedding organizer."
          contactTitle="Ingin kenal lebih dekat?"
          contactSubtitle="Tanyakan detail pengerjaan atau konsultasikan rencana pernikahanmu lewat WhatsApp."
          whatsapp={whatsapp}
          whatsappMessage="Halo Ulemika, saya ingin bertanya tentang layanan pembuatan undangan digital."
          faqs={ABOUT_FAQS}
          showTabs={false}
        />

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
