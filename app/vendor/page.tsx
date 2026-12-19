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
    : "#form-kemitraan";
  // Rincian plan dari lib/plans.ts + lib/entitlements.ts (tier, branding,
  // seat, storage) agar kartu kredit tidak hanya menampilkan harga.
  const planDetail: Record<string, string> = {
    starter: "Template Standard + Premium · logo vendor + kredit Nimantra · 2 seat tim · storage 2 GB",
    bronze: "Template Standard + Premium · logo vendor + kredit Nimantra · 5 seat tim · storage 5 GB",
    silver: "Semua template termasuk Signature · white-label penuh · 10 seat tim · storage 10 GB",
    gold: "Semua template termasuk Signature · white-label penuh · 20 seat tim · storage 20 GB",
  };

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

            <div className={styles.heroCreamCard} id="form-kemitraan">
              <h2 style={{ fontSize: "1.75rem", margin: "0 0 8px" }}>Ajukan Kemitraan</h2>
              <p style={{ fontSize: "0.95rem", color: "#555c69", margin: "0 0 18px" }}>
                Isi data usaha atau WO kamu dan pilih jalur Mitra Referral atau Vendor Self-Serve.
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
                <div className={styles.partnerPathCta}>
                  <a
                    href={waHref}
                    target={whatsapp ? "_blank" : undefined}
                    rel={whatsapp ? "noopener noreferrer" : undefined}
                    className={styles.btnPrimary}
                  >
                    {whatsapp ? "Daftar Mitra Referral via WhatsApp" : "Isi Form Kemitraan"}
                  </a>
                </div>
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
                        {planDetail[plan.name.trim().toLowerCase()] && (
                          <small>{planDetail[plan.name.trim().toLowerCase()]}</small>
                        )}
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
                {!publicSignupEnabled() && (
                  <div className={styles.partnerPathCta}>
                    <a href="#form-kemitraan" className={styles.btnSecondary}>
                      Tanya Vendor Self-Serve
                    </a>
                  </div>
                )}
              </article>
            </div>

            <div className={styles.partnerCompareWrap}>
              <table className={styles.partnerCompareTable}>
                <thead>
                  <tr>
                    <th scope="col">Aspek</th>
                    <th scope="col">{partner.referralTitle}</th>
                    <th scope="col">{partner.selfServeTitle}</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Siapa membuat undangan", "Tim Nimantra dari data klien yang dikirim mitra", "Vendor sendiri dari dashboard"],
                    ["Yang dibayar", "Tanpa langganan; klien membayar harga retail paket", "Kredit undangan prabayar; tidak hangus bulanan, berlaku 12 bulan"],
                    ["Penghasilan vendor", `Komisi ${partner.commissionRate}% per pesanan berhasil`, "Menyimpan 100% harga jual ke klien; tanpa komisi tambahan"],
                    ["Harga ke klien", "Mengikuti harga paket/retail yang berlaku", "Ditentukan vendor sendiri"],
                    ["Merek di undangan", "Merek Nimantra", "Starter/Bronze: logo dan nama vendor, kredit Nimantra tetap tampil. Silver/Gold: white-label penuh"],
                    ["Masa aktif undangan klien", "Mengikuti paket yang dipilih klien", "12 bulan, galeri 50 foto"],
                    ["Cocok untuk", partner.referralFit, partner.selfServeFit],
                    ["Cara mulai", "Isi form kemitraan dan sepakati skema sebelum menjual", publicSignupEnabled() ? "Pilih plan kredit, lalu buat undangan dari dashboard" : "Isi form kemitraan dan sebutkan minat Vendor Self-Serve"],
                  ].map(([aspect, referral, selfServe]) => (
                    <tr key={aspect}>
                      <th scope="row">{aspect}</th>
                      <td data-path={partner.referralTitle}>{referral}</td>
                      <td data-path={partner.selfServeTitle}>{selfServe}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
          subtitle="Pelajari beda Mitra Referral dan Vendor Self-Serve: siapa yang membuatkan, komisi vs kredit, harga jual, dan merek undangan."
          contactTitle="Tertarik menjadi mitra?"
          contactSubtitle="Tim kami siap menjelaskan skema kemitraan dan membantu proses pendaftaranmu."
          faqs={partner.faqs}
          tabLabels={["Semua", "Komisi & Alur", "Ketentuan"]}
        />

        <LandingCta
          content={content}
          title="Siap menawarkan Nimantra ke klienmu?"
          subtitle="Ceritakan volume klien dan cara kerja yang kamu inginkan. Kami bantu tentukan jalur Mitra Referral atau Vendor Self-Serve yang paling cocok."
          message="Halo Nimantra, saya vendor/reseller dan ingin mendaftar kemitraan undangan digital."
        />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
