"use client";

/**
 * Shared luxury Vintage 06/07/08 engraving scene engine.
 * Every template supplies its own 3 unique 9:16 WebP plates (`threshold.webp`,
 * `landscape.webp`, `frame.webp`), custom color palette, frame silhouette
 * (`oval` | `arch` | `quatrefoil`), and wildlife choice.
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
import styles from "./vintage.module.css";

export type VintagePhase = "cover" | "playing" | "settled";

export interface VintageStageProps {
  phase: VintagePhase;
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

export interface VintageThemeConfig {
  /** Folder under /public/templates/<slug>/ */
  slug: string;
  panelShape: "oval" | "arch" | "quatrefoil";
  wildlife: "bird-butterflies" | "butterflies" | "serene";
  /** Background parchment/base color */
  parch: string;
  /** Primary deep text & button color */
  ink: string;
  /** Secondary border / heading accent */
  ink2: string;
  /** Muted subtitle color */
  muted: string;
  /** Metallic accent 1 (darker gold/bronze/silver) */
  accent: string;
  /** Metallic accent 2 (bright highlight) */
  accentLight: string;
  /** Button gradient start & end */
  btnStart: string;
  btnEnd: string;
  /** Panel translucent frosted gradient (light/dark) */
  panelMode?: "light" | "dark";
  /** Petal colors array (3-4 hex values) */
  petalColors: [string, string, string, string];
  /** Butterfly wing primary & secondary colors */
  bflyColor: string;
  bflyEdge: string;
  /** Kingfisher / bird body & wing colors */
  birdBody?: string;
  birdWing?: string;
  /** Vignette edge color (rgb triple like "56, 14, 19") */
  vignetteRgb: string;
  /** Cover scrim base color (rgb triple like "248, 239, 222") */
  scrimRgb: string;
  /** Optional subtle glow behind parting threshold */
  sunRgb?: string;
  /** Optional total animation duration in seconds (default 8.4) */
  duration?: number;
}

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

const QUATREFOIL_OUTER =
  "M 140 8 C 204 8 242 52 246 112 C 266 130 274 176 274 230 C 274 284 266 330 246 348 C 242 408 204 452 140 452 C 76 452 38 408 34 348 C 14 330 6 284 6 230 C 6 176 14 130 34 112 C 38 52 76 8 140 8 Z";
const QUATREFOIL_INNER =
  "M 140 16 C 198 16 234 57 238 115 C 258 133 266 177 266 230 C 266 283 258 327 238 345 C 234 403 198 444 140 444 C 82 444 46 403 42 345 C 22 327 14 283 14 230 C 14 177 22 133 42 115 C 46 57 82 16 140 16 Z";

const ARCH_OUTER =
  "M 5 140 C 5 60 66 5 140 5 C 214 5 275 60 275 140 L 275 432 C 275 446 264 455 250 455 L 30 455 C 16 455 5 446 5 432 Z";
const ARCH_INNER =
  "M 13 140 C 13 66 70 13 140 13 C 210 13 267 66 267 140 L 267 428 C 267 439 258 447 247 447 L 33 447 C 22 447 13 439 13 428 Z";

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
  butterflies: Array<HTMLDivElement | null>;
  panel: HTMLDivElement | null;
  borderOuter: SVGGeometryElement | null;
  borderInner: SVGGeometryElement | null;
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

