import type { Metadata } from "next";
import Link from "next/link";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
  NimantraOrderForm,
} from "../LandingChrome";
import {
  VendorCommissionSimulator,
  VendorPartnerExplorer,
} from "./VendorInteractiveHub";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Vendor & Reseller — Nimantra",
  description:
    "Kemitraan vendor dan reseller undangan pernikahan digital Nimantra: cara kerja sama, pembagian peran, komisi, syarat, dan cara mendaftar.",
};

export default async function VendorPage() {
  const content = await loadLandingContent();
  const partner = content.partner;
  const whatsapp = content.contact.whatsapp || ENV_WHATSAPP;
  const waMessage =
    "Halo Nimantra, saya vendor/reseller dan ingin mendaftar kemitraan undangan digital.";
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(waMessage)}`
    : "/contact-us";

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.heroBlue}>
          <div className={`${styles.container} ${styles.heroBlueGrid}`}>
            <div>
              <p className={`${styles.eyebrow} ${styles.eyebrowWhite}`}>
                <span className={styles.eyebrowDot} /> Kemitraan Vendor &amp; WO
              </p>
              <h1 className={styles.heroBlueTitle}>{partner.pageTitle}</h1>
              <p className={styles.heroBlueSub}>{partner.pageSubtitle}</p>
              <ul className={styles.heroBlueList}>
                {partner.highlights.slice(0, 3).map((item) => (
                  <li key={item.title}>
                    <span className={styles.heroBlueIcon} aria-hidden="true">✓</span>
                    <span>{item.title}</span>
                  </li>
                ))}
              </ul>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <a
                  href={waHref}
                  target={whatsapp ? "_blank" : undefined}
                  rel={whatsapp ? "noopener noreferrer" : undefined}
                  className={styles.btnSecondary}
                >
                  Daftar via WhatsApp →
                </a>
                <Link href="/katalog" className={styles.btnOutline}>
                  Lihat Katalog
                </Link>
              </div>
            </div>

            <div className={styles.heroCreamCard}>
              <h2 style={{ fontSize: "1.75rem", margin: "0 0 8px" }}>Ajukan Kemitraan</h2>
              <p style={{ fontSize: "0.95rem", color: "#555c69", margin: "0 0 18px" }}>
                Isi data usaha atau WO kamu di bawah untuk mendapatkan skema harga mitra.
              </p>
              <NimantraOrderForm
                content={content}
                submitLabel="Kirim Pengajuan Mitra"
                defaultPackage={content.packages[content.packages.length - 1]?.name}
              />
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.container}>
            <div className={styles.folderGrid4}>
              {partner.highlights.map((item, i) => (
                <article key={i} className={styles.folderCard}>
                  <span className={styles.folderCardNum}>{String(i + 1).padStart(2, "0")}</span>
                  <h2 style={{ fontSize: "1.35rem", margin: 0 }}>{item.title}</h2>
                  <p style={{ fontSize: "0.95rem", color: "#555c69", margin: 0 }}>{item.description}</p>
                </article>
              ))}
            </div>

            <VendorCommissionSimulator
              commissionText={partner.commission}
              packages={content.packages}
            />
          </div>
        </section>

        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <VendorPartnerExplorer
              sections={partner.sections}
              waHref={waHref}
              hasWhatsapp={Boolean(whatsapp)}
            />
          </div>
        </section>

        <LandingFaqSection
          id="faq-kemitraan"
          eyebrow="FAQ Kemitraan"
          title="Pertanyaan seputar program mitra"
          subtitle="Pelajari pembagian peran, perhitungan komisi, merek undangan, dan cara kerja sama vendor maupun reseller Nimantra."
          contactTitle="Tertarik menjadi mitra?"
          contactSubtitle="Tim kami siap menjelaskan skema kemitraan dan membantu proses pendaftaranmu."
          faqs={partner.faqs}
          tabLabels={["Semua", "Komisi & Alur", "Ketentuan"]}
        />

        <LandingCta
          content={content}
          title="Siap menawarkan Nimantra ke klienmu?"
          subtitle="Ceritakan kebutuhanmu lewat WhatsApp. Tanpa biaya pendaftaran, tanpa minimum pemesanan."
          message="Halo Nimantra, saya vendor/reseller dan ingin mendaftar kemitraan undangan digital."
        />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
