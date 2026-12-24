"use client";

/**
 * Editorial Gading versi baru — "Edisi Hari Bahagia":
 * - Cover terkunci: atelier editor engraving (`landscape-v2.webp`) +
 *   bingkai floral-masthead (`frame-v2.webp`, multiply), monogram/nama/
 *   tanggal/kota, kartu tamu + BUKA UNDANGAN tengah bawah.
 * - Cover terangkat mengungkap ambang gatefold majalah gading simetris
 *   (`threshold-v2.webp`, satu file dibelah clip-path 50%); seam emas
 *   menyala, gatefold terbelah ±58% + scale/rotasi, kamera zoom masuk
 *   atelier, frame mekar multiply, kupu-kupu kertas SVG jalur Bezier.
 * - Atelier ditahan tanpa teks, lalu panel oval frosted border ganda
 *   (pathLength=100) mendarat diam: monogram/nama/tanggal/kota.
 * - Satu fungsi apply(t) requestAnimationFrame; TOTAL 8,4 detik,
 *   engine membuka scroll 8,9 dan settle 9,5 (pola wekita).
 *   Klik/wheel/touch saat playing = skip; reduced-motion langsung settled.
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
import styles from "./editorial.module.css";

export type EditorialPhase = "cover" | "playing" | "settled";

export interface EditorialStageProps {
  phase: EditorialPhase;
  eyebrow: string;
  brideName: string;
  groomName: string;
  monogram: string;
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

const TOTAL = 8.4;

const GOLD_MOTES = [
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

const PAPER_PETALS = [
  { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: "#ffffff" },
  { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: "#f6ead0" },
  { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: "#f3e2c8" },
  { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: "#ffffff" },
  { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: "#ecd9a8" },
  { left: "58%", delay: "4.8s", dur: "10.8s", size: 10, color: "#d9b96a" },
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
  butterfly: HTMLDivElement | null;
  butterflies: Array<HTMLDivElement | null>;
  oval: HTMLDivElement | null;
  borderOuter: SVGRectElement | null;
  borderInner: SVGRectElement | null;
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

  /* 1. Cover terangkat, ambang gatefold terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam emas menyala di garis tengah gatefold */
  const seamIn = seg(t, 0.35, 1.15);
  const seamOut = seg(t, 1.25, 2.55);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Gatefold terbelah simetris clip-path 50% */
  const sp = easeInOut(seg(t, 0.9, 3.15));
  const tremble =
    t > 0.6 && t < 0.95
      ? Math.sin(t * 48) * 0.25 * Math.sin(seg(t, 0.6, 0.95) * Math.PI)
      : 0;
  if (r.gateWrap) {
    r.gateWrap.style.opacity = String(1 - seg(t, 2.35, 3.45));
    r.gateWrap.style.visibility = sp >= 0.99 ? "hidden" : "visible";
  }
  if (r.halfL) {
    r.halfL.style.transform = `translate3d(${(-sp * 58).toFixed(2)}%, 0, 0) scale(${(1 + sp * 0.16).toFixed(3)}) rotate(${(-sp * 3.4 + tremble).toFixed(2)}deg)`;
  }
  if (r.halfR) {
    r.halfR.style.transform = `translate3d(${(sp * 58).toFixed(2)}%, 0, 0) scale(${(1 + sp * 0.16).toFixed(3)}) rotate(${(sp * 3.4 + tremble).toFixed(2)}deg)`;
  }

  /* 4. Kamera zoom masuk atelier */
  const cam = easeInOut(seg(t, 0.9, 4.4));
  if (r.landscape) {
    r.landscape.style.transform = `scale(${(1.02 + cam * 0.08).toFixed(3)}) translate3d(0, ${(-cam * 1.4).toFixed(2)}%, 0)`;
    r.landscape.style.opacity = String(1 - seg(t, 5.4, 7.6) * 0.06);
  }
  if (r.sun) {
    r.sun.style.opacity = String(
      seg(t, 1.0, 2.3) * (1 - seg(t, 5.6, 7.6) * 0.35) * 0.85
    );
  }
  if (r.rays) {
    r.rays.style.opacity = String(
      seg(t, 1.1, 2.6) * (1 - seg(t, 5.4, 7.6) * 0.45) * 0.48
    );
  }

  /* 5. Frame floral-masthead mekar dari tepi (multiply) */
  const fp = easeOut(seg(t, 2.55, 4.9));
  if (r.frame) {
    r.frame.style.opacity = String(fp);
    r.frame.style.transform = `scale(${(1.13 - fp * 0.13).toFixed(3)})`;
  }

  /* 6. Kupu-kupu kertas besar melintasi atelier */
  const butterflyP = seg(t, 3.3, 6.2);
  if (r.butterfly) {
    if (butterflyP > 0 && butterflyP < 1) {
      const q = 1 - butterflyP;
      const x = (q * q * -0.06 + 2 * q * butterflyP * 0.46 + butterflyP * butterflyP * 1.1) * W;
      const y = (q * q * 0.56 + 2 * q * butterflyP * 0.30 + butterflyP * butterflyP * 0.16) * H;
      r.butterfly.style.opacity = String(Math.min(1, butterflyP * 6, (1 - butterflyP) * 5));
      r.butterfly.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-14 + butterflyP * 8).toFixed(1)}deg) scale(${(0.8 + butterflyP * 0.26).toFixed(3)})`;
    } else {
      r.butterfly.style.opacity = "0";
    }
  }

  /* 7. Kupu-kupu kertas kecil menyusul (Bezier) */
  const butterflySpecs = [
    { start: 3.1, end: 6.8, x0: 0.16, y0: 0.28, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, s: 0.92 },
    { start: 3.6, end: 7.2, x0: 0.82, y0: 0.46, cx: 0.56, cy: 0.34, x1: 0.12, y1: 0.25, s: 0.74 },
    { start: 4.1, end: 7.5, x0: 0.78, y0: 0.74, cx: 0.56, cy: 0.58, x1: 0.20, y1: 0.62, s: 0.64 },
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
      el.style.opacity = String(Math.min(1, bp * 6, (1 - bp) * 5) * 0.95);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${spec.s}) rotate(${(Math.sin(bp * Math.PI * 5) * 14).toFixed(1)}deg)`;
    } else {
      el.style.opacity = "0";
    }
  });

  /* 8. Atelier ditahan tanpa teks, lalu panel oval frosted + gap-free pathLength=100 double border */
  const ovalFade = easeOut(seg(t, 5.3, 6.5));
  const drawOuter = easeInOut(seg(t, 5.8, 7.95));
  const drawInner = easeInOut(seg(t, 5.5, 7.65));
  const crestFade = easeOut(seg(t, 7.4, 8.3));
  const textFade = easeOut(seg(t, 6.3, 7.7));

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
 * Kupu-kupu kertas orisinal: sayap depan besar di atas, sayap belakang
 * membulat di bawah, badan beruas (kepala-toraks-abdomen meruncing),
 * antena berujung gada. Sayap kiri/kanan grup terpisah, mengepak dari
 * pangkal toraks (transform-origin di sisi badan).
 */
