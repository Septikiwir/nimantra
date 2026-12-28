/**
 * Orbit hero statis server-render (Lighthouse 75 → perbaikan orbit).
 *
 * Sebelumnya orbit adalah chunk client ssr:false yang merender 10
 * template penuh (CatalogPreview 390×694) di kartu 140px: JS template,
 * CSS template, font tema, dan plate cover ukuran penuh ikut terunduh,
 * lalu loop requestAnimationFrame membaca clientWidth/clientHeight
 * tiap frame (forced reflow) hanya untuk memutar kartu.
 *
 * Sekarang orbit adalah HTML server sejak awal — kartu tema langsung
 * tampil sesuai rancangan tanpa menunggu JS — dengan:
 * - thumbnail plate cover lewat optimizer next/image seukuran tampil
 *   (sizes 90px mobile / 140px desktop, quality 55): ±20 KB per kartu
 *   menggantikan plate 720–880px ±150–250 KB;
 * - animasi putaran CSS murni (@property --orbit-a + sin/cos), nol JS,
 *   nol forced reflow, berhenti saat hover/focus dan untuk
 *   prefers-reduced-motion (posisi statis dari --slot-a tetap benar);
 * - priority hanya untuk kartu depan-bawah yang paling terlihat,
 *   sisanya eager tanpa prioritas agar tidak berebut dengan LCP teks.
 */

import Image from "next/image";
import type { CSSProperties } from "react";
import type { LandingTemplate } from "@/lib/landing-content";
import styles from "./page.module.css";

const ORBIT_PRIORITY = [
  "sogan-keraton",
  "taman-kaca",
  "v1",
  "priangan-teduh",
  "songket-minang",
  "kamboja-bali",
  "editorial-gading",
  "monogram-sakinah",
  "angin-samudra",
  "kapel-putih",
];

/** Plate cover per tema; v1 memakai foto pembuka demo-nya. */
function coverPlate(version: string): string {
  if (version === "v1") return "/fizah-hanif/opening.webp";
  return `/templates/${version}/landscape-v2.webp`;
}

function framePlate(version: string): string | null {
  if (version === "v1") return null;
  return `/templates/${version}/frame-v2.webp`;
}

export default function HeroOrbitStatic({
  templates,
}: {
  templates: LandingTemplate[];
}) {
  const ordered = ORBIT_PRIORITY.flatMap((id) => {
    const tpl = templates.find((t) => t.version === id);
    return tpl ? [tpl] : [];
  });
  if (ordered.length === 0) return null;
  const slotStep = 360 / ordered.length;

  return (
    <div className={styles.heroOrbit} aria-label="Contoh tema undangan">
      {ordered.map((tpl, idx) => {
        const frame = framePlate(tpl.version);
        // Kartu di paruh bawah orbit tampil paling besar/depan.
        const slotDeg = idx * slotStep + slotStep * 0.35;
        const front = Math.sin(((slotDeg - 90) * Math.PI) / 180) > 0.35;
        return (
          <a
            key={tpl.version}
            href={tpl.demoUrl || `/demo/${tpl.version}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.heroOrbitCard} ${styles.heroOrbitStaticCard}`}
            style={{ "--slot-a": `${slotDeg}deg` } as CSSProperties}
            aria-label={`Lihat demo tema ${tpl.name}`}
            title={`${tpl.name} — buka demo`}
          >
            <Image
              src={coverPlate(tpl.version)}
              alt=""
              fill
              sizes="(max-width: 767px) 90px, 140px"
              quality={55}
              priority={front}
              fetchPriority={front ? "high" : "low"}
              className={styles.heroOrbitCover}
            />
            {frame ? (
              <Image
                src={frame}
                alt=""
                fill
                sizes="(max-width: 767px) 90px, 140px"
                quality={55}
                fetchPriority="low"
                className={styles.heroOrbitFrame}
              />
            ) : null}
            <span className={styles.heroOrbitCaption}>
              <span className={styles.heroOrbitCaptionEyebrow}>The Wedding Of</span>
              <span className={styles.heroOrbitCaptionName}>{tpl.name}</span>
            </span>
            <span className={styles.heroOrbitTooltip} aria-hidden="true">
              {tpl.name} ↗
            </span>
          </a>
        );
      })}
    </div>
  );
}
