"use client";

/**
 * Grid katalog bersama landing + halaman /katalog.
 *
 * Menampilkan 4 chip kategori sejajar satu baris selebar section +
 * 1 switch mode foto ("Dengan Foto" / "Tanpa Foto") di tengah section.
 * Default awal: kategori "Minimalis" dalam mode "Dengan Foto".
 * Semua 20 template kategori Minimalis/Adat/Mewah mendukung kedua mode (pratinjau & demo
 * Tanpa Foto memakai monogram otomatis), sedangkan 7 tema Sinematik Video khusus Pakai Foto
 * dan otomatis tersembunyi saat mode Tanpa Foto aktif.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import type { LandingTemplate } from "@/lib/landing-content";
import type { DemoMediaMap } from "@/lib/demo-media";
import {
  CATALOG_CATEGORIES,
  CATALOG_CATEGORY_PRICE,
  formatRupiah,
  getTemplateMeta,
  isCatalogCategory,
  parseCatalogCategoryQuery,
  resolveTemplateCategory,
  templateCatalogPrice,
  templateSupportsNoPhoto,
  templateSupportsPhoto,
  type CatalogCategoryPrices,
} from "@/lib/templates";
import LazyCatalogPreview from "./LazyCatalogPreview";
import { openWhatsappPanel } from "@/lib/wa-panel";
import { trackWebsiteInquiry } from "@/lib/website-inquiry";
import { motionSafeScrollBehavior } from "@/lib/use-dialog";
import styles from "./page.module.css";

const DEFAULT_CATEGORY = CATALOG_CATEGORIES[0];

export type CatalogPhotoMode = "with-photo" | "no-photo";

const CATEGORY_ICONS: Record<string, string> = {
  Minimalis: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  Adat: "M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6",
  Mewah: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z",
  "Sinematik Video": "M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z",
};
const FALLBACK_ICON = "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z";

function ChipIcon({ path }: { path: string }) {
  return (
    <svg viewBox="-1 -1 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

const PHOTO_MODE_OPTIONS: { mode: CatalogPhotoMode; label: string }[] = [
  { mode: "with-photo", label: "Dengan Foto" },
  { mode: "no-photo", label: "Tanpa Foto" },
];

export default function CatalogGrid({
  templates,
  whatsapp,
  catalogPrices,
  demoMedia,
  limit,
  initialCategory,
  initialPhotoMode = "with-photo",
  showViewAll = false,
  hideFilters = false,
}: {
  templates: LandingTemplate[];
  whatsapp: string;
  catalogPrices?: CatalogCategoryPrices;
  /** Override media demo CMS per tema; kartu memakai sampul yang sama dengan demo. */
  demoMedia?: DemoMediaMap;
  limit?: number;
  initialCategory?: string;
  initialPhotoMode?: CatalogPhotoMode;
  showViewAll?: boolean;
  hideFilters?: boolean;
}) {
  const parsedInitial = useMemo(
    () => parseCatalogCategoryQuery(initialCategory),
    [initialCategory],
  );
  const startPhotoMode: CatalogPhotoMode =
    initialPhotoMode === "no-photo" || parsedInitial.photoMode === "no-photo"
      ? "no-photo"
      : "with-photo";

  const [photoMode, setPhotoMode] = useState<CatalogPhotoMode>(startPhotoMode);
  const [active, setActive] = useState<string>(() => {
    const startCat = parsedInitial.category ?? DEFAULT_CATEGORY;
    if (startPhotoMode === "no-photo" && startCat === "Sinematik Video") {
      return DEFAULT_CATEGORY;
    }
    return startCat;
  });

  const matchesPhotoMode = (tpl: LandingTemplate, mode: CatalogPhotoMode): boolean => {
    const meta = getTemplateMeta(tpl.version);
    if (!meta) return false;
    return mode === "no-photo" ? templateSupportsNoPhoto(meta) : templateSupportsPhoto(meta);
  };

  const photoFiltered = useMemo(
    () => templates.filter((tpl) => matchesPhotoMode(tpl, photoMode)),
    [templates, photoMode],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of CATALOG_CATEGORIES) counts.set(cat, 0);
    for (const tpl of photoFiltered) {
      const cat = resolveTemplateCategory(tpl);
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return counts;
  }, [photoFiltered]);

  const filtered = photoFiltered.filter((tpl) => {
    return resolveTemplateCategory(tpl) === active;
  });
  const shown = limit ? filtered.slice(0, limit) : filtered;
  const isNoPhoto = photoMode === "no-photo";
  const adaptiveCols =
    shown.length === 2 ? "2" : shown.length === 3 ? "3" : undefined;

  const contactHref = (templateVersion: string) =>
    `/contact-us?template=${encodeURIComponent(templateVersion)}`;

  const viewAllParams = new URLSearchParams();
  viewAllParams.set("kategori", active);
  if (isNoPhoto) viewAllParams.set("foto", "0");
  const viewAllHref = `/katalog?${viewAllParams.toString()}`;

  const handlePhotoModeChange = (nextMode: CatalogPhotoMode) => {
    setPhotoMode(nextMode);
    const nextCounts = new Map<string, number>();
    for (const cat of CATALOG_CATEGORIES) nextCounts.set(cat, 0);
    for (const tpl of templates) {
      if (!matchesPhotoMode(tpl, nextMode)) continue;
      const cat = resolveTemplateCategory(tpl);
      nextCounts.set(cat, (nextCounts.get(cat) ?? 0) + 1);
    }
    if ((nextCounts.get(active) ?? 0) === 0) {
      const firstAvailable =
        CATALOG_CATEGORIES.find((cat) => (nextCounts.get(cat) ?? 0) > 0) ??
        DEFAULT_CATEGORY;
      setActive(firstAvailable);
    }
  };

  return (
    <>
      {!hideFilters && (
        <div className={styles.catalogToolbar}>
          <div className={styles.catalogFilters} role="group" aria-label="Filter 4 kategori tema">
            {CATALOG_CATEGORIES.map((cat) => {
              const count = categoryCounts.get(cat) ?? 0;
              const isSelected = active === cat;
              const disabled = count === 0;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={disabled}
                  aria-pressed={isSelected}
                  onClick={(e) => {
                    setActive(cat);
                    e.currentTarget.scrollIntoView({
                      behavior: motionSafeScrollBehavior(),
                      inline: "nearest",
                      block: "nearest",
                    });
                  }}
                  className={`${styles.catalogChip} ${isSelected ? styles.catalogChipActive : ""}`}
                  title={disabled ? `${cat} khusus mode Dengan Foto` : `${cat} (${count} tema)`}
                >
                  <ChipIcon path={CATEGORY_ICONS[cat] ?? FALLBACK_ICON} />
                  <span>{cat}</span>
                  <span className={styles.catalogChipCount}>{count}</span>
                </button>
              );
            })}
          </div>

          <div className={styles.catalogModeSwitch} role="group" aria-label="Filter mode foto undangan">
            {PHOTO_MODE_OPTIONS.map(({ mode, label }) => {
              const selected = photoMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handlePhotoModeChange(mode)}
                  className={`${styles.catalogModeBtn} ${selected ? styles.catalogModeBtnActive : ""}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        Menampilkan {shown.length} dari {filtered.length} undangan kategori {active} ({PHOTO_MODE_OPTIONS.find((o) => o.mode === photoMode)?.label}).
      </p>
      <div className={styles.templateGrid} data-cols={adaptiveCols}>
        {shown.map((tpl, i) => {
          const meta = getTemplateMeta(tpl.version);
          const category = resolveTemplateCategory(tpl);
          const price =
            catalogPrices && isCatalogCategory(category)
              ? catalogPrices[category]
              : isCatalogCategory(category)
                ? CATALOG_CATEGORY_PRICE[category]
                : templateCatalogPrice(tpl.version);
          const hasDiscount = price.discountPercent > 0 && price.compareAt > price.price;
          const badge = tpl.badge && tpl.badge.trim().toLowerCase() !== "contoh" ? tpl.badge : "";
          const canNoPhoto = meta ? templateSupportsNoPhoto(meta) : false;
          const previewNoPhoto = isNoPhoto && canNoPhoto;
          const demoHref =
            tpl.demoUrl && previewNoPhoto
              ? `${tpl.demoUrl}${tpl.demoUrl.includes("?") ? "&" : "?"}foto=0`
              : tpl.demoUrl;

          return (
            <article key={`${tpl.version}-${i}`} className={styles.templateCard}>
              <div className={styles.templateArt}>
                <LazyCatalogPreview
                  key={`${tpl.version}-${previewNoPhoto ? "nofoto" : "foto"}`}
                  version={tpl.version}
                  noPhoto={previewNoPhoto}
                  demoMedia={demoMedia?.[tpl.version]}
                />
                {hasDiscount && (
                  <span className={styles.templateDisc} aria-label={`Diskon ${price.discountPercent} persen`}>
                    DISC. {price.discountPercent}%
                  </span>
                )}
                {whatsapp ? (
                  <button
                    type="button"
                    onClick={() => {
                      trackWebsiteInquiry({
                        eventType: "whatsapp_click",
                        targetKey: `card:${tpl.version}`,
                      });
                      openWhatsappPanel(
                        `Halo Ulemika, saya tertarik dengan tema ${tpl.name}${previewNoPhoto ? " (Tanpa Foto)" : ""}. Boleh minta info lebih lanjut?`,
                      );
                    }}
                    aria-label={`Chat WhatsApp tentang tema ${tpl.name}`}
                    title="Chat WhatsApp"
                    className={`${styles.templateFab} ${styles.templateFabLeft}`}
                  >
                    <ChipIcon path="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </button>
                ) : (
                  <a
                    href={contactHref(tpl.version)}
                    onClick={() =>
                      trackWebsiteInquiry({
                        eventType: "whatsapp_click",
                        targetKey: `card:${tpl.version}`,
                      })
                    }
                    aria-label={`Konsultasi tema ${tpl.name}`}
                    title="Konsultasi tema ini"
                    className={`${styles.templateFab} ${styles.templateFabLeft}`}
                  >
                    <ChipIcon path="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </a>
                )}
                {demoHref && (
                  <a
                    href={demoHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackWebsiteInquiry({
                        eventType: "demo_click",
                        targetKey: tpl.version,
                      })
                    }
                    aria-label={`Lihat demo tema ${tpl.name}`}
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
                      {hasDiscount && <s>{formatRupiah(price.compareAt)}</s>}
                      <strong>{formatRupiah(price.price)}</strong>
                    </p>
                  </div>
                  <div className={styles.templatePills}>
                    <span className={styles.templatePill}>{category}</span>
                    {badge && <span className={`${styles.templatePill} ${styles.templatePillNew}`}>{badge}</span>}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {shown.length === 0 && (
        <div className={styles.catalogEmpty}>
          <p style={{ margin: 0 }}>Belum ada undangan pada kombinasi filter ini.</p>
          <button
            type="button"
            className={styles.catalogChip}
            onClick={() => {
              setActive(DEFAULT_CATEGORY);
              setPhotoMode("with-photo");
            }}
          >
            Kembali ke {DEFAULT_CATEGORY}
          </button>
        </div>
      )}

      {showViewAll && (
        <div className={styles.catalogViewAll}>
          <Link href={viewAllHref} className={styles.btnOutline}>
            Lihat semua {templates.length} undangan
            <ChipIcon path="M7 17L17 7M8 7h9v9" />
          </Link>
        </div>
      )}
    </>
  );
}
