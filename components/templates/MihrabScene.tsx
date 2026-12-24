"use client";

/**
 * Mihrab Zamrud versi baru — "Melewati Gerbang Serambi, Menuju Taman
 * Masjid": gerbang lengkung serambi masjid (threshold-v2.webp,
 * separuh kiri dicerminkan persis, satu file dibelah clip-path 50%)
 * terbelah menuju taman masjid berkubah (landscape-v2.webp); mihrab
 * hanya latar jauh di dinding kiblat — tidak dibuka, tidak dimasuki.
 * Cover terkunci: landscape + frame-v2.webp (tengah krem, multiply),
 * teks berkumpul di tengah layar seperti Sogan — monogram,
 * "The Wedding Of", nama, tamu, tombol Buka Undangan — tanpa
 * tanggal/kota/kartu tamu di cover (aturan user 2026-12-24).
 * Klik: cover terangkat, seam cahaya menyala, gerbang serambi
 * terbelah simetris, kamera masuk parallax 3 lapis ke taman masjid
 * (landscape lambat, frame sedang, sudut bougainvillea foreground
 * tercepat keluar), merpati SVG melintas jalur Bezier, lanskap
 * ditahan tanpa teks, panel akhir frosted border ganda
 * (pathLength=100) mendarat diam.
 * Warna UI cerah ceria sesuai tema: emerald segar #12a150,
 * turquoise #0e9594, emas #c99700, coral lembut #ff7a5c, biru
 * langit #4aa8d8, krem — tidak monokrom.
 * Satu fungsi apply(t) requestAnimationFrame; TOTAL 9,5 detik,
 * engine membuka scroll 8,9 dan settle 9,5 (pola wekita).
 * Klik/wheel/touch saat playing = skip; reduced-motion settled.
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
import styles from "./mihrab.module.css";

export type MihrabPhase = "cover" | "playing" | "settled";

export interface MihrabStageProps {
  phase: MihrabPhase;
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

const BOUGAINVILLEA_PETALS = [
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
  dove: HTMLDivElement | null;
  doves: Array<HTMLDivElement | null>;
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

  /* 1. Cover terangkat, gerbang serambi terungkap */
  const cp = easeInOut(seg(t, 0, 0.9));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 5}%) scale(${1 + cp * 0.03})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Seam cahaya pagi menyala di celah tengah gerbang serambi */
  const seamIn = seg(t, 0.4, 1.25);
  const seamOut = seg(t, 1.35, 2.9);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 4.2})`;
  }

  /* 3. Gerbang serambi terbelah simetris clip-path 50% */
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

  /* 4. Kamera masuk taman masjid menuju kubah — parallax 3 lapis:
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

  /* 6. Merpati besar melintasi taman masjid menuju kubah (jalur Bezier) */
  const doveP = seg(t, 3.9, 6.9);
  if (r.dove) {
    if (doveP > 0 && doveP < 1) {
      const q = 1 - doveP;
      const x = (q * q * -0.08 + 2 * q * doveP * 0.46 + doveP * doveP * 1.12) * W;
      const y =
        (q * q * 0.62 + 2 * q * doveP * 0.3 + doveP * doveP * 0.18) * H +
        Math.sin(doveP * Math.PI * 5) * 9;
      r.dove.style.opacity = String(Math.min(1, doveP * 6, (1 - doveP) * 5));
      r.dove.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(-16 + doveP * 10).toFixed(1)}deg) scale(${(0.85 + doveP * 0.25).toFixed(3)})`;
    } else {
      r.dove.style.opacity = "0";
    }
  }

  /* 7. Merpati kecil menyusul (Bezier) */
  const doveSpecs = [
    { start: 3.6, end: 7.4, x0: 0.16, y0: 0.3, cx: 0.42, cy: 0.16, x1: 0.88, y1: 0.24, s: 0.92 },
    { start: 4.2, end: 7.8, x0: 0.84, y0: 0.48, cx: 0.56, cy: 0.34, x1: 0.1, y1: 0.26, s: 0.74 },
    { start: 4.8, end: 8.1, x0: 0.8, y0: 0.76, cx: 0.56, cy: 0.6, x1: 0.18, y1: 0.64, s: 0.64 },
  ];
  r.doves.forEach((el, i) => {
    if (!el) return;
    const spec = doveSpecs[i];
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

  /* 8. Taman masjid berkubah ditahan tanpa teks, lalu panel frosted border ganda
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
 * Merpati taman masjid orisinal (tampak samping, kepala di kanan,
 * membawa ranting zaitun): sayap jauh dan sayap dekat grup terpisah
 * mengepak dari bahu, ekor kipas, badan krem-putih berarsir
 * turquoise/sky, pipi coral lembut, paruh emas.
 */
function MerpatiZamrud() {
  return (
    <svg viewBox="0 0 128 92" fill="none" aria-hidden="true">
      {/* sayap jauh */}
      <g className={styles.doveWingL}>
        <path d="M62 44 C54 24 40 10 22 6 C30 24 44 38 60 48 Z" fill="#bfe3f2" stroke="#4aa8d8" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M58 42 C50 28 40 18 28 13" stroke="#4aa8d8" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
      </g>
      {/* ekor kipas */}
      <path d="M34 54 L8 44 L16 56 L6 58 L18 64 L10 72 L34 66 Z" fill="#eaf6fb" stroke="#0e9594" strokeWidth="1.3" strokeLinejoin="round" />
      {/* badan */}
      <path d="M30 60 C38 44 58 36 78 40 C92 43 100 50 98 58 C96 68 82 74 64 73 C46 72 26 70 30 60 Z" fill="#fffaf0" stroke="#0e7a5f" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M40 66 C54 58 76 56 92 60 C80 68 56 70 40 66 Z" fill="#cdeaf8" opacity="0.8" />
      {/* sayap dekat */}
      <g className={styles.doveWingR}>
        <path d="M66 48 C62 26 72 8 90 2 C92 22 84 40 70 52 Z" fill="#ffffff" stroke="#0e9594" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M70 44 C70 30 76 18 86 10 M66 48 C68 36 74 26 82 19" stroke="#0e9594" strokeWidth="0.9" strokeLinecap="round" opacity="0.65" />
      </g>
      {/* kepala + paruh + ranting zaitun */}
      <circle cx="100" cy="46" r="10" fill="#fffaf0" stroke="#0e7a5f" strokeWidth="1.4" />
      <circle cx="104" cy="51" r="3.4" fill="#ffb3a3" opacity="0.85" />
      <circle cx="103" cy="43" r="1.9" fill="#0d4a3a" />
      <circle cx="103.7" cy="42.3" r="0.7" fill="#ffffff" />
      <path d="M109 45 L120 48 L109 51 Z" fill="#f2b705" stroke="#c99700" strokeWidth="1" strokeLinejoin="round" />
      <path d="M117 49 C121 54 124 58 126 63" stroke="#12a150" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="121" cy="56" rx="3.4" ry="1.8" fill="#12a150" transform="rotate(38 121 56)" />
      <ellipse cx="125" cy="62" rx="3.4" ry="1.8" fill="#0e9594" transform="rotate(38 125 62)" />
    </svg>
  );
}

export function MihrabStage(props: MihrabStageProps) {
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
  const doveRef = useRef<HTMLDivElement>(null);
  const dovesRef = useRef<Array<HTMLDivElement | null>>([]);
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
      dove: doveRef.current,
      doves: dovesRef.current,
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
      {/* Lapis background: taman masjid berkubah + air mancur */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/mihrab-zamrud/landscape-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich}`}
          />
          <div className={styles.lanternGlowL} />
          <div className={styles.lanternGlowR} />
        </div>
      </div>

      {/* Matahari pagi + sinar menyapu taman masjid */}
      <div className={styles.sunGlow} ref={sunRef} aria-hidden="true" />
      <div className={styles.sunRays} ref={raysRef} aria-hidden="true" />

      {/* Lapis midground: bingkai (multiply, tengah krem) */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/mihrab-zamrud/frame-v2.webp"
            alt=""
            fill
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateFrameRich}`}
          />
        </div>
      </div>

      {/* Lapis foreground parallax: sudut bougainvillea empat penjuru */}
      <div className={styles.fgLayer} ref={fgRef} aria-hidden="true">
        <span className={`${styles.fgCorner} ${styles.fgTL}`} />
        <span className={`${styles.fgCorner} ${styles.fgTR}`} />
        <span className={`${styles.fgCorner} ${styles.fgBL}`} />
        <span className={`${styles.fgCorner} ${styles.fgBR}`} />
      </div>

      {/* Serbuk emas melayang di taman masjid */}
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

      {/* Kelopak bougainvillea gugur saat settled */}
      <div className={styles.petalField} aria-hidden="true">
        {BOUGAINVILLEA_PETALS.map((p, i) => (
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

      {/* Gerbang serambi bambu terbelah dari tengah */}
      <div className={styles.gateWrap} ref={gateWrapRef} aria-hidden="true">
        <div className={`${styles.gateHalf} ${styles.gateHalfL}`} ref={halfLRef}>
          <Image
            src="/templates/mihrab-zamrud/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
        <div className={`${styles.gateHalf} ${styles.gateHalfR}`} ref={halfRRef}>
          <Image
            src="/templates/mihrab-zamrud/threshold-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.plateRich} ${styles.gateImg}`}
          />
        </div>
      </div>

      {/* Celah cahaya celah tengah gerbang serambi */}
      <div className={styles.seamGlow} ref={seamRef} aria-hidden="true" />

      {/* Merpati besar melintasi taman masjid menuju kubah (jalur Bezier) */}
      <div className={styles.doveMain} ref={doveRef} aria-hidden="true">
        <MerpatiZamrud />
      </div>

      {/* Merpati kecil menyusul */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={styles.dove}
          ref={(el) => {
            dovesRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <MerpatiZamrud />
        </div>
      ))}

      {/* Merpati ambient menetap di sekitar panel akhir */}
      <div className={styles.ambientDoves} aria-hidden="true">
        {[styles.ambientDove1, styles.ambientDove2].map((cls, i) => (
          <div key={i} className={cls}>
            <MerpatiZamrud />
          </div>
        ))}
      </div>

      {/* Panel akhir frosted + border ganda emerald/emas-coral */}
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
                <stop offset="45%" stopColor="#0b5c46" />
                <stop offset="100%" stopColor="#12a150" />
              </linearGradient>
              <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#c99700" />
                <stop offset="50%" stopColor="#f2b705" />
                <stop offset="100%" stopColor="#ff7a5c" />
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
              stroke={`url(#${uid}-turqGrad)`}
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

          {/* Crest bintang girih atas & bawah panel */}
          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 30" fill="none">
              <path d="M4 15H20M44 15H60" stroke="#12a150" strokeWidth="2.4" strokeLinecap="round" />
              <g transform="translate(32 15)">
                <rect x="-8" y="-8" width="16" height="16" fill="#eaf6fb" stroke="#0e9594" strokeWidth="1.6" />
                <rect x="-8" y="-8" width="16" height="16" fill="#ffe9a8" fillOpacity="0.55" stroke="#c99700" strokeWidth="1.6" transform="rotate(45)" />
                <circle r="3" fill="#ff7a5c" stroke="#d84f35" strokeWidth="1" />
              </g>
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 26" fill="none">
              <path d="M3 13H19M37 13H53" stroke="#12a150" strokeWidth="2.4" strokeLinecap="round" />
              <g transform="translate(28 13)">
                <rect x="-7" y="-7" width="14" height="14" fill="#eaf6fb" stroke="#0e9594" strokeWidth="1.6" />
                <rect x="-7" y="-7" width="14" height="14" fill="#ffe9a8" fillOpacity="0.55" stroke="#c99700" strokeWidth="1.6" transform="rotate(45)" />
                <circle r="3" fill="#ff7a5c" stroke="#d84f35" strokeWidth="1" />
              </g>
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              <span className={styles.pM1}>{monoFirst}</span>
              {monoSecond ? <span className={styles.pM2}>{monoSecond}</span> : null}
            </p>
            <p className={styles.pKind}>Walimatul &rsquo;Urs</p>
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

      {/* Sampul terkunci: taman masjid berkubah + air mancur, bingkai multiply,
          teks berkumpul di tengah layar seperti Sogan */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/mihrab-zamrud/landscape-v2.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/mihrab-zamrud/frame-v2.webp"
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
