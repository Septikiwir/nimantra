import type { Metadata } from "next";
import Link from "next/link";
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
  buildPageJsonLd,
  buildPageMetadata,
  serializeJsonLd,
} from "@/lib/seo-schema";
import {
  CATALOG_CATEGORIES,
  formatRupiah,
  resolveTemplateCategory,
  TEMPLATES,
  type CatalogCategory,
} from "@/lib/templates";
import { VENDOR_PLANS } from "@/lib/plans";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "harga");
}

const CATEGORY_SUMMARY: Record<CatalogCategory, { note: string; features: string[] }> = {
  Minimalis: {
    note: "Tipografi editorial bersih & ilustrasi lembut; ideal dengan atau tanpa foto prewedding.",
    features: [
      "Dibuatkan tim Ulemika 1–2 hari kerja",
      "Aktif selamanya & bebas revisi sebelum hari H",
      "Mendukung mode Dengan Foto atau Tanpa Foto",
      "RSVP online, ucapan tamu, Maps & amplop QRIS",
    ],
  },
  Adat: {
    note: "Motif ukiran dan wastra Nusantara (Jawa, Sunda, Minang, Bali, Batak, Melayu, Tionghoa).",
    features: [
      "Seluruh ornamen & gelar adat tata rapi",
      "Aktif selamanya & bebas revisi sebelum hari H",
      "Mendukung mode Dengan Foto atau Tanpa Foto",
      "RSVP online, jadwal multi-sesi & amplop QRIS",
    ],
  },
  Mewah: {
    note: "Tata letak atmosfer tinggi dengan transisi berlapis dan sentuhan botani atau klasik elegan.",
    features: [
      "Desain berlapis dengan adegan pembuka khas",
      "Aktif selamanya & bebas revisi sebelum hari H",
      "Mendukung mode Dengan Foto atau Tanpa Foto",
      "Musik pengiring, galeri foto & amplop QRIS",
    ],
  },
  "Sinematik Video": {
    note: "Desain layar penuh dengan video latar bergerak & tipografi sinematik berkesan editorial.",
    features: [
      "Video pembuka & latar atmosferik penuh",
      "Aktif selamanya & bebas revisi sebelum hari H",
      "Khusus tampilan Dengan Foto resolusi tinggi",
      "Pengerjaan prioritas 1–2 hari kerja oleh tim",
    ],
  },
};

