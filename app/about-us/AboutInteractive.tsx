"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CmsBody from "../CmsBody";
import styles from "../page.module.css";
import { parseCmsBlocks } from "@/lib/blog-seo";

/*
 * About Us interaktif: isi tetap sepenuhnya dari CMS (story, values,
 * sections). Interaksi hanya membantu membaca — menyorot nilai, membagi
 * cerita jadi babak, melangkah satu per satu cara kerja, dan memilih
 * peran vendor. Tanpa JS semua teks tampil utuh; penyembunyian panel
 * non-aktif hanya berlaku setelah komponen terpasang (data-enhanced).
 */

type AboutValue = { title: string; description: string };
type AboutSection = { title: string; body: string };
type AboutData = {
  story: string;
  values: AboutValue[];
  sections: AboutSection[];
};

/* Ikon garis mini untuk tiap langkah cara kerja. */
const STEP_ICONS = [
  // 1 · memilih template dari katalog
  <svg key="katalog" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="6" y="8" width="15" height="32" rx="3" />
    <rect x="27" y="8" width="15" height="32" rx="3" />
    <path d="M11 16h5M11 21h5M32 16h5M32 21h5" />
    <circle cx="13.5" cy="32" r="2.5" />
    <path d="M30 33l3 3 5-6" />
  </svg>,
  // 2 · mengirim data lewat WhatsApp
  <svg key="chat" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 10h32a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H20l-9 7v-7H8a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2Z" />
    <path d="M14 19h20M14 26h12" />
  </svg>,
  // 3 · pratinjau untuk diperiksa
  <svg key="pratinjau" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="15" y="5" width="18" height="38" rx="4" />
    <path d="M15 13h18M15 35h18" />
    <path d="M20 24l3 3 6-7" />
  </svg>,
  // 4 · tautan final dibagikan
  <svg key="tautan" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 28a8 8 0 0 0 11.3 0l6-6a8 8 0 1 0-11.3-11.3l-3 3" />
    <path d="M28 20a8 8 0 0 0-11.3 0l-6 6a8 8 0 1 0 11.3 11.3l3-3" />
  </svg>,
];

const STEP_LABELS = ["Pilih desain", "Kirim data", "Periksa pratinjau", "Bagikan tautan"];

const VENDOR_ROLES = [
  {
    label: "Wedding organizer",
    benefit:
      "Tawarkan undangan digital sebagai bagian dari paketmu, tanpa menambah pekerjaan tim — pengerjaannya kami yang urus.",
  },
  {
    label: "Fotografer",
    benefit:
      "Foto prewedding hasil karyamu tampil di undangan yang sama indahnya, dan klien punya satu tautan untuk membagikannya.",
  },
  {
    label: "MUA",
    benefit:
      "Tambahkan layanan undangan digital ke penawaranmu untuk klien yang sama, tanpa harus belajar desain atau editor apa pun.",
  },
  {
    label: "Dekorasi",
    benefit:
      "Tema undangan bisa diselaraskan dengan dekorasi acara, sehingga kesan pertama tamu menyatu dengan hari-H.",
  },
  {
    label: "Reseller undangan",
    benefit:
      "Jual dari katalog yang demonya bisa dibuka langsung oleh calon pembeli, sementara produksi dan revisi kami yang tangani.",
  },
];

function firstClause(text: string): string {
  const clean = text.trim();
  const cut = clean.search(/[.,;]/);
  const head = cut > 12 ? clean.slice(0, cut) : clean;
  return head.length > 64 ? `${head.slice(0, 61)}…` : head;
}

