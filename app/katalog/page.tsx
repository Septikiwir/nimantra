import type { Metadata } from "next";
import { Suspense } from "react";
import CatalogGrid from "../CatalogGrid";
import KatalogGridWithCategory from "./KatalogGridWithCategory";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Katalog Template — Nimantra",
  description:
    "Semua template undangan pernikahan digital Nimantra. Saring per kategori, lihat pratinjau langsungnya, dan buka demonya.",
};

export default async function KatalogPage() {
  const content = await loadLandingContent();
  const whatsapp = content.contact.whatsapp || ENV_WHATSAPP;

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.subpageHeader}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Katalog Tema Nimantra
            </p>
            <h1 className={styles.displayHero}>
              {content.templates.length} desain, satu yang terasa paling pas.
            </h1>
            <p className={styles.heroSub}>
              Saring per kategori, lihat pratinjau langsung skala mobile-nya, lalu buka demo penuh sebelum memutuskan tema pilihan kalian.
            </p>
          </div>
        </section>

        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <Suspense
              fallback={
                <CatalogGrid templates={content.templates} whatsapp={whatsapp} />
              }
            >
              <KatalogGridWithCategory
                templates={content.templates}
                whatsapp={whatsapp}
              />
            </Suspense>
          </div>
        </section>

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