function PaperButterfly() {
  return (
    <svg viewBox="0 0 96 72" fill="none" aria-hidden="true">
      <g className={styles.bWingL}>
        <path d="M47 32 C34 12 16 4 8 10 C2 15 6 28 18 34 C28 39 40 38 47 36 Z" fill="#f8efdb" stroke="#4a3319" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M47 38 C36 36 20 38 15 47 C11 55 18 63 28 62 C38 61 45 50 47 42 Z" fill="#ecd9a8" stroke="#4a3319" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M45 33 C34 24 22 16 12 13 M45 36 C32 34 22 36 16 44" stroke="#b98a2f" strokeWidth="1" strokeLinecap="round" />
        <circle cx="17" cy="20" r="3.2" fill="#b98a2f" opacity="0.75" />
        <circle cx="26" cy="53" r="2.6" fill="#8a6420" opacity="0.7" />
      </g>
      <g className={styles.bWingR}>
        <path d="M49 32 C62 12 80 4 88 10 C94 15 90 28 78 34 C68 39 56 38 49 36 Z" fill="#f8efdb" stroke="#4a3319" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M49 38 C60 36 76 38 81 47 C85 55 78 63 68 62 C58 61 51 50 49 42 Z" fill="#ecd9a8" stroke="#4a3319" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M51 33 C62 24 74 16 84 13 M51 36 C64 34 74 36 80 44" stroke="#b98a2f" strokeWidth="1" strokeLinecap="round" />
        <circle cx="79" cy="20" r="3.2" fill="#b98a2f" opacity="0.75" />
        <circle cx="70" cy="53" r="2.6" fill="#8a6420" opacity="0.7" />
      </g>
      <path d="M46 24 C40 14 34 10 29 9 M50 24 C56 14 62 10 67 9" stroke="#4a3319" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="28" cy="9" r="2.4" fill="#b98a2f" />
      <circle cx="68" cy="9" r="2.4" fill="#b98a2f" />
      <circle cx="48" cy="26" r="4.6" fill="#3d2a14" />
      <ellipse cx="48" cy="36" rx="4.2" ry="7" fill="#4a3319" />
      <path d="M48 42 C45 50 45 58 48 65 C51 58 51 50 48 42 Z" fill="#3d2a14" />
      <path d="M45.5 48 H50.5 M46 54 H50 M46.8 59.5 H49.2" stroke="#d9b96a" strokeWidth="1" strokeLinecap="round" />
      <path d="M44 38 L36 44 M52 38 L60 44" stroke="#4a3319" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function EditorialStage(props: EditorialStageProps) {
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
  const butterflyRef = useRef<HTMLDivElement>(null);
  const butterfliesRef = useRef<Array<HTMLDivElement | null>>([]);
  const ovalRef = useRef<HTMLDivElement>(null);
  const borderOuterRef = useRef<SVGRectElement>(null);
  const borderInnerRef = useRef<SVGRectElement>(null);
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

  const [monoFirst = "", monoSecond = ""] = props.monogram
    .split("&")
    .map((s) => s.trim());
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
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
      {/* Lapisan background: atelier editor engraving */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/editorial-gading/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.atelierGlowL} />
          <div className={styles.atelierGlowR} />
        </div>
      </div>

      {/* Cahaya jendela atelier + sinar menyapu */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapisan midground: bingkai floral-masthead (multiply) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/editorial-gading/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Debu emas kertas melayang */}
      <div className={styles.moteField} aria-hidden="true">
        {GOLD_MOTES.map((m, i) => (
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

      {/* Kelopak kertas halus saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {PAPER_PETALS.map((p, i) => (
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

      {/* Lapisan foreground: ambang gatefold terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/editorial-gading/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/editorial-gading/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya garis tengah */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Kupu-kupu kertas besar melintasi atelier (jalur Bezier) */}
      <div className={styles.butterflyMain} ref={butterflyRef} aria-hidden="true">
        <PaperButterfly />
      </div>

      {/* Kupu-kupu kertas kecil menyusul */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={styles.butterfly}
          ref={(el) => {
            butterfliesRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <PaperButterfly />
        </div>
      ))}

      {/* Kupu-kupu ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientButterflies} aria-hidden="true">
        {[styles.ambientButterfly1, styles.ambientButterfly2].map((cls, i) => (
          <div key={i} className={cls}>
            <PaperButterfly />
          </div>
        ))}
      </div>

      {/* Layer 5: Panel oval frosted + continuous double metallic border */}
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
              <linearGradient id={`${uid}-sepiaGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4a3319" />
                <stop offset="45%" stopColor="#33220f" />
                <stop offset="100%" stopColor="#6b4c22" />
              </linearGradient>
              <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#8a6420" />
                <stop offset="50%" stopColor="#d9b96a" />
                <stop offset="100%" stopColor="#75531a" />
              </linearGradient>
            </defs>
            <rect
              ref={borderOuterRef}
              x="5"
              y="5"
              width="270"
              height="450"
              rx="130"
              ry="130"
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-sepiaGrad)`}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
            <rect
              ref={borderInnerRef}
              x="12"
              y="12"
              width="256"
              height="436"
              rx="123"
              ry="123"
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-goldGrad)`}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
          </svg>

          {/* Crest masthead atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 26" fill="none">
              <path d="M6 13H24M40 13H58" stroke="#b98a2f" strokeWidth="1.3" strokeLinecap="round" />
              <path d="M32 1L35.5 9.5L44 13L35.5 16.5L32 25L28.5 16.5L20 13L28.5 9.5Z" fill="#3d2a14" stroke="#d9b96a" strokeWidth="1.4" strokeLinejoin="round" />
              <circle cx="32" cy="13" r="2.6" fill="#b98a2f" />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 20" fill="none">
              <path d="M4 10H21M35 10H52" stroke="#b98a2f" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M28 1L30.8 7.2L37 10L30.8 12.8L28 19L25.2 12.8L19 10L25.2 7.2Z" fill="#3d2a14" stroke="#d9b96a" strokeWidth="1.2" strokeLinejoin="round" />
              <circle cx="28" cy="10" r="2" fill="#b98a2f" />
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              <span className={styles.pM1}>{monoFirst}</span>
              {monoSecond ? <span className={styles.pM2}>{monoSecond}</span> : null}
            </p>
            <p className={styles.pKind}>Undangan Pernikahan</p>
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

      {/* Sampul terkunci: atelier + bingkai floral-masthead */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/editorial-gading/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/editorial-gading/frame-v2.webp"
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
              <span className={styles.m1}>{monoFirst}</span>
              <span className={styles.m2}>{monoSecond}</span>
            </p>
            <p className={styles.coverKind}>{props.eyebrow}</p>
            <p
              className={styles.coverNames}
              style={{ "--coverNameSize": coverNameSize } as CSSProperties}
            >
              {props.brideName}{" "}
              <span className={styles.amp}>&amp;</span> {props.groomName}
            </p>
            <p className={styles.coverDateLine}>
              {props.day} · {props.displayDate}
            </p>
            {props.city ? <p className={styles.coverCity}>{props.city}</p> : null}
          </div>
          <div className={styles.coverBottom}>
            <div className={styles.guestCard}>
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
      </div>

      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />
      {phase === "playing" && !instantSettled ? (
        <button
          className={styles.skipBtn}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            props.onSkip();
          }}
        >
          Lewati
        </button>
      ) : null}
    </section>
  );
}
