"use client";

/**
 * Monogram Sakinah versi baru — "Dua Rantai, Satu Medali Pusaka"
 * disederhanakan ke pola plate Sogan/Priangan:
 * - Cover terkunci: serambi/ruang akad cerah (`landscape-v2.webp`,
 *   mihrab jauh di dinding kiblat — bukan pintu) + bingkai girih-melati
 *   (`frame-v2.webp`, tengah krem, multiply); teks berkumpul di TENGAH
 *   layar seperti Sogan — monogram, "The Wedding Of", nama, tamu,
 *   tombol Buka Undangan — satu kelompok tengah, bukan disebar
 *   atas-bawah, tanpa tanggal/kota/kartu tamu di cover (aturan user
 *   2026-12-24). Tanggal/kota tampil di panel akhir.
 * - Klik: cover terangkat, seam cahaya menyala di garis tengah,
 *   pintu lengkung ganda bermedali pusaka kosong + dua rantai
 *   (`threshold-v2.webp`, satu file simetris dibelah clip-path 50%)
 *   terbelah dua, kamera masuk parallax 3 lapis ke ruang akad
 *   (landscape lambat, frame sedang, sudut melati foreground tercepat
 *   keluar), kupu-kupu krem SVG melintasi karpet jalur Bezier,
 *   ruangan ditahan tanpa teks, panel oval frosted border ganda
 *   (pathLength=100) mendarat diam.
 * - Identitas hijau-krem-emas dipertahankan tapi cerah ceria:
 *   emerald segar, mint, emas, aksen coral lembut, biru langit pucat
 *   — tidak monokrom. Syar'i: tanpa foto wajah di mana pun.
 * - Satu fungsi apply(t) requestAnimationFrame; TOTAL 9,5 detik,
 *   engine membuka scroll 8,9 dan settle 9,5 (pola wekita; tempo lama
 *   17 detik pensiun). Klik/wheel/touch saat playing = skip;
 *   reduced-motion settled.
 */

import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type RefObject,
} from "react";
import Image from "next/image";
import CoupleLogo from "@/components/CoupleLogo";
import type { LogoMode } from "@/lib/monogram";
import styles from "./sakinah.module.css";

export type SakinahPhase = "cover" | "playing" | "settled";

