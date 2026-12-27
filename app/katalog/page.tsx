import type { Metadata } from "next";
import { Suspense } from "react";
import CatalogGrid from "../CatalogGrid";
import KatalogGridWithCategory from "./KatalogGridWithCategory";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
} from "../LandingChrome";
import { KATALOG_FAQS } from "@/lib/page-faqs";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildBreadcrumbSchema,
  buildCatalogProductSchema,
  buildOrganizationSchema,
  buildPageMetadata,
  buildWebSiteSchema,
  serializeJsonLd,
} from "@/lib/seo-schema";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "katalog");
}

export default async function KatalogPage() {
  const content = await loadLandingContent();
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationSchema(content),
      buildWebSiteSchema(),
      buildCatalogProductSchema(content),
      buildBreadcrumbSchema([
        { name: "Beranda", path: "/" },
        { name: "Katalog", path: "/katalog" },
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
        <section className={styles.subpageHeader}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Katalog Tema Ulemika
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
                <CatalogGrid
                  templates={content.templates}
                  whatsapp={whatsapp}
                  catalogPrices={content.catalogPrices}
                />
              }
            >
              <KatalogGridWithCategory
                templates={content.templates}
                whatsapp={whatsapp}
                catalogPrices={content.catalogPrices}
              />
            </Suspense>
          </div>
        </section>

        <LandingFaqSection
          id="faq-katalog"
          surface="beige"
          eyebrow="FAQ Katalog"
          title="Pertanyaan seputar pemilihan tema"
          subtitle="Pahami pilihan 4 kategori tema beserta harga seragamnya dan cara memakai mode Dengan Foto atau Tanpa Foto di katalog."
          contactTitle="Bingung memilih desain?"
          contactSubtitle="Kirim konsep acaramu lewat WhatsApp agar tim kami bantu rekomendasikan tema paling pas."
          whatsapp={whatsapp}
          whatsappMessage="Halo Ulemika, saya sedang melihat katalog tema dan ingin konsultasi pilihan tema yang cocok."
          faqs={KATALOG_FAQS}
          showTabs={false}
        />

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
