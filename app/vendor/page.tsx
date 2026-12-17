import type { Metadata } from "next";
import Link from "next/link";
import styles from "../page.module.css";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingContent,
} from "@/lib/landing-content";

// Halaman khusus vendor/reseller: penjelasan detail kemitraan. Isi
// mengikuti CMS landing yang sama (content.partner), jadi teks, komisi,
// dan nomor WhatsApp tidak pernah berbeda dari landing. Angka komisi
// dan syarat final tidak dikarang di kode — default-nya placeholder
// jujur yang ditandai untuk diisi di CMS setelah ditetapkan.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Vendor & Reseller — Nimantra",
  description:
    "Kemitraan vendor dan reseller undangan pernikahan digital Nimantra: cara kerja sama, pembagian peran, komisi, syarat, dan cara mendaftar.",
};

const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");

async function loadLandingContent(): Promise<LandingContent> {
  try {
    const { data, error } = await supabase
      .from("landing_content")
      .select("content")
      .eq("id", "main")
      .maybeSingle();
    if (error || !data) return DEFAULT_LANDING_CONTENT;
    return normalizeLandingContent(data.content);
  } catch {
    return DEFAULT_LANDING_CONTENT;
  }
}

// Badan section dari CMS adalah teks polos: baris kosong memisah
// paragraf, baris diawali "- " menjadi daftar. Tanpa HTML mentah.
function PartnerBody({ body }: { body: string }) {
  const blocks: Array<{ type: "p"; text: string } | { type: "ul"; items: string[] }> = [];
  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("- ")) {
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(line.slice(2));
      else blocks.push({ type: "ul", items: [line.slice(2)] });
    } else {
      blocks.push({ type: "p", text: line });
    }
  }
  return (
    <div className={styles.partnerBody}>
      {blocks.map((block, i) =>
        block.type === "ul" ? (
          <ul key={i}>
            {block.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{block.text}</p>
        )
      )}
    </div>
  );
}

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
      <main>
        <section className={styles.section} style={{ paddingTop: 0 }}>
          <div className={styles.container}>
            <div className={styles.catalogPageHead}>
              <Link href="/" className={styles.catalogPageBack}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
                Kembali ke beranda
              </Link>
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
                    <PartnerBody body={section.body} />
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

            <div className={styles.ctaPanel} style={{ marginTop: 72 }}>
              <div className={styles.ctaCopy}>
                <h2>Siap menawarkan Nimantra ke klienmu?</h2>
                <p>
                  Ceritakan usahamu lewat WhatsApp. Kami balas dengan skema kemitraan yang
                  berlaku dan langkah berikutnya.
                </p>
                <a
                  href={waHref}
                  target={whatsapp ? "_blank" : undefined}
                  rel={whatsapp ? "noopener noreferrer" : undefined}
                  className={`${styles.btnCream} ${styles.ctaBtn}`}
                >
                  Chat WhatsApp <span aria-hidden="true">↗</span>
                </a>
              </div>
              <div className={styles.ctaArt} aria-hidden="true">
                <svg viewBox="0 0 360 380" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                  <rect x="105" y="18" width="150" height="310" rx="26" />
                  <line x1="158" y1="38" x2="202" y2="38" />
                  <path d="M132 300 V150 a48 48 0 0 1 96 0 V300" />
                  <circle cx="180" cy="128" r="17" />
                  <path d="M132 252 q24-22 48 0 q24 22 48 0" />
                  <path d="M132 278 q24-22 48 0 q24 22 48 0" />
                  <circle cx="166" cy="206" r="11" />
                  <circle cx="194" cy="206" r="11" />
                  <path d="M84 176 l3 8 8 3-8 3-3 8-3-8-8-3 8-3z M282 150 l2.4 6.4 6.4 2.4-6.4 2.4-2.4 6.4-2.4-6.4-6.4-2.4 6.4-2.4z" />
                </svg>
                <span className={`${styles.ctaChip} ${styles.ctaChipA}`}>✓ Katalog demo</span>
                <span className={`${styles.ctaChip} ${styles.ctaChipB}`}>Dibuatkan sampai jadi</span>
                <span className={`${styles.ctaChip} ${styles.ctaChipC}`}>24 template pilihan</span>
              </div>
            </div>

            <nav className={styles.partnerFootNav} aria-label="Tautan lain">
              <Link href="/">Beranda</Link>
              <Link href="/katalog">Katalog Template</Link>
              <Link href="/#harga">Harga</Link>
              <Link href="/#faq">FAQ</Link>
            </nav>
          </div>
        </section>
      </main>
    </div>
  );
}
