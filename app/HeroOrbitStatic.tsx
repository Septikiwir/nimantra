"use client";

/**
 * Orbit hero seperti rancangan awal — kartu cover tersebar mengelilingi
 * hero, berputar 42 detik, membesar di bawah dan mengecil di atas —
 * tetapi ringan: yang dirender hanya thumbnail plate cover tema
 * (next/image seukuran kartu 90/140px, quality 55) + teks cover,
 * BUKAN template penuh CatalogPreview. Semua 22 tema ikut berputar;
 * katalog di bawah menampilkan ke-22-nya sekaligus.
 *
 * Posisi awal dihitung server (inline style) sehingga kartu langsung
 * tersebar sejak HTML pertama tanpa menunggu JS; rAF hanya menggeser
 * transform/left/top dari ukuran stage yang di-cache ResizeObserver,
 * tanpa membaca layout tiap frame (nol forced reflow).
 */

import Image from "next/image";
import { useEffect, useRef } from "react";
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

/** Nama mempelai demo per tema, sama dengan cover katalog/demo. */
const COUPLE: Record<string, [string, string]> = {
  "v1": ["Alya", "Bima"],
  "v4": ["Nadia", "Rizky"],
  "editorial-gading": ["Kirana", "Arka"],
  "monogram-sakinah": ["Fatimah", "Yusuf"],
  "sogan-keraton": ["Raras", "Galih"],
  "priangan-teduh": ["Sinta", "Asep"],
  "songket-minang": ["Intan", "Rizal"],
  "kamboja-bali": ["Ayu", "Made"],
  "ulos-danau": ["Sari", "Daniel"],
  "pucuk-melayu": ["Nurul", "Ahmad"],
  "mihrab-zamrud": ["Aisyah", "Bilal"],
  "hong-emas": ["Mei", "Kevin"],
  "surat-sepia": ["Rani", "Bimo"],
  "kapel-putih": ["Maria", "Yohanes"],
  "angin-samudra": ["Nayla", "Raka"],
  "ilustrasi-berdua": ["Tania", "Dito"],
  "taman-sage": ["Nadia", "Fikri"],
  "noir-sinematik": ["Vania", "Reno"],
  "beludru-burgundy": ["Aurelia", "Dimas"],
  "pastel-seoul": ["Sasa", "Galih"],
  "taman-kaca": ["Luna", "Arga"],
  "terakota-rustic": ["Rara", "Bara"],
};

const DARK_COVER = new Set([
  "noir-sinematik",
  "beludru-burgundy",
  "mihrab-zamrud",
  "hong-emas",
  "ulos-danau",
  "v4",
]);

function coverPlate(version: string): string {
  if (version === "v1") return "/fizah-hanif/opening.webp";
  if (version === "v4")
    return "https://assets.ulemika.id/raymond-lusi/media/openingPhoto_zz2xbo0rua.jpeg";
  return `/templates/${version}/landscape-v2.webp`;
}

function framePlate(version: string): string | null {
  if (version === "v1" || version === "v4") return null;
  return `/templates/${version}/frame-v2.webp`;
}

function slotStyle(idx: number, total: number) {
  const slots = Math.min(10, total);
  const slot = idx % slots;
  const alpha = (slot / slots) * Math.PI * 2 + (Math.PI * 2 / slots) * 0.35;
  const theta = alpha - Math.PI / 2;
  const depth = (Math.sin(theta) + 1) / 2;
  return {
    left: `${50 + Math.cos(theta) * 45.5}%`,
    top: `${50 + Math.sin(theta) * 45.5}%`,
    transform: `translate(-50%, -50%) rotate(${(Math.cos(theta) * 5.5 * (0.45 + 0.55 * depth)).toFixed(2)}deg) scale(${(0.54 + depth * 0.62).toFixed(3)})`,
    opacity: idx < slots ? 0.62 + depth * 0.38 : 0,
    zIndex: Math.round(4 + depth * 12),
  };
}

