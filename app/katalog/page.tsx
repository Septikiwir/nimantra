import type { Metadata } from "next";
import CatalogGrid from "../CatalogGrid";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";

// Halaman khusus katalog: semua template dengan chip filter kategori
// yang sama seperti landing, lengkap dengan navbar, CTA penutup, dan
// footer bersama. Isi mengikuti CMS landing yang sama, jadi
// nama/demo/WhatsApp tidak pernah berbeda antara dua halaman.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Katalog Template — Nimantra",
  description:
    "Semua template undangan pernikahan digital Nimantra. Saring per kategori, lihat pratinjau langsungnya, dan buka demonya.",
};

export default async function KatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  const [content, params] = await Promise.all([loadLandingContent(), searchParams]);
  const whatsapp = content.contact.whatsapp || ENV_WHATSAPP;

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.section} style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className={styles.container}>
            <div className={styles.catalogPageHead}>
              <p className={styles.eyebrow}>Katalog</p>
              <h1 className={styles.sectionTitle}>
                {content.templates.length} desain, satu yang terasa seperti kalian.
              </h1>
              <p className={styles.sectionSub}>
                Saring per kategori, buka demonya, dan bayangkan nama kalian di sampulnya.
                Setiap kartu adalah pratinjau langsung template aslinya — statis, tanpa bisa
                mengisi RSVP atau ucapan. Sudah menemukan yang cocok? Sebutkan namanya saat
                chat WhatsApp, kami buatkan sampai siap dibagikan.
              </p>
            </div>
            <CatalogGrid
              templates={content.templates}
              whatsapp={whatsapp}
              initialCategory={params.kategori}
            />
          </div>
        </section>
        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
