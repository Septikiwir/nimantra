import type { Metadata } from "next";
import Link from "next/link";
import CmsBody from "../CmsBody";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { loadLandingContent } from "@/lib/landing-server";

// Halaman About Us: cerita dan nilai Nimantra dari dokumen CMS yang
// sama (content.about), dummy jujur siap direvisi pemilik dari
// /admin/landing. Navbar, CTA penutup, dan footer bersama landing.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "About Us — Nimantra",
  description:
    "Nimantra adalah layanan undangan pernikahan digital yang dibuatkan sampai siap dibagikan: pilih desain, kirim data lewat WhatsApp, bagikan satu tautan.",
};

export default async function AboutPage() {
  const content = await loadLandingContent();
  const { about } = content;

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.section} style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className={styles.container}>
            <div className={styles.catalogPageHead}>
              <p className={styles.eyebrow}>About Us</p>
              <h1 className={styles.sectionTitle}>{about.title}</h1>
              <p className={styles.sectionSub}>{about.subtitle}</p>
              <div className={styles.partnerCtasCenter}>
                <Link href="/katalog" className={styles.btnPrimary}>
                  Lihat Katalog Template
                </Link>
                <Link href="/contact-us" className={styles.btnOutline}>
                  Hubungi Kami
                </Link>
              </div>
            </div>

            <div className={styles.partnerSections}>
              <article className={styles.partnerSection}>
                <span className={styles.partnerSectionNum} aria-hidden="true">01</span>
                <div>
                  <h2>Cerita kami</h2>
                  <CmsBody body={about.story} />
                </div>
              </article>
            </div>

            <div className={styles.valueGrid}>
              {about.values.map((value, i) => (
                <article key={i} className={styles.partnerCard}>
                  <span className={styles.partnerCardNum} aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2>{value.title}</h2>
                    <p>{value.description}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className={styles.partnerSections} style={{ marginTop: 20 }}>
              {about.sections.map((section, i) => (
                <article key={i} className={styles.partnerSection}>
                  <span className={styles.partnerSectionNum} aria-hidden="true">
                    {String(i + 2).padStart(2, "0")}
                  </span>
                  <div>
                    <h2>{section.title}</h2>
                    <CmsBody body={section.body} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