export interface SakinahStageProps {
  phase: SakinahPhase;
  eyebrow: string;
  panelKind?: string;
  coverEyebrow?: string;
  brideName: string;
  groomName: string;
  monogram: string;
  logo?: string;
  logoMode?: LogoMode;
  day: string;
  displayDate: string;
  city: string;
  guestName: string;
  showQrButton: boolean;
  onOpen: () => void;
  onSkip: () => void;
  onShowQr: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

const TOTAL = 9.5;

const JASMINE_MOTES = [
  { left: "10%", top: "84%", size: 4, delay: "0s", dur: "7.5s" },
  { left: "22%", top: "90%", size: 3, delay: "1.2s", dur: "8.8s" },
  { left: "34%", top: "78%", size: 5, delay: "0.4s", dur: "7.2s" },
  { left: "48%", top: "92%", size: 3.5, delay: "2.1s", dur: "9.4s" },
  { left: "61%", top: "82%", size: 4.5, delay: "0.9s", dur: "8.0s" },
  { left: "73%", top: "88%", size: 3, delay: "1.7s", dur: "7.8s" },
  { left: "86%", top: "76%", size: 5, delay: "2.6s", dur: "8.6s" },
  { left: "15%", top: "54%", size: 3.5, delay: "3.1s", dur: "9.0s" },
  { left: "82%", top: "52%", size: 4, delay: "1.5s", dur: "7.6s" },
  { left: "28%", top: "40%", size: 3, delay: "2.8s", dur: "9.8s" },
  { left: "70%", top: "36%", size: 4.5, delay: "0.6s", dur: "8.4s" },
  { left: "92%", top: "64%", size: 3, delay: "3.4s", dur: "9.2s" },
  { left: "6%", top: "66%", size: 4, delay: "1.9s", dur: "8.2s" },
  { left: "52%", top: "68%", size: 3.5, delay: "2.4s", dur: "7.9s" },
] as const;

const JASMINE_PETALS = [
  { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: "#ff8a75" },
  { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: "#e6c87e" },
  { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: "#fff6e0" },
  { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: "#bfe0f2" },
  { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: "#f7c9b8" },
  { left: "58%", delay: "4.8s", dur: "10.8s", size: 10, color: "#cdeeda" },
] as const;

interface StageRefs {
  root: HTMLElement;
  cover: HTMLDivElement | null;
  seam: HTMLDivElement | null;
  sun: HTMLDivElement | null;
  rays: HTMLDivElement | null;
  halfL: HTMLDivElement | null;
  halfR: HTMLDivElement | null;
  gateWrap: HTMLDivElement | null;
  landscape: HTMLDivElement | null;
  frame: HTMLDivElement | null;
  fg: HTMLDivElement | null;
  butterfly: HTMLDivElement | null;
  butterflies: Array<HTMLDivElement | null>;
  oval: HTMLDivElement | null;
  borderOuter: SVGPathElement | null;
  borderInner: SVGPathElement | null;
  crestTop: HTMLDivElement | null;
  crestBottom: HTMLDivElement | null;
  panelText: HTMLDivElement | null;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function seg(t: number, a: number, b: number) {
  return clamp01((t - a) / (b - a));
}
function easeInOut(p: number) {
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}
function easeOut(p: number) {
  return 1 - Math.pow(1 - p, 3);
}

function apply(t: number, r: StageRefs) {
  const W = r.root.clientWidth || 390;
  const H = r.root.clientHeight || 694;

  /* 1. Cover terangkat, pintu lengkung bermedali terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam cahaya menyala di garis tengah medali pusaka */
  const seamIn = seg(t, 0.4, 1.25);
  const seamOut = seg(t, 1.35, 2.9);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Pintu lengkung + medali terbelah simetris clip-path 50% */
  const sp = easeInOut(seg(t, 0.95, 3.5));
  const tremble =
    t > 0.65 && t < 1.0
      ? Math.sin(t * 48) * 0.25 * Math.sin(seg(t, 0.65, 1.0) * Math.PI)
      : 0;
  if (r.gateWrap) {
    r.gateWrap.style.opacity = String(1 - seg(t, 2.6, 3.9));
    r.gateWrap.style.visibility = sp >= 0.99 ? "hidden" : "visible";
  }
  if (r.halfL) {
    r.halfL.style.transform = `translate3d(${(-sp * 58).toFixed(2)}%, 0, 0) scale(${(1 + sp * 0.16).toFixed(3)}) rotate(${(-sp * 3.4 + tremble).toFixed(2)}deg)`;
  }
  if (r.halfR) {
    r.halfR.style.transform = `translate3d(${(sp * 58).toFixed(2)}%, 0, 0) scale(${(1 + sp * 0.16).toFixed(3)}) rotate(${(sp * 3.4 + tremble).toFixed(2)}deg)`;
  }

  /* 4. Kamera masuk ruang akad — parallax 3 lapis:
   *    landscape (background, lambat), frame (midground, sedang),
   *    sudut melati (foreground, tercepat membesar & keluar). */
  const cam = easeInOut(seg(t, 0.95, 5.4));
  if (r.landscape) {
    r.landscape.style.transform = `scale(${(1.02 + cam * 0.08).toFixed(3)}) translate3d(0, ${(-cam * 1.4).toFixed(2)}%, 0)`;
    r.landscape.style.opacity = String(1 - seg(t, 6.4, 8.6) * 0.06);
  }
  if (r.sun) {
    r.sun.style.opacity = String(
      seg(t, 1.1, 2.6) * (1 - seg(t, 6.6, 8.6) * 0.35) * 0.85
    );
  }
  if (r.rays) {
    r.rays.style.opacity = String(
      seg(t, 1.2, 2.9) * (1 - seg(t, 6.4, 8.6) * 0.45) * 0.48
    );
  }
  const fgP = easeInOut(seg(t, 0.95, 4.6));
  if (r.fg) {
    r.fg.style.opacity = String(seg(t, 0.9, 1.7) * (1 - seg(t, 3.2, 4.8)));
    r.fg.style.transform = `scale(${(1 + fgP * 0.55).toFixed(3)})`;
    r.fg.style.visibility = fgP >= 0.99 ? "hidden" : "visible";
  }

  /* 5. Frame mekar dari tepi (multiply, tengah krem transparan) */
  const fp = easeOut(seg(t, 2.9, 5.6));
  if (r.frame) {
    r.frame.style.opacity = String(fp);
    r.frame.style.transform = `scale(${(1.14 - fp * 0.14).toFixed(3)})`;
  }

  /* 6. Kupu-kupu krem besar melintasi karpet akad (jalur Bezier) */
  const butterflyP = seg(t, 3.9, 6.9);
  if (r.butterfly) {
    if (butterflyP > 0 && butterflyP < 1) {
      const q = 1 - butterflyP;
      const x = (q * q * -0.08 + 2 * q * butterflyP * 0.46 + butterflyP * butterflyP * 1.12) * W;
      const y =
        (q * q * 0.8 + 2 * q * butterflyP * 0.5 + butterflyP * butterflyP * 0.64) * H +
        Math.sin(butterflyP * Math.PI * 5) * 9;
      r.butterfly.style.opacity = String(Math.min(1, butterflyP * 6, (1 - butterflyP) * 5));
      r.butterfly.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-10 + butterflyP * 14).toFixed(1)}deg) scale(${(0.85 + butterflyP * 0.25).toFixed(3)})`;
    } else {
      r.butterfly.style.opacity = "0";
    }
  }

  /* 7. Kupu-kupu kecil menyusul (Bezier) */
  const butterflySpecs = [
    { start: 3.6, end: 7.4, x0: 0.16, y0: 0.3, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, s: 0.92 },
    { start: 4.2, end: 7.8, x0: 0.84, y0: 0.48, cx: 0.56, cy: 0.34, x1: 0.1, y1: 0.26, s: 0.74 },
    { start: 4.8, end: 8.1, x0: 0.8, y0: 0.76, cx: 0.56, cy: 0.6, x1: 0.18, y1: 0.64, s: 0.64 },
  ];
  r.butterflies.forEach((el, i) => {
    if (!el) return;
    const spec = butterflySpecs[i];
    const bp = seg(t, spec.start, spec.end);
    if (bp > 0 && bp < 1) {
      const q = 1 - bp;
      const x =
        (q * q * spec.x0 + 2 * q * bp * spec.cx + bp * bp * spec.x1) * W;
      const y =
        (q * q * spec.y0 + 2 * q * bp * spec.cy + bp * bp * spec.y1) * H +
        Math.sin(bp * Math.PI * 6) * 8;
      const flip = spec.x1 < spec.x0 ? -1 : 1;
      el.style.opacity = String(Math.min(1, bp * 6, (1 - bp) * 5) * 0.95);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${spec.s * flip}, ${spec.s}) rotate(${(Math.sin(bp * Math.PI * 5) * 12).toFixed(1)}deg)`;
    } else {
      el.style.opacity = "0";
    }
  });

  /* 8. Ruang akad ditahan tanpa teks, lalu panel frosted border ganda
   *    pathLength=100 mendarat diam (selesai sebelum settle 9,5). */
  const ovalFade = easeOut(seg(t, 6.4, 7.7));
  const drawOuter = easeInOut(seg(t, 6.7, 9.15));
  const drawInner = easeInOut(seg(t, 6.45, 8.9));
  const crestFade = easeOut(seg(t, 8.4, 9.4));
  const textFade = easeOut(seg(t, 7.3, 8.7));

  if (r.oval) {
    r.oval.style.opacity = String(ovalFade);
    r.oval.style.transform = `scale(${(0.94 + ovalFade * 0.06).toFixed(3)})`;
  }
  if (r.borderOuter) {
    r.borderOuter.style.strokeDashoffset = String(
      (100 * (1 - drawOuter)).toFixed(2)
    );
  }
  if (r.borderInner) {
    r.borderInner.style.strokeDashoffset = String(
      (100 * (1 - drawInner)).toFixed(2)
    );
  }
  if (r.crestTop) {
    r.crestTop.style.opacity = String(crestFade);
    r.crestTop.style.transform = `translate(-50%, -50%) scale(${(0.65 + crestFade * 0.35).toFixed(3)})`;
  }
  if (r.crestBottom) {
    r.crestBottom.style.opacity = String(crestFade);
    r.crestBottom.style.transform = `translate(-50%, 50%) scale(${(0.65 + crestFade * 0.35).toFixed(3)})`;
  }
  if (r.panelText) {
    r.panelText.style.opacity = String(textFade);
    r.panelText.style.transform = `translate3d(0, ${((1 - textFade) * 12).toFixed(1)}px, 0)`;
  }
}

