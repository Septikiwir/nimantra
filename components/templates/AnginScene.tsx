"use client";

/**
 * Angin Samudra versi baru — "Dua Layar, Satu Pelabuhan":
 * - Ambang dua layar krem simetris + medali kompas (`threshold-v2.webp`)
 *   terbelah dari garis tengah oleh angin samudra, celah cahaya menyala.
 * - Kamera meluncur masuk teluk (`landscape-v2.webp`): tebing kapur, kapel
 *   batu putih, dua perahu layar, mercusuar terracotta, Ken Burns ambient.
 * - Bingkai kompas-karang (`frame-v2.webp`, multiply) tumbuh dari tepi.
 * - Dua camar melintas jalur Bezier, embun garam melayang.
 * - Kartus maritim frosted mendarat terakhir, border ganda navy-terracotta
 *   digambar pathLength=100, crest kompas, sheen berkala. Diam total.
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
import styles from "./angin.module.css";

export type AnginPhase = "cover" | "playing" | "settled";

export interface AnginStageProps {
  phase: AnginPhase;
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

const SALT_MOTES = [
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

const SEA_SPRAY = [
  { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: "#ffffff" },
  { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: "#dfe9ec" },
  { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: "#f3e2c8" },
  { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: "#ffffff" },
  { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: "#e8d9c4" },
  { left: "58%", delay: "4.8s", dur: "10.8s", size: 10, color: "#e3cda6" },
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
  bird: HTMLDivElement | null;
  gulls: Array<HTMLDivElement | null>;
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

  /* 1. Cover terangkat seperti kabut, ambang dua layar terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Celah cahaya di garis tengah dua layar */
  const seamIn = seg(t, 0.35, 1.15);
  const seamOut = seg(t, 1.25, 2.55);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Dua layar terbelah simetris oleh angin */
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

  /* 4. Kamera meluncur masuk teluk pelabuhan */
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

  /* 5. Bingkai kompas-karang tumbuh dari tepi */
  const fp = easeOut(seg(t, 2.55, 4.9));
  if (r.frame) {
    r.frame.style.opacity = String(fp);
    r.frame.style.transform = `scale(${(1.13 - fp * 0.13).toFixed(3)})`;
  }

  /* 6. Camar pertama melintasi langit teluk */
  const birdP = seg(t, 3.3, 6.2);
  if (r.bird) {
    if (birdP > 0 && birdP < 1) {
      const q = 1 - birdP;
      const x = (q * q * -0.06 + 2 * q * birdP * 0.46 + birdP * birdP * 1.1) * W;
      const y = (q * q * 0.56 + 2 * q * birdP * 0.30 + birdP * birdP * 0.16) * H;
      r.bird.style.opacity = String(Math.min(1, birdP * 6, (1 - birdP) * 5));
      r.bird.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-14 + birdP * 8).toFixed(1)}deg) scale(${(0.8 + birdP * 0.26).toFixed(3)})`;
    } else {
      r.bird.style.opacity = "0";
    }
  }

  /* 7. Camar-camar kecil menyusul melintasi teluk */
  const bSpecs = [
    { start: 3.1, end: 6.8, x0: 0.16, y0: 0.28, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, s: 0.92 },
    { start: 3.6, end: 7.2, x0: 0.82, y0: 0.46, cx: 0.56, cy: 0.34, x1: 0.12, y1: 0.25, s: 0.74 },
    { start: 4.1, end: 7.5, x0: 0.78, y0: 0.74, cx: 0.56, cy: 0.58, x1: 0.20, y1: 0.62, s: 0.64 },
  ];
  r.gulls.forEach((el, i) => {
    if (!el) return;
    const spec = bSpecs[i];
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

  /* 8. Kartus maritim frosted + gap-free pathLength=100 double border */
  const ovalFade = easeOut(seg(t, 5.0, 6.2));
  const drawOuter = easeInOut(seg(t, 5.2, 7.35));
  const drawInner = easeInOut(seg(t, 5.5, 7.65));
  const crestFade = easeOut(seg(t, 7.1, 8.0));
  const textFade = easeOut(seg(t, 6.0, 7.4));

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

export function AnginStage(props: AnginStageProps) {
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
  const birdRef = useRef<HTMLDivElement>(null);
  const gullsRef = useRef<Array<HTMLDivElement | null>>([]);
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
      bird: birdRef.current,
      gulls: gullsRef.current,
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
      {/* Lapisan background: teluk, tebing kapur, kapel, mercusuar */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/angin-samudra/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.lighthouseGlowL} />
          <div className={styles.lighthouseGlowR} />
        </div>
      </div>

      {/* Kabut cahaya pagi + sinar mercusuar menyapu */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapisan midground: bingkai kompas, sea-oats, karang (multiply) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/angin-samudra/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Embun garam melayang */}
      <div className={styles.moteField} aria-hidden="true">
        {SALT_MOTES.map((m, i) => (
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

      {/* Percik ombak halus saat settled */}
      <div className={styles.sprayField} aria-hidden="true">
        {SEA_SPRAY.map((p, i) => (
          <span
            key={i}
            className={styles.spray}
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

      {/* Lapisan foreground: ambang dua layar terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/angin-samudra/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/angin-samudra/threshold-v2.webp"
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

      {/* Camar besar melintasi langit teluk */}
      <div className={styles.bird} ref={birdRef} aria-hidden="true">
        <svg viewBox="0 0 96 56" fill="none">
          <path d="M18 34 L4 28 L10 40 L24 40 Z" fill="#dfe7ea" stroke="#33566e" strokeWidth="1.2" />
          <path d="M20 36 Q40 24 62 27 Q76 29 74 38 Q64 48 42 47 Q26 46 20 36 Z" fill="#ffffff" stroke="#33566e" strokeWidth="1.2" />
          <path d="M26 34 Q44 26 62 29 Q54 36 38 37 Q29 37 26 34 Z" fill="#c9d6dc" />
          <circle cx="70" cy="28" r="7.5" fill="#ffffff" stroke="#33566e" strokeWidth="1.2" />
          <path d="M77 27 L93 31 L77 34 Z" fill="#c05f3c" stroke="#8f452a" strokeWidth="1" />
          <circle cx="72" cy="26.5" r="1.5" fill="#1d2f3f" />
          <g className={styles.wing}>
            <path d="M42 32 Q30 6 58 2 Q66 20 52 36 Q46 38 42 32 Z" fill="#8fa9b8" stroke="#33566e" strokeWidth="1.2" />
            <path d="M46 28 Q42 14 55 7" stroke="#eef4f6" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </svg>
      </div>

      {/* Camar-camar kecil melintas menyusul */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={styles.gull}
          ref={(el) => {
            gullsRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 64 36" fill="none">
            <g className={styles.bWingL}>
              <path d="M32 20 C22 8 8 4 2 8 C10 16 22 21 32 20 Z" fill="#ffffff" stroke="#33566e" strokeWidth="1.1" />
            </g>
            <g className={styles.bWingR}>
              <path d="M32 20 C42 8 56 4 62 8 C54 16 42 21 32 20 Z" fill="#eef4f6" stroke="#33566e" strokeWidth="1.1" />
            </g>
            <ellipse cx="32" cy="21" rx="7" ry="3.2" fill="#ffffff" stroke="#33566e" strokeWidth="1" />
            <path d="M38 20 L46 22 L38 24 Z" fill="#c05f3c" />
          </svg>
        </div>
      ))}

      {/* Camar ambient menetap di sekitar kartus akhir */}
      <div className={styles.ambientGulls} aria-hidden="true">
        {[styles.ambientGull1, styles.ambientGull2].map((cls, i) => (
          <div key={i} className={cls}>
            <svg viewBox="0 0 64 36" fill="none">
              <g className={styles.bWingL}>
                <path d="M32 20 C22 8 8 4 2 8 C10 16 22 21 32 20 Z" fill="#ffffff" stroke="#33566e" strokeWidth="1" />
              </g>
              <g className={styles.bWingR}>
                <path d="M32 20 C42 8 56 4 62 8 C54 16 42 21 32 20 Z" fill="#eef4f6" stroke="#33566e" strokeWidth="1" />
              </g>
              <ellipse cx="32" cy="21" rx="7" ry="3.2" fill="#ffffff" stroke="#33566e" strokeWidth="1" />
              <path d="M38 20 L46 22 L38 24 Z" fill="#c05f3c" />
            </svg>
          </div>
        ))}
      </div>

      {/* Layer 5: Kartus maritim frosted + continuous double metallic border */}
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
              <linearGradient id={`${uid}-navyGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2c4a63" />
                <stop offset="45%" stopColor="#1d2f3f" />
                <stop offset="100%" stopColor="#37597a" />
              </linearGradient>
              <linearGradient id={`${uid}-terraGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#9a4a2e" />
                <stop offset="50%" stopColor="#e0a37e" />
                <stop offset="100%" stopColor="#8f452a" />
              </linearGradient>
            </defs>
            <rect
              ref={borderOuterRef}
              x="5"
              y="5"
              width="270"
              height="450"
              rx="40"
              ry="40"
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-navyGrad)`}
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
              rx="34"
              ry="34"
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-terraGrad)`}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
          </svg>

          {/* Crest kompas atas & bawah kartus */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 26" fill="none">
              <path d="M6 13H24M40 13H58" stroke="#c05f3c" strokeWidth="1.3" strokeLinecap="round" />
              <path d="M32 1L35.5 9.5L44 13L35.5 16.5L32 25L28.5 16.5L20 13L28.5 9.5Z" fill="#24435c" stroke="#e0a37e" strokeWidth="1.4" strokeLinejoin="round" />
              <circle cx="32" cy="13" r="2.6" fill="#c05f3c" />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 20" fill="none">
              <path d="M4 10H21M35 10H52" stroke="#c05f3c" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M28 1L30.8 7.2L37 10L30.8 12.8L28 19L25.2 12.8L19 10L25.2 7.2Z" fill="#24435c" stroke="#e0a37e" strokeWidth="1.2" strokeLinejoin="round" />
              <circle cx="28" cy="10" r="2" fill="#c05f3c" />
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

      {/* Sampul terkunci: teluk + bingkai kompas-karang */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/angin-samudra/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/angin-samudra/frame-v2.webp"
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
