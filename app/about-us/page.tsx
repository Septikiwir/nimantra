import type { Metadata } from "next";
import Link from "next/link";
import CmsBody from "../CmsBody";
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
            <div className={styles.folderGrid4} style={{ marginBottom: 40 }}>
              {about.values.map((value, i) => (
                <article key={i} className={styles.folderCard}>
                  <span className={styles.folderCardNum}>{String(i + 1).padStart(2, "0")}</span>
                  <h2 style={{ fontSize: "1.35rem", margin: 0 }}>{value.title}</h2>
                  <p style={{ fontSize: "0.95rem", color: "#555c69", margin: 0 }}>{value.description}</p>
                </article>
              ))}
            </div>

            <div className={styles.timelineList}>
              <article className={styles.timelineCard}>
                <span className={styles.stepCircle}>01</span>
                <div>
                  <h2 style={{ fontSize: "1.65rem", margin: "0 0 10px" }}>Cerita Kami</h2>
                  <CmsBody body={about.story} />
                </div>
              </article>

              {about.sections.map((section, i) => (
                <article key={i} className={styles.timelineCard}>
                  <span className={styles.stepCircle}>{String(i + 2).padStart(2, "0")}</span>
                  <div>
                    <h2 style={{ fontSize: "1.65rem", margin: "0 0 10px" }}>{section.title}</h2>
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
