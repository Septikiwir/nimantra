"use client";

/**
 * Sogan Keraton — porting prototipe final yang disetujui user
 * (sogan-keraton-cover.html): sampul penuh layar bermonogram di atas
 * perkamen, gunungan wayang ukir terbelah dua di pendopo berkain sogan
 * kawung, kamera menembus gapura ke halaman beringin, burung emas dan
 * daun gugur melintas, panel oval berbingkai kawung mendarat terakhir
 * lalu diam. Aset SVG/CSS dan timeline JS apply(t) 9,5 detik di bawah
 * adalah prototipe apa adanya; komponen ini hanya mengikatnya ke data
 * undangan (nama/tanggal/kota/tamu) dan fase engine
 * (cover/playing/settled).
 */

import { useEffect, useId, useRef, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import styles from "./sogan.module.css";

export type SoganPhase = "cover" | "playing" | "settled";

export interface SoganStageProps {
  phase: SoganPhase;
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

/** Durasi timeline prototipe (TOTAL di prototipe). */
const TOTAL = 9.5;

interface StageRefs {
  root: HTMLElement;
  cover: HTMLDivElement | null;
  seam: HTMLDivElement | null;
  sun: HTMLDivElement | null;
  halfL: SVGGElement | null;
  halfR: SVGGElement | null;
  gun: HTMLDivElement | null;
  bg: HTMLDivElement | null;
  court: HTMLDivElement | null;
  fg: HTMLDivElement | null;
  bird: HTMLDivElement | null;
  oval: HTMLDivElement | null;
  edge: HTMLDivElement | null;
  leaves: Array<HTMLDivElement | null>;
}

function clamp01(v: number) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function seg(t: number, a: number, b: number) { return clamp01((t - a) / (b - a)); }
function easeInOut(p: number) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
function easeOut(p: number) { return 1 - Math.pow(1 - p, 3); }

/** Timeline prototipe apply(t) apa adanya (tanpa teks status penjelasan). */
function apply(t: number, r: StageRefs) {
  const W = r.root.clientWidth, H = r.root.clientHeight;
  /* sampul penuh layar terangkat dan memudar, gunungan di baliknya tampak */
  const cp = easeInOut(seg(t, 0, 0.95));
  if (r.cover) {
    r.cover.style.transform = `translateY(${-cp * 7}%) scale(${1 + cp * 0.035})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.3 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }
  /* cahaya di belahan tengah */
  const seamIn = seg(t, 0.35, 1.25), seamOut = seg(t, 1.4, 2.6);
  if (r.seam) {
    r.seam.style.opacity = String(seamIn * (1 - seamOut) * 0.95);
    r.seam.style.transform = `translateX(-50%) scaleX(${1 + seamOut * 3.2})`;
  }
  /* gunungan bergetar halus sebelum terbelah */
  const tremble = (t > 0.75 && t < 1.15) ? Math.sin(t * 46) * 0.13 * Math.sin(seg(t, 0.75, 1.15) * Math.PI) : 0;
  if (r.gun) {
    r.gun.style.transform = `rotate(${tremble}deg)`;
    r.gun.style.opacity = String(1 - seg(t, 4.6, 6.4) * 0.35);
  }
  /* kedua belahan gunungan membuka */
  const sp = easeInOut(seg(t, 1.0, 3.4));
  if (r.halfL) r.halfL.style.transform = `translateX(${-sp * 102}px) rotate(${-sp * 6.5}deg) scaleX(${1 - sp * 0.22})`;
  if (r.halfR) r.halfR.style.transform = `translateX(${sp * 102}px) rotate(${sp * 6.5}deg) scaleX(${1 - sp * 0.22})`;
  /* kamera masuk: lapisan bergerak dengan kecepatan berbeda */
  const cam = easeInOut(seg(t, 1.6, 5.0));
  if (r.bg) r.bg.style.transform = `scale(${1 + cam * 0.05})`;
  if (r.court) {
    r.court.style.transform = `scale(${0.94 + cam * 0.22})`;
    r.court.style.opacity = String(seg(t, 1.3, 2.8));
  }
  const fgp = easeInOut(seg(t, 1.7, 4.9));
  if (r.fg) {
    r.fg.style.transform = `scale(${1 + fgp * 0.85})`;
    r.fg.style.opacity = String(1 - seg(t, 2.6, 4.9) * 0.9);
  }
  if (r.sun) r.sun.style.opacity = String(seg(t, 1.4, 2.8) * (1 - seg(t, 6.4, 8.2) * 0.45) * 0.8);
  /* burung emas melintas */
  const birdP = seg(t, 5.2, 7.7);
  if (r.bird) {
    if (birdP > 0 && birdP < 1) {
      const q = 1 - birdP;
      const x = (q * q * 0.30 + 2 * q * birdP * 0.58 + birdP * birdP * 1.14) * W;
      const y = (q * q * 0.38 + 2 * q * birdP * 0.18 + birdP * birdP * 0.08) * H;
      r.bird.style.opacity = String(Math.min(1, birdP * 7, (1 - birdP) * 5));
      r.bird.style.transform = `translate(${x}px,${y}px) rotate(${-16 + birdP * 10}deg) scale(${0.68 + birdP * 0.4})`;
    } else { r.bird.style.opacity = "0"; }
  }
  /* daun beringin berguguran */
  r.leaves.forEach((el, i) => {
    if (!el) return;
    const lp = seg(t, 5.4 + i * 0.32, 8.1 + i * 0.32);
    if (lp > 0 && lp < 1) {
      const lx = (0.16 + i * 0.165 + Math.sin(lp * 9 + i * 2) * 0.035) * W;
      const ly = (0.15 + easeInOut(lp) * 0.62) * H;
      el.style.opacity = String(Math.min(1, lp * 6, (1 - lp) * 4) * 0.95);
      el.style.transform = `translate(${lx}px,${ly}px) rotate(${lp * 300 + i * 70}deg)`;
    } else { el.style.opacity = "0"; }
  });
  /* bingkai tepi tumbuh saat lanskap ditahan, tetap samar mengelilingi panel */
  const ep = easeOut(seg(t, 5.0, 6.6));
  if (r.edge) {
    r.edge.style.opacity = String(ep * (1 - seg(t, 7.2, 9.0) * 0.45));
    r.edge.style.transform = `scale(${1.14 - ep * 0.14})`;
  }
  /* panel oval mengembang dan mendarat terakhir, lalu diam */
  const op = easeOut(seg(t, 6.8, 9.0));
  if (r.oval) {
    r.oval.style.opacity = String(seg(t, 6.8, 7.5));
    r.oval.style.transform = `translateY(${-(1 - op) * H * 0.16}px) scale(${0.8 + op * 0.2}) rotate(${Math.sin(op * Math.PI * 2.2) * (1 - op) * 2.2}deg)`;
  }
}

export function SoganStage(props: SoganStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = useRef<HTMLElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const seamRef = useRef<HTMLDivElement>(null);
  const sunRef = useRef<HTMLDivElement>(null);
  const halfLRef = useRef<SVGGElement>(null);
  const halfRRef = useRef<SVGGElement>(null);
  const gunRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const courtRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const birdRef = useRef<HTMLDivElement>(null);
  const ovalRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<HTMLDivElement>(null);
  const leavesRef = useRef<Array<HTMLDivElement | null>>([]);
  const { phase, headingRef } = props;
  // prefers-reduced-motion: playing langsung settled tanpa timeline.
  const reducedMotion = useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const instantSettled = phase === "playing" && reducedMotion;
  // Monogram props berformat "R & B": sampul menampilkan dua inisial
  // bertaut, panel "R · B" seperti prototipe.
  const [monoFirst = "", monoSecond = ""] = props.monogram.split("&").map((s) => s.trim());
  const mono = monoSecond ? `${monoFirst} · ${monoSecond}` : monoFirst;
  // Nama panjang dikecilkan agar tidak meluber (ukuran dasar persis
  // prototipe untuk nama pendek).
  const coverNameLen = props.brideName.length + props.groomName.length + 3;
  const coverNameSize = `${Math.min(9.2, 124 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;
  const panelNameSize = `${Math.min(10, 120 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const refs: StageRefs = {
      root, cover: coverRef.current, seam: seamRef.current, sun: sunRef.current,
      halfL: halfLRef.current, halfR: halfRRef.current, gun: gunRef.current,
      bg: bgRef.current, court: courtRef.current, fg: fgRef.current,
      bird: birdRef.current, oval: ovalRef.current, edge: edgeRef.current,
      leaves: leavesRef.current,
    };
    if (phase === "cover") { apply(0, refs); return; }
    if (phase === "settled") { apply(TOTAL, refs); return; }
    // playing: timeline prototipe 9,5 detik apa adanya.
    if (instantSettled) { apply(TOTAL, refs); return; }
    let raf = 0;
    const startAt = performance.now();
    const step = (now: number) => {
      const t = (now - startAt) / 1000;
      if (t >= TOTAL) { apply(TOTAL, refs); return; }
      apply(t, refs);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, instantSettled]);

  return (
    <section
      ref={rootRef}
      className={`${styles.stage}${phase === "settled" || instantSettled ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
       {/* LATAR BELAKANG: langit perkamen, gunung jauh, atap joglo, kabut emas */}
       <div className={`${styles.layer} ${styles.bgLayer}`} ref={bgRef}><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
         <linearGradient id={`${uid}-skyGrad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8ecc9"/><stop offset=".45" stopColor="#f3ddae"/>
          <stop offset=".78" stopColor="#eac98d"/><stop offset="1" stopColor="#dfb877"/>
         </linearGradient>
         <linearGradient id={`${uid}-courtSky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dfae"/><stop offset=".5" stopColor="#eec987"/>
          <stop offset="1" stopColor="#dda95e"/>
         </linearGradient>
         <linearGradient id={`${uid}-gunGrad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a3418"/><stop offset=".55" stopColor="#46260f"/>
          <stop offset="1" stopColor="#331a08"/>
         </linearGradient>
         <linearGradient id={`${uid}-goldGrad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eccd8a"/><stop offset="1" stopColor="#b98a44"/>
         </linearGradient>
         <linearGradient id={`${uid}-floorGrad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a97c46"/><stop offset="1" stopColor="#6e4a22"/>
         </linearGradient>
         <radialGradient id={`${uid}-doorGlow`} cx=".5" cy=".42" r=".65">
          <stop offset="0" stopColor="#ffe9b0"/><stop offset=".6" stopColor="#e8b45e"/><stop offset="1" stopColor="#9a6428"/>
         </radialGradient>
         <pattern id={`${uid}-kawungPat`} width="38" height="38" patternUnits="userSpaceOnUse">
          <g fill="rgba(247,227,180,.20)" stroke="rgba(236,205,135,.55)" strokeWidth="1">
           <ellipse cx="19" cy="8" rx="6" ry="10"/><ellipse cx="19" cy="30" rx="6" ry="10"/>
           <ellipse cx="8" cy="19" rx="10" ry="6"/><ellipse cx="30" cy="19" rx="10" ry="6"/>
          </g><circle cx="19" cy="19" r="2.4" fill="rgba(236,205,135,.8)"/>
         </pattern>
         <symbol id={`${uid}-kawungSym`} viewBox="-17 -17 34 34">
          <g fill="#c9a45c" stroke="#7a4d16" strokeWidth="1.1">
           <ellipse cx="0" cy="-8.5" rx="5.6" ry="9"/><ellipse cx="0" cy="8.5" rx="5.6" ry="9"/>
           <ellipse cx="-8.5" cy="0" rx="9" ry="5.6"/><ellipse cx="8.5" cy="0" rx="9" ry="5.6"/>
          </g><circle r="2.7" fill="#f7e8c2" stroke="#7a4d16"/>
         </symbol>
         <g id={`${uid}-leafShape`}>
          <path d="M0 0 C7 -9 16 -12 24 -10 C20 0 10 5 0 0 Z"/>
          <path d="M1 -1 C8 -4 15 -7 22 -9" fill="none" strokeWidth="1"/>
         </g>
         <g id={`${uid}-sulurShape`} fill="none" strokeLinecap="round">
          <path d="M0 0 C14 -2 20 -12 15 -20 C11 -27 1 -26 0 -19 C-1 -13 6 -11 8 -15"/>
          <circle cx="21" cy="-4" r="2.2" stroke="none"/>
         </g>
         <path id={`${uid}-flameShape`} d="M0 0 C7 -6 9 -16 4 -27 C12 -18 13 -6 7 2 C4 6 -2 5 0 0 Z"/>
         <filter id={`${uid}-softBlur`} x="-8%" y="-8%" width="116%" height="116%">
          <feGaussianBlur stdDeviation="1.15"/>
         </filter>
         <clipPath id={`${uid}-clipL`}><rect x="0" y="0" width="200" height="800"/></clipPath>
         <clipPath id={`${uid}-clipR`}><rect x="200" y="0" width="200" height="800"/></clipPath>
        </defs>

        <rect width="400" height="800" fill={`url(#${uid}-skyGrad)`}/>
        <circle cx="200" cy="330" r="118" fill="#fbeec4" opacity=".55"/>
        <circle cx="200" cy="330" r="76" fill="#fdf3d2" opacity=".6"/>
        {/* gunung jauh */}
        <path d="M-20 452 L86 338 L150 402 L228 318 L306 398 L356 352 L420 440 L420 800 L-20 800 Z" fill="#c49a5e" opacity=".42"/>
        <path d="M-20 500 L70 412 L168 472 L262 404 L420 492 L420 800 L-20 800 Z" fill="#a97c46" opacity=".4"/>
        {/* atap joglo bertingkat di kedua sisi */}
        <g fill="#7c5226" opacity=".62">
         <path d="M-30 470 L58 414 L146 470 L128 470 L58 430 L-12 470 Z"/>
         <path d="M-6 428 L58 388 L122 428 L106 428 L58 400 L10 428 Z"/>
         <path d="M20 392 L58 364 L96 392 L84 392 L58 374 L32 392 Z"/>
         <path d="M254 470 L342 414 L430 470 L412 470 L342 430 L272 470 Z"/>
         <path d="M278 428 L342 388 L406 428 L390 428 L342 400 L294 428 Z"/>
         <path d="M304 392 L342 364 L380 392 L368 392 L342 374 L316 392 Z"/>
        </g>
        <g stroke="#5f3c18" strokeWidth="2" opacity=".5">
         <path d="M58 364 L58 348"/><path d="M342 364 L342 348"/>
        </g>
        {/* kabut emas */}
        <g className={styles.mist} fill="#fdf3d2">
         <ellipse cx="86" cy="512" rx="130" ry="17" opacity=".34"/>
         <ellipse cx="322" cy="548" rx="140" ry="19" opacity=".3"/>
         <ellipse cx="200" cy="592" rx="190" ry="22" opacity=".26"/>
        </g>
        <rect y="640" width="400" height="160" fill="#8a5f2e" opacity=".5"/>
       </svg></div>

       {/* BAGIAN TENGAH DALAM: halaman keraton di balik gunungan */}
       <div className={`${styles.layer} ${styles.courtLayer}`} ref={courtRef}><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="800" fill={`url(#${uid}-courtSky)`}/>
        <circle cx="200" cy="300" r="104" fill="#fbeec4" opacity=".65"/>
        <polygon points="150,0 250,0 330,800 70,800" fill="#fff0c0" opacity=".14"/>
        {/* joglo di tengah halaman */}
        <g>
         <rect x="112" y="392" width="176" height="176" fill="#4a2c12"/>
         <path d="M168 568 L168 470 Q200 438 232 470 L232 568 Z" fill={`url(#${uid}-doorGlow)`}/>
         <path d="M168 568 L168 470 Q200 438 232 470 L232 568" fill="none" stroke="#c9a45c" strokeWidth="2.4"/>
         <g fill="#2e1a08">
          <rect x="122" y="392" width="11" height="176"/><rect x="152" y="392" width="11" height="176"/>
          <rect x="237" y="392" width="11" height="176"/><rect x="267" y="392" width="11" height="176"/>
         </g>
         <g fill="#4a2c12">
          <path d="M84 398 L200 322 L316 398 Z"/><path d="M118 338 L200 282 L282 338 Z"/>
          <path d="M150 290 L200 252 L250 290 Z"/>
         </g>
         <g fill="#3a2110" stroke="#c9a45c" strokeWidth="1.4">
          <path d="M84 398 L200 322 L316 398 L292 398 L200 342 L108 398 Z"/>
          <path d="M118 338 L200 282 L282 338 L262 338 L200 298 L138 338 Z"/>
          <path d="M150 290 L200 252 L250 290 L234 290 L200 266 L166 290 Z"/>
         </g>
         <path d="M200 252 L200 232" stroke="#7a4d16" strokeWidth="3" strokeLinecap="round"/>
         <use href={`#${uid}-kawungSym`} x="188" y="210" width="24" height="24"/>
         <rect x="100" y="568" width="200" height="13" fill="#5f3c18"/>
         <rect x="88" y="581" width="224" height="13" fill="#4a2c12"/>
        </g>
        {/* lantai batu halaman */}
        <polygon points="0,594 400,594 400,800 0,800" fill={`url(#${uid}-floorGrad)`}/>
        <g stroke="#54371c" strokeWidth="1.6" opacity=".55">
         <path d="M0 632 L400 632"/><path d="M0 678 L400 678"/><path d="M0 732 L400 732"/>
         <path d="M200 594 L200 800"/><path d="M118 594 L66 800"/><path d="M282 594 L334 800"/>
         <path d="M44 594 L-58 800"/><path d="M356 594 L458 800"/>
        </g>
        <ellipse cx="200" cy="648" rx="118" ry="17" fill="#3a2110" opacity=".28"/>
        {/* beringin besar: batang, tajuk, akar gantung */}
        <g>
         <path d="M52 800 C58 660 54 540 66 430 C72 372 92 322 128 288 L146 302 C116 338 102 384 98 438 C92 548 100 672 108 800 Z" fill="#3d2a12"/>
         <path d="M348 800 C342 680 348 566 338 462 C332 402 316 356 288 322 L272 334 C296 368 306 410 310 466 C316 574 308 688 302 800 Z" fill="#463114"/>
         <g stroke="#33220d" strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M96 420 C70 356 44 322 6 300"/><path d="M104 396 C128 330 164 292 214 272"/>
          <path d="M312 430 C336 372 362 340 398 322"/><path d="M306 404 C286 344 252 306 206 288"/>
         </g>
         <g fill="#5a471e">
          <ellipse cx="52" cy="252" rx="96" ry="62"/><ellipse cx="150" cy="196" rx="104" ry="60"/>
          <ellipse cx="258" cy="192" rx="102" ry="58"/><ellipse cx="352" cy="250" rx="92" ry="60"/>
          <ellipse cx="200" cy="150" rx="118" ry="54"/>
         </g>
         <g fill="#77602c" opacity=".8">
          <ellipse cx="84" cy="222" rx="66" ry="38"/><ellipse cx="196" cy="168" rx="78" ry="40"/>
          <ellipse cx="318" cy="220" rx="62" ry="36"/>
         </g>
         <g fill="#8a6a2a" opacity=".8">
          <circle cx="60" cy="206" r="4"/><circle cx="128" cy="164" r="4"/><circle cx="214" cy="140" r="4"/>
          <circle cx="292" cy="168" r="4"/><circle cx="352" cy="212" r="4"/><circle cx="168" cy="196" r="3.4"/>
          <circle cx="252" cy="202" r="3.4"/><circle cx="96" cy="246" r="3.4"/><circle cx="330" cy="254" r="3.4"/>
         </g>
         <g className={styles.sway} stroke="#4a3418" strokeWidth="2.6" fill="none" strokeLinecap="round">
          <path d="M64 292 C60 356 66 408 58 462"/><path d="M118 268 C114 330 122 386 114 436"/>
          <path d="M168 244 C164 300 170 348 164 394"/>
         </g>
         <g className={styles.sway2} stroke="#4a3418" strokeWidth="2.6" fill="none" strokeLinecap="round">
          <path d="M238 242 C242 298 236 346 242 392"/><path d="M288 266 C292 328 284 384 292 434"/>
          <path d="M340 292 C344 356 338 408 346 460"/>
         </g>
         {/* lentera gantung */}
         <g>
          <path d="M96 300 L96 336" stroke="#33220d" strokeWidth="2"/>
          <path d="M82 352 Q96 334 110 352 L106 378 Q96 388 86 378 Z" fill="#e8b45e" stroke="#7a4d16" strokeWidth="1.6"/>
          <circle cx="96" cy="360" r="17" fill="#ffe9b0" opacity=".45"/>
          <path d="M306 306 L306 340" stroke="#33220d" strokeWidth="2"/>
          <path d="M292 356 Q306 338 320 356 L316 382 Q306 392 296 382 Z" fill="#e8b45e" stroke="#7a4d16" strokeWidth="1.6"/>
          <circle cx="306" cy="364" r="17" fill="#ffe9b0" opacity=".45"/>
         </g>
        </g>
        <g className={styles.mist} fill="#fdf3d2">
         <ellipse cx="110" cy="606" rx="150" ry="16" opacity=".3"/>
         <ellipse cx="308" cy="640" rx="150" ry="18" opacity=".26"/>
        </g>
       </svg></div>
       <div className={`${styles.sunGlow} ${styles.sunGlow}`} ref={sunRef}></div>

       {/* BAGIAN TENGAH: gunungan ukir yang terbelah dua */}
       <div className={`${styles.layer} ${styles.gunLayer}`} ref={gunRef}><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
         <g id={`${uid}-gunArt`}>
          <ellipse cx="200" cy="640" rx="118" ry="15" fill="#2a1708" opacity=".32"/>
          {/* badan gunungan */}
          <path d="M200 176 C238 258 294 366 307 478 C313 544 300 588 266 608 L134 608 C100 588 87 544 93 478 C106 366 162 258 200 176 Z"
            fill={`url(#${uid}-gunGrad)`} stroke="#d9ae63" strokeWidth="2.6"/>
          <path d="M200 176 C238 258 294 366 307 478 C313 544 300 588 266 608 L134 608 C100 588 87 544 93 478 C106 366 162 258 200 176 Z"
            fill={`url(#${uid}-kawungPat)`} opacity=".34"/>
          <path d="M200 198 C232 272 280 372 291 478 C296 534 286 572 258 590 L142 590 C114 572 104 534 109 478 C120 372 168 272 200 198 Z"
            fill="none" stroke="#c9a45c" strokeWidth="1.2" opacity=".65"/>
          <path d="M200 188 C235 266 287 370 299 478 C305 540 293 580 262 599 L138 599 C107 580 95 540 101 478 C113 370 165 266 200 188 Z"
            fill="none" stroke="#eccd8a" strokeWidth="1" stroke-dasharray="2 5" opacity=".55"/>
          {/* lidah api ukir mengikuti tepi */}
          <g fill="#a05a2c" stroke="#d9ae63" strokeWidth="1.1">
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(146 268) rotate(-42) scale(1.05)"/>
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(120 348) rotate(-30) scale(1.2)"/>
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(106 436) rotate(-17) scale(1.25)"/>
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(104 522) rotate(-5) scale(1.15)"/>
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(254 268) rotate(42) scale(-1.05 1.05)"/>
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(280 348) rotate(30) scale(-1.2 1.2)"/>
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(294 436) rotate(17) scale(-1.25 1.25)"/>
           <use href={`#${uid}-flameShape`} width="16" height="30" transform="translate(296 522) rotate(5) scale(-1.15 1.15)"/>
          </g>
          {/* pohon hayat */}
          <g stroke="#a97c46" fill="none" strokeLinecap="round">
           <path d="M200 338 C168 312 140 304 110 312" strokeWidth="5"/>
           <path d="M200 338 C232 312 260 304 290 312" strokeWidth="5"/>
           <path d="M200 300 C176 270 148 256 118 258" strokeWidth="4.4"/>
           <path d="M200 300 C224 270 252 256 282 258" strokeWidth="4.4"/>
           <path d="M200 268 C186 242 166 228 144 226" strokeWidth="3.6"/>
           <path d="M200 268 C214 242 234 228 256 226" strokeWidth="3.6"/>
           <path d="M200 252 C198 234 198 220 200 204" strokeWidth="3.6"/>
          </g>
          <path d="M191 474 C195 408 196 344 200 282 C204 344 205 408 209 474 C202 468 198 468 191 474 Z"
            fill="#7a4d16" stroke="#d9ae63" strokeWidth="1.4"/>
          <path d="M191 474 C178 486 164 492 150 494 M209 474 C222 486 236 492 250 494" stroke="#7a4d16" strokeWidth="5" fill="none" strokeLinecap="round"/>
          <path d="M196 452 C188 420 210 396 200 366 C192 342 206 322 200 300" fill="none" stroke="#c9a45c" strokeWidth="1.8" opacity=".8"/>
          <g fill="#eccd8a"><circle cx="193" cy="424" r="2.4"/><circle cx="206" cy="388" r="2.4"/><circle cx="196" cy="340" r="2.4"/></g>
          {/* rumpun daun pohon hayat */}
          <g fill="#8a6a2a" stroke="#d9ae63" strokeWidth="1">
           <circle cx="110" cy="306" r="17"/><circle cx="132" cy="292" r="13"/><circle cx="92" cy="322" r="12"/>
           <circle cx="290" cy="306" r="17"/><circle cx="268" cy="292" r="13"/><circle cx="308" cy="322" r="12"/>
           <circle cx="118" cy="252" r="15"/><circle cx="142" cy="240" r="12"/><circle cx="100" cy="268" r="11"/>
           <circle cx="282" cy="252" r="15"/><circle cx="258" cy="240" r="12"/><circle cx="300" cy="268" r="11"/>
           <circle cx="144" cy="220" r="12"/><circle cx="256" cy="220" r="12"/>
           <circle cx="172" cy="252" r="12"/><circle cx="228" cy="252" r="12"/>
          </g>
          <g fill="#6e5a26">
           <circle cx="104" cy="298" r="7"/><circle cx="120" cy="314" r="6"/><circle cx="296" cy="298" r="7"/>
           <circle cx="280" cy="314" r="6"/><circle cx="112" cy="244" r="6"/><circle cx="288" cy="244" r="6"/>
           <circle cx="140" cy="216" r="5"/><circle cx="260" cy="216" r="5"/>
          </g>
          <g fill="#eccd8a">
           <circle cx="104" cy="300" r="3"/><circle cx="126" cy="322" r="2.6"/><circle cx="296" cy="300" r="3"/>
           <circle cx="274" cy="322" r="2.6"/><circle cx="112" cy="246" r="2.8"/><circle cx="288" cy="246" r="2.8"/>
           <circle cx="166" cy="244" r="2.6"/><circle cx="234" cy="244" r="2.6"/><circle cx="200" cy="272" r="3"/>
          </g>
          {/* burung kecil di dahan */}
          <g fill="#e8c87e" stroke="#6b3a1e" strokeWidth="1">
           <path d="M152 282 q10 -9 20 -3 q-3 8 -12 9 q-7 0 -8 -6 Z"/><circle cx="171" cy="278" r="3.6"/>
           <path d="M248 282 q-10 -9 -20 -3 q3 8 12 9 q7 0 8 -6 Z"/><circle cx="229" cy="278" r="3.6"/>
          </g>
          {/* kera di cabang kiri */}
          <g transform="translate(126 330)" fill="#d9ae63" stroke="#6b3a1e" strokeWidth="1.1">
           <ellipse cx="0" cy="10" rx="9" ry="12"/><circle cx="2" cy="-6" r="6.4"/>
           <path d="M-7 16 C-20 20 -24 8 -17 2" fill="none" stroke="#d9ae63" strokeWidth="3.4" strokeLinecap="round"/>
           <path d="M6 2 C14 -6 20 -8 27 -7" fill="none" stroke="#d9ae63" strokeWidth="3.4" strokeLinecap="round"/>
          </g>
          {/* rusa di kaki kiri */}
          <g transform="translate(104 440)" fill="#d9ae63" stroke="#6b3a1e" strokeWidth="1.1">
           <ellipse cx="30" cy="28" rx="25" ry="13"/>
           <path d="M48 22 L62 2 L70 6 L58 28 Z"/>
           <ellipse cx="66" cy="4" rx="8" ry="5.4" transform="rotate(-24 66 4)"/>
           <path d="M62 -2 C58 -14 52 -20 44 -24 M64 -3 C64 -15 60 -23 54 -29" fill="none" stroke="#eccd8a" strokeWidth="2.2" strokeLinecap="round"/>
           <path d="M14 38 L12 62 M24 40 L24 62 M42 40 L44 62 M52 36 L56 62" stroke="#d9ae63" strokeWidth="4.4" strokeLinecap="round"/>
           <path d="M6 22 q-7 4 -6 12 q6 -2 9 -8 Z"/>
           <circle cx="26" cy="24" r="2.2" fill="#f7e8c2" stroke="none"/><circle cx="38" cy="30" r="2.2" fill="#f7e8c2" stroke="none"/>
          </g>
          {/* harimau di kaki kanan */}
          <g transform="translate(232 444)" fill="#d9ae63" stroke="#6b3a1e" strokeWidth="1.1">
           <ellipse cx="32" cy="30" rx="27" ry="13.5"/>
           <circle cx="62" cy="20" r="10"/>
           <path d="M56 12 l-3 -7 l8 3 M68 12 l3 -7 l-8 3" fill="#d9ae63"/>
           <path d="M7 26 C-6 22 -12 10 -8 0" fill="none" stroke="#d9ae63" strokeWidth="4.6" strokeLinecap="round"/>
           <path d="M16 41 L14 62 M27 43 L27 62 M44 43 L46 62 M54 39 L58 62" stroke="#d9ae63" strokeWidth="4.8" strokeLinecap="round"/>
           <path d="M24 19 q2 8 0 15 M36 17 q2 9 0 17 M48 20 q2 7 0 13" fill="none" stroke="#6b3a1e" strokeWidth="2.2"/>
          </g>
          {/* sulur ukir di sudut bawah */}
          <g stroke="#c9a45c" strokeWidth="2">
           <use href={`#${uid}-sulurShape`} width="24" height="28" transform="translate(122 578)"/>
           <use href={`#${uid}-sulurShape`} width="24" height="28" transform="translate(278 578) scale(-1 1)"/>
          </g>
          {/* gapura belah di kaki gunungan */}
          <path d="M190 606 L190 462 Q200 448 210 462 L210 606 Z" fill={`url(#${uid}-doorGlow)`}/>
          <g fill="#54300f" stroke="#d9ae63" strokeWidth="1.5">
           <path d="M144 606 L144 538 L190 538 L190 606 Z"/>
           <path d="M150 538 L150 498 L190 498 L190 538 Z"/>
           <path d="M156 498 L156 464 L190 464 L190 498 Z"/>
           <path d="M162 464 L178 428 L190 464 Z"/>
           <path d="M210 606 L210 538 L256 538 L256 606 Z"/>
           <path d="M210 538 L210 498 L250 498 L250 538 Z"/>
           <path d="M210 498 L210 464 L244 464 L244 498 Z"/>
           <path d="M210 464 L222 428 L238 464 Z"/>
          </g>
          <g stroke="#c9a45c" strokeWidth="1" opacity=".7">
           <path d="M144 572 L190 572 M210 572 L256 572 M150 518 L190 518 M210 518 L250 518"/>
          </g>
          <use href={`#${uid}-kawungSym`} x="158" y="551" width="18" height="18"/>
          <use href={`#${uid}-kawungSym`} x="224" y="551" width="18" height="18"/>
          <use href={`#${uid}-kawungSym`} x="161" y="472" width="15" height="15"/>
          <use href={`#${uid}-kawungSym`} x="224" y="472" width="15" height="15"/>
          <g fill="#2e1a08" stroke="#d9ae63" strokeWidth="1.2">
           <circle cx="176" cy="556" r="5"/><path d="M170 606 L172 566 Q176 560 180 566 L182 606 Z"/>
           <circle cx="224" cy="556" r="5"/><path d="M218 606 L220 566 Q224 560 228 566 L230 606 Z"/>
          </g>
          <rect x="166" y="606" width="68" height="9" fill="#3a2110" stroke="#c9a45c"/>
          <rect x="152" y="615" width="96" height="9" fill="#2e1a08" stroke="#c9a45c"/>
          {/* medali kawung di dekat puncak */}
          <circle cx="200" cy="228" r="25" fill="#ffe9b0" className={styles.medallionGlow}/>
          <use href={`#${uid}-kawungSym`} x="181" y="209" width="38" height="38"/>
          {/* belahan tengah */}
          <rect x="199.1" y="180" width="1.8" height="426" fill="#1d0f04" opacity=".5"/>
         </g>
        </defs>
        <g className={styles.halfL} ref={halfLRef} clipPath={`url(#${uid}-clipL)`}><use href={`#${uid}-gunArt`} width="400" height="800" transform="translate(0 16)"/></g>
        <g className={styles.halfR} ref={halfRRef} clipPath={`url(#${uid}-clipR)`}><use href={`#${uid}-gunArt`} width="400" height="800" transform="translate(0 16)"/></g>
       </svg></div>
       <div className={`${styles.seamGlow} ${styles.seamGlow}`} ref={seamRef}></div>

       {/* LATAR DEPAN: tiang pendopo, kain sogan, daun beringin */}
       <div className={`${styles.layer} ${styles.fgLayer}`} ref={fgRef}><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g filter={`url(#${uid}-softBlur)`}>
         <g fill="#201103">
          <rect x="-18" y="-10" width="48" height="820"/><rect x="370" y="-10" width="48" height="820"/>
         </g>
         <g fill="#33200f" stroke="#8a6428" strokeWidth="1.2">
          <rect x="-18" y="118" width="56" height="16"/><rect x="362" y="118" width="56" height="16"/>
          <rect x="-18" y="656" width="56" height="16"/><rect x="362" y="656" width="56" height="16"/>
         </g>
         <path d="M29 0 L29 800 M371 0 L371 800" stroke="#a97c46" strokeWidth="2" opacity=".8"/>
         {/* kain sogan berkawung menjuntai */}
         <g className={styles.sway}>
          <path d="M-8 -8 L76 -8 C68 92 72 192 58 288 C45 262 35 294 23 268 C13 294 3 264 -8 284 Z" fill="#6b3a1e"/>
          <path d="M-8 -8 L76 -8 C68 92 72 192 58 288 C45 262 35 294 23 268 C13 294 3 264 -8 284 Z" fill={`url(#${uid}-kawungPat)`}/>
          <path d="M76 -8 C68 92 72 192 58 288" fill="none" stroke="#d9ae63" strokeWidth="2.4"/>
          <g stroke="#d9ae63" strokeWidth="2" strokeLinecap="round">
           <path d="M58 288 l-2 14 M35 282 l-1 14 M12 282 l1 14"/>
          </g>
         </g>
         <g className={styles.sway2}>
          <path d="M408 -8 L324 -8 C332 92 328 192 342 288 C355 262 365 294 377 268 C387 294 397 264 408 284 Z" fill="#6b3a1e"/>
          <path d="M408 -8 L324 -8 C332 92 328 192 342 288 C355 262 365 294 377 268 C387 294 397 264 408 284 Z" fill={`url(#${uid}-kawungPat)`}/>
          <path d="M324 -8 C332 92 328 192 342 288" fill="none" stroke="#d9ae63" strokeWidth="2.4"/>
          <g stroke="#d9ae63" strokeWidth="2" strokeLinecap="round">
           <path d="M342 288 l2 14 M365 282 l1 14 M388 282 l-1 14"/>
          </g>
         </g>
         {/* daun beringin menggantung di sudut atas */}
         <g className={styles.sway2} fill="#3d2f10" stroke="#7a5c22">
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(6 26) rotate(38) scale(1.5)"/>
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(38 8) rotate(64) scale(1.3)"/>
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(74 2) rotate(88) scale(1.15)"/>
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(2 74) rotate(14) scale(1.25)"/>
         </g>
         <g className={styles.sway} fill="#3d2f10" stroke="#7a5c22">
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(394 26) rotate(142) scale(1.5)"/>
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(362 8) rotate(116) scale(1.3)"/>
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(326 2) rotate(92) scale(1.15)"/>
          <use href={`#${uid}-leafShape`} width="26" height="16" transform="translate(398 74) rotate(166) scale(1.25)"/>
         </g>
        </g>
       </svg></div>


       {/* burung emas yang lepas dari pohon hayat */}
       <div className={`${styles.bird} ${styles.bird}`} ref={birdRef}><svg viewBox="0 0 84 58" aria-hidden="true">
        <g fill="#e8b45e" stroke="#7a4d16" strokeWidth="1.4" strokeLinejoin="round">
         <path d="M16 38 L2 46 L15 47 L5 55 L22 48 L14 57 L28 44 Z"/>
         <path d="M18 40 Q34 25 55 29 Q68 32 66 40 Q55 51 34 49 Q20 48 18 40 Z"/>
         <circle cx="63" cy="28" r="7.4"/>
         <path d="M60 21 Q57 12 50 9 Q57 9 61 15 Q62 8 68 5 Q66 13 66 20 Z" fill="#f0cd82"/>
         <path d="M69 26 L80 30 L69 34 Z" fill="#c97e2c"/>
         <path className={styles.wing} d="M40 37 Q31 12 50 1 Q57 19 49 37 Q44 40 40 37 Z" fill="#f0cd82"/>
         <path d="M42 34 Q38 18 48 8" fill="none" stroke="#b98a44" strokeWidth="1.4"/>
        </g><circle cx="65" cy="26" r="1.8" fill="#33200f"/>
       </svg></div>

       {/* daun beringin yang berguguran */}
       <div className={styles.leaffall} ref={(el) => { leavesRef.current[0] = el; }}><svg viewBox="-4 -14 32 22"><g fill="#7a6428" stroke="#543f14"><use href={`#${uid}-leafShape`} width="26" height="16"/></g></svg></div>
       <div className={styles.leaffall} ref={(el) => { leavesRef.current[1] = el; }}><svg viewBox="-4 -14 32 22"><g fill="#8a6a2a" stroke="#543f14"><use href={`#${uid}-leafShape`} width="26" height="16"/></g></svg></div>
       <div className={styles.leaffall} ref={(el) => { leavesRef.current[2] = el; }}><svg viewBox="-4 -14 32 22"><g fill="#6b5320" stroke="#453310"><use href={`#${uid}-leafShape`} width="26" height="16"/></g></svg></div>
       <div className={styles.leaffall} ref={(el) => { leavesRef.current[3] = el; }}><svg viewBox="-4 -14 32 22"><g fill="#97742e" stroke="#543f14"><use href={`#${uid}-leafShape`} width="26" height="16"/></g></svg></div>
       <div className={styles.leaffall} ref={(el) => { leavesRef.current[4] = el; }}><svg viewBox="-4 -14 32 22"><g fill="#7a6428" stroke="#543f14"><use href={`#${uid}-leafShape`} width="26" height="16"/></g></svg></div>

       {/* panel oval berbingkai kawung berisi nama dan tanggal, mengembang terakhir lalu diam */}
       <div className={`${styles.edgeFrame} ${styles.edgeFrame}`} ref={edgeRef} aria-hidden="true"><i className={styles.el}></i><i className={styles.er}></i><i className={styles.et}></i><i className={styles.eb}></i></div>
       <section className={styles.panelWrap} aria-label="Panel nama mempelai" aria-hidden={phase === "cover"} inert={phase !== "settled" && !instantSettled}><div className={styles.oval} ref={ovalRef}>
        <svg className={styles.crest} viewBox="0 0 60 84" aria-hidden="true">
         <path d="M30 4 C40 24 50 44 52 62 C53 72 48 78 42 80 L18 80 C12 78 7 72 8 62 C10 44 20 24 30 4 Z"
           fill="#54300f" stroke="#c9a45c" strokeWidth="2"/>
         <path d="M30 66 L30 34 M30 46 C23 40 17 38 12 40 M30 46 C37 40 43 38 48 40 M30 36 C25 30 20 27 15 27 M30 36 C35 30 40 27 45 27"
           stroke="#d9ae63" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
         <circle cx="30" cy="24" r="4.4" fill="#eccd8a"/>
        </svg>
        <svg className={styles.kaw} style={{left: "99%", top: "50%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "92.4%", top: "74.5%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "74.5%", top: "92.4%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "50%", top: "99%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "25.5%", top: "92.4%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "7.6%", top: "74.5%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "1%", top: "50%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "7.6%", top: "25.5%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "25.5%", top: "7.6%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "50%", top: "1%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "74.5%", top: "7.6%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
        <svg className={styles.kaw} style={{left: "92.4%", top: "25.5%"}} viewBox="-17 -17 34 34"><use href={`#${uid}-kawungSym`} x="-17" y="-17" width="34" height="34"/></svg>
       <div className={styles.panelText}>
         <p className={styles.pMono} aria-hidden="true">{mono}</p>
         <p className={styles.pKind}>Undangan Pernikahan</p>
         <h2 ref={headingRef} tabIndex={-1} className={styles.pNames} style={{ fontSize: panelNameSize }} aria-label={`${props.brideName} dan ${props.groomName}`}><span aria-hidden="true">{props.brideName}</span> <span className={styles.amp} aria-hidden="true">&amp;</span> <span aria-hidden="true">{props.groomName}</span></h2>
         <div className={styles.pRule} aria-hidden="true"></div>
         <p className={styles.pDate}>{props.day} · {props.displayDate}</p>
         {props.city ? <p className={styles.pPlace}>{props.city}</p> : null}
         {props.showQrButton ? (
           <button type="button" className={styles.qrBtn} onClick={(e) => { e.stopPropagation(); props.onShowQr(); }}>Tampilkan QR Check-in</button>
         ) : null}
        </div>
       </div></section>

       {/* sampul penuh layar: adegan samar, monogram besar di tengah,
           nama mempelai, sapaan, nama tamu, tombol pil; bunga ukir di tepi */}
      <div className={styles.coverScreen} ref={coverRef} inert={phase !== "cover"} aria-hidden={phase !== "cover"}>
       <svg className={styles.coverArt} viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><symbol id={`${uid}-cvPeony`} viewBox="-50 -50 100 100"><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(0)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(0)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(0)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(30)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(30)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(30)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(60)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(60)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(60)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(90)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(90)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(90)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(120)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(120)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(120)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(150)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(150)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(150)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(180)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(180)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(180)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(210)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(210)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(210)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(240)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(240)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(240)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(270)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(270)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(270)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(300)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(300)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(300)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(330)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(330)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(330)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(22)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(22)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(22)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(67)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(67)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(67)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(112)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(112)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(112)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(157)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(157)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(157)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(202)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(202)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(202)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(247)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(247)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(247)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(292)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(292)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(292)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(337)" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(337)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(337)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(0)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(0)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(0)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(45)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(45)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(45)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(90)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(90)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(90)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(135)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(135)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(135)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(180)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(180)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(180)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(225)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(225)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(225)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(270)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(270)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(270)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(315)" fill="#b06a38" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(315)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(315)" fill="none" stroke="#6e3c1a" strokeWidth=".75" opacity=".35"/><circle r="8" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.1"/><circle cx="0" cy="-6.5" r="2" fill="#7a4d16"/><circle cx="5.6" cy="-3" r="2" fill="#7a4d16"/><circle cx="4.6" cy="4" r="2" fill="#7a4d16"/><circle cx="-4.6" cy="4" r="2" fill="#7a4d16"/><circle cx="-5.6" cy="-3" r="2" fill="#7a4d16"/><circle cx="0" cy="0.5" r="2" fill="#7a4d16"/></symbol><symbol id={`${uid}-cvBloom`} viewBox="-40 -40 80 80"><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(0)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(0)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(72)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(72)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(144)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(144)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(216)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(216)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(288)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(288)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(36)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(36)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(108)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(108)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(180)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(180)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(252)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(252)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(324)" fill="#e8cfa0" stroke="#6e3c1a" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(324)" stroke="#6e3c1a" strokeWidth=".75" opacity=".45"/><circle r="6.6" fill="#7a4d16" stroke="#6e3c1a" strokeWidth="1"/></symbol><symbol id={`${uid}-cvLeaf`} viewBox="-6 -52 52 58"><path d="M0 0 C4 -20 16 -38 38 -48 C36 -26 24 -8 0 0 Z" fill="#6d7038" stroke="#454a20" strokeWidth="1.2"/><path d="M2 -2 C12 -16 22 -30 34 -44" fill="none" stroke="#454a20" strokeWidth="1" opacity=".65"/><path d="M10 -12 L20 -13 M16 -22 L27 -24 M22 -32 L32 -35" stroke="#454a20" strokeWidth=".8" opacity=".5"/></symbol><symbol id={`${uid}-cvBud`} viewBox="-20 -46 40 52"><path d="M0 2 C-13 -8 -15 -28 0 -44 C15 -28 13 -8 0 2 Z" fill="#e3b87e" stroke="#6e3c1a" strokeWidth="1.2"/><path d="M0 0 C-5 -14 -5 -28 0 -40 M0 0 C5 -14 5 -28 0 -40" fill="none" stroke="#6e3c1a" strokeWidth=".9" opacity=".6"/><path d="M-9 2 Q0 -6 9 2 L5 8 L-5 8 Z" fill="#6e3c1a"/></symbol><symbol id={`${uid}-cvSprig`} viewBox="-26 -52 52 58"><path d="M0 4 C-2 -14 -8 -26 -16 -36 M0 4 C0 -16 0 -30 0 -44 M0 4 C3 -13 9 -24 16 -34" fill="none" stroke="#5c6234" strokeWidth="1.6" strokeLinecap="round"/><circle cx="-14" cy="-30" r="4.6" fill="#8a4a22" stroke="#5c6234" strokeWidth=".9"/><circle cx="0" cy="-40" r="4.6" fill="#8a4a22" stroke="#5c6234" strokeWidth=".9"/><circle cx="14" cy="-30" r="4.6" fill="#8a4a22" stroke="#5c6234" strokeWidth=".9"/><circle cx="-8" cy="-18" r="4.6" fill="#8a4a22" stroke="#5c6234" strokeWidth=".9"/><circle cx="9" cy="-17" r="4.6" fill="#8a4a22" stroke="#5c6234" strokeWidth=".9"/><circle cx="0" cy="-26" r="4.6" fill="#8a4a22" stroke="#5c6234" strokeWidth=".9"/></symbol></defs>

        {/* latar samar: kawung di sudut, beringin, gunungan, atap joglo */}
        <g opacity=".16" fill="none" stroke="#96602a" strokeWidth="1.4">
         <g transform="translate(26 34)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(26 72)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(26 110)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(64 34)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(64 72)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(64 110)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(102 34)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(102 72)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g><g transform="translate(102 110)"><ellipse cx="0" cy="-9" rx="6" ry="10"/><ellipse cx="0" cy="9" rx="6" ry="10"/><ellipse cx="-9" cy="0" rx="10" ry="6"/><ellipse cx="9" cy="0" rx="10" ry="6"/></g>
        </g>
        <g fill="#a97c46" opacity=".09">
         <ellipse cx="30" cy="300" rx="86" ry="58"/><ellipse cx="374" cy="330" rx="82" ry="56"/>
         </g>
        <path d="M200 196 C232 268 276 362 286 458 C291 514 280 552 252 568 L148 568 C120 552 109 514 114 458 C124 362 168 268 200 196 Z"
              fill="#8a5a28" opacity=".05"/>
        <path d="M200 470 L200 300 M200 360 C176 336 154 328 132 332 M200 360 C224 336 246 328 268 332 M200 322 C184 300 166 290 148 292 M200 322 C216 300 234 290 252 292"
              fill="none" stroke="#8a5a28" strokeWidth="3" opacity=".08" strokeLinecap="round"/>
        <g fill="#96602a" opacity=".20">
         <path d="M40 640 L130 588 L220 640 L196 640 L130 606 L64 640 Z"/>
         <path d="M180 640 L270 588 L360 640 L336 640 L270 606 L204 640 Z"/>
         <path d="M76 602 L130 570 L184 602 L166 602 L130 582 L94 602 Z"/>
         <path d="M216 602 L270 570 L324 602 L306 602 L270 582 L234 602 Z"/>
        </g>
        <use href={`#${uid}-cvPeony`} x="292" y="-58" width="168" height="168"/><use href={`#${uid}-cvBloom`} x="262" y="58" width="84" height="84"/><use href={`#${uid}-cvBud`} x="352" y="96" width="44" height="57" transform="rotate(24 374 124)"/><use href={`#${uid}-cvSprig`} x="300" y="96" width="58" height="65" transform="rotate(-18 329 128)"/><path d="M398 120 C372 200 402 280 378 360 C366 400 384 440 396 470" fill="none" stroke="#5c6234" strokeWidth="2.4"/><use href={`#${uid}-cvLeaf`} x="352" y="168" width="52" height="58" transform="rotate(128 358 220)"/><use href={`#${uid}-cvLeaf`} x="360" y="238" width="52" height="58" transform="rotate(152 366 290)"/><use href={`#${uid}-cvLeaf`} x="348" y="312" width="52" height="58" transform="rotate(124 354 364)"/><use href={`#${uid}-cvLeaf`} x="360" y="392" width="52" height="58" transform="rotate(150 366 444)"/><use href={`#${uid}-cvBloom`} x="338" y="452" width="66" height="66"/><path d="M2 150 C30 230 0 310 24 392 C36 432 18 472 6 500" fill="none" stroke="#5c6234" strokeWidth="2.4"/><use href={`#${uid}-cvLeaf`} x="2" y="196" width="52" height="58" transform="rotate(-118 8 248)"/><use href={`#${uid}-cvLeaf`} x="-4" y="268" width="52" height="58" transform="rotate(-146 2 320)"/><use href={`#${uid}-cvLeaf`} x="4" y="344" width="52" height="58" transform="rotate(-120 10 396)"/><use href={`#${uid}-cvBloom`} x="-34" y="408" width="92" height="92"/><use href={`#${uid}-cvPeony`} x="-52" y="478" width="118" height="118"/><use href={`#${uid}-cvSprig`} x="26" y="452" width="54" height="60" transform="rotate(16 53 482)"/><use href={`#${uid}-cvLeaf`} x="30" y="618" width="64" height="71" transform="rotate(-38 36 684)"/><use href={`#${uid}-cvLeaf`} x="306" y="618" width="64" height="71" transform="rotate(38 362 684)"/><use href={`#${uid}-cvSprig`} x="118" y="636" width="62" height="69" transform="rotate(-10 149 670)"/><use href={`#${uid}-cvSprig`} x="222" y="636" width="62" height="69" transform="rotate(10 253 670)"/><use href={`#${uid}-cvBloom`} x="84" y="648" width="78" height="78"/><use href={`#${uid}-cvBloom`} x="240" y="648" width="78" height="78"/><use href={`#${uid}-cvPeony`} x="-38" y="664" width="176" height="176"/><use href={`#${uid}-cvPeony`} x="262" y="660" width="184" height="184"/><use href={`#${uid}-cvPeony`} x="122" y="700" width="156" height="156"/><use href={`#${uid}-cvBud`} x="66" y="640" width="42" height="55" transform="rotate(-20 87 667)"/><use href={`#${uid}-cvBud`} x="292" y="640" width="42" height="55" transform="rotate(20 313 667)"/>
       </svg>
       <div className={styles.coverText}>
        <p className={styles.coverMono} aria-hidden="true"><span className={styles.m1}>{monoFirst}</span><span className={styles.m2}>{monoSecond}</span></p>
        <p className={styles.coverKind}>{props.eyebrow}</p>
        <p className={styles.coverNames} style={{ "--coverNameSize": coverNameSize } as CSSProperties}>{props.brideName} <span className={styles.amp}>&amp;</span> {props.groomName}</p>
        <p className={styles.coverTo}>Kepada Bapak/Ibu/Saudara/i</p>
        <p className={styles.coverGuest}>{props.guestName}</p>
        <button className={styles.openBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onOpen(); }}>Buka Undangan</button>
       </div>
      </div>

       <div className={styles.vignette}></div><div className={styles.grain}></div>
       <p className={styles.scrollHint} aria-hidden="true">Gulir ke bawah</p>
       {phase === "playing" && !instantSettled ? (
         <button className={styles.skipBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onSkip(); }}>Lewati</button>
       ) : null}

    </section>
  );
}