export default function AboutInteractive({ about }: { about: AboutData }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [activeValue, setActiveValue] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [activeRole, setActiveRole] = useState(0);
  const [activeChapter, setActiveChapter] = useState("cerita");

  const storyBlocks = parseCmsBlocks(about.story);
  const storyParagraphs = storyBlocks.filter((b) => b.type === "p");
  const storyIsPlain = storyParagraphs.length === storyBlocks.length && storyParagraphs.length > 0;

  const stepsSection = about.sections[0];
  const vendorSection = about.sections[1];
  const extraSections = about.sections.slice(2);

  const stepBlocks = stepsSection ? parseCmsBlocks(stepsSection.body) : [];
  const stepList = stepBlocks.find((b) => b.type === "ol");
  const steps = stepList && stepList.type === "ol" ? stepList.items : [];
  const stepNotes = stepBlocks.filter((b) => b.type === "p");

  const chapters = [
    { id: "cerita", num: "01", label: "Cerita Kami" },
    ...(stepsSection ? [{ id: "cara-kerja", num: "02", label: stepsSection.title }] : []),
    ...(vendorSection ? [{ id: "vendor", num: "03", label: vendorSection.title }] : []),
  ];

  /* Reveal saat scroll + penanda bab aktif; keduanya hanya peningkatan,
     konten tidak pernah disembunyikan sebelum JS berjalan. */
  useEffect(() => {
    setEnhanced(true);
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;

    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add(styles.aboutVisible);
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    root.querySelectorAll(`.${styles.aboutReveal}`).forEach((el) => revealObserver.observe(el));

    const chapterObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveChapter(entry.target.id.replace("about-", ""));
        }
      },
      { rootMargin: "-30% 0px -55% 0px" },
    );
    root.querySelectorAll("[data-about-chapter]").forEach((el) => chapterObserver.observe(el));

    return () => {
      revealObserver.disconnect();
      chapterObserver.disconnect();
    };
  }, []);

  return (
    <div ref={rootRef} data-enhanced={enhanced ? "true" : undefined}>
      {/* ── Nilai: ketuk untuk menyorot, semua teks tetap terbaca ── */}
      <div className={styles.aboutHead}>
        <h2 className={styles.aboutHeadTitle}>Yang kami pegang</h2>
        <p className={styles.aboutHeadHint}>
          Empat janji sederhana di balik setiap undangan. Ketuk satu nilai untuk menyorotnya.
        </p>
      </div>
      <div className={styles.aboutValues} role="group" aria-label="Nilai Nimantra">
        {about.values.map((value, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={activeValue === i}
            onClick={() => setActiveValue(i)}
            onFocus={() => setActiveValue(i)}
            className={`${styles.aboutValue} ${styles.aboutReveal} ${
              activeValue === i ? styles.aboutValueActive : ""
            }`}
            style={{ transitionDelay: `${i * 70}ms` }}
          >
            <span className={styles.aboutValueNum}>{String(i + 1).padStart(2, "0")}</span>
            <span className={styles.aboutValueTitle}>{value.title}</span>
            <span className={styles.aboutValueDesc}>{value.description}</span>
          </button>
        ))}
      </div>

      {/* ── Peta bab ── */}
      <nav className={styles.aboutChapters} aria-label="Bab halaman Tentang">
        {chapters.map((chapter) => (
          <a
            key={chapter.id}
            href={`#about-${chapter.id}`}
            aria-current={activeChapter === chapter.id ? "true" : undefined}
            className={`${styles.aboutChapterLink} ${
              activeChapter === chapter.id ? styles.aboutChapterActive : ""
            }`}
          >
            <span className={styles.aboutChapterNum}>{chapter.num}</span>
            {chapter.label}
          </a>
        ))}
      </nav>

      {/* ── 01 · Cerita Kami, per babak ── */}
      <article id="about-cerita" data-about-chapter className={`${styles.aboutPanel} ${styles.aboutReveal}`}>
        <header className={styles.aboutPanelHead}>
          <span className={styles.stepCircle}>01</span>
          <div>
            <h2 className={styles.aboutPanelTitle}>Cerita Kami</h2>
            <p className={styles.aboutPanelLead}>
              Kenapa Nimantra dibuatkan untukmu, bukan sekadar disediakan lalu ditinggalkan.
            </p>
          </div>
        </header>
        {storyIsPlain ? (
          <div className={styles.aboutStory}>
            {storyParagraphs.map((block, i) =>
              block.type === "p" ? (
                <p
                  key={i}
                  className={`${styles.aboutBeat} ${i === 0 ? styles.aboutBeatLead : ""} ${
                    i === storyParagraphs.length - 1 ? styles.aboutBeatNote : ""
                  }`}
                >
                  <span className={styles.aboutBeatMark} aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>{block.text}</span>
                </p>
              ) : null,
            )}
          </div>
        ) : (
          <CmsBody body={about.story} />
        )}
      </article>

      {/* ── 02 · Cara kami bekerja, langkah demi langkah ── */}
      {stepsSection && (
        <article
          id="about-cara-kerja"
          data-about-chapter
          className={`${styles.aboutPanel} ${styles.aboutReveal}`}
        >
          <header className={styles.aboutPanelHead}>
            <span className={styles.stepCircle}>02</span>
            <div>
              <h2 className={styles.aboutPanelTitle}>{stepsSection.title}</h2>
              <p className={styles.aboutPanelLead}>
                {steps.length > 0
                  ? `${steps.length} langkah, tanpa editor yang membingungkan. Ketuk tiap langkah untuk melihat apa yang terjadi.`
                  : "Prosesnya berjalan online dari awal sampai tautan siap dibagikan."}
              </p>
            </div>
          </header>

          {steps.length > 0 ? (
            <>
              <div
                className={styles.aboutProgress}
                role="progressbar"
                aria-label="Kemajuan langkah"
                aria-valuemin={1}
                aria-valuemax={steps.length}
                aria-valuenow={activeStep + 1}
              >
                <span style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }} />
              </div>
              <ol className={styles.aboutSteps}>
                {steps.map((step, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      aria-pressed={activeStep === i}
                      onClick={() => setActiveStep(i)}
                      className={`${styles.aboutStepBtn} ${
                        activeStep === i ? styles.aboutStepActive : ""
                      } ${i < activeStep ? styles.aboutStepDone : ""}`}
                    >
                      <span className={styles.aboutStepNum}>
                        {i < activeStep ? "✓" : String(i + 1).padStart(2, "0")}
                      </span>
                      <span className={styles.aboutStepLabel}>
                        {STEP_LABELS[i] ?? firstClause(step)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className={styles.aboutStepPanels}>
                {steps.map((step, i) => (
                  <section
                    key={i}
                    aria-label={`Langkah ${i + 1}`}
                    className={`${styles.aboutStepPanel} ${
                      activeStep === i ? styles.aboutStepPanelActive : ""
                    }`}
                  >
                    <span className={styles.aboutStepIcon} aria-hidden="true">
                      {STEP_ICONS[i % STEP_ICONS.length]}
                    </span>
                    <div>
                      <h3 className={styles.aboutStepPanelTitle}>
                        Langkah {i + 1} · {STEP_LABELS[i] ?? firstClause(step)}
                      </h3>
                      <p className={styles.aboutStepPanelText}>{step}</p>
                    </div>
                  </section>
                ))}
              </div>
              <div className={styles.aboutStepNav}>
                <button
                  type="button"
                  className={styles.aboutStepNavBtn}
                  onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                  disabled={activeStep === 0}
                >
                  ← Langkah sebelumnya
                </button>
                <span className={styles.aboutStepCount} aria-live="polite">
                  {activeStep + 1} dari {steps.length}
                </span>
                <button
                  type="button"
                  className={styles.aboutStepNavBtn}
                  onClick={() => setActiveStep((s) => Math.min(steps.length - 1, s + 1))}
                  disabled={activeStep === steps.length - 1}
                >
                  Langkah berikutnya →
                </button>
              </div>
              {stepNotes.map((block, i) =>
                block.type === "p" ? (
                  <p key={i} className={styles.aboutPanelNote}>
                    {block.text}
                  </p>
                ) : null,
              )}
            </>
          ) : (
            <CmsBody body={stepsSection.body} />
          )}
        </article>
      )}

      {/* ── 03 · Untuk vendor dan reseller, per peran ── */}
      {vendorSection && (
        <article
          id="about-vendor"
          data-about-chapter
          className={`${styles.aboutPanel} ${styles.aboutReveal}`}
        >
          <header className={styles.aboutPanelHead}>
            <span className={styles.stepCircle}>03</span>
            <div>
              <h2 className={styles.aboutPanelTitle}>{vendorSection.title}</h2>
              <p className={styles.aboutPanelLead}>
                Kamu yang bertemu klien, kami yang mengerjakan undangannya. Pilih peranmu:
              </p>
            </div>
          </header>
          <div className={styles.aboutRoles} role="group" aria-label="Peran vendor dan reseller">
            {VENDOR_ROLES.map((role, i) => (
              <button
                key={role.label}
                type="button"
                aria-pressed={activeRole === i}
                onClick={() => setActiveRole(i)}
                onFocus={() => setActiveRole(i)}
                className={`${styles.aboutRoleChip} ${
                  activeRole === i ? styles.aboutRoleActive : ""
                }`}
              >
                {role.label}
              </button>
            ))}
          </div>
          <div className={styles.aboutRolePanels}>
            {VENDOR_ROLES.map((role, i) => (
              <p
                key={role.label}
                className={`${styles.aboutRolePanel} ${
                  activeRole === i ? styles.aboutRolePanelActive : ""
                }`}
              >
                <strong>{role.label}.</strong> {role.benefit}
              </p>
            ))}
          </div>
          <CmsBody body={vendorSection.body} />
          <p className={styles.aboutVendorCta}>
            <Link href="/vendor" className={styles.btnPrimary}>
              Lihat Skema Kemitraan
            </Link>
          </p>
        </article>
      )}

      {/* ── Section tambahan dari CMS: akordeon native ── */}
      {extraSections.map((section, i) => (
        <details key={i} className={`${styles.aboutPanel} ${styles.aboutDetails} ${styles.aboutReveal}`}>
          <summary className={styles.aboutSummary}>
            <span className={styles.stepCircle}>{String(i + 4).padStart(2, "0")}</span>
            <span className={styles.aboutPanelTitle}>{section.title}</span>
            <span className={styles.aboutSummaryIcon} aria-hidden="true">
              +
            </span>
          </summary>
          <CmsBody body={section.body} />
        </details>
      ))}
    </div>
  );
}
