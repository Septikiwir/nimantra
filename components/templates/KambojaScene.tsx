"use client";

/**
 * Kamboja Bali versi baru — "Melewati Candi Bentar, Menuju Bale":
 * - Cover terkunci: halaman pura + bale + gunung (`landscape-v2.webp`)
 *   + bingkai kamboja/penjor (`frame-v2.webp`, tengah krem, multiply);
 *   teks berkumpul di tengah layar seperti Sogan — monogram,
 *   "The Wedding Of", nama, tamu, tombol Buka Undangan — satu
 *   kelompok tengah, bukan disebar atas-bawah, tanpa tanggal/kota/
 *   kartu tamu di cover (aturan user 2026-12-24). Tanggal/kota
 *   tampil di panel akhir.
 * - Klik: cover terangkat, seam cahaya menyala di celah tengah,
 *   gerbang candi bentar simetris bermedali kamboja
 *   (`threshold-v2.webp`, separuh kiri dicerminkan persis, satu file
 *   dibelah clip-path 50%) terbelah dua, kamera masuk parallax
 *   3 lapis ke halaman pura menuju bale (landscape lambat, frame
 *   sedang, sudut kamboja foreground tercepat keluar), capung SVG
 *   melintas jalur Bezier, lanskap ditahan tanpa teks, panel akhir
 *   frosted border ganda (pathLength=100) mendarat diam.
 * - Warna UI cerah ceria sesuai tema Bali: coral kamboja #ff7a5c,
 *   kuning marigold #f2b705, turquoise #0e9594, hijau daun #43a35e,
 *   biru langit #4aa8d8, emas #c99700, krem — tidak monokrom.
 * - Satu fungsi apply(t) requestAnimationFrame; TOTAL 9,5 detik,
 *   engine membuka scroll 8,9 dan settle 9,5 (pola wekita).
 *   Klik/wheel/touch saat playing = skip; reduced-motion settled.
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
import styles from "./kamboja.module.css";

export type KambojaPhase = "cover" | "playing" | "settled";

export interface KambojaStageProps {
  phase: KambojaPhase;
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

const POLLEN_MOTES = [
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

const FRANGIPANI_PETALS = [
  { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: "#ff9d85" },
  { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: "#ffd34d" },
  { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: "#ff7a5c" },
  { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: "#a8e6e2" },
  { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: "#fff3e0" },
  { left: "58%", delay: "4.8s", dur: "10.8s", size: 10, color: "#bfe3c8" },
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
  dragonfly: HTMLDivElement | null;
  dragonflies: Array<HTMLDivElement | null>;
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

  /* 1. Cover terangkat, gerbang candi bentar terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam cahaya pagi menyala di celah tengah candi bentar */
  const seamIn = seg(t, 0.4, 1.25);
  const seamOut = seg(t, 1.35, 2.9);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Gerbang candi bentar terbelah simetris clip-path 50% */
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

  /* 4. Kamera masuk halaman pura menuju bale — parallax 3 lapis:
   *    landscape (background, lambat), frame (midground, sedang),
   *    sudut bambu (foreground, tercepat membesar & keluar). */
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

  /* 6. Capung besar melintasi halaman pura menuju bale (jalur Bezier) */
  const dragonP = seg(t, 3.9, 6.9);
  if (r.dragonfly) {
    if (dragonP > 0 && dragonP < 1) {
      const q = 1 - dragonP;
      const x = (q * q * -0.08 + 2 * q * dragonP * 0.46 + dragonP * dragonP * 1.12) * W;
      const y =
        (q * q * 0.62 + 2 * q * dragonP * 0.3 + dragonP * dragonP * 0.18) * H +
        Math.sin(dragonP * Math.PI * 5) * 9;
      r.dragonfly.style.opacity = String(Math.min(1, dragonP * 6, (1 - dragonP) * 5));
      r.dragonfly.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-16 + dragonP * 10).toFixed(1)}deg) scale(${(0.85 + dragonP * 0.25).toFixed(3)})`;
    } else {
      r.dragonfly.style.opacity = "0";
    }
  }

  /* 7. Capung kecil menyusul (Bezier) */
  const dragonSpecs = [
    { start: 3.6, end: 7.4, x0: 0.16, y0: 0.3, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, s: 0.92 },
    { start: 4.2, end: 7.8, x0: 0.84, y0: 0.48, cx: 0.56, cy: 0.34, x1: 0.1, y1: 0.26, s: 0.74 },
    { start: 4.8, end: 8.1, x0: 0.8, y0: 0.76, cx: 0.56, cy: 0.6, x1: 0.18, y1: 0.64, s: 0.64 },
  ];
  r.dragonflies.forEach((el, i) => {
    if (!el) return;
    const spec = dragonSpecs[i];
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

  /* 8. Halaman pura + bale ditahan tanpa teks, lalu panel frosted border ganda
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
 * Capung halaman pura Bali orisinal (tampak atas, kepala di kanan): empat
 * sayap tembus pandang berurat turquoise/coral kamboja — pasangan atas dan
 * bawah grup terpisah, mengepak ke arah badan dari pangkal toraks —
 * abdomen beruas meruncing ke kiri, toraks hijau daun, mata majemuk
 * besar coral kamboja + kuning marigold, kaki ramping.
 */
function BaliDragonfly() {
  return (
    <svg viewBox="0 0 128 92" fill="none" aria-hidden="true">
      <g className={styles.dWingL}>
        <path d="M78 40 C62 14 40 2 20 4 C30 22 52 36 76 44 Z" fill="#cdeaf8" fillOpacity="0.72" stroke="#0e9594" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M72 44 C54 28 34 20 16 22 C28 36 50 46 70 48 Z" fill="#ffe0d6" fillOpacity="0.66" stroke="#e94f3d" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M76 42 C58 26 40 14 24 8 M70 46 C54 36 38 29 22 26" stroke="#0e9594" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
      </g>
      <g className={styles.dWingR}>
        <path d="M78 52 C62 78 40 90 20 88 C30 70 52 56 76 48 Z" fill="#cdeaf8" fillOpacity="0.72" stroke="#0e9594" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M72 48 C54 64 34 72 16 70 C28 56 50 46 70 44 Z" fill="#ffe0d6" fillOpacity="0.66" stroke="#e94f3d" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M76 50 C58 66 40 78 24 84 M70 46 C54 56 38 63 22 66" stroke="#0e9594" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
      </g>
      {/* abdomen beruas meruncing */}
      <path d="M76 46 C56 43 32 43 8 46 C32 49 56 49 76 46 Z" fill="#0e9594" stroke="#0b6e6d" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M64 43.6 V48.4 M52 43.4 V48.6 M40 43.8 V48.2 M28 44.4 V47.6 M17 45.2 V46.8" stroke="#f2b705" strokeWidth="1.6" strokeLinecap="round" />
      {/* toraks + kaki */}
      <ellipse cx="82" cy="46" rx="11" ry="8" fill="#43a35e" stroke="#256b45" strokeWidth="1.4" />
      <path d="M78 52 L70 64 M84 53 L80 66 M90 51 L90 64 M78 40 L70 28 M84 39 L80 26 M90 41 L90 28" stroke="#256b45" strokeWidth="1.6" strokeLinecap="round" />
      {/* kepala + mata majemuk */}
      <circle cx="99" cy="46" r="9" fill="#256b45" />
      <circle cx="101" cy="39" r="6.4" fill="#ff7a5c" stroke="#d84f35" strokeWidth="1.1" />
      <circle cx="101" cy="53" r="6.4" fill="#f2b705" stroke="#b97a00" strokeWidth="1.1" />
      <circle cx="103" cy="37" r="2" fill="#ffffff" opacity="0.9" />
      <circle cx="103" cy="51" r="2" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

export function KambojaStage(props: KambojaStageProps) {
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
  const dragonflyRef = useRef<HTMLDivElement>(null);
  const dragonfliesRef = useRef<Array<HTMLDivElement | null>>([]);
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
      dragonfly: dragonflyRef.current,
      dragonflies: dragonfliesRef.current,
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
      {/* Lapis background: halaman pura + bale + gunung */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/kamboja-bali/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.baleGlowL} />
          <div className={styles.baleGlowR} />
        </div>
      </div>

      {/* Matahari pagi + sinar menyapu halaman pura */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapis midground: bingkai (multiply, tengah krem) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/kamboja-bali/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Lapis foreground parallax: sudut bambu empat penjuru */}
      <div className={styles.fgLayer} ref={fgRef} aria-hidden="true">
        <span className={`${styles.fgCorner} ${styles.fgTL}`} />
        <span className={`${styles.fgCorner} ${styles.fgTR}`} />
        <span className={`${styles.fgCorner} ${styles.fgBL}`} />
        <span className={`${styles.fgCorner} ${styles.fgBR}`} />
      </div>

      {/* Serbuk sari marigold melayang di halaman pura */}
      <div className={styles.moteField} aria-hidden="true">
        {POLLEN_MOTES.map((m, i) => (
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

      {/* Kelopak kamboja gugur saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {FRANGIPANI_PETALS.map((p, i) => (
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

      {/* Gerbang candi bentar bambu terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/kamboja-bali/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/kamboja-bali/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya celah tengah candi bentar */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Capung besar melintasi halaman pura menuju bale (jalur Bezier) */}
      <div className={styles.dragonflyMain} ref={dragonflyRef} aria-hidden="true">
        <BaliDragonfly />
      </div>

      {/* Capung kecil menyusul */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={styles.dragonfly}
          ref={(el) => {
            dragonfliesRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <BaliDragonfly />
        </div>
      ))}

      {/* Capung ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientDragonflies} aria-hidden="true">
        {[styles.ambientDragonfly1, styles.ambientDragonfly2].map((cls, i) => (
          <div key={i} className={cls}>
            <BaliDragonfly />
          </div>
        ))}
      </div>

      {/* Panel akhir frosted + border ganda turquoise/emas-coral */}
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
              <linearGradient id={`${uid}-turqGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0e9594" />
                <stop offset="45%" stopColor="#14532d" />
                <stop offset="100%" stopColor="#43a35e" />
              </linearGradient>
              <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#c99700" />
                <stop offset="50%" stopColor="#f2b705" />
                <stop offset="100%" stopColor="#ff7a5c" />
              </linearGradient>
            </defs>
            <path
              ref={borderOuterRef}
              d="M 5 54 L 30 24 L 96 24 L 140 5 L 184 24 L 250 24 L 275 54 L 275 406 L 250 436 L 184 436 L 140 455 L 96 436 L 30 436 L 5 406 Z"
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-turqGrad)`}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
            <path
              ref={borderInnerRef}
              d="M 12 56 L 34 31 L 98 31 L 140 13 L 182 31 L 246 31 L 268 56 L 268 404 L 246 429 L 182 429 L 140 447 L 98 429 L 34 429 L 12 404 Z"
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

          {/* Crest bunga kamboja atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 30" fill="none">
              <path d="M4 15H20M44 15H60" stroke="#43a35e" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M12 10.5V19.5M52 10.5V19.5" stroke="#c99700" strokeWidth="2" strokeLinecap="round" />
              <g transform="translate(32 15)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    d="M0 -2.5 C5 -6 5.5 -12 1.5 -14.5 C-3 -11.5 -3.2 -5.5 0 -2.5 Z"
                    fill="#ffb3a3"
                    stroke="#ff7a5c"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                    transform={`rotate(${deg})`}
                  />
                ))}
                <circle r="2.8" fill="#f2b705" stroke="#c99700" strokeWidth="1" />
              </g>
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 26" fill="none">
              <path d="M3 13H17M39 13H53" stroke="#43a35e" strokeWidth="2.2" strokeLinecap="round" />
              <g transform="translate(28 13)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    d="M0 -2 C4 -4.8 4.4 -9.6 1.2 -11.6 C-2.4 -9.2 -2.6 -4.4 0 -2 Z"
                    fill="#ffe9a8"
                    stroke="#e8a400"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                    transform={`rotate(${deg})`}
                  />
                ))}
                <circle r="2.2" fill="#ff7a5c" stroke="#d84f35" strokeWidth="0.9" />
              </g>
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="kamboja-bali" height="24cqw" />
            </p>
            <p className={styles.pKind}>{props.panelKind || "Pawiwahan"}</p>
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

      {/* Sampul terkunci: halaman pura + bale + gunung, bingkai multiply,
          teks berkumpul di tengah layar seperti Sogan */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/kamboja-bali/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/kamboja-bali/frame-v2.webp"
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
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="kamboja-bali" height="20cqw" color="currentColor" />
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