function apply(t: number, r: StageRefs, total: number) {
  const s = total / 8.4;
  const W = r.root.clientWidth || 390;
  const H = r.root.clientHeight || 694;

  const cp = easeInOut(seg(t, 0, 0.9 * s));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  const seamIn = seg(t, 0.35 * s, 1.15 * s);
  const seamOut = seg(t, 1.25 * s, 2.55 * s);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  const sp = easeInOut(seg(t, 0.9 * s, 3.15 * s));
  const tremble =
    t > 0.6 * s && t < 0.95 * s
      ? Math.sin(t * 48) * 0.24 * Math.sin(seg(t, 0.6 * s, 0.95 * s) * Math.PI)
      : 0;
  if (r.gateWrap) {
    r.gateWrap.style.opacity = String(1 - seg(t, 2.35 * s, 3.45 * s));
    r.gateWrap.style.visibility = sp >= 0.99 ? "hidden" : "visible";
  }
  if (r.halfL) {
    r.halfL.style.transform = `translate3d(${(-sp * 58).toFixed(2)}%, 0, 0) scale(${(1 + sp * 0.16).toFixed(3)}) rotate(${(-sp * 3.2 + tremble).toFixed(2)}deg)`;
  }
  if (r.halfR) {
    r.halfR.style.transform = `translate3d(${(sp * 58).toFixed(2)}%, 0, 0) scale(${(1 + sp * 0.16).toFixed(3)}) rotate(${(sp * 3.2 + tremble).toFixed(2)}deg)`;
  }

  const cam = easeInOut(seg(t, 0.9 * s, 4.4 * s));
  if (r.landscape) {
    r.landscape.style.transform = `scale(${(1.04 + cam * 0.14).toFixed(3)}) translate3d(0, ${(-cam * 2.2).toFixed(2)}%, 0)`;
    r.landscape.style.opacity = String(1 - seg(t, 5.4 * s, 7.6 * s) * 0.22);
  }
  if (r.sun) {
    r.sun.style.opacity = String(
      seg(t, 1.0 * s, 2.3 * s) * (1 - seg(t, 5.6 * s, 7.6 * s) * 0.35) * 0.85
    );
  }
  if (r.rays) {
    r.rays.style.opacity = String(
      seg(t, 1.1 * s, 2.6 * s) * (1 - seg(t, 5.4 * s, 7.6 * s) * 0.45) * 0.45
    );
  }

  const fp = easeOut(seg(t, 2.55 * s, 4.9 * s));
  if (r.frame) {
    r.frame.style.opacity = String(fp);
    r.frame.style.transform = `scale(${(1.13 - fp * 0.13).toFixed(3)})`;
  }

  const birdP = seg(t, 3.3 * s, 6.2 * s);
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

  const bSpecs = [
    { start: 3.1 * s, end: 6.8 * s, x0: 0.16, y0: 0.28, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, sc: 0.92 },
    { start: 3.6 * s, end: 7.2 * s, x0: 0.82, y0: 0.46, cx: 0.56, cy: 0.34, x1: 0.12, y1: 0.25, sc: 0.74 },
    { start: 4.1 * s, end: 7.5 * s, x0: 0.78, y0: 0.74, cx: 0.56, cy: 0.58, x1: 0.20, y1: 0.62, sc: 0.64 },
  ];
  r.butterflies.forEach((el, i) => {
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
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${spec.sc}) rotate(${(Math.sin(bp * Math.PI * 5) * 14).toFixed(1)}deg)`;
    } else {
      el.style.opacity = "0";
    }
  });

  const panelFade = easeOut(seg(t, 5.0 * s, 6.2 * s));
  const drawOuter = easeInOut(seg(t, 5.2 * s, 7.35 * s));
  const drawInner = easeInOut(seg(t, 5.5 * s, 7.65 * s));
  const crestFade = easeOut(seg(t, 7.1 * s, 8.0 * s));
  const textFade = easeOut(seg(t, 6.0 * s, 7.4 * s));

  if (r.panel) {
    r.panel.style.opacity = String(panelFade);
    r.panel.style.transform = `scale(${(0.94 + panelFade * 0.06).toFixed(3)})`;
  }
  if (r.borderOuter) {
    r.borderOuter.style.strokeDashoffset = String((100 * (1 - drawOuter)).toFixed(2));
  }
  if (r.borderInner) {
    r.borderInner.style.strokeDashoffset = String((100 * (1 - drawInner)).toFixed(2));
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

export function VintageStage({
  theme,
  ...props
}: VintageStageProps & { theme: VintageThemeConfig }) {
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
  const butterfliesRef = useRef<Array<HTMLDivElement | null>>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const borderOuterRef = useRef<SVGGeometryElement>(null);
  const borderInnerRef = useRef<SVGGeometryElement>(null);
  const crestTopRef = useRef<HTMLDivElement>(null);
  const crestBottomRef = useRef<HTMLDivElement>(null);
  const panelTextRef = useRef<HTMLDivElement>(null);

  const { phase, headingRef } = props;
  const total = theme.duration ?? 8.4;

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
  const mono = monoSecond ? `${monoFirst} · ${monoSecond}` : monoFirst;
  const coverNameLen = props.brideName.length + props.groomName.length + 3;
  const coverNameSize = `${Math.min(9.0, 122 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;
  const panelNameSize = `${Math.min(9.4, 114 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;

  const isDark = theme.panelMode === "dark";
  const sunRgb = theme.sunRgb ?? "255, 224, 152";
  const basePath = `/templates/${theme.slug}`;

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
      butterflies: butterfliesRef.current,
      panel: panelRef.current,
      borderOuter: borderOuterRef.current,
      borderInner: borderInnerRef.current,
      crestTop: crestTopRef.current,
      crestBottom: crestBottomRef.current,
      panelText: panelTextRef.current,
    };
    if (phase === "cover") {
      apply(0, refs, total);
      return;
    }
    if (phase === "settled" || instantSettled) {
      apply(total, refs, total);
      return;
    }

    let raf = 0;
    const startAt = performance.now();
    const step = (now: number) => {
      const t = (now - startAt) / 1000;
      if (t >= total) {
        apply(total, refs, total);
        return;
      }
      apply(t, refs, total);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, instantSettled, total]);

  const shapeClass =
    theme.panelShape === "quatrefoil"
      ? styles.panelQuatrefoil
      : theme.panelShape === "arch"
        ? styles.panelArch
        : styles.panelOval;

  const showBird = theme.wildlife === "bird-butterflies";
  const showButterflies = theme.wildlife !== "serene";

  const cssVars = {
    "--v-parch": theme.parch,
    "--v-ink": theme.ink,
    "--v-ink2": theme.ink2,
    "--v-muted": theme.muted,
    "--v-accent": theme.accent,
    "--v-accent-light": theme.accentLight,
    "--v-btn-start": theme.btnStart,
    "--v-btn-end": theme.btnEnd,
    "--v-vig": theme.vignetteRgb,
    "--v-scrim": theme.scrimRgb,
    "--v-sun": sunRgb,
  } as CSSProperties;

  const driftPetals = [
    { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: theme.petalColors[0] },
    { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: theme.petalColors[1] },
    { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: theme.petalColors[2] },
    { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: theme.petalColors[3] },
    { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: theme.petalColors[1] },
    { left: "58%", delay: "4.8s", dur: "10.8s", size: 10, color: theme.petalColors[2] },
  ];

  return (
    <section
      ref={rootRef}
      style={cssVars}
      className={`${styles.stage}${isDark ? ` ${styles.stageDark}` : ""}${isSettled ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
      {/* Layer 1: Engraved landscape with slow Ken Burns drift */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src={`${basePath}/landscape.webp`}
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
        </div>
      </div>

      {/* Sunlit haze & rotating light rays */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Layer 2: Botanical / heritage frame with gentle breeze sway */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src={`${basePath}/frame.webp`}
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Floating shimmer motes */}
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

      {/* Drifting painted petals */}
      <div className={styles.petalField} aria-hidden="true">
        {driftPetals.map((p, i) => (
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

      {/* Layer 3: Symmetrical threshold splitting from center */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src={`${basePath}/threshold.webp`}
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src={`${basePath}/threshold.webp`}
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
        </div>
      </div>

      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Layer 4: Flying bird */}
      {showBird && (
        <div className={styles.bird} ref={birdRef} aria-hidden="true">
          <svg viewBox="0 0 88 60" fill="none">
            <path d="M14 35 L2 44 L17 45 L28 38 Z" fill={theme.birdWing ?? "#28588f"} stroke={theme.ink} strokeWidth="1.2" />
            <path d="M20 34 Q36 22 56 26 Q66 28 65 37 Q56 46 37 46 Q24 44 20 34 Z" fill={theme.birdBody ?? "#d97236"} stroke={theme.ink} strokeWidth="1.2" />
            <path d="M24 31 Q38 20 55 24 Q60 28 52 33 Q38 35 24 31 Z" fill={theme.birdWing ?? "#2463a8"} />
            <circle cx="60" cy="24" r="7" fill={theme.birdWing ?? "#2463a8"} stroke={theme.ink} strokeWidth="1.2" />
            <path d="M58 27 Q62 29 66 27 Q64 31 59 31 Z" fill="#fbf5e8" />
            <path d="M67 23 L85 26 L67 29 Z" fill="#261d18" />
            <circle cx="62" cy="22.5" r="1.4" fill="#18100d" />
            <g className={styles.wing}>
              <path d="M36 31 Q26 10 47 2 Q57 18 46 34 Q40 36 36 31 Z" fill={theme.birdWing ?? "#2f74c2"} stroke={theme.ink} strokeWidth="1.2" />
              <path d="M39 28 Q35 16 47 8" stroke="#e4f0ff" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </svg>
        </div>
      )}

      {/* Layer 4b: Fluttering butterflies */}
      {showButterflies &&
        [0, 1, 2].map((i) => (
          <div
            key={i}
            className={styles.butterfly}
            ref={(el) => {
              butterfliesRef.current[i] = el;
            }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 48 36" fill="none">
              <g className={styles.bWingL}>
                <path d="M24 19 C16 5 3 6 4 17 C5 23 14 24 24 19 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1.1" />
                <path d="M24 21 C15 22 9 29 14 33 C19 35 23 28 24 21 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1.1" opacity="0.88" />
              </g>
              <g className={styles.bWingR}>
                <path d="M24 19 C32 5 45 6 44 17 C43 23 34 24 24 19 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1.1" />
                <path d="M24 21 C33 22 39 29 34 33 C29 35 25 28 24 21 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1.1" opacity="0.88" />
              </g>
              <ellipse cx="24" cy="21" rx="1.6" ry="7" fill={theme.bflyEdge} />
            </svg>
          </div>
        ))}

      {/* Ongoing ambient butterflies when settled */}
      {showButterflies && (
        <div className={styles.ambientButterflies} aria-hidden="true">
          <div className={styles.ambientBfly1}>
            <svg viewBox="0 0 48 36" fill="none">
              <g className={styles.bWingL}>
                <path d="M24 19 C16 5 3 6 4 17 C5 23 14 24 24 19 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1" />
                <path d="M24 21 C15 22 9 29 14 33 C19 35 23 28 24 21 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1" opacity="0.85" />
              </g>
              <g className={styles.bWingR}>
                <path d="M24 19 C32 5 45 6 44 17 C43 23 34 24 24 19 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1" />
                <path d="M24 21 C33 22 39 29 34 33 C29 35 25 28 24 21 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1" opacity="0.85" />
              </g>
              <ellipse cx="24" cy="21" rx="1.4" ry="6.5" fill={theme.bflyEdge} />
            </svg>
          </div>
          <div className={styles.ambientBfly2}>
            <svg viewBox="0 0 48 36" fill="none">
              <g className={styles.bWingL}>
                <path d="M24 19 C16 5 3 6 4 17 C5 23 14 24 24 19 Z" fill={theme.accentLight} stroke={theme.bflyEdge} strokeWidth="1" />
                <path d="M24 21 C15 22 9 29 14 33 C19 35 23 28 24 21 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1" opacity="0.88" />
              </g>
              <g className={styles.bWingR}>
                <path d="M24 19 C32 5 45 6 44 17 C43 23 34 24 24 19 Z" fill={theme.accentLight} stroke={theme.bflyEdge} strokeWidth="1" />
                <path d="M24 21 C33 22 39 29 34 33 C29 35 25 28 24 21 Z" fill={theme.bflyColor} stroke={theme.bflyEdge} strokeWidth="1" opacity="0.88" />
              </g>
              <ellipse cx="24" cy="21" rx="1.4" ry="6.5" fill={theme.bflyEdge} />
            </svg>
          </div>
        </div>
      )}

      {/* Layer 5: Frosted panel + gap-free double metallic border */}
      <section
        className={styles.panelWrap}
        aria-label="Panel nama mempelai"
        aria-hidden={phase === "cover"}
        inert={phase !== "settled" && !instantSettled}
      >
        <div className={`${styles.panel} ${shapeClass}`} ref={panelRef}>
          <div className={styles.panelSheen} aria-hidden="true" />

          <svg
            className={styles.panelFrameSvg}
            viewBox="0 0 280 460"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`${uid}-outer`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={theme.ink2} />
                <stop offset="50%" stopColor={theme.ink} />
                <stop offset="100%" stopColor={theme.ink2} />
              </linearGradient>
              <linearGradient id={`${uid}-inner`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={theme.accent} />
                <stop offset="50%" stopColor={theme.accentLight} />
                <stop offset="100%" stopColor={theme.accent} />
              </linearGradient>
            </defs>
            {theme.panelShape === "quatrefoil" ? (
              <>
                <path
                  ref={borderOuterRef as RefObject<SVGPathElement>}
                  d={QUATREFOIL_OUTER}
                  pathLength={100}
                  fill="none"
                  stroke={`url(#${uid}-outer)`}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset="100"
                />
                <path
                  ref={borderInnerRef as RefObject<SVGPathElement>}
                  d={QUATREFOIL_INNER}
                  pathLength={100}
                  fill="none"
                  stroke={`url(#${uid}-inner)`}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset="100"
                />
              </>
            ) : theme.panelShape === "arch" ? (
              <>
                <path
                  ref={borderOuterRef as RefObject<SVGPathElement>}
                  d={ARCH_OUTER}
                  pathLength={100}
                  fill="none"
                  stroke={`url(#${uid}-outer)`}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset="100"
                />
                <path
                  ref={borderInnerRef as RefObject<SVGPathElement>}
                  d={ARCH_INNER}
                  pathLength={100}
                  fill="none"
                  stroke={`url(#${uid}-inner)`}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset="100"
                />
              </>
            ) : (
              <>
                <rect
                  ref={borderOuterRef as RefObject<SVGRectElement>}
                  x="5"
                  y="5"
                  width="270"
                  height="450"
                  rx="135"
                  ry="135"
                  pathLength={100}
                  fill="none"
                  stroke={`url(#${uid}-outer)`}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset="100"
                />
                <rect
                  ref={borderInnerRef as RefObject<SVGRectElement>}
                  x="12"
                  y="12"
                  width="256"
                  height="436"
                  rx="128"
                  ry="128"
                  pathLength={100}
                  fill="none"
                  stroke={`url(#${uid}-inner)`}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset="100"
                />
              </>
            )}
          </svg>

          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 26" fill="none">
              <path d="M6 13H24M40 13H58" stroke={theme.accent} strokeWidth="1.3" strokeLinecap="round" />
              <path d="M32 3L39 13L32 23L25 13Z" fill={theme.ink2} stroke={theme.accentLight} strokeWidth="1.6" />
              <circle cx="32" cy="13" r="2.8" fill={theme.accentLight} />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 20" fill="none">
              <path d="M4 10H21M35 10H52" stroke={theme.accent} strokeWidth="1.2" strokeLinecap="round" />
              <path d="M28 3L33.5 10L28 17L22.5 10Z" fill={theme.ink2} stroke={theme.accentLight} strokeWidth="1.4" />
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              {mono}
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
          </div>
        </div>
      </section>

      {/* Locked Cover Overlay */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverScrim} aria-hidden="true" />
        <div className={styles.coverText}>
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
      <p className={styles.scrollHint} aria-hidden="true">
        Gulir ke bawah
      </p>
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
