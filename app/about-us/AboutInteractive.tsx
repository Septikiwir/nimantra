"use client";

import Link from "next/link";
import { useState } from "react";
import CmsBody from "../CmsBody";
import styles from "../page.module.css";

/*
 * Explorer About Us mengikuti pola VendorPartnerExplorer di /vendor:
 * header dengan pemilih Mode Interaktif / Lihat Semua, tab langkah di
 * kiri, panel folder di kanan (menempel di bawah tab aktif pada
 * mobile), progress, titik penanda, dan navigasi sebelum/berikutnya.
 * Isi tetap sepenuhnya dari CMS: cerita menjadi bagian pertama,
 * disusul section About. Bahasa warna biru yang sama dengan
 * /vendor diatur lewat pembungkus .aboutExplorer di page.module.css.
 */

type AboutValue = { title: string; description: string };
type AboutSection = { title: string; body: string };
type AboutData = {
  story: string;
  values: AboutValue[];
  sections: AboutSection[];
};

function summarizeBody(body: string): string {
  const firstLine = body
    .split("\n")
    .map((line) => line.trim())
    .find((line) => Boolean(line) && !line.startsWith("-") && !line.startsWith("#"));
  if (!firstLine) return "Klik untuk melihat detail lengkap bagian ini.";
  return firstLine.length > 92 ? `${firstLine.slice(0, 89)}...` : firstLine;
}

export default function AboutInteractive({ about }: { about: AboutData }) {
  const sections: AboutSection[] = [
    ...(about.story.trim() ? [{ title: "Cerita Kami", body: about.story }] : []),
    ...about.sections,
  ];
  const [activeIdx, setActiveIdx] = useState(0);
  const [viewMode, setViewMode] = useState<"interactive" | "all">("interactive");

  if (sections.length === 0) return null;

  const safeIdx = Math.min(activeIdx, sections.length - 1);
  const activeSection = sections[safeIdx];
  const progressPct = Math.round(((safeIdx + 1) / sections.length) * 100);

  const panelFooter = (withDots: boolean) => (
    <div className={styles.vendorPanelFooter}>
      <button
        type="button"
        className={styles.vendorNavBtn}
        disabled={safeIdx === 0}
        onClick={() => setActiveIdx((idx) => Math.max(0, idx - 1))}
      >
        ← Sebelumnya
      </button>
      {withDots && (
        <div className={styles.vendorDotGroup} aria-hidden="true">
          {sections.map((s, idx) => (
            <span
              key={s.title}
              className={`${styles.vendorDot} ${
                idx === safeIdx ? styles.vendorDotActive : ""
              }`}
            />
          ))}
        </div>
      )}
      {safeIdx < sections.length - 1 ? (
        <button
          type="button"
          className={styles.vendorNavBtnPrimary}
          onClick={() =>
            setActiveIdx((idx) => Math.min(sections.length - 1, idx + 1))
          }
        >
          Bagian Berikutnya →
        </button>
      ) : (
        <Link href="/katalog" className={styles.vendorNavBtnPrimary}>
          Lihat Katalog →
        </Link>
      )}
    </div>
  );

  return (
    <div className={styles.aboutExplorer}>
      <div className={styles.vendorGuideHeader}>
        <div>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} /> Kenali Nimantra
          </p>
          <h2 className={styles.sectionTitle} style={{ marginBottom: 0 }}>
            Cerita dan cara kami bekerja, langkah demi langkah
          </h2>
        </div>

        <div
          className={styles.faqTabsTrack}
          role="group"
          aria-label="Mode tampilan tentang Nimantra"
          style={{ marginBottom: 0 }}
        >
          <button
            type="button"
            aria-pressed={viewMode === "interactive"}
            onClick={() => setViewMode("interactive")}
            className={`${styles.faqTab} ${
              viewMode === "interactive" ? styles.faqTabActive : ""
            }`}
          >
            Mode Interaktif
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "all"}
            onClick={() => setViewMode("all")}
            className={`${styles.faqTab} ${
              viewMode === "all" ? styles.faqTabActive : ""
            }`}
          >
            Lihat Semua ({sections.length})
          </button>
        </div>
      </div>

      {viewMode === "interactive" ? (
        <div className={styles.vendorGuideSplit}>
          <div className={styles.switcherTabs}>
            {sections.map((section, i) => {
              const active = i === safeIdx;
              return (
                <div
                  key={section.title}
                  className={`${styles.switcherTab} ${
                    active ? styles.switcherTabActive : ""
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={active}
                    onClick={() => setActiveIdx(i)}
                    className={styles.switcherTabTrigger}
                  >
                    <div className={styles.vendorStepHead}>
                      <span
                        className={`${styles.vendorStepBadge} ${
                          active ? styles.vendorStepBadgeActive : ""
                        }`}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <h3 className={styles.vendorStepTitle}>{section.title}</h3>
                    </div>
                    <p
                      className={
                        active ? styles.switcherTabDesc : styles.vendorStepHint
                      }
                    >
                      {summarizeBody(section.body)}
                    </p>
                  </button>

                  {active && (
                    <div
                      className={`${styles.switcherMobileFrame} ${styles.switcherMobileFramePowder}`}
                    >
                      <div className={styles.folderScreen}>
                        <CmsBody body={section.body} />
                        {panelFooter(false)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div
            className={`${styles.folderFrame} ${styles.folderFramePowder} ${styles.switcherDesktopFrame}`}
            style={{ alignItems: "stretch" }}
          >
            <span className={styles.folderTabEar}>
              Bagian {String(safeIdx + 1).padStart(2, "0")} dari{" "}
              {String(sections.length).padStart(2, "0")}
            </span>
            <div className={styles.folderScreen}>
              <div className={styles.vendorPanelTop}>
                <span className={styles.vendorPanelStepText}>
                  Bagian {safeIdx + 1} / {sections.length}
                </span>
                <div className={styles.vendorPanelTrack} aria-hidden="true">
                  <span
                    className={styles.vendorPanelProgress}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <h3 className={styles.vendorPanelTitle}>{activeSection.title}</h3>
              <CmsBody body={activeSection.body} />
              {panelFooter(true)}
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.timelineList}>
          {sections.map((section, i) => (
            <article key={i} className={styles.timelineCard}>
              <span className={styles.stepCircle}>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 style={{ fontSize: "1.6rem", margin: "0 0 10px" }}>
                  {section.title}
                </h3>
                <CmsBody body={section.body} />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
