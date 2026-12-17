import type { Metadata } from "next";
import Link from "next/link";
import AboutInteractive from "./AboutInteractive";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { loadLandingContent } from "@/lib/landing-server";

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
        <section className={styles.subpageHeader}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Tentang Nimantra
            </p>
            <h1 className={styles.displayHero}>{about.title}</h1>
            <p className={styles.heroSub}>{about.subtitle}</p>
            <div className={styles.heroCtas} style={{ marginBottom: 0 }}>
              <Link href="/katalog" className={styles.btnPrimary}>
                Lihat Katalog Template
              </Link>
              <Link href="/contact-us" className={styles.btnOutline}>
                Hubungi Kami
              </Link>
            </div>
          </div>
        </section>

        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <AboutInteractive about={about} />
          </div>
        </section>

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
