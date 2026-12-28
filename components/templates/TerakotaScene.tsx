"use client";

/**
 * Terakota Rustic versi baru — "Melewati Gerbang Lengkung, Menuju Halaman Rustic":
 * - Cover terkunci: halaman rustic + pohon zaitun + air mancur turquoise (`landscape-v2.webp`)
 *   + bingkai bunga matahari/pampas/zaitun (`frame-v2.webp`, tengah krem, multiply);
 *   teks berkumpul di tengah layar seperti Sogan — monogram,
 *   "The Wedding Of", nama, tamu, tombol Buka Undangan — satu
 *   kelompok tengah, bukan disebar atas-bawah, tanpa tanggal/kota/
 *   kartu tamu di cover (aturan user 2026-12-24). Tanggal/kota
 *   tampil di panel akhir.
 * - Klik: cover terangkat, seam cahaya menyala di celah tengah,
 *   gerbang lengkung terakota simetris bermedali matahari
 *   (`threshold-v2.webp`, separuh kiri dicerminkan persis, satu file
 *   dibelah clip-path 50%) terbelah dua, kamera masuk parallax
 *   3 lapis ke halaman rustic menuju pohon zaitun (landscape lambat, frame
 *   sedang, sudut bunga matahari foreground tercepat keluar), lebah + kupu-kupu SVG
 *   melintas jalur Bezier, lanskap ditahan tanpa teks, panel akhir
 *   frosted border ganda (pathLength=100) mendarat diam.
 * - Warna UI cerah ceria sesuai tema rustic cerah: coral #ff7a5c,
 *   kuning matahari #f2b705, turquoise #0e9594, hijau zaitun segar #6a994e,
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
import styles from "./terakota.module.css";

export type TerakotaPhase = "cover" | "playing" | "settled";

export interface TerakotaStageProps {
  phase: TerakotaPhase;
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

const SUNFLOWER_PETALS = [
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

  /* 1. Cover terangkat, gerbang lengkung terakota terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam cahaya pagi menyala di celah tengah gerbang lengkung */
  const seamIn = seg(t, 0.4, 1.25);
  const seamOut = seg(t, 1.35, 2.9);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Gerbang lengkung terakota terbelah simetris clip-path 50% */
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

  /* 4. Kamera masuk halaman rustic menuju pohon zaitun — parallax 3 lapis:
   *    landscape (background, lambat), frame (midground, sedang),
   *    sudut bunga matahari (foreground, tercepat membesar & keluar). */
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

  /* 6. Lebah besar melintasi halaman rustic menuju pohon zaitun (jalur Bezier) */
  const beeP = seg(t, 3.9, 6.9);
  if (r.butterfly) {
    if (beeP > 0 && beeP < 1) {
      const q = 1 - beeP;
      const x = (q * q * -0.08 + 2 * q * beeP * 0.46 + beeP * beeP * 1.12) * W;
      const y =
        (q * q * 0.62 + 2 * q * beeP * 0.3 + beeP * beeP * 0.18) * H +
        Math.sin(beeP * Math.PI * 5) * 9;
      r.butterfly.style.opacity = String(Math.min(1, beeP * 6, (1 - beeP) * 5));
      r.butterfly.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-16 + beeP * 10).toFixed(1)}deg) scale(${(0.85 + beeP * 0.25).toFixed(3)})`;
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

  /* 8. Halaman rustic ditahan tanpa teks, lalu panel frosted border ganda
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
 * Lebah halaman rustic orisinal (tampak samping, kepala di kanan):
 * badan kuning matahari berstrip terakota, dua sayap tembus pandang
 * turquoise/krem grup terpisah mengepak dari pangkal toraks, sengat
 * kecil, antena, kaki ramping.
 */
function RusticBee() {
  return (
    <svg viewBox="0 0 128 92" fill="none" aria-hidden="true">
      <g className={styles.wingL}>
        <path d="M62 38 C50 14 30 4 16 10 C24 28 44 40 60 44 Z" fill="#cdeaf8" fillOpacity="0.78" stroke="#0e9594" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M58 40 C44 24 28 16 14 18 C24 32 42 42 56 45 Z" fill="#fff3e0" fillOpacity="0.7" stroke="#e8a400" strokeWidth="1.1" strokeLinejoin="round" />
      </g>
      <g className={styles.wingR}>
        <path d="M66 54 C56 76 38 88 24 84 C32 66 50 56 64 50 Z" fill="#cdeaf8" fillOpacity="0.6" stroke="#0e9594" strokeWidth="1.2" strokeLinejoin="round" />
      </g>
      {/* abdomen berstrip meruncing + sengat */}
      <path d="M84 46 C66 32 38 32 20 42 L8 46 L20 50 C38 60 66 60 84 46 Z" fill="#f2b705" stroke="#b97a00" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M68 36 C64 42 64 50 68 56 M52 34 C48 41 48 51 52 58 M37 36 C34 42 34 50 37 56" stroke="#5a2d12" strokeWidth="5" strokeLinecap="round" fill="none" />
      {/* toraks berbulu + kaki */}
      <ellipse cx="88" cy="46" rx="12" ry="10" fill="#e4572e" stroke="#c94f2e" strokeWidth="1.4" />
      <path d="M82 54 L74 68 M90 55 L86 70 M97 52 L97 66" stroke="#5a2d12" strokeWidth="1.7" strokeLinecap="round" />
      {/* kepala + mata + antena */}
      <circle cx="106" cy="44" r="9.5" fill="#5a2d12" />
      <circle cx="109" cy="41" r="3.4" fill="#ffffff" opacity="0.92" />
      <path d="M108 36 C112 28 118 24 124 24 M103 35 C104 27 108 21 113 18" stroke="#5a2d12" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="124" cy="24" r="2.4" fill="#ff7a5c" />
      <circle cx="113" cy="18" r="2.4" fill="#f2b705" />
    </svg>
  );
}

/**
 * Kupu-kupu halaman rustic orisinal (tampak atas, kepala di kanan):
 * sayap coral/kuning matahari berbintik turquoise grup terpisah,
 * badan zaitun, antena berujung bulat.
 */
function RusticButterfly() {
  return (
    <svg viewBox="0 0 128 92" fill="none" aria-hidden="true">
      <g className={styles.wingL}>
        <path d="M70 42 C52 12 26 2 14 14 C6 30 30 44 66 47 Z" fill="#ff7a5c" fillOpacity="0.92" stroke="#c94f2e" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M66 48 C48 34 26 32 18 42 C26 54 50 54 66 50 Z" fill="#f2b705" fillOpacity="0.92" stroke="#b97a00" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="36" cy="24" r="5" fill="#0e9594" opacity="0.85" />
        <circle cx="50" cy="34" r="3.4" fill="#fff3e0" opacity="0.9" />
      </g>
      <g className={styles.wingR}>
        <path d="M70 50 C52 80 26 90 14 78 C6 62 30 48 66 45 Z" fill="#ff7a5c" fillOpacity="0.92" stroke="#c94f2e" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M66 44 C48 58 26 60 18 50 C26 38 50 38 66 42 Z" fill="#f2b705" fillOpacity="0.92" stroke="#b97a00" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="36" cy="68" r="5" fill="#0e9594" opacity="0.85" />
        <circle cx="50" cy="58" r="3.4" fill="#fff3e0" opacity="0.9" />
      </g>
      <ellipse cx="76" cy="46" rx="16" ry="5" fill="#386641" />
      <circle cx="94" cy="46" r="6" fill="#386641" />
      <path d="M97 41 C103 33 110 29 117 29 M97 51 C103 59 110 63 117 63" stroke="#386641" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="117" cy="29" r="2.6" fill="#0e9594" />
      <circle cx="117" cy="63" r="2.6" fill="#0e9594" />
    </svg>
  );
}

export function TerakotaStage(props: TerakotaStageProps) {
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
      {/* Lapis background: halaman rustic + pohon zaitun + air mancur turquoise */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/terakota-rustic/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.fountainGlowL} />
          <div className={styles.fountainGlowR} />
        </div>
      </div>

      {/* Matahari pagi + sinar menyapu halaman rustic */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapis midground: bingkai (multiply, tengah krem) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/terakota-rustic/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Lapis foreground parallax: sudut bunga matahari empat penjuru */}
      <div className={styles.fgLayer} ref={fgRef} aria-hidden="true">
        <span className={`${styles.fgCorner} ${styles.fgTL}`} />
        <span className={`${styles.fgCorner} ${styles.fgTR}`} />
        <span className={`${styles.fgCorner} ${styles.fgBL}`} />
        <span className={`${styles.fgCorner} ${styles.fgBR}`} />
      </div>

      {/* Serbuk sari bunga matahari melayang di halaman rustic */}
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

      {/* Kelopak bunga matahari gugur saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {SUNFLOWER_PETALS.map((p, i) => (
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

      {/* Gerbang lengkung terakota terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/terakota-rustic/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/terakota-rustic/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya celah tengah gerbang lengkung */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Lebah besar melintasi halaman rustic menuju pohon zaitun (jalur Bezier) */}
      <div className={styles.beeMain} ref={butterflyRef} aria-hidden="true">
        <RusticBee />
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
          <RusticButterfly />
        </div>
      ))}

      {/* Lebah + kupu ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientCreatures} aria-hidden="true">
        <div className={styles.ambientBee1}>
          <RusticBee />
        </div>
        <div className={styles.ambientButterfly2}>
          <RusticButterfly />
        </div>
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
                <stop offset="45%" stopColor="#6a994e" />
                <stop offset="100%" stopColor="#6a994e" />
              </linearGradient>
              <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#c99700" />
                <stop offset="50%" stopColor="#f2b705" />
                <stop offset="100%" stopColor="#ff7a5c" />
              </linearGradient>
            </defs>
            <path
              ref={borderOuterRef}
              d="M 5 140 A 135 135 0 0 1 275 140 L 275 433 A 22 22 0 0 1 253 455 L 27 455 A 22 22 0 0 1 5 433 Z"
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

          {/* Crest bunga matahari atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 30" fill="none">
              <path d="M4 15H20M44 15H60" stroke="#6a994e" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M12 10.5V19.5M52 10.5V19.5" stroke="#c99700" strokeWidth="2" strokeLinecap="round" />
              <g transform="translate(32 15)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    d="M0 -2.5 C5 -6 5.5 -12 1.5 -14.5 C-3 -11.5 -3.2 -5.5 0 -2.5 Z"
                    fill="#ffd34d"
                    stroke="#e8a400"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                    transform={`rotate(${deg})`}
                  />
                ))}
                <circle r="2.8" fill="#5a2d12" stroke="#b97a00" strokeWidth="1" />
              </g>
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 26" fill="none">
              <path d="M3 13H17M39 13H53" stroke="#6a994e" strokeWidth="2.2" strokeLinecap="round" />
              <g transform="translate(28 13)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    d="M0 -2 C4 -4.8 4.4 -9.6 1.2 -11.6 C-2.4 -9.2 -2.6 -4.4 0 -2 Z"
                    fill="#ffb3a3"
                    stroke="#ff7a5c"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                    transform={`rotate(${deg})`}
                  />
                ))}
                <circle r="2.2" fill="#5a2d12" stroke="#b97a00" strokeWidth="0.9" />
              </g>
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="terakota-rustic" height="24cqw" />
            </p>
            <p className={styles.pKind}>{props.panelKind || "Pernikahan Rustic"}</p>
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

      {/* Sampul terkunci: halaman rustic + pohon zaitun + air mancur turquoise, bingkai multiply,
          teks berkumpul di tengah layar seperti Sogan */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/terakota-rustic/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/terakota-rustic/frame-v2.webp"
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
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="terakota-rustic" height="20cqw" color="currentColor" />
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
