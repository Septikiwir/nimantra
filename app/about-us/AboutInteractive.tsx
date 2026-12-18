"use client";

import Link from "next/link";
import { useState } from "react";
import CmsBody from "../CmsBody";
import styles from "../page.module.css";

/*
 * Explorer About Us mengikuti pola VendorPartnerExplorer di /vendor:
 * tab langkah di kiri, panel folder di kanan (menempel di bawah tab
 * aktif pada mobile). Navigasi hanya lewat tab langkah.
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

  if (sections.length === 0) return null;

  const safeIdx = Math.min(activeIdx, sections.length - 1);
  const activeSection = sections[safeIdx];

  const panelFooter =
    safeIdx === sections.length - 1 ? (
      <div className={styles.vendorPanelFooter}>
        <Link href="/katalog" className={styles.vendorNavBtnPrimary}>
          Lihat Katalog →
        </Link>
      </div>
    ) : null;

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

      </div>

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
                      {panelFooter}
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
          <div className={styles.folderScreen}>
            <h3 className={styles.vendorPanelTitle}>{activeSection.title}</h3>
            <CmsBody body={activeSection.body} />
            {panelFooter}
          </div>
        </div>
      </div>
    </div>
  );
}
