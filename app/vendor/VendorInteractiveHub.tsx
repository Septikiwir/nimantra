"use client";

import { useMemo, useState } from "react";
import type {
  LandingPackage,
  LandingPartnerSection,
} from "@/lib/landing-content";
import CmsBody from "../CmsBody";
import styles from "../page.module.css";

function parseIdrPrice(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, "");
  const num = Number.parseInt(digits, 10);
  return Number.isFinite(num) ? num : 0;
}

function parsePercentRate(text: string): number {
  const match = text.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (!match) return 20;
  const parsed = Number.parseFloat(match[1].replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 100 ? parsed : 20;
}

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export function VendorCommissionSimulator({
  commissionText,
  packages,
}: {
  commissionText: string;
  packages: LandingPackage[];
}) {
  const safePackages = useMemo(
    () =>
      packages.length > 0
        ? packages
        : [
            {
              name: "Paket Favorit",
              price: "Rp 149.000",
              period: "12 bulan",
              description: "",
              features: [],
              highlighted: true,
            },
          ],
    [packages]
  );

  const highlightedIdx = Math.max(
    0,
    safePackages.findIndex((p) => p.highlighted)
  );
  const [selectedPkgIdx, setSelectedPkgIdx] = useState(highlightedIdx);
  const [clientCount, setClientCount] = useState(5);

  const commissionRate = useMemo(
    () => parsePercentRate(commissionText),
    [commissionText]
  );

  const currentPkg = safePackages[selectedPkgIdx] ?? safePackages[0];
  const pkgPrice = parseIdrPrice(currentPkg.price);
  const perOrderCommission = Math.round((pkgPrice * commissionRate) / 100);
  const monthlyCommission = perOrderCommission * clientCount;

  return (
    <div className={styles.vendorCommissionCard}>
      <div className={styles.vendorCommissionCopy}>
        <p className={styles.vendorCommissionEyebrow}>Komisi &amp; Skema Mitra</p>
        <h2 className={styles.vendorCommissionTitle}>
          Simulasi penghasilan dari setiap undangan klienmu
        </h2>
        <p className={styles.vendorCommissionDesc}>{commissionText}</p>
      </div>

      <div className={styles.vendorCalcBox}>
        <div className={styles.vendorCalcHead}>
          <span className={styles.vendorCalcLabel}>Simulasi Komisi ({commissionRate}%)</span>
          <span className={styles.vendorCalcPerOrder}>
            +{formatRupiah(perOrderCommission)} / pesanan
          </span>
        </div>

        <div className={styles.vendorPkgPills} role="group" aria-label="Pilih paket klien">
          {safePackages.map((pkg, idx) => (
            <button
              key={pkg.name}
              type="button"
              aria-pressed={idx === selectedPkgIdx}
              onClick={() => setSelectedPkgIdx(idx)}
              className={`${styles.vendorPkgPill} ${
                idx === selectedPkgIdx ? styles.vendorPkgPillActive : ""
              }`}
            >
              <span>{pkg.name}</span>
              <strong>{pkg.price}</strong>
            </button>
          ))}
        </div>

        <div className={styles.vendorSliderRow}>
          <div className={styles.vendorSliderMeta}>
            <label htmlFor="vendor-client-slider" className={styles.vendorSliderLabel}>
              Jumlah pesanan klien / bulan
            </label>
            <div className={styles.vendorStepper}>
              <button
                type="button"
                className={styles.vendorStepBtn}
                aria-label="Kurangi jumlah klien"
                onClick={() => setClientCount((c) => Math.max(1, c - 1))}
              >
                −
              </button>
              <span className={styles.vendorStepValue}>{clientCount} klien</span>
              <button
                type="button"
                className={styles.vendorStepBtn}
                aria-label="Tambah jumlah klien"
                onClick={() => setClientCount((c) => Math.min(30, c + 1))}
              >
                +
              </button>
            </div>
          </div>
          <input
            id="vendor-client-slider"
            type="range"
            min={1}
            max={30}
            value={clientCount}
            onChange={(e) => setClientCount(Number(e.target.value))}
            className={styles.vendorRangeInput}
          />
        </div>

        <div className={styles.vendorCalcResult}>
          <div>
            <span className={styles.vendorCalcResultLabel}>Estimasi komisi per bulan</span>
            <p className={styles.vendorCalcFormula}>
              {commissionRate}% × {currentPkg.price} × {clientCount} pesanan
            </p>
          </div>
          <strong className={styles.vendorCalcAmount}>
            {formatRupiah(monthlyCommission)}
          </strong>
        </div>
      </div>
    </div>
  );
}

function summarizeBody(body: string): string {
  const firstLine = body
    .split("\n")
    .map((line) => line.trim())
    .find((line) => Boolean(line) && !line.startsWith("-") && !line.startsWith("#"));
  if (!firstLine) return "Klik untuk melihat detail lengkap tahap ini.";
  return firstLine.length > 92 ? `${firstLine.slice(0, 89)}...` : firstLine;
}

export function VendorPartnerExplorer({
  sections,
  waHref,
  hasWhatsapp,
}: {
  sections: LandingPartnerSection[];
  waHref: string;
  hasWhatsapp: boolean;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [viewMode, setViewMode] = useState<"interactive" | "all">("interactive");

  if (sections.length === 0) return null;

  const safeIdx = Math.min(activeIdx, sections.length - 1);
  const activeSection = sections[safeIdx];
  const progressPct = Math.round(((safeIdx + 1) / sections.length) * 100);

  return (
    <div>
      <div className={styles.vendorGuideHeader}>
        <div>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} /> Panduan Kemitraan
          </p>
          <h2 className={styles.sectionTitle} style={{ marginBottom: 0 }}>
            Pahami skema kerja sama langkah demi langkah
          </h2>
        </div>

        <div
          className={styles.faqTabsTrack}
          role="group"
          aria-label="Mode tampilan panduan kemitraan"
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
                        <div className={styles.vendorPanelFooter}>
                          <button
                            type="button"
                            className={styles.vendorNavBtn}
                            disabled={safeIdx === 0}
                            onClick={() => setActiveIdx((idx) => Math.max(0, idx - 1))}
                          >
                            ← Sebelumnya
                          </button>
                          {safeIdx < sections.length - 1 ? (
                            <button
                              type="button"
                              className={styles.vendorNavBtnPrimary}
                              onClick={() =>
                                setActiveIdx((idx) =>
                                  Math.min(sections.length - 1, idx + 1)
                                )
                              }
                            >
                              Tahap Berikutnya →
                            </button>
                          ) : (
                            <a
                              href={waHref}
                              target={hasWhatsapp ? "_blank" : undefined}
                              rel={hasWhatsapp ? "noopener noreferrer" : undefined}
                              className={styles.vendorNavBtnPrimary}
                            >
                              Daftar Sekarang →
                            </a>
                          )}
                        </div>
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
              Tahap {String(safeIdx + 1).padStart(2, "0")} dari{" "}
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

              <div className={styles.vendorPanelFooter}>
                <button
                  type="button"
                  className={styles.vendorNavBtn}
                  disabled={safeIdx === 0}
                  onClick={() => setActiveIdx((idx) => Math.max(0, idx - 1))}
                >
                  ← Sebelumnya
                </button>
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
                {safeIdx < sections.length - 1 ? (
                  <button
                    type="button"
                    className={styles.vendorNavBtnPrimary}
                    onClick={() =>
                      setActiveIdx((idx) => Math.min(sections.length - 1, idx + 1))
                    }
                  >
                    Tahap Berikutnya →
                  </button>
                ) : (
                  <a
                    href={waHref}
                    target={hasWhatsapp ? "_blank" : undefined}
                    rel={hasWhatsapp ? "noopener noreferrer" : undefined}
                    className={styles.vendorNavBtnPrimary}
                  >
                    Daftar Sekarang →
                  </a>
                )}
              </div>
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
