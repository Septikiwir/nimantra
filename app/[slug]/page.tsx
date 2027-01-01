import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LazyCatalogPreview from "../LazyCatalogPreview";
import { TrackedExternalAnchor, TrackedLink } from "../TrackedAction";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
} from "../LandingChrome";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildBreadcrumbSchema,
  buildCatalogProductSchema,
  buildFaqSchema,
  buildOrganizationSchema,
  buildWebSiteSchema,
  serializeJsonLd,
} from "@/lib/seo-schema";
import { resolveAdatSeo } from "@/lib/page-seo";
import { absoluteBrandTitle } from "@/lib/page-title";
import { toAbsoluteSiteUrl } from "@/lib/site-url";
import {
  formatRupiah,
  getTemplateMeta,
  resolveTemplateCategory,
  TEMPLATES,
  templateLabel,
  templateSupportsNoPhoto,
} from "@/lib/templates";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const content = await loadLandingContent();
  const adatPage = content.adatPages.find(
    (p) => p.published && p.slug === slug.toLowerCase()
  );
  if (!adatPage) return {};

  // Fase 4 PR1: OG per halaman adat dari CMS; kosong = perilaku lama
  // (meta title/description + gambar adat 840×473). Keywords dari
  // focus keyword yang sama dengan editor CMS. Fase 4 PR2: toggle
  // tampil/ikuti + kanonis manual satu domain dari resolver yang sama;
  // default index/follow/kanonis diri = perilaku live sebelumnya persis.
  const seo = resolveAdatSeo(adatPage);
  return {
    title: absoluteBrandTitle(seo.metaTitle),
    description: seo.metaDescription,
    ...(seo.keywords.length > 0 ? { keywords: seo.keywords } : {}),
    alternates: { canonical: seo.canonicalUrl },
    robots: { index: seo.showInSearch, follow: seo.followLinks },
    openGraph: {
      title: seo.ogTitle,
      description: seo.ogDescription,
      url: seo.canonicalUrl,
      type: "website",
      locale: "id_ID",
      siteName: "Ulemika",
      images: [
        {
          url: seo.ogImageUrl,
          ...(seo.ogImageWidth && seo.ogImageHeight
            ? { width: seo.ogImageWidth, height: seo.ogImageHeight }
            : {}),
          alt: adatPage.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.ogTitle,
      description: seo.ogDescription,
      images: [seo.ogImageUrl],
    },
  };
}

export default async function AdatLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const normalizedSlug = slug.toLowerCase();
  const content = await loadLandingContent();
  const adatPage = content.adatPages.find(
    (p) => p.published && p.slug === normalizedSlug
  );
  if (!adatPage) notFound();

  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const tplEntry = content.templates.find((t) => t.version === adatPage.templateId);
  const tplMeta = getTemplateMeta(adatPage.templateId);
  const displayName = tplEntry?.name?.trim() || templateLabel(adatPage.templateId);
  const category = resolveTemplateCategory({
    version: adatPage.templateId,
    category: tplEntry?.category,
  });
  const priceItem = content.catalogPrices[category];
  const supportsNoPhoto = tplMeta ? templateSupportsNoPhoto(tplMeta) : true;
  const otherAdatPages = content.adatPages.filter(
    (p) => p.published && p.slug !== adatPage.slug
  );

  // published mengendalikan halaman pengunjung; toggle noindex Fase 4
  // PR2 hanya mengatur mesin pencari/sitemap, halaman tetap dirender.
  // JSON-LD menunjuk URL kanonis resolver (default = URL sendiri).
  const adatUrl = resolveAdatSeo(adatPage).canonicalUrl;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationSchema(content),
      buildWebSiteSchema(),
      {
        "@type": "WebPage",
        "@id": `${adatUrl}#webpage`,
        url: adatUrl,
        name: adatPage.metaTitle,
        description: adatPage.metaDescription,
        isPartOf: { "@id": `${toAbsoluteSiteUrl("/")}#website` },
        inLanguage: "id-ID",
        breadcrumb: { "@id": `${adatUrl}#breadcrumb` },
      },
      {
        ...buildBreadcrumbSchema([
          { name: "Beranda", path: "/" },
          { name: "Contoh Undangan", path: "/contoh" },
          { name: adatPage.region, path: `/${adatPage.slug}` },
        ]),
        "@id": `${adatUrl}#breadcrumb`,
      },
      buildCatalogProductSchema(content),
      {
        "@type": "ItemList",
        "@id": `${adatUrl}#itemlist`,
        name: `Demo tema ${displayName}`,
        numberOfItems: 1,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: displayName,
            url: toAbsoluteSiteUrl(`/demo/${adatPage.templateId}`),
          },
        ],
      },
      ...(adatPage.faqs.length > 0 ? [buildFaqSchema(adatPage.faqs, adatUrl)] : []),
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
            <nav className={styles.seoBreadcrumb} aria-label="Breadcrumb">
              <Link href="/">Beranda</Link>
              <span aria-hidden="true">/</span>
              <Link href="/contoh">Contoh Undangan</Link>
              <span aria-hidden="true">/</span>
              <span>{adatPage.region}</span>
            </nav>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Panduan & Demo {adatPage.region}
            </p>
            <h1 className={styles.displayHero}>{adatPage.title}</h1>
            <div className={styles.seoDirectBox}>{adatPage.directAnswer}</div>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 12,
                flexWrap: "wrap",
                marginTop: 22,
              }}
            >
              <TrackedLink
                href={`/demo/${adatPage.templateId}`}
                eventType="demo_click"
                targetKey={adatPage.templateId}
                sourcePath={`/${adatPage.slug}`}
                className={styles.btnPrimary}
              >
                Buka Live Demo {displayName}
              </TrackedLink>
              {whatsapp && (
                <TrackedExternalAnchor
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
                    `Halo Ulemika, saya tertarik memesan undangan ${adatPage.region} dengan tema ${displayName} (${formatRupiah(
                      priceItem.price
                    )}).`
                  )}`}
                  eventType="whatsapp_click"
                  targetKey={`card:${adatPage.templateId}`}
                  sourcePath={`/${adatPage.slug}`}
                  className={styles.btnSecondary}
                >
                  Konsultasi {adatPage.region} via WhatsApp
                </TrackedExternalAnchor>
              )}
            </div>
          </div>
        </section>

        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <div className={styles.adatSpotlightCard}>
              <div>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> Demo Langsung {displayName}
                </p>
                <h2 className={styles.sectionTitle}>
                  Tema {displayName} · Kategori {category} ({formatRupiah(priceItem.price)})
                </h2>
                <p
                  style={{
                    fontSize: "1rem",
                    lineHeight: 1.7,
                    color: "var(--rm-neutral-80)",
                    margin: "0 0 18px",
                  }}
                >
                  {tplMeta?.character ||
                    `Desain ${adatPage.region} siap pakai dengan tata letak modern, jadwal terstruktur, galeri foto, RSVP tamu, serta amplop digital QRIS.`}
                </p>
                <ul className={styles.seoPriceFeatures} style={{ marginBottom: 22 }}>
                  <li>✓ Sekali bayar {formatRupiah(priceItem.price)}, aktif selamanya</li>
                  <li>✓ Pengerjaan oleh tim 1–2 hari kerja, bebas revisi sebelum hari H</li>
                  {supportsNoPhoto && (
                    <li>✓ Mendukung mode Dengan Foto maupun Tanpa Foto (monogram)</li>
                  )}
                  <li>✓ Termasuk salam & kutipan pembuka sesuai tradisi keluarga</li>
                </ul>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  <Link
                    href={`/demo/${adatPage.templateId}`}
                    className={styles.btnPrimary}
                  >
                    Coba Demo Dengan Foto
                  </Link>
                  {supportsNoPhoto && (
                    <Link
                      href={`/demo/${adatPage.templateId}?foto=0`}
                      className={styles.btnSecondary}
                    >
                      Coba Mode Tanpa Foto
                    </Link>
                  )}
                  <Link href="/harga" className={styles.btnSecondary}>
                    Lihat Rincian Harga
                  </Link>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "center" }}>
                <LazyCatalogPreview version={adatPage.templateId} immediate demoMedia={content.demoMedia[adatPage.templateId]} />
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="contoh-kalimat-adat">
          <div className={styles.container}>
            <div className={styles.adatQuoteCard}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Referensi Teks Pembuka
              </p>
              <h2 id="contoh-kalimat-adat" className={styles.adatQuoteTitle}>
                {adatPage.invitationSampleTitle}
              </h2>
              <blockquote>&ldquo;{adatPage.invitationSampleBody}&rdquo;</blockquote>
            </div>
          </div>
        </section>

        <section
          className={`${styles.section} ${styles.sectionWhite}`}
          aria-labelledby="istilah-prosesi-adat"
        >
          <div className={styles.container}>
            <h2 id="istilah-prosesi-adat" className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
              {adatPage.processionTitle}
            </h2>
            <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
              Istilah yang sering dicantumkan agar tamu lintas keluarga maupun sahabat mudah memahami urutan rangkaian hari bahagia kalian.
            </p>
            <div className={styles.adatProcessionGrid}>
              {adatPage.processions.map((proc) => (
                <article key={proc.term} className={styles.adatProcessionCard}>
                  <h3>{proc.term}</h3>
                  <p>{proc.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="tautan-adat-lainnya">
          <div className={styles.container}>
            <h2 id="tautan-adat-lainnya" className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
              Jelajahi harga & undangan adat Nusantara lainnya
            </h2>
            <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
              Bandingkan nuansa budaya lain atau periksa daftar tarif serta 27 contoh tema sebelum memilih.
            </p>
            <div className={styles.internalLinkGrid}>
              <Link href="/harga" className={styles.internalLinkCard}>
                <strong>Daftar Harga Resmi</strong>
                <span>Sekali bayar Rp99rb–Rp249rb, aktif selamanya →</span>
              </Link>
              <Link href="/contoh" className={styles.internalLinkCard}>
                <strong>{TEMPLATES.length} Contoh Demo Live</strong>
                <span>Coba semua desain Adat, Minimalis, Mewah, & Sinematik Video →</span>
              </Link>
              {otherAdatPages.map((other) => (
                <Link
                  key={other.slug}
                  href={`/${other.slug}`}
                  className={styles.internalLinkCard}
                >
                  <strong>{other.region}</strong>
                  <span>Demo {templateLabel(other.templateId)} & panduan →</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <LandingFaqSection
          id={`faq-${adatPage.slug}`}
          surface="white"
          eyebrow={`FAQ ${adatPage.region}`}
          title={`Pertanyaan umum undangan ${adatPage.region}`}
          subtitle="Detail penyesuaian gelar keluarga, jadwal rangkaian prosesi adat, serta pilihan foto maupun tanpa foto."
          contactTitle={`Siap buat undangan ${adatPage.region}?`}
          contactSubtitle="Kirim detail jadwal dan nama mempelai lewat WhatsApp untuk dicek tim kami terlebih dahulu."
          whatsapp={whatsapp}
          whatsappMessage={`Halo Ulemika, saya ingin memesan undangan ${adatPage.region} dengan tema ${displayName}.`}
          faqs={adatPage.faqs}
          showTabs={false}
          includeSchema={false}
        />

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
