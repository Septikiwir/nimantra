"use client";

/**
 * Hong Emas versi baru — "Gerbang Hong, Taman Paviliun":
 * - Cover terkunci: taman klenteng + paviliun (`landscape-v2.webp`)
 *   + bingkai peony/awan (`frame-v2.webp`, tengah krem, multiply);
 *   teks berkumpul di tengah layar seperti Sogan — monogram,
 *   "The Wedding Of", nama, tamu, tombol Buka Undangan — satu
 *   kelompok tengah, bukan disebar atas-bawah, tanpa tanggal/kota/
 *   kartu tamu di cover (aturan user 2026-12-24). Tanggal/kota
 *   tampil di panel akhir.
 * - Klik: cover terangkat, seam cahaya menyala di garis tengah
 *   medali hong, gerbang paifang simetris bermedali hong emas
 *   (`threshold-v2.webp`, satu file dibelah clip-path 50%)
 *   terbelah dua, kamera masuk parallax 3 lapis ke taman paviliun
 *   (landscape lambat, frame sedang, sudut peony foreground
 *   tercepat keluar), burung hong SVG melintas jalur Bezier,
 *   lanskap ditahan tanpa teks, panel akhir frosted border ganda
 *   (pathLength=100) mendarat diam.
 * - Warna UI cerah ceria Tionghoa-Indonesia: vermilion, emas,
 *   jade, turquoise, pink peony, biru langit — tidak monokrom.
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
import styles from "./hong.module.css";

export type HongPhase = "cover" | "playing" | "settled";

export interface HongStageProps {
  phase: HongPhase;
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

const TOTAL = 9.5;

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

const PEONY_PETALS = [
  { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: "#ff8a70" },
  { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: "#ffd34d" },
  { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: "#ff5a3c" },
  { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: "#22b8cf" },
  { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: "#ffb3c2" },
  { left: "58%", delay: "4.8s", dur: "10.8s", size: 10, color: "#ff8fab" },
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
  hongBird: HTMLDivElement | null;
  hongBirds: Array<HTMLDivElement | null>;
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

  /* 1. Cover terangkat, gerbang paifang terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam cahaya pagi menyala di garis tengah medali hong */
  const seamIn = seg(t, 0.4, 1.25);
  const seamOut = seg(t, 1.35, 2.9);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Gerbang paifang terbelah simetris clip-path 50% */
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

  /* 4. Kamera masuk taman paviliun — parallax 3 lapis:
   *    landscape (background, lambat), frame (midground, sedang),
   *    sudut peony (foreground, tercepat membesar & keluar). */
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

  /* 6. Hong besar melintasi taman paviliun (jalur Bezier) */
  const hongP = seg(t, 3.9, 6.9);
  if (r.hongBird) {
    if (hongP > 0 && hongP < 1) {
      const q = 1 - hongP;
      const x = (q * q * -0.08 + 2 * q * hongP * 0.46 + hongP * hongP * 1.12) * W;
      const y =
        (q * q * 0.62 + 2 * q * hongP * 0.3 + hongP * hongP * 0.18) * H +
        Math.sin(hongP * Math.PI * 5) * 9;
      r.hongBird.style.opacity = String(Math.min(1, hongP * 6, (1 - hongP) * 5));
      r.hongBird.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-16 + hongP * 10).toFixed(1)}deg) scale(${(0.85 + hongP * 0.25).toFixed(3)})`;
    } else {
      r.hongBird.style.opacity = "0";
    }
  }

  /* 7. Hong kecil menyusul (Bezier) */
  const hongSpecs = [
    { start: 3.6, end: 7.4, x0: 0.16, y0: 0.3, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, s: 0.92 },
    { start: 4.2, end: 7.8, x0: 0.84, y0: 0.48, cx: 0.56, cy: 0.34, x1: 0.1, y1: 0.26, s: 0.74 },
    { start: 4.8, end: 8.1, x0: 0.8, y0: 0.76, cx: 0.56, cy: 0.6, x1: 0.18, y1: 0.64, s: 0.64 },
  ];
  r.hongBirds.forEach((el, i) => {
    if (!el) return;
    const spec = hongSpecs[i];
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

  /* 8. Lanskap taman ditahan tanpa teks, lalu panel frosted border ganda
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
 * Burung hong (phoenix) emas orisinal, profil menghadap kanan:
 * ekor berlapis vermilion/emas/pink peony/jade berujung mata merak,
 * badan emas bergradasi, sayap terpisah (hWingBack/hWingFront)
 * mengepak dari pangkal bahu, jambul merah berujung emas, paruh
 * vermilion. Tanpa huruf/simbol teks.
 */
function GoldenHong() {
  return (
    <svg viewBox="0 0 160 110" fill="none" aria-hidden="true">
      {/* ekor berlapis menjuntai ke kiri */}
      <path d="M62 58 C34 50 14 34 6 12 C26 22 46 34 64 46 Z" fill="#d92b20" />
      <path d="M60 66 C30 64 10 54 0 36 C22 42 44 50 62 54 Z" fill="#f2b705" />
      <path d="M60 74 C34 78 14 74 2 62 C24 62 44 64 62 64 Z" fill="#ff8fab" />
      <path d="M62 82 C40 90 20 90 6 82 C28 78 46 76 62 74 Z" fill="#1d9e75" />
      <circle cx="10" cy="16" r="5" fill="#0e7c86" stroke="#f2b705" strokeWidth="1.6" />
      <circle cx="5" cy="40" r="4.6" fill="#9c1f1a" stroke="#f2b705" strokeWidth="1.6" />
      <circle cx="7" cy="64" r="4.2" fill="#0f6b4f" stroke="#f2b705" strokeWidth="1.5" />
      {/* sayap belakang */}
      <g className={styles.hWingBack}>
        <path d="M84 44 C66 22 44 12 24 16 C40 28 48 40 46 54 C60 48 74 50 84 56 Z" fill="#ff8fab" stroke="#c94f74" strokeWidth="1.4" strokeLinejoin="round" />
      </g>
      {/* badan emas */}
      <path d="M58 62 C58 44 76 32 96 34 C114 36 124 48 122 62 C120 76 104 84 86 82 C70 80 58 74 58 62 Z" fill="#f2c14e" stroke="#b97a00" strokeWidth="1.6" />
      <path d="M84 80 C100 78 114 70 120 58 C108 72 94 78 80 78 Z" fill="#fff3cf" opacity="0.9" />
      <path d="M74 52 q10 8 24 4 M72 64 q12 8 28 3" stroke="#b97a00" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
      {/* sayap depan mengepak */}
      <g className={styles.hWingFront}>
        <path d="M92 46 C76 20 52 6 30 10 C48 24 58 38 56 54 C70 46 84 48 94 58 Z" fill="#d92b20" stroke="#9c1f1a" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M90 52 C78 34 60 24 44 26 C58 36 64 46 64 56 C74 50 84 52 92 58 Z" fill="#ff5a3c" opacity="0.9" />
        <path d="M88 56 C80 44 68 38 56 40 C66 47 70 53 71 60 C78 55 84 56 89 60 Z" fill="#f2b705" />
      </g>
      {/* leher + kepala */}
      <path d="M108 42 C112 28 122 18 134 14 C130 26 130 38 134 48 C124 52 112 50 108 42 Z" fill="#f2c14e" stroke="#b97a00" strokeWidth="1.5" />
      <circle cx="138" cy="16" r="10" fill="#f2c14e" stroke="#b97a00" strokeWidth="1.5" />
      <circle cx="134" cy="21" r="4" fill="#ff8fab" opacity="0.85" />
      <path d="M147 12 L160 17 L147 23 Q143 17 147 12 Z" fill="#d92b20" />
      <circle cx="141" cy="13" r="2.4" fill="#57120e" />
      <circle cx="142" cy="12" r="0.9" fill="#ffffff" />
      {/* jambul */}
      <g stroke="#d92b20" strokeWidth="2.6" strokeLinecap="round">
        <path d="M132 8 C126 -2 116 -6 107 -3" />
        <path d="M138 6 C136 -5 128 -12 119 -12" />
        <path d="M144 8 C146 -3 141 -12 133 -15" />
      </g>
      <g fill="#f2b705">
        <circle cx="105" cy="-3" r="3.4" />
        <circle cx="117" cy="-12" r="3.4" />
        <circle cx="132" cy="-15" r="3.4" />
      </g>
      {/* kaki */}
      <g stroke="#b97a00" strokeWidth="2.4" strokeLinecap="round">
        <path d="M84 82 q-1 9 -6 14 M98 81 q1 8 -2 14" />
        <path d="M78 96 h-7 M78 96 l-5 5 M96 95 h-7 M96 95 l-5 5" />
      </g>
    </svg>
  );
}

export function HongStage(props: HongStageProps) {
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
  const hongBirdRef = useRef<HTMLDivElement>(null);
  const hongBirdsRef = useRef<Array<HTMLDivElement | null>>([]);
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
      fg: fgRef.current,
      hongBird: hongBirdRef.current,
      hongBirds: hongBirdsRef.current,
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
      {/* Lapis background: taman klenteng + paviliun */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/hong-emas/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.lanternGlowL} />
          <div className={styles.lanternGlowR} />
        </div>
      </div>

      {/* Cahaya lampion + sinar menyapu taman */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapis midground: bingkai (multiply, tengah krem) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/hong-emas/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Lapis foreground parallax: sudut peony empat penjuru */}
      <div className={styles.fgLayer} ref={fgRef} aria-hidden="true">
        <span className={`${styles.fgCorner} ${styles.fgTL}`} />
        <span className={`${styles.fgCorner} ${styles.fgTR}`} />
        <span className={`${styles.fgCorner} ${styles.fgBL}`} />
        <span className={`${styles.fgCorner} ${styles.fgBR}`} />
      </div>

      {/* Serbuk emas melayang */}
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

      {/* Kelopak peony saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {PEONY_PETALS.map((p, i) => (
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

      {/* Gerbang paifang terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/hong-emas/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/hong-emas/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya garis tengah medali hong */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Hong besar melintasi taman paviliun (jalur Bezier) */}
      <div className={styles.hongBirdMain} ref={hongBirdRef} aria-hidden="true">
        <GoldenHong />
      </div>

      {/* Hong kecil menyusul */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={styles.hongBird}
          ref={(el) => {
            hongBirdsRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <GoldenHong />
        </div>
      ))}

      {/* Hong ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientHongBirds} aria-hidden="true">
        {[styles.ambientHongBird1, styles.ambientHongBird2].map((cls, i) => (
          <div key={i} className={cls}>
            <GoldenHong />
          </div>
        ))}
      </div>

      {/* Panel akhir frosted + border ganda jade/emas */}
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
              <linearGradient id={`${uid}-jadeGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1d9e75" />
                <stop offset="45%" stopColor="#0f6b4f" />
                <stop offset="100%" stopColor="#22b8cf" />
              </linearGradient>
              <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e8a400" />
                <stop offset="50%" stopColor="#f2b705" />
                <stop offset="100%" stopColor="#d92b20" />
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
              stroke={`url(#${uid}-jadeGrad)`}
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

          {/* Crest awan-peony atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 26" fill="none">
              <path d="M6 13H24M40 13H58" stroke="#1d9e75" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M15 8.5V17.5M49 8.5V17.5" stroke="#e8a400" strokeWidth="2.2" strokeLinecap="round" />
              <g fill="#ff8fab"><circle cx="32" cy="7" r="5" /><circle cx="26.5" cy="12" r="4.4" /><circle cx="37.5" cy="12" r="4.4" /><circle cx="28.5" cy="17" r="3.8" /><circle cx="35.5" cy="17" r="3.8" /></g>
              <circle cx="32" cy="12.6" r="2.8" fill="#f2b705" stroke="#b97a00" strokeWidth="1" />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 20" fill="none">
              <path d="M4 10H21M35 10H52" stroke="#1d9e75" strokeWidth="2.4" strokeLinecap="round" />
              <g fill="#ff8fab"><circle cx="28" cy="5.4" r="4" /><circle cx="23.6" cy="9.4" r="3.5" /><circle cx="32.4" cy="9.4" r="3.5" /><circle cx="25.2" cy="13.4" r="3" /><circle cx="30.8" cy="13.4" r="3" /></g>
              <circle cx="28" cy="10" r="2.3" fill="#f2b705" stroke="#b97a00" strokeWidth="0.9" />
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

      {/* Sampul terkunci: taman klenteng + paviliun, bingkai multiply,
          teks berkumpul di tengah layar seperti Sogan */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/hong-emas/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/hong-emas/frame-v2.webp"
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
