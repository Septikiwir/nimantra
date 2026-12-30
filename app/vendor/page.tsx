import type { Metadata } from "next";
import Link from "next/link";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
  UlemikaPartnerForm,
} from "../LandingChrome";
import {
  VendorCommissionSimulator,
  VendorPartnerExplorer,
} from "./VendorInteractiveHub";
import { publicSignupEnabled } from "@/lib/onboarding";
import { TrackedExternalAnchor } from "../TrackedAction";
import styles from "../page.module.css";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildPageJsonLd,
  buildPageMetadata,
  serializeJsonLd,
} from "@/lib/seo-schema";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "vendor");
}

const BEST_CHOICE_STARBURST = Array.from({ length: 40 }, (_, i) => {
  const angle = (i * Math.PI) / 20 - Math.PI / 2;
  const radius = i % 2 === 0 ? 47 : 39.5;
  const x = (50 + radius * Math.cos(angle)).toFixed(2);
  const y = (50 + radius * Math.sin(angle)).toFixed(2);
  return `${i === 0 ? "M" : "L"}${x} ${y}`;
}).join(" ") + " Z";

const VENDOR_PRICE_SHARED = [
  "Berlaku 12 bulan",
  "Tidak hangus bulanan",
  "100% harga jual milikmu",
  "Aktif klien 12 bulan",
  "Galeri 50 foto",
  "Tanpa komisi tambahan",
];

const VENDOR_PLAN_SPECS: Record<string, { summary: string; features: string[]; highlighted?: boolean }> = {
  starter: {
    summary: "Mulai terima klien mandiri dengan paket hemat 5 kredit undangan.",
    features: [
      "Tema Tanpa Foto + Favorit",
      "Logo vendor + kredit Ulemika",
      "2 seat tim · storage 2 GB",
      "Undangan klien aktif 12 bulan",
      "Galeri 50 foto per undangan",
    ],
  },
  bronze: {
    summary: "Pas untuk studio atau WO aktif yang rutin menangani belasan klien.",
    features: [
      "Tema Tanpa Foto + Favorit",
      "Logo vendor + kredit Ulemika",
      "5 seat tim · storage 5 GB",
      "Undangan klien aktif 12 bulan",
      "Galeri 50 foto per undangan",
    ],
  },
  silver: {
    summary: "Pilihan favorit vendor: semua 27 tema terbuka plus white-label penuh.",
    highlighted: true,
    features: [
      "Semua 27 tema termasuk Premium",
      "White-label penuh",
      "10 seat tim · storage 10 GB",
      "Undangan klien aktif 12 bulan",
      "Galeri 50 foto per undangan",
    ],
  },
  gold: {
    summary: "Skala agensi besar dengan kuota kredit maksimal dan 20 seat tim.",
    features: [
      "Semua 27 tema termasuk Premium",
      "White-label penuh",
      "20 seat tim · storage 20 GB",
      "Undangan klien aktif 12 bulan",
      "Galeri 50 foto per undangan",
    ],
  },
};

