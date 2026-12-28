"use client";

/**
 * Songket Minang versi baru — "Gerbang Gonjong, Halaman Rumah Gadang":
 * - Cover terkunci: rumah gadang + sawah bertingkat (`landscape-v2.webp`) + bingkai
 *   (`frame-v2.webp`, tengah krem, multiply); teks berkumpul di tengah
 *   layar seperti Sogan — monogram, "The Wedding Of", nama, tamu,
 *   tombol Buka Undangan — satu kelompok tengah, bukan disebar
 *   atas-bawah, tanpa tanggal/kota/kartu tamu di cover (aturan user
 *   2026-12-24). Tanggal/kota tampil di panel akhir.
 * - Klik: cover terangkat, seam cahaya menyala di garis tengah medali songket,
 *   gerbang gonjong rumah gadang simetris (`threshold-v2.webp`, satu file
 *   dibelah clip-path 50%) terbelah dua, kamera masuk parallax
 *   3 lapis ke halaman rumah gadang (sawah bertingkat + gunung) (landscape lambat, frame sedang, sudut
 *   songket foreground tercepat keluar), kupu-kupu SVG melintas jalur
 *   Bezier, lanskap ditahan tanpa teks, panel akhir frosted border
 *   ganda (pathLength=100) mendarat diam.
 * - Warna UI cerah ceria sesuai tema: emerald segar, kuning
 *   emas, merah songket songket merah, biru langit, krem — tidak monokrom.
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
import styles from "./songket.module.css";

export type SongketPhase = "cover" | "playing" | "settled";

export interface SongketStageProps {
  phase: SongketPhase;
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

const SONGKET_PETALS = [
  { left: "12%", delay: "0s", dur: "9.5s", size: 14, color: "#ff5a6e" },
  { left: "28%", delay: "2.2s", dur: "11.2s", size: 11, color: "#ffd34d" },
  { left: "48%", delay: "1.1s", dur: "10.4s", size: 13, color: "#d7263d" },
  { left: "68%", delay: "3.6s", dur: "9.8s", size: 12, color: "#a8d8f0" },
  { left: "84%", delay: "0.5s", dur: "11.6s", size: 14, color: "#ffb3ab" },
  { left: "58%", delay: "4.8s", dur: "10.8s", size: 10, color: "#b8ecd9" },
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

  /* 1. Cover terangkat, gerbang gonjong terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam cahaya pagi menyala di garis tengah songket */
  const seamIn = seg(t, 0.4, 1.25);
  const seamOut = seg(t, 1.35, 2.9);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Gerbang gonjong terbelah simetris clip-path 50% */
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

  /* 4. Kamera masuk halaman rumah gadang — parallax 3 lapis:
   *    landscape (background, lambat), frame (midground, sedang),
   *    sudut songket (foreground, tercepat membesar & keluar). */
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

  /* 6. Kupu-kupu besar melintasi halaman rumah gadang (jalur Bezier) */
  const butterflyP = seg(t, 3.9, 6.9);
  if (r.butterfly) {
    if (butterflyP > 0 && butterflyP < 1) {
      const q = 1 - butterflyP;
      const x = (q * q * -0.08 + 2 * q * butterflyP * 0.46 + butterflyP * butterflyP * 1.12) * W;
      const y =
        (q * q * 0.62 + 2 * q * butterflyP * 0.3 + butterflyP * butterflyP * 0.18) * H +
        Math.sin(butterflyP * Math.PI * 5) * 9;
      r.butterfly.style.opacity = String(Math.min(1, butterflyP * 6, (1 - butterflyP) * 5));
      r.butterfly.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-16 + butterflyP * 10).toFixed(1)}deg) scale(${(0.85 + butterflyP * 0.25).toFixed(3)})`;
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

  /* 8. Halaman rumah gadang ditahan tanpa teks, lalu panel frosted border ganda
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
 * Kupu-kupu halaman rumah gadang orisinal (tampak atas, kepala di kanan):
 * sayap depan merah songket berbercak emas/turquoise dan sayap belakang
 * emerald-turquoise — pasangan atas dan bawah grup terpisah (bWingL/
 * bWingR), mengepak ke arah badan dari pangkal toraks — badan ramping
 * cokelat-emas, kepala + antena berujung gada, kaki ramping.
 */
function MinangButterfly() {
  return (
    <svg viewBox="0 0 128 92" fill="none" aria-hidden="true">
      <g className={styles.bWingL}>
        <path d="M80 42 C62 10 36 -2 17 7 C5 13 9 30 27 38 C45 46 68 48 80 42 Z" fill="#d7263d" fillOpacity="0.94" stroke="#b3122e" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M76 44 C58 29 37 27 25 35 C35 46 58 50 76 44 Z" fill="#12b5a5" fillOpacity="0.9" stroke="#0b7a6e" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="34" cy="18" r="5" fill="#f2b705" />
        <circle cx="50" cy="26" r="3.6" fill="#4aa8d8" />
        <circle cx="24" cy="30" r="3" fill="#ffffff" opacity="0.9" />
        <circle cx="44" cy="38" r="2.8" fill="#f2b705" />
        <path d="M78 41 C58 24 38 14 20 12 M74 43 C56 36 40 33 28 36" stroke="#7c1626" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
      </g>
      <g className={styles.bWingR}>
        <path d="M80 50 C62 82 36 94 17 85 C5 79 9 62 27 54 C45 46 68 44 80 50 Z" fill="#d7263d" fillOpacity="0.94" stroke="#b3122e" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M76 48 C58 63 37 65 25 57 C35 46 58 42 76 48 Z" fill="#0e9f6e" fillOpacity="0.9" stroke="#0b6e4f" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="34" cy="74" r="5" fill="#f2b705" />
        <circle cx="50" cy="66" r="3.6" fill="#4aa8d8" />
        <circle cx="24" cy="62" r="3" fill="#ffffff" opacity="0.9" />
        <circle cx="44" cy="54" r="2.8" fill="#f2b705" />
        <path d="M78 51 C58 68 38 78 20 80 M74 49 C56 56 40 59 28 56" stroke="#7c1626" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
      </g>
      {/* badan + kaki */}
      <path d="M88 46 C72 41 50 41 34 46 C50 51 72 51 88 46 Z" fill="#5c3a14" stroke="#3d2708" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M80 50 L74 60 M86 49 L84 60 M80 42 L74 32 M86 43 L84 32" stroke="#3d2708" strokeWidth="1.5" strokeLinecap="round" />
      {/* kepala + antena gada */}
      <circle cx="94" cy="46" r="7" fill="#3d2708" />
      <circle cx="96" cy="43" r="2.2" fill="#f2b705" />
      <circle cx="96" cy="49" r="2.2" fill="#f2b705" />
      <path d="M98 41 C106 33 112 29 118 28 M98 51 C106 59 112 63 118 64" stroke="#3d2708" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="119" cy="28" r="3" fill="#d7263d" stroke="#b3122e" strokeWidth="1" />
      <circle cx="119" cy="64" r="3" fill="#d7263d" stroke="#b3122e" strokeWidth="1" />
    </svg>
  );
}

export function SongketStage(props: SongketStageProps) {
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
      {/* Lapis background: rumah gadang + sawah bertingkat */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/songket-minang/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.gadangGlowL} />
          <div className={styles.gadangGlowR} />
        </div>
      </div>

      {/* Matahari pagi + sinar menyapu halaman */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapis midground: bingkai (multiply, tengah krem) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/songket-minang/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Lapis foreground parallax: sudut songket empat penjuru */}
      <div className={styles.fgLayer} ref={fgRef} aria-hidden="true">
        <span className={`${styles.fgCorner} ${styles.fgTL}`} />
        <span className={`${styles.fgCorner} ${styles.fgTR}`} />
        <span className={`${styles.fgCorner} ${styles.fgBL}`} />
        <span className={`${styles.fgCorner} ${styles.fgBR}`} />
      </div>

      {/* Serbuk sari emas melayang */}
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

      {/* Kelopak songket merah saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {SONGKET_PETALS.map((p, i) => (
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

      {/* Gerbang gonjong rumah gadang terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/songket-minang/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/songket-minang/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya garis tengah songket */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Kupu-kupu besar melintasi halaman rumah gadang (jalur Bezier) */}
      <div className={styles.butterflyMain} ref={butterflyRef} aria-hidden="true">
        <MinangButterfly />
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
          <MinangButterfly />
        </div>
      ))}

      {/* Kupu-kupu ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientButterflies} aria-hidden="true">
        {[styles.ambientButterfly1, styles.ambientButterfly2].map((cls, i) => (
          <div key={i} className={cls}>
            <MinangButterfly />
          </div>
        ))}
      </div>

      {/* Panel akhir frosted + border ganda daun/emas */}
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
                <stop offset="0%" stopColor="#0b6e4f" />
                <stop offset="45%" stopColor="#4a0d18" />
                <stop offset="100%" stopColor="#0e9f6e" />
              </linearGradient>
              <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e8a400" />
                <stop offset="50%" stopColor="#f2b705" />
                <stop offset="100%" stopColor="#d7263d" />
              </linearGradient>
            </defs>
            <path
              ref={borderOuterRef}
              d="M 5 54 L 30 24 L 96 24 L 140 5 L 184 24 L 250 24 L 275 54 L 275 406 L 250 436 L 184 436 L 140 455 L 96 436 L 30 436 L 5 406 Z"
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

          {/* Crest medali songket atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 26" fill="none">
              <path d="M6 13H24M40 13H58" stroke="#0e9f6e" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M15 8.5V17.5M49 8.5V17.5" stroke="#e8a400" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M32 1L38.5 13L32 25L25.5 13Z" fill="#0b6e4f" stroke="#f2b705" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="32" cy="13" r="3" fill="#d7263d" />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 20" fill="none">
              <path d="M4 10H21M35 10H52" stroke="#0e9f6e" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M28 1L33.5 10L28 19L22.5 10Z" fill="#0b6e4f" stroke="#f2b705" strokeWidth="1.4" strokeLinejoin="round" />
              <circle cx="28" cy="10" r="2.4" fill="#d7263d" />
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="songket-minang" height="24cqw" />
            </p>
            <p className={styles.pKind}>{props.panelKind || "Undangan Pernikahan"}</p>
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

      {/* Sampul terkunci: rumah gadang + sawah bertingkat, bingkai multiply,
          teks berkumpul di tengah layar seperti Sogan */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/songket-minang/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/songket-minang/frame-v2.webp"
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
              <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme="songket-minang" height="20cqw" color="currentColor" />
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