/**
 * Kupu-kupu krem orisinal (tampak atas, badan vertikal di tengah):
 * sayap depan besar krem berurat emas + bintik coral, sayap belakang
 * mint/biru langit pucat — pasangan kiri/kanan grup terpisah mengepak
 * dari pangkal toraks — badan emerald beruas, kepala + antena berujung
 * emas, kaki ramping. Anatomi sayap: forewing segitiga membulat ke
 * atas-luar, hindwing membulat ke bawah-luar dengan ekor kecil.
 */
function CreamButterfly() {
  return (
    <svg viewBox="0 0 128 96" fill="none" aria-hidden="true">
      <g className={styles.bWingL}>
        <path d="M62 38 C44 12 22 2 10 8 C2 12 4 30 18 40 C32 50 52 48 62 44 Z" fill="#fff6e0" fillOpacity="0.94" stroke="#b98f4a" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M62 50 C46 50 28 56 22 68 C17 79 28 88 42 84 C54 80 62 66 63 56 Z" fill="#d9efe2" fillOpacity="0.92" stroke="#147a4d" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M60 42 C46 28 30 18 14 13 M60 46 C44 40 28 38 16 40 M61 54 C48 60 36 68 28 78" stroke="#c9a45c" strokeWidth="1" strokeLinecap="round" opacity="0.75" />
        <circle cx="26" cy="24" r="5" fill="#f08a6b" opacity="0.85" />
        <circle cx="40" cy="34" r="3.4" fill="#7fc4e8" opacity="0.9" />
        <circle cx="38" cy="72" r="4" fill="#f2b8a0" opacity="0.9" />
      </g>
      <g className={styles.bWingR}>
        <path d="M66 38 C84 12 106 2 118 8 C126 12 124 30 110 40 C96 50 76 48 66 44 Z" fill="#fff6e0" fillOpacity="0.94" stroke="#b98f4a" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M66 50 C82 50 100 56 106 68 C111 79 100 88 86 84 C74 80 66 66 65 56 Z" fill="#d8eefb" fillOpacity="0.92" stroke="#147a4d" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M68 42 C82 28 98 18 114 13 M68 46 C84 40 100 38 112 40 M67 54 C80 60 92 68 100 78" stroke="#c9a45c" strokeWidth="1" strokeLinecap="round" opacity="0.75" />
        <circle cx="102" cy="24" r="5" fill="#f08a6b" opacity="0.85" />
        <circle cx="88" cy="34" r="3.4" fill="#7fc4e8" opacity="0.9" />
        <circle cx="90" cy="72" r="4" fill="#f2b8a0" opacity="0.9" />
      </g>
      {/* kaki ramping */}
      <path d="M60 44 L48 52 M60 52 L50 62 M68 44 L80 52 M68 52 L78 62" stroke="#14532d" strokeWidth="1.5" strokeLinecap="round" />
      {/* badan beruas + toraks */}
      <path d="M64 34 C60 48 60 66 64 82 C68 66 68 48 64 34 Z" fill="#147a4d" stroke="#14532d" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M61.5 48 H66.5 M61 58 H67 M62 68 H66" stroke="#e6c87e" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="64" cy="38" rx="5.5" ry="7" fill="#2fae72" stroke="#14532d" strokeWidth="1.2" />
      {/* kepala + antena berujung emas */}
      <circle cx="64" cy="28" r="5.5" fill="#14532d" />
      <circle cx="61.8" cy="27" r="1.6" fill="#fff6e0" />
      <circle cx="66.2" cy="27" r="1.6" fill="#fff6e0" />
      <path d="M61 24 C54 14 46 9 38 8 M67 24 C74 14 82 9 90 8" stroke="#14532d" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="37" cy="8" r="2.8" fill="#c9a45c" stroke="#8a6a34" strokeWidth="0.8" />
      <circle cx="91" cy="8" r="2.8" fill="#c9a45c" stroke="#8a6a34" strokeWidth="0.8" />
    </svg>
  );
}

