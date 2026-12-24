"use client";

/**
 * Ulos Danau versi baru — "Gerbang Ulos, Solu di Danau Toba":
 * - Cover terkunci: Danau Toba + pulau Samosir + solu + rumah Batak
 *   (`landscape-v2.webp`) + bingkai ulos/gorga (`frame-v2.webp`,
 *   tengah krem, multiply); teks berkumpul di tengah layar seperti
 *   Sogan — monogram, "The Wedding Of", nama, tamu, tombol Buka
 *   Undangan — satu kelompok tengah, bukan disebar atas-bawah, tanpa
 *   tanggal/kota/kartu tamu di cover (aturan user 2026-12-24).
 *   Tanggal/kota tampil di panel akhir.
 * - Klik: cover terangkat, seam cahaya menyala di garis tengah,
 *   gerbang ukiran gorga/ulos simetris bermedali (`threshold-v2.webp`,
 *   satu file dibelah clip-path 50%) terbelah dua, kamera masuk
 *   parallax 3 lapis ke tepi Danau Toba menuju solu (landscape
 *   lambat, frame sedang, sudut ulos foreground tercepat keluar),
 *   burung enggang SVG melintas jalur Bezier disusul kupu-kupu,
 *   lanskap ditahan tanpa teks, panel akhir frosted border ganda
 *   (pathLength=100) mendarat diam.
 * - Warna UI cerah ceria sesuai tema: biru danau kobalt-turquoise,
 *   merah ulos cerah, emas, hijau bukit, coral, langit cerah, krem
 *   — tidak monokrom.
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
import styles from "./ulos.module.css";

export type UlosPhase = "cover" | "playing" | "settled";

export interface UlosStageProps {
  phase: UlosPhase;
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

const LAKE_MOTES = [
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

const CORAL_PETALS = [
  { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: "#ff8a75" },
  { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: "#ffd34d" },
  { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: "#ff6b57" },
  { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: "#a8d8f0" },
  { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: "#ffb3a3" },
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
  bird: HTMLDivElement | null;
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

  /* 1. Cover terangkat, gerbang gorga/ulos terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam cahaya pagi menyala di garis tengah gerbang */
  const seamIn = seg(t, 0.4, 1.25);
  const seamOut = seg(t, 1.35, 2.9);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Gerbang gorga/ulos terbelah simetris clip-path 50% */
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

  /* 4. Kamera masuk tepi Danau Toba menuju solu — parallax 3 lapis:
   *    landscape (background, lambat), frame (midground, sedang),
   *    sudut ulos (foreground, tercepat membesar & keluar). */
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

  /* 6. Burung enggang besar melintasi Danau Toba (jalur Bezier) */
  const dragonP = seg(t, 3.9, 6.9);
  if (r.bird) {
    if (dragonP > 0 && dragonP < 1) {
      const q = 1 - dragonP;
      const x = (q * q * -0.08 + 2 * q * dragonP * 0.46 + dragonP * dragonP * 1.12) * W;
      const y =
        (q * q * 0.62 + 2 * q * dragonP * 0.3 + dragonP * dragonP * 0.18) * H +
        Math.sin(dragonP * Math.PI * 5) * 9;
      r.bird.style.opacity = String(Math.min(1, dragonP * 6, (1 - dragonP) * 5));
      r.bird.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-16 + dragonP * 10).toFixed(1)}deg) scale(${(0.85 + dragonP * 0.25).toFixed(3)})`;
    } else {
      r.bird.style.opacity = "0";
    }
  }

  /* 7. Kupu-kupu kecil menyusul (Bezier) */
  const dragonSpecs = [
    { start: 3.6, end: 7.4, x0: 0.16, y0: 0.3, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, s: 0.92 },
    { start: 4.2, end: 7.8, x0: 0.84, y0: 0.48, cx: 0.56, cy: 0.34, x1: 0.1, y1: 0.26, s: 0.74 },
    { start: 4.8, end: 8.1, x0: 0.8, y0: 0.76, cx: 0.56, cy: 0.6, x1: 0.18, y1: 0.64, s: 0.64 },
  ];
  r.butterflies.forEach((el, i) => {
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

  /* 8. Lanskap danau ditahan tanpa teks, lalu panel frosted border ganda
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
 * Burung enggang orisinal (profil terbang ke kanan): paruh besar
 * melengkung emas dengan balung (casque) merah di atasnya, kantong
 * leher coral, badan biru danau gelap, sayap jauh/dekat grup
 * terpisah mengepak dari pangkal bahu, ekor putih berpita hitam.
 */
function Hornbill() {
  return (
    <svg viewBox="0 0 168 104" fill="none" aria-hidden="true">
      {/* sayap jauh */}
      <g className={styles.bWingL}>
        <path d="M84 46 C72 24 54 10 34 8 C48 26 64 40 82 52 Z" fill="#1450a0" fillOpacity="0.78" stroke="#0d3b5c" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M80 46 C68 30 54 20 42 16" stroke="#17b6c9" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
      </g>
      {/* ekor putih berpita hitam */}
      <path d="M56 54 L10 66 L16 78 L58 66 Z" fill="#fffaf0" stroke="#0d3b5c" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M24 63 L33 62 L31 73 L22 74 Z" fill="#14324a" />
      {/* badan */}
      <path d="M50 60 C60 44 88 37 108 43 C121 47 123 58 110 64 C90 73 60 71 50 60 Z" fill="#14324a" stroke="#0d3b5c" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M62 64 C76 58 96 57 108 61 C96 68 74 69 62 64 Z" fill="#fffaf0" opacity="0.92" />
      {/* sayap dekat */}
      <g className={styles.bWingR}>
        <path d="M88 52 C82 26 66 9 44 3 C56 27 70 44 86 58 Z" fill="#0d3b5c" stroke="#17b6c9" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M84 50 C76 32 64 19 52 13 M80 54 C70 40 60 29 50 23" stroke="#17b6c9" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
        <path d="M58 18 L66 30 L58 32 L52 22 Z" fill="#f2b705" opacity="0.9" />
      </g>
      {/* kepala + balung merah + paruh emas melengkung */}
      <circle cx="116" cy="45" r="13.5" fill="#14324a" stroke="#0d3b5c" strokeWidth="1.4" />
      <path d="M106 57 C112 64 122 64 126 57 C120 61 112 61 106 57 Z" fill="#ff6b57" />
      <path d="M107 35 C115 22 134 19 143 27 C132 29 121 34 114 41 Z" fill="#d92b2b" stroke="#a31621" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M126 38 C144 33 159 39 164 50 C152 55 137 55 126 51 Z" fill="#f2b705" stroke="#b97a00" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M128 47 C140 45 152 46 161 49" stroke="#b97a00" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="118" cy="43" r="3.4" fill="#fffaf0" />
      <circle cx="119" cy="43" r="1.8" fill="#0d3b5c" />
    </svg>
  );
}

/**
 * Kupu-kupu danau orisinal (tampak atas, kepala di atas): sayap
 * coral-emas dan turquoise grup terpisah mengepak ke badan,
 * antena melengkung, badan biru danau gelap.
 */
function LakeButterfly() {
  return (
    <svg viewBox="0 0 100 84" fill="none" aria-hidden="true">
      <g className={styles.kWingL}>
        <path d="M48 38 C30 14 10 8 6 22 C3 34 22 44 46 44 Z" fill="#ff8a75" fillOpacity="0.92" stroke="#d92b2b" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M46 48 C28 44 12 50 14 62 C16 73 34 70 47 56 Z" fill="#17b6c9" fillOpacity="0.85" stroke="#0b7d8c" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="24" cy="28" r="4.5" fill="#f2b705" />
        <circle cx="30" cy="58" r="3.2" fill="#fffaf0" opacity="0.9" />
      </g>
      <g className={styles.kWingR}>
        <path d="M52 38 C70 14 90 8 94 22 C97 34 78 44 54 44 Z" fill="#ff8a75" fillOpacity="0.92" stroke="#d92b2b" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M54 48 C72 44 88 50 86 62 C84 73 66 70 53 56 Z" fill="#17b6c9" fillOpacity="0.85" stroke="#0b7d8c" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="76" cy="28" r="4.5" fill="#f2b705" />
        <circle cx="70" cy="58" r="3.2" fill="#fffaf0" opacity="0.9" />
      </g>
      <path d="M50 30 C47 44 47 58 50 72 C53 58 53 44 50 30 Z" fill="#0d3b5c" />
      <circle cx="50" cy="27" r="5" fill="#1450a0" />
      <path d="M47 23 C42 14 36 10 30 10 M53 23 C58 14 64 10 70 10" stroke="#0d3b5c" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="30" cy="10" r="2.4" fill="#d92b2b" />
      <circle cx="70" cy="10" r="2.4" fill="#d92b2b" />
    </svg>
  );
}

export function UlosStage(props: UlosStageProps) {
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
  const birdRef = useRef<HTMLDivElement>(null);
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
      fg: fgRef.current,
      bird: birdRef.current,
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
      {/* Lapis background: Danau Toba + Samosir + solu */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/ulos-danau/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.soluGlowL} />
          <div className={styles.soluGlowR} />
        </div>
      </div>

      {/* Matahari pagi + sinar menyapu danau */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapis midground: bingkai (multiply, tengah krem) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/ulos-danau/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Lapis foreground parallax: sudut ulos empat penjuru */}
      <div className={styles.fgLayer} ref={fgRef} aria-hidden="true">
        <span className={`${styles.fgCorner} ${styles.fgTL}`} />
        <span className={`${styles.fgCorner} ${styles.fgTR}`} />
        <span className={`${styles.fgCorner} ${styles.fgBL}`} />
        <span className={`${styles.fgCorner} ${styles.fgBR}`} />
      </div>

      {/* Serbuk emas melayang di atas danau */}
      <div className={styles.moteField} aria-hidden="true">
        {LAKE_MOTES.map((m, i) => (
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

      {/* Kelopak coral saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {CORAL_PETALS.map((p, i) => (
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

      {/* Gerbang gorga/ulos terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/ulos-danau/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/ulos-danau/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya garis tengah gerbang */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Burung enggang besar melintasi Danau Toba (jalur Bezier) */}
      <div className={styles.birdMain} ref={birdRef} aria-hidden="true">
        <Hornbill />
      </div>

      {/* Kupu-kupu kecil menyusul */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={styles.bird}
          ref={(el) => {
            butterfliesRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <LakeButterfly />
        </div>
      ))}

      {/* Kupu-kupu ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientButterflies} aria-hidden="true">
        {[styles.ambientBird1, styles.ambientBird2].map((cls, i) => (
          <div key={i} className={cls}>
            <LakeButterfly />
          </div>
        ))}
      </div>

      {/* Panel akhir frosted + border ganda danau/emas-ulos */}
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
              <linearGradient id={`${uid}-lakeGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1450a0" />
                <stop offset="45%" stopColor="#0d3b5c" />
                <stop offset="100%" stopColor="#17b6c9" />
              </linearGradient>
              <linearGradient id={`${uid}-ulosGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e8a400" />
                <stop offset="50%" stopColor="#f2b705" />
                <stop offset="100%" stopColor="#d92b2b" />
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
              stroke={`url(#${uid}-lakeGrad)`}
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
              stroke={`url(#${uid}-ulosGrad)`}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
          </svg>

          {/* Crest medali gorga atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 26" fill="none">
              <path d="M6 13H24M40 13H58" stroke="#43a35e" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M15 8.5V17.5M49 8.5V17.5" stroke="#e8a400" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M32 1L38.5 13L32 25L25.5 13Z" fill="#1450a0" stroke="#f2b705" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="32" cy="13" r="3" fill="#ff6b57" />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 20" fill="none">
              <path d="M4 10H21M35 10H52" stroke="#43a35e" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M28 1L33.5 10L28 19L22.5 10Z" fill="#1450a0" stroke="#f2b705" strokeWidth="1.4" strokeLinejoin="round" />
              <circle cx="28" cy="10" r="2.4" fill="#ff6b57" />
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

      {/* Sampul terkunci: Danau Toba + solu, bingkai multiply,
          teks berkumpul di tengah layar seperti Sogan */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/ulos-danau/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/ulos-danau/frame-v2.webp"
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