export default async function HargaPage() {
  const content = await loadLandingContent();
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const publishedAdat = content.adatPages.filter((p) => p.published);

  const countByCategory: Record<CatalogCategory, number> = {
    Minimalis: 0,
    Adat: 0,
    Mewah: 0,
    "Sinematik Video": 0,
  };
  for (const tpl of content.templates) {
    const cat = resolveTemplateCategory(tpl);
    countByCategory[cat] = (countByCategory[cat] ?? 0) + 1;
  }

  const jsonLd = buildPageJsonLd(content, "harga", {
    includeProduct: true,
    faqs: content.pricingPage.faqs,
    breadcrumb: [
      { name: "Beranda", path: "/" },
      { name: "Harga Undangan Digital", path: "/harga" },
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
              <span>Harga Undangan Digital</span>
            </nav>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> {content.pricingPage.eyebrow}
            </p>
            <h1 className={styles.displayHero}>{content.pricingPage.title}</h1>
            <div className={styles.seoDirectBox}>{content.pricingPage.directAnswer}</div>
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 12,
                flexWrap: "wrap",
                marginTop: 22,
              }}
            >
              <Link href="/contoh" className={styles.btnPrimary}>
                Lihat {TEMPLATES.length} Contoh Live Demo
              </Link>
              {whatsapp && (
                <TrackedExternalAnchor
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
                    "Halo Ulemika, saya ingin konsultasi pemilihan kategori tema undangan."
                  )}`}
                  eventType="whatsapp_click"
                  targetKey="harga-hero"
                  sourcePath="/harga"
                  className={styles.btnSecondary}
                >
                  Konsultasi Harga via WhatsApp
                </TrackedExternalAnchor>
              )}
            </div>
          </div>
        </section>

        <section
          className={`${styles.section} ${styles.sectionWhite}`}
          aria-labelledby="daftar-harga-kategori"
        >
          <div className={styles.container}>
            <h2 id="daftar-harga-kategori" className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
              4 kategori desain dengan harga transparan
            </h2>
            <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
              Semua harga bersifat sekali bayar tanpa biaya tersembunyi. Pilih kategori sesuai karakter acaramu.
            </p>

            <div className={styles.vendorPriceGrid}>
              {CATALOG_CATEGORIES.map((category) => {
                const priceItem = content.catalogPrices[category];
                const meta = CATEGORY_SUMMARY[category];
                const isFeatured = category === "Adat";
                const waText = encodeURIComponent(
                  `Halo Ulemika, saya tertarik memesan undangan kategori ${category} (${formatRupiah(
                    priceItem.price
                  )}).`
                );
                return (
                  <article
                    key={category}
                    className={`${styles.seoPriceCard} ${
                      isFeatured ? styles.seoPriceCardHighlight : ""
                    }`}
                  >
                    {priceItem.discountPercent > 0 && (
                      <span className={styles.seoPriceRibbon}>
                        Hemat {priceItem.discountPercent}% · {countByCategory[category]} tema
                      </span>
                    )}
                    <h3
                      style={{
                        margin: 0,
                        fontFamily: "var(--font-display)",
                        fontSize: "1.6rem",
                        color: "var(--rm-neutral-100)",
                      }}
                    >
                      {category}
                    </h3>
                    <div>
                      {priceItem.compareAt > priceItem.price && (
                        <div className={styles.seoPriceStrike}>
                          {formatRupiah(priceItem.compareAt)}
                        </div>
                      )}
                      <p className={styles.seoPriceAmount}>
                        {formatRupiah(priceItem.price)}
                      </p>
                    </div>
                    <p style={{ margin: 0, fontSize: "0.94rem", color: "var(--rm-slate-300)", lineHeight: 1.55 }}>
                      {meta.note}
                    </p>
                    <ul className={styles.seoPriceFeatures}>
                      {meta.features.map((feat) => (
                        <li key={feat}>✓ {feat}</li>
                      ))}
                    </ul>
                    <div style={{ marginTop: "auto", paddingTop: 12, display: "grid", gap: 8 }}>
                      <TrackedLink
                        href={`/contoh?kategori=${encodeURIComponent(category)}`}
                        eventType="package_click"
                        targetKey={category}
                        sourcePath="/harga"
                        className={styles.btnPrimary}
                        style={{ justifyContent: "center" }}
                      >
                        Lihat Tema {category}
                      </TrackedLink>
                      {whatsapp && (
                        <TrackedExternalAnchor
                          href={`https://wa.me/${whatsapp}?text=${waText}`}
                          eventType="whatsapp_click"
                          targetKey={`paket:${category}`}
                          sourcePath="/harga"
                          className={styles.btnSecondary}
                          style={{ justifyContent: "center" }}
                        >
                          Pesan via WhatsApp
                        </TrackedExternalAnchor>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          className={styles.section}
          aria-labelledby="bandingkan-layanan-ulemika"
        >
          <div className={styles.container}>
            <h2 id="bandingkan-layanan-ulemika" className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
              {content.pricingPage.comparisonTitle}
            </h2>
            <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
              Calon pengantin langsung dibuatkan sampai siap sebar, sedangkan mitra & wedding organizer dapat memilih skema kredit mandiri.
            </p>
            <div className={styles.partnerCompareWrap}>
              <table className={styles.partnerCompareTable}>
                <thead>
                  <tr>
                    <th scope="col">Aspek Layanan</th>
                    <th scope="col">Dibuatkan Tim (Calon Pengantin)</th>
                    <th scope="col">Vendor Self-Serve (/vendor)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Struktur Biaya</th>
                    <td data-path="Dibuatkan Tim">
                      Sekali bayar Rp99.000–Rp249.000 sesuai kategori tema.
                    </td>
                    <td data-path="Vendor Self-Serve">
                      {`Paket kredit prabayar ${formatRupiah(Math.min(...Object.values(VENDOR_PLANS).map((p) => p.priceIdr)))}–${formatRupiah(Math.max(...Object.values(VENDOR_PLANS).map((p) => p.priceIdr)))} untuk ${Math.min(...Object.values(VENDOR_PLANS).map((p) => p.credits))}–${Math.max(...Object.values(VENDOR_PLANS).map((p) => p.credits))} undangan, 100% harga jual menjadi milik vendor.`}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Proses Pengisian Data</th>
                    <td data-path="Dibuatkan Tim">
                      Kirim data lewat WhatsApp, tim Ulemika merapikan dan mengirim pratinjau dalam 1–2 hari kerja.
                    </td>
                    <td data-path="Vendor Self-Serve">
                      Vendor mengisi, meninjau, dan menerbitkan langsung dari dashboard akun vendor.
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Masa Aktif & Revisi</th>
                    <td data-path="Dibuatkan Tim">
                      Aktif selamanya + bebas minta revisi teks/tanggal/foto sebelum hari H.
                    </td>
                    <td data-path="Vendor Self-Serve">
                      Kredit berlaku selamanya, undangan klien aktif selamanya.
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Kustomisasi & Branding</th>
                    <td data-path="Dibuatkan Tim">
                      Kustom teks salam & doa 6 agama resmi, Google Maps, RSVP, QRIS, dan nama tamu otomatis.
                    </td>
                    <td data-path="Vendor Self-Serve">
                      Logo usaha vendor di Starter/Bronze hingga white-label penuh pada Silver dan Gold.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 18, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href="/vendor" className={styles.btnSecondary}>
                Lihat Skema & Pricelist Vendor →
              </Link>
              <Link href="/katalog" className={styles.btnSecondary}>
                Jelajahi Katalog Lengkap →
              </Link>
              {content.blog.articles.some(
                (article) => article.slug === "harga-undangan-digital"
              ) && (
                <Link
                  href="/blog/harga-undangan-digital"
                  className={styles.btnSecondary}
                >
                  Baca Panduan Harga →
                </Link>
              )}
            </div>
          </div>
        </section>

        {publishedAdat.length > 0 && (
          <section className={`${styles.section} ${styles.sectionWhite}`}>
            <div className={styles.container}>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>Eksplorasi contoh tema Adat Nusantara</h2>
              <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
                Lihat panduan istilah prosesi, contoh kalimat undangan, dan live demo tiap daerah (kategori Adat {formatRupiah(content.catalogPrices.Adat.price)}).
              </p>
              <div className={styles.internalLinkGrid}>
                {publishedAdat.map((adat) => (
                  <Link
                    key={adat.slug}
                    href={`/${adat.slug}`}
                    className={styles.internalLinkCard}
                  >
                    <strong>{adat.region}</strong>
                    <span>{adat.focusKeyword || adat.title} →</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <LandingFaqSection
          id="faq-harga"
          surface="beige"
          eyebrow="FAQ Harga"
          title={content.pricingPage.faqTitle}
          subtitle="Jawaban ringkas terkait tarif kategori, masa aktif selamanya, revisi sebelum hari H, dan jalur kemitraan vendor."
          contactTitle="Masih ragu pilih kategori mana?"
          contactSubtitle="Sebutkan tema impian dan rencana tanggal acaramu agar tim kami bantu rekomendasikan paket terbaik."
          whatsapp={whatsapp}
          whatsappMessage="Halo Ulemika, saya ingin menanyakan detail paket & harga undangan digital."
          faqs={content.pricingPage.faqs}
          showTabs={false}
          includeSchema={false}
        />

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
