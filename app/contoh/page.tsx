import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import CatalogGrid from "../CatalogGrid";
import KatalogGridWithCategory from "../katalog/KatalogGridWithCategory";
import { TrackedLink } from "../TrackedAction";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildPageJsonLd,
  buildPageMetadata,
  serializeJsonLd,
} from "@/lib/seo-schema";
import {
  formatRupiah,
  getTemplateMeta,
  resolveTemplateCategory,
  templateSupportsNoPhoto,
} from "@/lib/templates";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "contoh");
}

export default async function ContohPage() {
  const content = await loadLandingContent();
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const publishedAdat = content.adatPages.filter((p) => p.published);

  const jsonLd = buildPageJsonLd(content, "contoh", {
    includeProduct: true,
    includeItemList: true,
    breadcrumb: [
      { name: "Beranda", path: "/" },
      { name: "Contoh Undangan Digital", path: "/contoh" },
    ],
  });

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

        <section className={styles.subpageHeader}>
          <div className={styles.container}>
            <nav className={styles.seoBreadcrumb} aria-label="Breadcrumb">
              <Link href="/">Beranda</Link>
              <span aria-hidden="true">/</span>
              <span>Contoh & Demo Undangan</span>
            </nav>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> {content.examplesPage.eyebrow}
            </p>
            <h1 className={styles.displayHero}>{content.examplesPage.title}</h1>
            <div className={styles.seoDirectBox}>{content.examplesPage.directAnswer}</div>

            {publishedAdat.length > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 20,
                }}
                aria-label="Panduan undangan adat per daerah"
              >
                {publishedAdat.map((adat) => (
                  <Link
                    key={adat.slug}
                    href={`/${adat.slug}`}
                    className={styles.btnSecondary}
                    style={{ fontSize: "0.86rem", padding: "8px 14px" }}
                  >
                    {adat.region}
                  </Link>
                ))}
                <Link
                  href="/harga"
                  className={styles.btnPrimary}
                  style={{ fontSize: "0.86rem", padding: "8px 16px" }}
                >
                  Lihat Daftar Harga
                </Link>
              </div>
            )}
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
                  demoMedia={content.demoMedia}
                />
              }
            >
              <KatalogGridWithCategory
                templates={content.templates}
                whatsapp={whatsapp}
                catalogPrices={content.catalogPrices}
                demoMedia={content.demoMedia}
              />
            </Suspense>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="direktori-demo-langsung">
          <div className={styles.container}>
            <h2 id="direktori-demo-langsung" className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
              Tautan langsung semua {content.templates.length} demo terindeks
            </h2>
            <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
              Buka URL demo penuh untuk menguji animasi sampul, jadwal acara, peta Google Maps, RSVP, dan tampilan tanpa foto.
            </p>
            <div className={styles.internalLinkGrid}>
              {content.templates.map((tpl) => {
                const cat = resolveTemplateCategory(tpl);
                const meta = getTemplateMeta(tpl.version);
                const price = content.catalogPrices[cat]?.price ?? 0;
                const supportsNoPhoto = meta ? templateSupportsNoPhoto(meta) : false;
                return (
                  <TrackedLink
                    key={tpl.version}
                    href={`/demo/${tpl.version}`}
                    eventType="demo_click"
                    targetKey={tpl.version}
                    sourcePath="/contoh"
                    className={styles.internalLinkCard}
                  >
                    <strong>{tpl.name}</strong>
                    <span>
                      {cat} · {formatRupiah(price)}
                      {supportsNoPhoto ? " · Foto / Tanpa Foto" : " · Khusus Foto"}
                    </span>
                  </TrackedLink>
                );
              })}
            </div>
          </div>
        </section>

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
