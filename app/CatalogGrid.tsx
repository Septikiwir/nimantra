"use client";

/**
 * Grid katalog bersama landing + halaman /katalog.
 *
 * Chip filter diturunkan dari tag yang benar-benar ada pada data
 * katalog (kategori template + tag "Tanpa Foto" untuk template
 * photoRequirement "none": Monogram Sakinah dan Ilustrasi Berdua),
 * bukan daftar karangan.
 * Di landing (limit=8) tampilan awal 8 template pertama; memilih
 * kategori memfilter dari seluruh katalog lalu hasilnya tetap
 * dibatasi 8, supaya kategori yang anggotanya berada di urutan
 * belakang (mis. Floral, Luxury) tetap bisa dipilih dari landing.
 * Tombol View All membawa kategori aktif ke /katalog.
 * Di halaman /katalog semua template ditampilkan dengan chip yang sama.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import type { LandingTemplate } from "@/lib/landing-content";
import {
  TEMPLATE_TIER_LABEL,
  TEMPLATE_TIER_MINIMUM_PLAN,
  TEMPLATE_TIER_PRICE,
  formatRupiah,
  getTemplateMeta,
  templateTags,
  templateTier,
} from "@/lib/templates";
import CatalogPreview from "./CatalogPreview";
import { openWhatsappPanel } from "@/lib/wa-panel";
import { motionSafeScrollBehavior } from "@/lib/use-dialog";
import styles from "./page.module.css";

const ALL = "Semua";

// Ikon garis kecil per kategori (pola chip filter berikon), fallback
// bintang untuk kategori baru dari CMS/metadata.
const CATEGORY_ICONS: Record<string, string> = {
  Semua: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  Klasik: "M12 3l9 5H3zM5 21h14M7 21v-9M12 21v-9M17 21v-9M3 12h18",
  Adat: "M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6",
  Modern: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z",
  Floral:
    "M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM12 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0z",
  Luxury: "M6 3h12l4 6-10 12L2 9zM2 9h20M12 21L8 9l4-6 4 6z",
  Nature: "M11 20A7 7 0 0 1 4 13c0-5 4-9 16-9 0 12-4 16-9 16zM4 21c4-6 8-10 12-12",
  Vintage: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  Pemberkatan: "M12 3v18M7 8h10M5 21h14",
  "Islami & Syar'i": "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  "Tanpa Foto": "M12 21s-7-4.6-9.5-9A5.5 5.5 0 0 1 12 6.5 5.5 5.5 0 0 1 21.5 12C19 16.4 12 21 12 21z",
};
const FALLBACK_ICON = "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z";

function ChipIcon({ path }: { path: string }) {
  return (
    <svg viewBox="-1 -1 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export default function CatalogGrid({
  templates,
  whatsapp,
  limit,
  initialCategory,
  showViewAll = false,
  hideFilters = false,
}: {
  templates: LandingTemplate[];
  whatsapp: string;
  limit?: number;
  initialCategory?: string;
  showViewAll?: boolean;
  hideFilters?: boolean;
}) {
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tpl of templates) {
      const meta = getTemplateMeta(tpl.version);
      if (!meta) continue;
      for (const tag of templateTags(meta)) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [templates]);

  const [active, setActive] = useState<string>(
    initialCategory && categories.some((c) => c.name === initialCategory) ? initialCategory : ALL,
  );

  const filtered =
    active === ALL
      ? templates
      : templates.filter((tpl) => {
          const meta = getTemplateMeta(tpl.version);
          return meta ? templateTags(meta).includes(active) : false;
        });
  const shown = limit ? filtered.slice(0, limit) : filtered;

  // Tombol chat kartu tema memunculkan panel chat WhatsApp dengan pesan
  // konteks template sudah terisi (kirimnya tetap langsung ke WhatsApp).
  // Tanpa nomor WhatsApp, konsultasi membawa konteks template pilihan ke
  // form order (Batch 3), bukan /contact-us polos.
  const contactHref = (templateVersion: string) =>
    `/contact-us?template=${encodeURIComponent(templateVersion)}`;

  const viewAllHref = active === ALL ? "/katalog" : `/katalog?kategori=${encodeURIComponent(active)}`;

  return (
    <>
      {!hideFilters && (
      <div className={styles.catalogFilters} role="group" aria-label="Filter kategori template">
        {[{ name: ALL, count: templates.length }, ...categories].map(({ name, count }) => (
          <button
            key={name}
            type="button"
            aria-pressed={active === name}
            onClick={(e) => {
              setActive(name);
              e.currentTarget.scrollIntoView({
                behavior: motionSafeScrollBehavior(),
                inline: "center",
                block: "nearest",
              });
            }}
            className={`${styles.catalogChip} ${active === name ? styles.catalogChipActive : ""}`}
          >
            <ChipIcon path={CATEGORY_ICONS[name] ?? FALLBACK_ICON} />
            {name}
            <span className={styles.catalogChipCount}>{count}</span>
          </button>
        ))}
      </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">Menampilkan {shown.length} dari {filtered.length} template kategori {active}.</p>
      <div className={styles.templateGrid}>
        {shown.map((tpl, i) => {
          const meta = getTemplateMeta(tpl.version);
          const tags = meta ? templateTags(meta) : [];
          const tier = templateTier(tpl.version);
          const price = TEMPLATE_TIER_PRICE[tier];
          const badge = tpl.badge && tpl.badge.trim().toLowerCase() !== "contoh" ? tpl.badge : "";
          return (
            <article key={`${tpl.version}-${i}`} className={styles.templateCard}>
              <div className={styles.templateArt}>
                <CatalogPreview version={tpl.version} />
                <span className={styles.templateDisc} aria-label={`Diskon ${price.discountPercent} persen`}>
                  DISC. {price.discountPercent}%
                </span>
                {whatsapp ? (
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsappPanel(
                        `Halo Ulemika, saya tertarik dengan template ${tpl.name}. Boleh minta info lebih lanjut?`,
                      )
                    }
                    aria-label={`Chat WhatsApp tentang template ${tpl.name}`}
                    title="Chat WhatsApp"
                    className={`${styles.templateFab} ${styles.templateFabLeft}`}
                  >
                    <ChipIcon path="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </button>
                ) : (
                  <a
                    href={contactHref(tpl.version)}
                    aria-label={`Konsultasi template ${tpl.name}`}
                    title="Konsultasi template ini"
                    className={`${styles.templateFab} ${styles.templateFabLeft}`}
                  >
                    <ChipIcon path="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </a>
                )}
                {tpl.demoUrl && (
                  <a
                    href={tpl.demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Lihat demo template ${tpl.name}`}
                    title="Lihat Demo"
                    className={`${styles.templateFab} ${styles.templateFabRight}`}
                  >
                    <span>Demo</span>
                    <ChipIcon path="M7 17L17 7M8 7h9v9" />
                  </a>
                )}
              </div>
              <div className={styles.templateBody}>
                <div className={styles.templateMeta}>
                  <div>
                    <h3>{tpl.name}</h3>
                    <p className={styles.templatePrice}>
                      <s>{formatRupiah(price.compareAt)}</s>
                      <strong>{formatRupiah(price.price)}</strong>
                    </p>
                  </div>
                  <div className={styles.templatePills}>
                    {tags.map((tag) => (
                      <span key={tag} className={styles.templatePill}>{tag}</span>
                    ))}
                    <span
                      className={styles.templatePill}
                      title={`Template ${TEMPLATE_TIER_LABEL[tier]} — ${TEMPLATE_TIER_MINIMUM_PLAN[tier]}`}
                    >
                      {TEMPLATE_TIER_LABEL[tier]}
                    </span>
                    {badge && <span className={`${styles.templatePill} ${styles.templatePillNew}`}>{badge}</span>}
                  </div>
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 12, opacity: 0.75 }}>
                  {tier === "standard"
                    ? "Termasuk trial & semua paket"
                    : `Mulai ${TEMPLATE_TIER_MINIMUM_PLAN[tier]}`}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {shown.length === 0 && (
        <p className={styles.catalogEmpty}>Belum ada template pada kategori ini.</p>
      )}

      {showViewAll && (
        <div className={styles.catalogViewAll}>
          <Link href={viewAllHref} className={styles.btnOutline}>
            View All — lihat semua {templates.length} template
            <ChipIcon path="M7 17L17 7M8 7h9v9" />
          </Link>
        </div>
      )}
    </>
  );
}