export default function HeroOrbitStatic({
  templates,
}: {
  templates: LandingTemplate[];
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const ordered = [
    ...ORBIT_PRIORITY.flatMap((id) => {
      const tpl = templates.find((t) => t.version === id);
      return tpl ? [tpl] : [];
    }),
    ...templates.filter((t) => !ORBIT_PRIORITY.includes(t.version)),
  ];

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-orbit-card]"));
    const total = cards.length;
    if (total === 0) return;
    let width = stage.clientWidth;
    let height = stage.clientHeight;
    const ro = new ResizeObserver(() => {
      width = stage.clientWidth;
      height = stage.clientHeight;
    });
    ro.observe(stage);
    let paused = false;
    const pause = () => { paused = true; };
    const resume = () => { paused = false; };
    stage.addEventListener("mouseenter", pause);
    stage.addEventListener("mouseleave", resume);
    stage.addEventListener("focusin", pause);
    stage.addEventListener("focusout", resume);
    let offset = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!paused && width > 0 && height > 0) {
        offset += dt * ((Math.PI * 2) / 42);
        const mobile = width < 768;
        const rx = mobile ? width * 0.43 : Math.min(width * 0.455, 650);
        const ry = mobile ? height * 0.44 : height * 0.455;
        const slots = mobile ? 6 : 10;
        const step = (Math.PI * 2) / slots;
        cards.forEach((el, i) => {
          const slot = i % slots;
          const generation = Math.floor(i / slots);
          const count = Math.ceil((total - slot) / slots);
          const alpha = slot * step + step * 0.35 + offset;
          const rotations = Math.floor(alpha / (Math.PI * 2));
          const currentGen = ((rotations % count) + count) % count;
          const phase = ((alpha % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const fadeArc = 0.32;
          let weight = 0;
          if (generation === currentGen) weight = phase < fadeArc ? phase / fadeArc : 1;
          else if (generation === (currentGen - 1 + count) % count && phase < fadeArc)
            weight = 1 - phase / fadeArc;
          const theta = alpha - Math.PI / 2;
          const depth = (Math.sin(theta) + 1) / 2;
          const scale = mobile ? 0.52 + depth * 0.44 : 0.54 + depth * 0.62;
          el.style.left = `${width / 2 + Math.cos(theta) * rx}px`;
          el.style.top = `${height / 2 + Math.sin(theta) * ry}px`;
          el.style.transform = `translate(-50%, -50%) rotate(${(Math.cos(theta) * (mobile ? 4 : 5.5) * (0.45 + 0.55 * depth)).toFixed(2)}deg) scale(${scale.toFixed(3)})`;
          el.style.opacity = String((mobile ? 0.46 + depth * 0.48 : 0.62 + depth * 0.38) * weight);
          el.style.zIndex = String(Math.round(4 + depth * 12));
          el.style.pointerEvents = weight > 0.5 ? "auto" : "none";
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      stage.removeEventListener("mouseenter", pause);
      stage.removeEventListener("mouseleave", resume);
      stage.removeEventListener("focusin", pause);
      stage.removeEventListener("focusout", resume);
    };
  }, []);

  if (ordered.length === 0) return null;

  return (
    <div ref={stageRef} className={styles.heroOrbit} aria-label="Contoh tema undangan">
      {ordered.map((tpl, idx) => {
        const frame = framePlate(tpl.version);
        const [bride, groom] = COUPLE[tpl.version] ?? ["", ""];
        const dark = DARK_COVER.has(tpl.version);
        return (
          <a
            key={tpl.version}
            data-orbit-card
            href={tpl.demoUrl || `/demo/${tpl.version}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.heroOrbitCard}
            style={slotStyle(idx, ordered.length)}
            aria-label={`Lihat demo tema ${tpl.name}`}
            title={`${tpl.name} — buka demo`}
          >
            <Image
              src={coverPlate(tpl.version)}
              alt=""
              fill
              sizes="(max-width: 767px) 90px, 140px"
              quality={55}
              loading={idx < 10 ? "eager" : "lazy"}
              fetchPriority={idx < 4 ? "high" : "low"}
              className={styles.heroOrbitCover}
            />
            {frame ? (
              <Image
                src={frame}
                alt=""
                fill
                sizes="(max-width: 767px) 90px, 140px"
                quality={55}
                loading={idx < 10 ? "eager" : "lazy"}
                fetchPriority="low"
                className={styles.heroOrbitFrame}
              />
            ) : null}
            <span className={`${styles.heroOrbitCoverText} ${dark ? styles.heroOrbitCoverTextDark : ""}`}>
              <span className={styles.heroOrbitMonogram}>
                {groom.charAt(0)}
                {bride.charAt(0)}
              </span>
              <span className={styles.heroOrbitEyebrow}>The Wedding Of</span>
              <span className={styles.heroOrbitNames}>
                {bride} &amp; {groom}
              </span>
              <span className={styles.heroOrbitButton}>Buka Undangan</span>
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
