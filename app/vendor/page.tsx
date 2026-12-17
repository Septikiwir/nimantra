import type { Metadata } from "next";
import Link from "next/link";
import CmsBody from "../CmsBody";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";

// Halaman khusus vendor/reseller: penjelasan detail kemitraan, lengkap
// dengan navbar, CTA penutup, dan footer bersama. Isi mengikuti CMS
// landing yang sama (content.partner), jadi teks, komisi, dan nomor
// WhatsApp tidak pernah berbeda dari landing.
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
    : "/#cara-pesan";

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.section} style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className={styles.container}>
            <div className={styles.catalogPageHead}>
              <p className={styles.eyebrow}>Vendor &amp; Reseller</p>
              <h1 className={styles.sectionTitle}>{partner.pageTitle}</h1>
              <p className={styles.sectionSub}>{partner.pageSubtitle}</p>
              <div className={styles.partnerCtasCenter}>
                <a
                  href={waHref}
                  target={whatsapp ? "_blank" : undefined}
                  rel={whatsapp ? "noopener noreferrer" : undefined}
                  className={styles.btnPrimary}
                >
                  Daftar lewat WhatsApp
                </a>
                <Link href="/katalog" className={styles.btnOutline}>
                  Lihat Katalog Template
                </Link>
              </div>
            </div>

            <div className={styles.partnerHighlights}>
              {partner.highlights.map((item, i) => (
                <article key={i} className={styles.partnerCard}>
                  <span className={styles.partnerCardNum} aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2>{item.title}</h2>
                    <p>{item.description}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className={styles.partnerCommission} role="note">
              <p className={styles.partnerCommissionLabel}>Komisi &amp; harga khusus</p>
              <p>{partner.commission}</p>
            </div>

            <div className={styles.partnerSections}>
              {partner.sections.map((section, i) => (
                <article key={i} className={styles.partnerSection}>
                  <span className={styles.partnerSectionNum} aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2>{section.title}</h2>
                    <CmsBody body={section.body} />
                  </div>
                </article>
              ))}
            </div>

            <div className={styles.partnerFaq}>
              <p className={styles.eyebrow}>FAQ Kemitraan</p>
              <h2 className={styles.sectionTitle}>Sering ditanyakan calon mitra.</h2>
              <div className={styles.partnerFaqList}>
                {partner.faqs.map((faq, i) => (
                  <details key={i} className={styles.partnerFaqItem} open={i === 0}>
                    <summary>{faq.question}</summary>
                    <p>{faq.answer}</p>
                  </details>
                ))}
              </div>
            </div>

          </div>
        </section>

        <LandingCta
          content={content}
          title="Siap menawarkan Nimantra ke klienmu?"
          subtitle="Ceritakan usahamu lewat WhatsApp. Kami balas dengan skema kemitraan yang berlaku dan langkah berikutnya — tanpa biaya pendaftaran, tanpa minimum pemesanan."
          message="Halo Nimantra, saya vendor/reseller dan ingin mendaftar kemitraan undangan digital."
          chips={["✓ Katalog demo", "Dibuatkan sampai jadi", "24 template pilihan"]}
        />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
