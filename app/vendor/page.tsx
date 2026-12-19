import type { Metadata } from "next";
import Link from "next/link";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
  NimantraPartnerForm,
} from "../LandingChrome";
import {
  VendorCommissionSimulator,
  VendorPartnerExplorer,
} from "./VendorInteractiveHub";
import { publicSignupEnabled } from "@/lib/onboarding";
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
                  {whatsapp ? "Daftar via WhatsApp" : "Isi Form Kemitraan"} →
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
              <NimantraPartnerForm content={content} />
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="vendor-dua-jalur">
          <div className={styles.container}>
            <h2 id="vendor-dua-jalur" className={styles.sectionTitle}>{partner.pathsTitle}</h2>
            <p className={styles.sectionSub}>{partner.pathsSubtitle}</p>
            <div className={styles.partnerPathsGrid}>
              <article className={styles.partnerPathCard}>
                <span className={styles.partnerPathBadge}>{partner.referralFit}</span>
                <h3 className={styles.partnerPathTitle}>{partner.referralTitle}</h3>
                <p className={styles.partnerPathBig}>
                  {partner.commissionRate}%
                  <span>komisi per pesanan berhasil</span>
                </p>
                <p className={styles.partnerPathDesc}>{partner.referralDescription}</p>
                <ul className={styles.partnerPathList}>
                  <li>Tanpa biaya langganan</li>
                  <li>Klien membayar harga retail</li>
                  <li>Tim Nimantra yang membuatkan undangan</li>
                </ul>
              </article>

              <article className={`${styles.partnerPathCard} ${styles.partnerPathCardFeatured}`}>
                <span className={`${styles.partnerPathBadge} ${styles.partnerPathBadgeFeatured}`}>{partner.selfServeFit}</span>
                <h3 className={styles.partnerPathTitle}>{partner.selfServeTitle}</h3>
                <p className={styles.partnerPathDesc}>{partner.selfServeDescription}</p>
                <ul className={styles.partnerPlanList}>
                  {partner.vendorPlans.map((plan) => (
                    <li key={plan.name} className={styles.partnerPlanRow}>
                      <span className={styles.partnerPlanName}>
                        {plan.name}
                        <small>{plan.quota}</small>
                      </span>
                      <span className={styles.partnerPlanPrice}>
                        {plan.price}
                        <small>sekali bayar</small>
                        {publicSignupEnabled() && (
                          <Link
                            href={`/login?intent=${plan.name.trim().toLowerCase()}`}
                            style={{ display: "block", fontSize: "0.85rem", fontWeight: 700 }}
                          >
                            Pilih Plan
                          </Link>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <h2 className={styles.sectionTitle}>{partner.highlightsTitle}</h2>
            <div className={styles.folderGrid4} style={{ marginTop: 28 }}>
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
              commissionRate={partner.commissionRate}
              packages={content.packages}
            />
          </div>
        </section>

        <section className={styles.section}>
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
          subtitle={whatsapp ? "Ceritakan kebutuhanmu lewat WhatsApp. Tanpa biaya pendaftaran, tanpa minimum pemesanan." : "Ceritakan kebutuhanmu lewat form kemitraan. Tanpa biaya pendaftaran, tanpa minimum pemesanan."}
          message="Halo Nimantra, saya vendor/reseller dan ingin mendaftar kemitraan undangan digital."
        />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