export default async function VendorPage() {
  const content = await loadLandingContent();
  const partner = content.partner;
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const jsonLd = buildPageJsonLd(content, "vendor", {
    faqs: partner.faqs,
    breadcrumb: [
      { name: "Beranda", path: "/" },
      { name: "Vendor & Reseller", path: "/vendor" },
    ],
  });
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(
        "Halo Ulemika, saya vendor/reseller dan ingin mendaftar kemitraan undangan digital."
      )}`
    : "#form-kemitraan";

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
        <section className={styles.heroBlue}>
          <div className={`${styles.container} ${styles.heroBlueGrid}`}>
            <div>
              <p className={`${styles.eyebrow}`}>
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
                {whatsapp ? (
                  <TrackedExternalAnchor
                    href={waHref}
                    eventType="whatsapp_click"
                    targetKey="vendor-hero"
                    sourcePath="/vendor"
                    appendUtmToWaText
                    className={styles.btnSecondary}
                  >
                    Daftar via WhatsApp →
                  </TrackedExternalAnchor>
                ) : (
                  <a href={waHref} className={styles.btnSecondary}>
                    Isi Form Kemitraan →
                  </a>
                )}
                <a href="#harga" className={styles.btnOutline}>
                  Lihat Pricelist Vendor
                </a>
              </div>
            </div>

            <div className={styles.heroCreamCard} id="form-kemitraan">
              <h2 style={{ fontSize: "1.75rem", margin: "0 0 8px" }}>Ajukan Kemitraan</h2>
              <p style={{ fontSize: "0.95rem", color: "#555c69", margin: "0 0 18px" }}>
                Isi data usaha atau WO kamu dan pilih jalur Mitra Referral atau Vendor Self-Serve.
              </p>
              <UlemikaPartnerForm content={content} />
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="vendor-dua-jalur">
          <div className={styles.container}>
            <h2 id="vendor-dua-jalur" className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>{partner.pathsTitle}</h2>
            <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>{partner.pathsSubtitle}</p>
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
                  <li>Tim Ulemika yang membuatkan undangan</li>
                </ul>
                <div className={styles.partnerPathCta}>
                  {whatsapp ? (
                    <TrackedExternalAnchor
                      href={waHref}
                      eventType="whatsapp_click"
                      targetKey="vendor-referral"
                      sourcePath="/vendor"
                      appendUtmToWaText
                      className={styles.btnPrimary}
                    >
                      Daftar Mitra Referral via WhatsApp
                    </TrackedExternalAnchor>
                  ) : (
                    <a href={waHref} className={styles.btnPrimary}>
                      Isi Form Kemitraan
                    </a>
                  )}
                </div>
              </article>

              <article className={`${styles.partnerPathCard} ${styles.partnerPathCardFeatured}`}>
                <span className={`${styles.partnerPathBadge} ${styles.partnerPathBadgeFeatured}`}>{partner.selfServeFit}</span>
                <h3 className={styles.partnerPathTitle}>{partner.selfServeTitle}</h3>
                <p className={`${styles.partnerPathBig} ${styles.partnerPathBigFeatured}`}>
                  100%
                  <span>harga jual jadi milikmu</span>
                </p>
                <p className={styles.partnerPathDesc}>{partner.selfServeDescription}</p>
                <ul className={`${styles.partnerPathList} ${styles.partnerPathListFeatured}`}>
                  <li>4 paket kredit: Starter, Bronze, Silver, Gold</li>
                  <li>Kredit berlaku 12 bulan &amp; tidak hangus bulanan</li>
                  <li>Harga jual ke klien bebas kamu tentukan sendiri</li>
                </ul>
                <div className={styles.partnerPathCta}>
                  <a href="#harga" className={styles.btnSecondary}>
                    Lihat Pricelist 4 Paket →
                  </a>
                </div>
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
                    ["Siapa membuat undangan", "Tim Ulemika dari data klien yang dikirim mitra", "Vendor sendiri dari dashboard"],
                    ["Yang dibayar", "Tanpa langganan; klien membayar harga retail paket", "Kredit undangan prabayar; tidak hangus bulanan, berlaku 12 bulan"],
                    ["Penghasilan vendor", `Komisi ${partner.commissionRate}% per pesanan berhasil`, "Menyimpan 100% harga jual ke klien; tanpa komisi tambahan"],
                    ["Harga ke klien", "Mengikuti harga kategori tema yang berlaku", "Ditentukan vendor sendiri"],
                    ["Merek di undangan", "Merek Ulemika", "Starter/Bronze: logo dan nama vendor, kredit Ulemika tetap tampil. Silver/Gold: white-label penuh"],
                    ["Masa aktif undangan klien", "Mengikuti kategori yang dipilih klien", "12 bulan, galeri 50 foto"],
                    ["Cocok untuk", partner.referralFit, partner.selfServeFit],
                    ["Cara mulai", "Isi form kemitraan dan sepakati skema sebelum menjual", publicSignupEnabled() ? "Pilih plan kredit di pricelist, lalu buat undangan dari dashboard" : "Pilih plan kredit di bawah atau isi form kemitraan"],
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

        <section id="harga" className={`${styles.section} ${styles.sectionWhite}`} aria-labelledby="vendor-pricelist-heading">
          <div className={styles.container}>
            <div style={{ textAlign: "center" }}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Pricelist Vendor Self-Serve
              </p>
              <h2 id="vendor-pricelist-heading" className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Sekali bayar, kredit siap dipakai 12 bulan
              </h2>
              <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
                Beli kredit prabayar sesuai kebutuhan usahamu — buat undangan klien sendiri dari dashboard dan simpan 100% harga jualnya.
              </p>
            </div>

            <div className={styles.packageAll}>
              <ul className={styles.packageAllList}>
                {VENDOR_PRICE_SHARED.map((item) => (
                  <li key={item} className={styles.packageAllItem}>
                    <span className={styles.packageAllCheck} aria-hidden="true">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className={styles.vendorPriceGrid}>
              {partner.vendorPlans.map((plan) => {
                const code = plan.name.trim().toLowerCase();
                const spec = VENDOR_PLAN_SPECS[code];
                const isBest = Boolean(spec?.highlighted);
                const planWaHref = whatsapp
                  ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(
                      `Halo Ulemika, saya vendor tertarik paket Kredit ${plan.name} (${plan.price} · ${plan.quota}). Boleh minta info pendaftaran?`
                    )}`
                  : "#form-kemitraan";

                return (
                  <article
                    key={plan.name}
                    className={`${styles.packageCard} ${isBest ? styles.packageHot : ""}`}
                  >
                    {isBest && (
                      <>
                        <div className={styles.packageShineWrap} aria-hidden="true">
                          <span className={styles.packageShineBeam} />
                        </div>
                        <div className={styles.bestChoiceSeal} aria-label="Best Choice">
                          <svg viewBox="0 0 100 100" className={styles.bestChoiceSvg} aria-hidden="true">
                            <defs>
                              <linearGradient id="vendor-best-foil" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#fff7cf" />
                                <stop offset="35%" stopColor="#f7d165" />
                                <stop offset="70%" stopColor="#c98e1e" />
                                <stop offset="100%" stopColor="#ffefb0" />
                              </linearGradient>
                              <linearGradient id="vendor-best-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stopColor="rgba(255,255,255,0.75)" />
                                <stop offset="55%" stopColor="rgba(255,255,255,0.12)" />
                                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                              </linearGradient>
                              <linearGradient id="vendor-best-sweep" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                                <stop offset="45%" stopColor="rgba(255,255,255,0.75)" />
                                <stop offset="55%" stopColor="rgba(255,252,224,0.9)" />
                                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                              </linearGradient>
                              <clipPath id="vendor-best-clip">
                                <path d={BEST_CHOICE_STARBURST} />
                              </clipPath>
                            </defs>
                            <path
                              d={BEST_CHOICE_STARBURST}
                              fill="url(#vendor-best-foil)"
                              stroke="#fff7d6"
                              strokeWidth="1.5"
                              strokeLinejoin="round"
                            />
                            <circle cx="50" cy="50" r="35" fill="none" stroke="#6c4503" strokeWidth="1" strokeDasharray="2 2" opacity="0.55" />
                            <circle cx="50" cy="50" r="31.5" fill="none" stroke="#fff7d6" strokeWidth="0.9" opacity="0.8" />
                            <path d="M50 25 L51.8 29.2 L56.3 29.6 L52.8 32.6 L53.9 37 L50 34.6 L46.1 37 L47.2 32.6 L43.7 29.6 L48.2 29.2 Z" fill="#543300" />
                            <text x="50" y="50" textAnchor="middle" fontSize="10.5" fontWeight="800" letterSpacing="0.8" fill="#4b2d00" fontFamily="Arial, sans-serif">
                              BEST
                            </text>
                            <text x="50" y="63" textAnchor="middle" fontSize="9.5" fontWeight="800" letterSpacing="0.7" fill="#4b2d00" fontFamily="Arial, sans-serif">
                              CHOICE
                            </text>
                            <path d="M21 38 A31 31 0 0 1 79 38 Q50 50 21 38 Z" fill="url(#vendor-best-gloss)" />
                            <g clipPath="url(#vendor-best-clip)">
                              <rect
                                x="-50"
                                y="-20"
                                width="34"
                                height="140"
                                fill="url(#vendor-best-sweep)"
                                className={styles.bestChoiceShineBeam}
                              />
                            </g>
                          </svg>
                        </div>
                      </>
                    )}
                    <h3 style={{ fontSize: "1.65rem", margin: 0, position: "relative", zIndex: 2 }}>{plan.name}</h3>
                    <p className={styles.packagePrice} style={{ position: "relative", zIndex: 2 }}>
                      {plan.price}
                      <span className={styles.packagePeriod}>sekali bayar</span>
                    </p>
                    {spec?.summary && (
                      <p className={styles.packageDesc} style={{ position: "relative", zIndex: 2 }}>
                        {spec.summary}
                      </p>
                    )}
                    {publicSignupEnabled() ? (
                      <Link
                        href={`/login?intent=${encodeURIComponent(code)}`}
                        className={isBest ? styles.btnSecondary : styles.btnPrimary}
                        style={{ position: "relative", zIndex: 2 }}
                      >
                        Pilih {plan.name} →
                      </Link>
                    ) : whatsapp ? (
                        <TrackedExternalAnchor
                          href={planWaHref}
                          eventType="whatsapp_click"
                          targetKey={`vendor-plan:${plan.name}`}
                          sourcePath="/vendor"
                          appendUtmToWaText
                          className={isBest ? styles.btnSecondary : styles.btnPrimary}
                          style={{ position: "relative", zIndex: 2 }}
                        >
                          {`Pilih ${plan.name} →`}
                        </TrackedExternalAnchor>
                      ) : (
                        <a
                          href={planWaHref}
                          className={isBest ? styles.btnSecondary : styles.btnPrimary}
                          style={{ position: "relative", zIndex: 2 }}
                        >
                          {`Tanya ${plan.name} →`}
                        </a>
                    )}
                    <ul className={styles.packageList} style={{ position: "relative", zIndex: 2 }}>
                      <li>{plan.quota}</li>
                      {(spec?.features ?? []).map((feat) => (
                        <li key={feat}>{feat}</li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.container}>
            <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>{partner.highlightsTitle}</h2>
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
              catalogPrices={content.catalogPrices}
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
          includeSchema={false}
          id="faq-kemitraan"
          surface="white"
          eyebrow="FAQ Kemitraan"
          title="Pertanyaan seputar program mitra"
          subtitle="Pelajari beda Mitra Referral dan Vendor Self-Serve: siapa yang membuatkan, komisi vs kredit, harga jual, dan merek undangan."
          contactTitle="Tertarik menjadi mitra?"
          contactSubtitle="Tim kami siap menjelaskan skema kemitraan dan membantu proses pendaftaranmu."
          whatsapp={whatsapp}
          whatsappMessage="Halo Ulemika, saya vendor/reseller dan ingin bertanya tentang kemitraan undangan digital."
          faqs={partner.faqs}
          showTabs={false}
        />

        <LandingCta
          content={content}
          title="Siap menawarkan Ulemika ke klienmu?"
          subtitle="Ceritakan volume klien dan cara kerja yang kamu inginkan. Kami bantu tentukan jalur Mitra Referral atau Vendor Self-Serve yang paling cocok."
          message="Halo Ulemika, saya vendor/reseller dan ingin mendaftar kemitraan undangan digital."
        />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