export function SakinahStage(props: SakinahStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = useRef<HTMLElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const seamRef = useRef<HTMLDivElement>(null);
  const sunRef = useRef<HTMLDivElement>(null);
  const raysRef = useRef<HTMLDivElement>(null);
  const halfLRef = useRef<HTMLDivElement>(null);
  const halfRRef = useRef<HTMLDivElement>(null);
  const gateWrapRef = useRef<HTMLDivElement>(null);
  const landscapeRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const butterflyRef = useRef<HTMLDivElement>(null);
  const butterfliesRef = useRef<Array<HTMLDivElement | null>>([]);
  const ovalRef = useRef<HTMLDivElement>(null);
  const borderOuterRef = useRef<SVGPathElement>(null);
  const borderInnerRef = useRef<SVGPathElement>(null);
  const crestTopRef = useRef<HTMLDivElement>(null);
  const crestBottomRef = useRef<HTMLDivElement>(null);
  const panelTextRef = useRef<HTMLDivElement>(null);

  const { phase, headingRef } = props;

  const reducedMotion = useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
  const instantSettled = phase === "playing" && reducedMotion;
  const isSettled = phase === "settled" || instantSettled;

  const coverNameLen = props.brideName.length + props.groomName.length + 3;
  const coverNameSize = `${Math.min(9.0, 122 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;
  const panelNameSize = `${Math.min(10.8, 134 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const refs: StageRefs = {
      root,
      cover: coverRef.current,
      seam: seamRef.current,
      sun: sunRef.current,
      rays: raysRef.current,
      halfL: halfLRef.current,
      halfR: halfRRef.current,
      gateWrap: gateWrapRef.current,
      landscape: landscapeRef.current,
      frame: frameRef.current,
      fg: fgRef.current,
      butterfly: butterflyRef.current,
      butterflies: butterfliesRef.current,
      oval: ovalRef.current,
      borderOuter: borderOuterRef.current,
      borderInner: borderInnerRef.current,
      crestTop: crestTopRef.current,
      crestBottom: crestBottomRef.current,
      panelText: panelTextRef.current,
    };
    if (phase === "cover") {
      apply(0, refs);
      return;
    }
    if (phase === "settled" || instantSettled) {
      apply(TOTAL, refs);
      return;
    }

    let raf = 0;
    const startAt = performance.now();
    const step = (now: number) => {
      const t = (now - startAt) / 1000;
      if (t >= TOTAL) {
        apply(TOTAL, refs);
        return;
      }
      apply(t, refs);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, instantSettled]);

  return (
    <section
      ref={rootRef}
      className={`${styles.stage}${isSettled ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onPointerDown={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
      {/* Lapis background: serambi/ruang akad cerah, mihrab di kejauhan */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/monogram-sakinah/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.lanternGlowL} />
          <div className={styles.lanternGlowR} />
        </div>
      </div>

      {/* Pendaran cahaya ruang akad + sinar jendela lengkung */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapis midground: bingkai (multiply, tengah krem) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/monogram-sakinah/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Lapis foreground parallax: sudut melati empat penjuru */}
      <div className={styles.fgLayer} ref={fgRef} aria-hidden="true">
        <span className={`${styles.fgCorner} ${styles.fgTL}`} />
        <span className={`${styles.fgCorner} ${styles.fgTR}`} />
        <span className={`${styles.fgCorner} ${styles.fgBL}`} />
        <span className={`${styles.fgCorner} ${styles.fgBR}`} />
      </div>

      {/* Serbuk cahaya emas melayang */}
      <div className={styles.moteField} aria-hidden="true">
        {JASMINE_MOTES.map((m, i) => (
          <span
            key={i}
            className={styles.mote}
            style={
              {
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                animationDelay: m.delay,
                animationDuration: m.dur,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Kelopak melati/coral saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {JASMINE_PETALS.map((p, i) => (
          <span
            key={i}
            className={styles.petal}
            style={
              {
                left: p.left,
                width: `${p.size}px`,
                height: `${Math.round(p.size * 0.68)}px`,
                background: p.color,
                animationDelay: p.delay,
                animationDuration: p.dur,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Pintu lengkung ganda bermedali pusaka terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/monogram-sakinah/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/monogram-sakinah/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya garis tengah medali */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Kupu-kupu krem besar melintasi karpet (jalur Bezier) */}
      <div className={styles.butterflyMain} ref={butterflyRef} aria-hidden="true">
        <CreamButterfly />
      </div>

      {/* Kupu-kupu kecil menyusul */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={styles.butterfly}
          ref={(el) => {
            butterfliesRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <CreamButterfly />
        </div>
      ))}

      {/* Kupu-kupu ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientButterflies} aria-hidden="true">
        {[styles.ambientButterfly1, styles.ambientButterfly2].map((cls, i) => (
          <div key={i} className={cls}>
            <CreamButterfly />
          </div>
        ))}
      </div>

      {/* Panel akhir oval frosted + border ganda emerald/emas */}
      <section
        className={styles.panelWrap}
        aria-label="Panel nama mempelai"
        aria-hidden={phase === "cover"}
        inert={phase !== "settled" && !instantSettled}
      >
        <div className={styles.oval} ref={ovalRef}>
          <div className={styles.ovalSheen} aria-hidden="true" />

          <svg
            className={styles.ovalFrameSvg}
            viewBox="0 0 280 460"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`${uid}-emeraldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#147a4d" />
                <stop offset="45%" stopColor="#14532d" />
                <stop offset="100%" stopColor="#2fae72" />
              </linearGradient>
              <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#b98f4a" />
                <stop offset="50%" stopColor="#c9a45c" />
                <stop offset="100%" stopColor="#f08a6b" />
              </linearGradient>
            </defs>
            <path
              ref={borderOuterRef}
              d="M 5 140 A 135 135 0 0 1 275 140 L 275 433 A 22 22 0 0 1 253 455 L 27 455 A 22 22 0 0 1 5 433 Z"
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-emeraldGrad)`}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
            <path
              ref={borderInnerRef}
              d="M 12 140 A 128 128 0 0 1 268 140 L 268 432 A 16 16 0 0 1 252 448 L 28 448 A 16 16 0 0 1 12 432 Z"
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-goldGrad)`}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
          </svg>

          {/* Crest girih-melati atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 26" fill="none">
              <path d="M4 13H22M42 13H60" stroke="#2fae72" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="13" cy="13" r="2.6" fill="#fff6e0" stroke="#b98f4a" strokeWidth="1.2" />
              <circle cx="51" cy="13" r="2.6" fill="#fff6e0" stroke="#b98f4a" strokeWidth="1.2" />
              <path d="M32 1L35.6 7.4L42 4L38.6 10.4L45 13L38.6 15.6L42 22L35.6 18.6L32 25L28.4 18.6L22 22L25.4 15.6L19 13L25.4 10.4L22 4L28.4 7.4Z" fill="#147a4d" stroke="#c9a45c" strokeWidth="1.4" strokeLinejoin="round" />
              <circle cx="32" cy="13" r="3" fill="#f08a6b" />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 20" fill="none">
              <path d="M3 10H18M38 10H53" stroke="#2fae72" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="10.5" cy="10" r="2.2" fill="#fff6e0" stroke="#b98f4a" strokeWidth="1.1" />
              <circle cx="45.5" cy="10" r="2.2" fill="#fff6e0" stroke="#b98f4a" strokeWidth="1.1" />
              <path d="M28 0.5L31 5.5L36 3L33.5 8L38.5 10L33.5 12L36 17L31 14.5L28 19.5L25 14.5L20 17L22.5 12L17.5 10L22.5 8L20 3L25 5.5Z" fill="#147a4d" stroke="#c9a45c" strokeWidth="1.2" strokeLinejoin="round" />
              <circle cx="28" cy="10" r="2.4" fill="#f08a6b" />
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="monogram-sakinah" height="24cqw" />
            </p>
            <p className={styles.pKind}>{props.panelKind || "Walimatul 'Urs"}</p>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className={styles.pNames}
              style={{ fontSize: panelNameSize }}
              aria-label={`${props.brideName} dan ${props.groomName}`}
            >
              <span aria-hidden="true">{props.brideName}</span>{" "}
              <span className={styles.amp} aria-hidden="true">
                &amp;
              </span>{" "}
              <span aria-hidden="true">{props.groomName}</span>
            </h2>
            <div className={styles.pRuleWrap} aria-hidden="true">
              <span className={styles.pRuleLine} />
              <span className={styles.pRuleDiamond} />
              <span className={styles.pRuleLine} />
            </div>
            <p className={styles.pDate}>
              {props.day} · {props.displayDate}
            </p>
            {props.city ? <p className={styles.pPlace}>{props.city}</p> : null}
            {props.showQrButton ? (
              <button
                type="button"
                className={styles.qrBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  props.onShowQr();
                }}
              >
                Tampilkan QR Check-in
              </button>
            ) : null}
            <div className={styles.cardScrollHint} aria-hidden="true">
              <span className={styles.scrollCapsule}>
                <span className={styles.scrollDot} />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Sampul terkunci: ruang akad cerah, bingkai girih-melati multiply,
          teks berkumpul di tengah layar seperti Sogan */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/monogram-sakinah/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/monogram-sakinah/frame-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgFrame}`}
          />
        </div>
        <div className={styles.coverScrim} aria-hidden="true" />
        <div className={styles.coverText}>
          <div className={styles.coverTopBlock}>
            <p className={styles.coverMono} aria-hidden="true">
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="monogram-sakinah" height="20cqw" color="currentColor" />
            </p>
            <p className={styles.coverKind}>{props.coverEyebrow || props.eyebrow}</p>
            <p
              className={styles.coverNames}
              style={{ "--coverNameSize": coverNameSize } as CSSProperties}
            >
              {props.brideName}{" "}
              <span className={styles.amp}>&amp;</span> {props.groomName}
            </p>
            <p className={styles.coverTo}>Kepada Bapak/Ibu/Saudara/i</p>
            <p className={styles.coverGuest}>{props.guestName}</p>
          </div>
          <button
            className={styles.openBtn}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              props.onOpen();
            }}
          >
            <span className={styles.openBtnSheen} aria-hidden="true" />
            Buka Undangan
          </button>
        </div>
      </div>

      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />
    </section>
  );
}
