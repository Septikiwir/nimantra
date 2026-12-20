"use client";

/**
 * Priangan Teduh — porting prototipe final yang disetujui user
 * (proactivity/sogan-priangan/revisi/priangan-teduh-cover.html):
 * sampul penuh layar bermonogram besar, simpul dua daun sirih
 * (ngeuyeuk seureuh) terlepas menjadi penjaga, gerbang anyaman
 * bambu membuka, kamera menembus ambang menyusuri jalan setapak
 * di antara terasering kebun teh berkabut, lanskap ditahan tanpa
 * tulisan sementara bingkai anyaman tumbuh dan capung melintas,
 * panel oval berbingkai anyaman dengan lengkung siger mendarat
 * terakhir dan diam dijaga daun sirih. Aset SVG/CSS dan timeline
 * apply(t) 9,5 detik di bawah adalah prototipe apa adanya;
 * komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu/monogram) dan fase engine
 * (cover/playing/settled). Bukan gambar ulang.
 */

import { useEffect, useId, useRef, type CSSProperties, type RefObject } from "react";
import styles from "./priangan.module.css";

export type PrianganPhase = "cover" | "playing" | "settled";

export interface PrianganStageProps {
  phase: PrianganPhase;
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

interface PrianganEls {
  bg: HTMLDivElement;
  path: HTMLDivElement;
  gate: HTMLDivElement;
  doorL: SVGGElement;
  doorR: SVGGElement;
  leafL: SVGGElement;
  leafR: SVGGElement;
  cord: SVGGElement;
  veilA: HTMLDivElement;
  veilB: HTMLDivElement;
  mistFar: SVGGElement;
  mistMid: SVGGElement;
  mistNear: SVGGElement;
  dragonLayer: HTMLDivElement;
  dragonfly: SVGGElement;
  oval: HTMLDivElement;
  edge: HTMLDivElement;
  fg: HTMLDivElement;
  cover: HTMLDivElement;
}

/** Timeline prototipe apa adanya: apply(t), TOTAL 9,5 detik.
 *  Sampul terangkat 0–0,95, simpul sirih terlepas dan daunnya
 *  menjadi penjaga, pintu anyaman membuka, kamera menembus
 *  1,6–5,0, kabut membuka lapis demi lapis, kebun ditahan tanpa
 *  tulisan, capung melintas, bingkai anyaman tumbuh, panel oval
 *  6,8–9,0 mendarat lalu diam. */
function applyPriangan(root: HTMLElement, els: PrianganEls, t: number) {
  const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
  const eio = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
  const eo = (p: number) => 1 - Math.pow(1 - p, 3);
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
  const { bg, path, gate, doorL, doorR, leafL, leafR, cord, veilA, veilB,
    mistFar, mistMid, mistNear, dragonLayer, dragonfly, oval, edge, fg, cover } = els;

  t = Math.max(0, Math.min(TOTAL, t));
  const H = root.clientHeight;
  /* sampul penuh layar terangkat dan memudar, gerbang di baliknya tampak */
  const cp = eio(seg(t, 0, 0.95));
  cover.style.transform = `translateY(${-cp * 7}%) scale(${1 + cp * 0.035})`;
  cover.style.opacity = String(1 - cp);
  cover.style.pointerEvents = cp > 0.3 ? "none" : "auto";
  cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  /* simpul terlepas; daun sirih: tengah -> penjaga gerbang -> penjaga panel */
  const untie = eio(seg(t, 0.5, 1.9)), sep = eio(seg(t, 1.0, 2.8)), guard = eio(seg(t, 4.6, 6.6));
  cord.style.opacity = String(1 - untie);
  cord.setAttribute("transform", `translate(200 440) scale(${1 - 0.25 * untie}) translate(-200 -440)`);
  const lift = Math.sin(sep * Math.PI) * 30;
  let lx = lerp(112, 6, sep), rx = lerp(194, 300, sep), ly = lerp(338, 354, sep) - lift, ry = ly;
  let lr = lerp(-13, -24, sep), rr = lerp(13, 24, sep), ls = 1;
  if (guard > 0) {
    lx = lerp(lx, 2, guard); rx = lerp(rx, 304, guard);
    ly = lerp(ly, 452, guard); ry = lerp(ry, 452, guard);
    lr = lerp(lr, -18, guard); rr = lerp(rr, 18, guard); ls = lerp(1, 0.86, guard);
  }
  leafL.setAttribute("transform", `translate(${lx} ${ly}) rotate(${lr} 47 61) scale(${ls})`);
  leafR.setAttribute("transform", `translate(${rx} ${ry}) rotate(${rr} 47 61) scale(${ls})`);
  /* daun pintu anyaman membuka */
  const doors = eio(seg(t, 1.4, 3.4)), sx = lerp(1, 0.16, doors);
  doorL.setAttribute("transform", `translate(78 0) scale(${sx} 1) translate(-78 0)`);
  doorR.setAttribute("transform", `translate(322 0) scale(${sx} 1) translate(-322 0)`);
  /* kamera menembus ambang: parallax berlapis, terdepan tercepat keluar lebih dulu */
  const cam = eio(seg(t, 1.6, 5.0));
  const gateFade = seg(t, 3.6, 5.2);
  gate.style.transform = `scale(${1 + cam * 0.6})`;
  gate.style.opacity = String(1 - gateFade);
  gate.style.visibility = gateFade >= 1 ? "hidden" : "visible";
  const fgp = eio(seg(t, 1.7, 4.9)), fgFade = seg(t, 2.8, 4.6);
  fg.style.transform = `scale(${1 + fgp * 0.85})`;
  fg.style.opacity = String(1 - fgFade);
  fg.style.visibility = fgFade >= 1 ? "hidden" : "visible";
  path.style.opacity = String(seg(t, 1.8, 3.2));
  path.style.transform = `scale(${lerp(1.06, 1.2, cam)}) translateY(${12 * cam}px)`;
  bg.style.transform = `scale(${1 + cam * 0.07})`;
  /* kabut membuka lapis demi lapis */
  veilA.style.opacity = String(1 - seg(t, 1.6, 3.4));
  veilA.style.transform = `translateX(${-70 * seg(t, 1.6, 3.4)}%)`;
  veilB.style.opacity = String(1 - seg(t, 2.4, 4.4));
  veilB.style.transform = `translateX(${70 * seg(t, 2.4, 4.4)}%)`;
  mistFar.style.opacity = String(lerp(1, 0.35, seg(t, 2.4, 5.0)));
  mistMid.style.opacity = String(lerp(1, 0.18, seg(t, 2.0, 4.4)));
  mistNear.style.opacity = String(lerp(1, 0, seg(t, 1.6, 3.6)));
  /* bingkai anyaman tumbuh dari tepi saat lanskap ditahan, tetap samar mengelilingi panel */
  const ep = eo(seg(t, 5.0, 6.6));
  edge.style.opacity = String(ep * (1 - seg(t, 7.2, 9.0) * 0.4));
  edge.style.transform = `scale(${1.14 - ep * 0.14})`;
  /* capung melintas rendah di atas petak teh selama lanskap ditahan */
  const dp = seg(t, 5.2, 7.4);
  if (dp > 0 && dp < 1) {
    const dx = lerp(-90, 470, dp), dy = 660 - Math.sin(dp * Math.PI) * 70 + Math.sin(dp * Math.PI * 3) * 10;
    dragonLayer.style.opacity = String(Math.min(1, Math.min(dp, 1 - dp) * 6));
    dragonfly.setAttribute("transform", `translate(${dx} ${dy}) rotate(${-14 * Math.cos(dp * Math.PI)}) scale(.92)`);
  } else {
    dragonLayer.style.opacity = "0";
  }
  /* panel oval mengembang dan mendarat terakhir, lalu diam */
  const op = eo(seg(t, 6.8, 9.0));
  oval.style.opacity = String(seg(t, 6.8, 7.5));
  oval.style.transform = `translateY(${-(1 - op) * H * 0.14}px) scale(${0.82 + op * 0.18}) rotate(${Math.sin(op * Math.PI * 2.2) * (1 - op) * 2.2}deg)`;
}

export function PrianganStage(props: PrianganStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = useRef<HTMLElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<HTMLDivElement>(null);
  const gateRef = useRef<HTMLDivElement>(null);
  const doorLRef = useRef<SVGGElement>(null);
  const doorRRef = useRef<SVGGElement>(null);
  const leafLRef = useRef<SVGGElement>(null);
  const leafRRef = useRef<SVGGElement>(null);
  const cordRef = useRef<SVGGElement>(null);
  const veilARef = useRef<HTMLDivElement>(null);
  const veilBRef = useRef<HTMLDivElement>(null);
  const mistFarRef = useRef<SVGGElement>(null);
  const mistMidRef = useRef<SVGGElement>(null);
  const mistNearRef = useRef<SVGGElement>(null);
  const dragonLayerRef = useRef<HTMLDivElement>(null);
  const dragonflyRef = useRef<SVGGElement>(null);
  const ovalRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const { phase, headingRef } = props;

  /* monogram "R & G" -> dua inisial sampul; panel "R · G" */
  const monoParts = props.monogram.split(/[&·]/).map((s) => s.trim()).filter(Boolean);
  const monoFirst = monoParts[0] ?? "";
  const monoSecond = monoParts[1] ?? "";
  const panelMono = monoParts.length ? monoParts.join(" · ") : props.monogram;
  const monoLen = Math.max(monoFirst.length, monoSecond.length, 1);
  const coverMonoSize = monoLen > 1 ? `${(23 / monoLen).toFixed(2)}cqw` : undefined;
  /* nama/baris panjang dikecilkan agar tidak meluber; ukuran dasar
     persis prototipe untuk nama pendek (Ratna & Galih) */
  const coverNameLen = props.brideName.length + props.groomName.length + 3;
  const coverNameSize = `${Math.min(9.2, 128 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;
  const coverGuestSize = `${Math.min(6.6, 150 / Math.max(props.guestName.length, 1)).toFixed(2)}cqw`;
  const panelNameSize = `${Math.min(9.1, 118 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;
  const panelDate = [props.day, props.displayDate].filter(Boolean).join(" · ");
  const panelDateSize = `${Math.min(3.5, 88 / Math.max(panelDate.length, 1)).toFixed(2)}cqw`;
  const panelCitySize = `${Math.min(5.2, 110 / Math.max(props.city.length, 1)).toFixed(2)}cqw`;

  useEffect(() => {
    const root = rootRef.current;
    const els: PrianganEls | null =
      bgRef.current && pathRef.current && gateRef.current && doorLRef.current &&
      doorRRef.current && leafLRef.current && leafRRef.current && cordRef.current &&
      veilARef.current && veilBRef.current && mistFarRef.current && mistMidRef.current &&
      mistNearRef.current && dragonLayerRef.current && dragonflyRef.current &&
      ovalRef.current && edgeRef.current && fgRef.current && coverRef.current
        ? {
            bg: bgRef.current, path: pathRef.current, gate: gateRef.current,
            doorL: doorLRef.current, doorR: doorRRef.current,
            leafL: leafLRef.current, leafR: leafRRef.current, cord: cordRef.current,
            veilA: veilARef.current, veilB: veilBRef.current,
            mistFar: mistFarRef.current, mistMid: mistMidRef.current,
            mistNear: mistNearRef.current, dragonLayer: dragonLayerRef.current,
            dragonfly: dragonflyRef.current, oval: ovalRef.current,
            edge: edgeRef.current, fg: fgRef.current, cover: coverRef.current,
          }
        : null;
    if (!root || !els) return;
    if (phase === "cover") { applyPriangan(root, els, 0); return; }
    if (phase === "settled") { applyPriangan(root, els, TOTAL); return; }
    /* playing: timeline prototipe 9,5 detik apa adanya */
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyPriangan(root, els, TOTAL);
      return;
    }
    let raf = 0;
    const startAt = performance.now();
    const tick = (now: number) => {
      const t = (now - startAt) / 1000;
      applyPriangan(root, els, t);
      if (t < TOTAL) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  return (
    <section
      ref={rootRef}
      className={`${styles.stage}${phase === "settled" ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
<svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs>
<linearGradient id={`${uid}-skyG`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#f6efcf"/><stop offset=".45" stopColor="#e6ebc6"/><stop offset="1" stopColor="#cfe0b8"/></linearGradient>
<linearGradient id={`${uid}-leafG`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#4d9264"/><stop offset="1" stopColor="#2c6544"/></linearGradient>
<linearGradient id={`${uid}-bambooG`} x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stopColor="#8aa860"/><stop offset=".5" stopColor="#b7c47e"/><stop offset="1" stopColor="#7c9a54"/></linearGradient>
<pattern id={`${uid}-weave`} width="26" height="26" patternUnits="userSpaceOnUse">
<rect width="26" height="26" fill="#c9ad72"/>
<rect x="0" y="0" width="13" height="13" fill="#b9975a"/><rect x="13" y="13" width="13" height="13" fill="#b9975a"/>
<rect x="13" y="0" width="13" height="13" fill="#dcc084"/><rect x="0" y="13" width="13" height="13" fill="#dcc084"/>
<path d="M0 0H26M0 13H26M0 26H26M0 0V26M13 0V26M26 0V26" stroke="#8a6f3c" strokeWidth="1.6"/>
</pattern>
<symbol id={`${uid}-sirihLeaf`} viewBox="0 0 100 130">
<path d="M50 126 C22 96 7 70 8 44 C9 20 27 7 50 17 C73 7 91 20 92 44 C93 70 78 96 50 126 Z" fill={`url(#${uid}-leafG)`} stroke="#1f4c33" strokeWidth="2.4"/>
<path d="M50 20 C50 55 50 92 50 122" fill="none" stroke="#cfe6bd" strokeWidth="2.6"/>
<path d="M50 24 C38 38 26 52 16 70 M50 24 C62 38 74 52 84 70 M50 30 C42 52 34 74 28 96 M50 30 C58 52 66 74 72 96" fill="none" stroke="#a9d193" strokeWidth="1.7"/>
<path d="M50 17 C50 10 51 5 54 1" fill="none" stroke="#2c6544" strokeWidth="3.4" strokeLinecap="round"/>
</symbol>
<symbol id={`${uid}-teaBush`} viewBox="0 0 120 64">
<ellipse cx="60" cy="44" rx="56" ry="19" fill="#2f6b45"/>
<ellipse cx="34" cy="34" rx="30" ry="16" fill="#3c7f52"/><ellipse cx="84" cy="32" rx="32" ry="17" fill="#35744a"/>
<ellipse cx="60" cy="24" rx="34" ry="16" fill="#478c5b"/>
<path d="M22 30 q4-12 12-15 M44 20 q3-12 11-16 M68 18 q4-12 12-15 M90 26 q5-11 13-13" fill="none" stroke="#8fc47a" strokeWidth="3.4" strokeLinecap="round"/>
<circle cx="30" cy="26" r="3" fill="#b7dd9a"/><circle cx="58" cy="14" r="3.2" fill="#c4e6a8"/><circle cx="86" cy="22" r="3" fill="#b7dd9a"/>
</symbol>
<symbol id={`${uid}-teaSprig`} viewBox="0 0 60 84">
<path d="M30 82 C30 58 30 34 30 12" fill="none" stroke="#2c6544" strokeWidth="3.4"/>
<path d="M30 58 C16 54 7 44 6 30 C20 32 29 42 30 58 Z" fill="#3c7f52"/>
<path d="M30 46 C44 42 53 32 54 18 C40 20 31 30 30 46 Z" fill="#478c5b"/>
<path d="M30 30 C21 22 19 12 22 2 C30 8 33 19 30 30 Z" fill="#5da06d"/>
<path d="M30 24 C38 17 41 8 39 0 C31 5 28 15 30 24 Z" fill="#74b57f"/>
</symbol>
<symbol id={`${uid}-dew`} viewBox="0 0 20 26">
<path d="M10 1 C14 8 18 12 18 17 A8 8 0 1 1 2 17 C2 12 6 8 10 1 Z" fill="#dff0e2" opacity=".9"/>
<circle cx="7" cy="16" r="2.2" fill="#ffffff"/>
</symbol>
<symbol id={`${uid}-janur`} viewBox="0 0 44 170">
<g fill="none" strokeLinecap="round">
<path d="M22 0 C14 50 8 110 12 168" stroke="#e3c558" strokeWidth="4"/>
<path d="M22 0 C30 52 36 112 32 168" stroke="#d4af3e" strokeWidth="4"/>
<path d="M22 0 C22 56 22 116 22 170" stroke="#eed27a" strokeWidth="3.4"/>
<path d="M18 34 l-12 10 M26 34 l12 10 M16 72 l-12 10 M28 72 l12 10 M15 110 l-11 10 M29 110 l11 10" stroke="#e3c558" strokeWidth="3"/>
</g>
</symbol>
<symbol id={`${uid}-siger`} viewBox="0 0 170 64">
<path d="M8 60 C30 14 58 4 85 4 C112 4 140 14 162 60" fill="none" stroke="#b08a3e" strokeWidth="5" strokeLinecap="round"/>
<path d="M22 60 C40 26 62 16 85 16 C108 16 130 26 148 60" fill="none" stroke="#cfa856" strokeWidth="3"/>
<g fill="#c39a4e">
<path d="M85 0 l6 16 h-12 Z"/><path d="M52 8 l7 14 h-13 Z"/><path d="M118 8 l6 14 h-13 Z"/>
<path d="M24 26 l8 12 h-13 Z"/><path d="M146 26 l5 12 h-13 Z"/>
<circle cx="85" cy="30" r="5"/><circle cx="52" cy="36" r="4"/><circle cx="118" cy="36" r="4"/>
</g>
</symbol>
</defs></svg>

<div className={`${styles.layer} ${styles.bgLayer}`} ref={bgRef} aria-hidden="true"><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
<rect width="400" height="800" fill={`url(#${uid}-skyG)`}/>
<circle cx="200" cy="238" r="52" fill="#f7e7ae" opacity=".85"/>
<path d="M-20 330 L120 196 L196 268 L268 188 L420 330 L420 420 L-20 420 Z" fill="#9db894" opacity=".75"/>
<path d="M120 196 L150 224 L128 232 L104 220 Z M268 188 L296 214 L272 224 L250 210 Z" fill="#eef0d8" opacity=".8"/>
<path d="M-20 392 C70 356 150 386 220 366 C300 344 360 372 420 356 L420 800 L-20 800 Z" fill="#7fae74"/>
<path d="M-20 452 C80 416 170 448 250 426 C320 408 370 430 420 418 L420 800 L-20 800 Z" fill="#67995f"/>
<path d="M-20 528 C90 492 190 526 280 502 C340 488 385 504 420 496 L420 800 L-20 800 Z" fill="#4f8452"/>
<path d="M-20 626 C100 588 210 624 300 600 C355 586 395 600 420 594 L420 800 L-20 800 Z" fill="#3a7147"/>
<g fill="none" stroke="#2f6b45" strokeWidth="5" strokeLinecap="round" opacity=".55">
<path d="M-10 478 C90 444 190 474 280 452 C340 438 390 452 412 446" strokeDasharray="2 16"/>
<path d="M-10 560 C100 526 205 558 295 534 C350 520 395 534 412 528" strokeDasharray="2 16"/>
<path d="M-10 664 C110 628 220 662 310 638 C360 626 398 638 412 632" strokeDasharray="2 18"/>
</g>
<g fill="#5d8a63" opacity=".8">
<path d="M18 470 C14 400 16 340 24 292 L32 292 C36 348 34 412 38 470 Z"/>
<path d="M44 478 C42 416 46 362 54 322 L61 322 C64 372 62 428 66 478 Z"/>
<path d="M338 478 C336 416 340 362 348 322 L355 322 C358 372 356 428 360 478 Z"/>
<path d="M364 470 C360 400 362 340 370 292 L378 292 C382 348 380 412 384 470 Z"/>
</g>
<g className={styles.mistDrift} ref={mistFarRef}><ellipse cx="200" cy="404" rx="230" ry="26" fill="#f6f8e8" opacity=".75"/></g>
<g className={styles.mistDrift2} ref={mistMidRef}><ellipse cx="200" cy="492" rx="240" ry="30" fill="#f6f8e8" opacity=".65"/></g>
<g className={styles.mistDrift} ref={mistNearRef}><ellipse cx="200" cy="592" rx="250" ry="34" fill="#f6f8e8" opacity=".55"/></g>
</svg></div>
<div className={styles.sunGlow} aria-hidden="true"></div>

<div className={`${styles.layer} ${styles.pathLayer}`} ref={pathRef} aria-hidden="true"><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
<path d="M148 800 L186 470 L214 470 L252 800 Z" fill="#d8c9a0"/>
<g fill="#b9ac8b" stroke="#8f8265" strokeWidth="2">
<ellipse cx="200" cy="492" rx="17" ry="7"/><ellipse cx="196" cy="528" rx="23" ry="9"/>
<ellipse cx="204" cy="574" rx="30" ry="11"/><ellipse cx="194" cy="632" rx="39" ry="14"/>
<ellipse cx="206" cy="704" rx="50" ry="17"/><ellipse cx="196" cy="788" rx="64" ry="20"/>
</g>
<use href={`#${uid}-teaBush`} x="-38" y="452" width="150" height="80"/><use href={`#${uid}-teaBush`} x="288" y="452" width="150" height="80"/>
<use href={`#${uid}-teaBush`} x="-52" y="532" width="180" height="96"/><use href={`#${uid}-teaBush`} x="272" y="532" width="180" height="96"/>
<use href={`#${uid}-teaBush`} x="-66" y="632" width="214" height="114"/><use href={`#${uid}-teaBush`} x="252" y="632" width="214" height="114"/>
<use href={`#${uid}-teaSprig`} x="118" y="500" width="42" height="59"/><use href={`#${uid}-teaSprig`} x="244" y="500" width="42" height="59"/>
<use href={`#${uid}-teaSprig`} x="96" y="596" width="54" height="76"/><use href={`#${uid}-teaSprig`} x="252" y="596" width="54" height="76"/>
<g stroke="#7c9a54" strokeWidth="7" strokeLinecap="round">
<path d="M132 560 V640 M118 640 V736 M268 560 V640 M282 640 V736"/>
</g>
</svg></div>

<div className={`${styles.mistVeil} ${styles.veilA}`} ref={veilARef} aria-hidden="true"></div>
<div className={`${styles.mistVeil} ${styles.veilB}`} ref={veilBRef} aria-hidden="true"></div>

<div className={`${styles.layer} ${styles.gateLayer}`} ref={gateRef} aria-hidden="true"><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice"><g transform="translate(0 36)">
<ellipse cx="200" cy="612" rx="158" ry="22" fill="#1f4c33" opacity=".28"/>
<g ref={doorLRef}>
<rect x="78" y="252" width="122" height="338" fill={`url(#${uid}-weave)`} stroke="#6e5327" strokeWidth="4"/>
<rect x="78" y="252" width="122" height="338" fill="none" stroke="#8a6f3c" strokeWidth="10" opacity=".35"/>
<path d="M78 336 H200 M78 506 H200" stroke="#6e5327" strokeWidth="9"/>
<circle cx="184" cy="424" r="13" fill="none" stroke="#5d4a24" strokeWidth="5"/>
</g>
<g ref={doorRRef}>
<rect x="200" y="252" width="122" height="338" fill={`url(#${uid}-weave)`} stroke="#6e5327" strokeWidth="4"/>
<rect x="200" y="252" width="122" height="338" fill="none" stroke="#8a6f3c" strokeWidth="10" opacity=".35"/>
<path d="M200 336 H322 M200 506 H322" stroke="#6e5327" strokeWidth="9"/>
<circle cx="216" cy="424" r="13" fill="none" stroke="#5d4a24" strokeWidth="5"/>
</g>
<rect x="58" y="226" width="20" height="386" rx="8" fill={`url(#${uid}-bambooG)`} stroke="#55763c" strokeWidth="2.4"/>
<rect x="322" y="226" width="20" height="386" rx="8" fill={`url(#${uid}-bambooG)`} stroke="#55763c" strokeWidth="2.4"/>
<path d="M58 300 H78 M58 420 H78 M58 540 H78 M322 300 H342 M322 420 H342 M322 540 H342" stroke="#55763c" strokeWidth="4"/>
<rect x="44" y="214" width="312" height="24" rx="11" fill={`url(#${uid}-bambooG)`} stroke="#55763c" strokeWidth="2.4"/>
<path d="M110 214 V238 M200 214 V238 M290 214 V238" stroke="#55763c" strokeWidth="4"/>
<use href={`#${uid}-siger`} x="152" y="176" width="96" height="36"/>
<g className={styles.sway}><use href={`#${uid}-janur`} x="30" y="232" width="40" height="155"/></g>
<g className={styles.sway2}><use href={`#${uid}-janur`} x="330" y="232" width="40" height="155"/></g>
<use href={`#${uid}-teaBush`} x="-30" y="566" width="150" height="80"/><use href={`#${uid}-teaBush`} x="280" y="566" width="150" height="80"/></g>
</svg></div>

<div className={`${styles.layer} ${styles.knotLayer}`} aria-hidden="true"><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
<g ref={cordRef} fill="none" stroke="#a8842f" strokeWidth="5" strokeLinecap="round">
<path d="M184 460 C190 450 195 445 200 440 C205 445 210 450 216 460"/>
<path d="M186 424 C196 414 204 414 214 424 C204 434 196 434 186 424 Z" fill="#c39a4e" stroke="#8a6a24"/>
<path d="M200 440 C198 452 196 462 192 472 M200 440 C202 452 204 462 208 472" strokeWidth="3.6"/>
</g>
<g ref={leafLRef}><use href={`#${uid}-sirihLeaf`} x="0" y="0" width="94" height="122"/></g>
<g ref={leafRRef}><use href={`#${uid}-sirihLeaf`} x="0" y="0" width="94" height="122"/></g>
</svg></div>

<div className={`${styles.layer} ${styles.dragonLayer}`} ref={dragonLayerRef} aria-hidden="true"><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
<g ref={dragonflyRef}>
<g fill="#eaf4f2" opacity=".72" stroke="#7fa8a0" strokeWidth="1.4">
<path className={styles.wing} d="M6 -4 C-16 -34 -44 -44 -66 -38 C-46 -18 -20 -6 4 2 Z"/>
<path className={styles.wing} d="M8 4 C-12 30 -38 42 -58 38 C-40 20 -16 8 6 8 Z"/>
<path className={styles.wing} d="M14 -5 C6 -38 -8 -56 -26 -60 C-20 -34 -6 -14 12 0 Z"/>
<path className={styles.wing} d="M16 5 C10 36 -2 54 -18 60 C-14 34 -2 14 14 9 Z"/>
</g>
<path d="M0 0 C-34 3 -72 6 -112 4" fill="none" stroke="#2e7d86" strokeWidth="7" strokeLinecap="round"/>
<path d="M-24 -3 V7 M-46 -2 V8 M-68 -1 V7 M-90 0 V6" stroke="#1d565e" strokeWidth="2.6"/>
<ellipse cx="10" cy="0" rx="17" ry="10" fill="#35919b"/>
<circle cx="32" cy="-2" r="10" fill="#2e7d86"/>
<circle cx="36" cy="-7" r="6.4" fill="#173f46"/><circle cx="37" cy="4" r="5.6" fill="#173f46"/>
<circle cx="38" cy="-9" r="2" fill="#dff4f2"/>
<path d="M4 9 l-6 12 M14 9 l-2 13 M22 7 l4 12" fill="none" stroke="#1d565e" strokeWidth="2.4" strokeLinecap="round"/>
</g>
</svg></div>

<div className={styles.edgeFrame} ref={edgeRef} aria-hidden="true"><i className={styles.el}></i><i className={styles.er}></i><i className={styles.et}></i><i className={styles.eb}></i></div>
<div className={styles.panelWrap} aria-hidden={phase === "cover"}><div className={styles.oval} ref={ovalRef}>
<svg className={styles.crest} viewBox="0 0 170 64" aria-hidden="true"><use href={`#${uid}-siger`} x="0" y="0" width="170" height="64"/></svg>
<div className={styles.panelText}>
<p className={styles.pMono} aria-hidden="true">{panelMono}</p>
<p className={styles.pKind}>Undangan Pernikahan</p>
<h2 ref={headingRef} tabIndex={-1} className={styles.pNames} style={{ fontSize: panelNameSize }} aria-label={`${props.brideName} dan ${props.groomName}`}>
<span aria-hidden="true">{props.brideName}</span> <span className={styles.amp} aria-hidden="true">&amp;</span> <span aria-hidden="true">{props.groomName}</span>
</h2>
<div className={styles.pRule} aria-hidden="true"></div>
<p className={styles.pDate} style={{ fontSize: panelDateSize }}>{panelDate}</p>
{props.city ? <p className={styles.pPlace} style={{ fontSize: panelCitySize }}>{props.city}</p> : null}
{props.showQrButton ? (
<button type="button" className={styles.qrBtn} onClick={(e) => { e.stopPropagation(); props.onShowQr(); }}>Tampilkan QR Check-in</button>
) : null}
</div>
</div></div>

<div className={`${styles.layer} ${styles.fgLayer}`} ref={fgRef} aria-hidden="true"><svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
<g opacity=".96">
<rect x="-16" y="120" width="30" height="680" rx="14" fill={`url(#${uid}-bambooG)`}/>
<rect x="386" y="96" width="30" height="704" rx="14" fill={`url(#${uid}-bambooG)`}/>
<path d="M-16 300 H14 M-16 500 H14 M386 280 H416 M386 480 H416" stroke="#55763c" strokeWidth="6"/>
<path d="M6 210 C-34 180 -52 140 -50 104 C-16 122 4 160 6 210 Z" fill="#3c7f52"/>
<path d="M394 190 C434 160 452 120 450 84 C416 102 396 140 394 190 Z" fill="#3c7f52"/>
<use href={`#${uid}-teaBush`} x="-56" y="706" width="190" height="101"/><use href={`#${uid}-teaBush`} x="266" y="706" width="190" height="101"/>
<use href={`#${uid}-teaSprig`} x="-14" y="640" width="96" height="134"/>
<use href={`#${uid}-teaSprig`} x="318" y="640" width="96" height="134"/>
<use href={`#${uid}-dew`} x="34" y="690" width="22" height="29"/>
<use href={`#${uid}-dew`} x="344" y="700" width="22" height="29"/>
<use href={`#${uid}-dew`} x="12" y="742" width="17" height="22"/>
<use href={`#${uid}-dew`} x="372" y="748" width="17" height="22"/>
</g>
</svg></div>


{/* sampul penuh layar: adegan samar, monogram besar di tengah,
     nama mempelai, sapaan, nama tamu, tombol pil; bunga ukir di tepi */}
<div className={styles.coverScreen} ref={coverRef} inert={phase !== "cover"} aria-hidden={phase !== "cover"}>
 <svg className={styles.coverArt} viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><symbol id={`${uid}-cvPeony`} viewBox="-50 -50 100 100"><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(0)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(0)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(0)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(30)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(30)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(30)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(60)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(60)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(60)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(90)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(90)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(90)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(120)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(120)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(120)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(150)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(150)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(150)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(180)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(180)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(180)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(210)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(210)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(210)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(240)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(240)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(240)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(270)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(270)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(270)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(300)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(300)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(300)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-11 -17.86 -9.9 -37.6 0 -47 C9.9 -37.6 11 -17.86 0 0 Z" transform="rotate(330)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -8.459999999999999 C-3.8499999999999996 -21.150000000000002 -3.3 -32.9 0 -42.300000000000004" transform="rotate(330)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -8.459999999999999 C3.8499999999999996 -21.150000000000002 3.3 -32.9 0 -42.300000000000004" transform="rotate(330)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(22)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(22)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(22)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(67)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(67)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(67)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(112)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(112)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(112)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(157)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(157)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(157)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(202)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(202)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(202)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(247)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(247)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(247)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(292)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(292)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(292)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-12 -12.92 -10.8 -27.200000000000003 0 -34 C10.8 -27.200000000000003 12 -12.92 0 0 Z" transform="rotate(337)" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -6.12 C-4.199999999999999 -15.3 -3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(337)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -6.12 C4.199999999999999 -15.3 3.5999999999999996 -23.799999999999997 0 -30.6" transform="rotate(337)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(0)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(0)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(0)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(45)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(45)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(45)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(90)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(90)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(90)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(135)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(135)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(135)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(180)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(180)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(180)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(225)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(225)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(225)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(270)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(270)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(270)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><path d="M0 0 C-9 -7.98 -8.1 -16.8 0 -21 C8.1 -16.8 9 -7.98 0 0 Z" transform="rotate(315)" fill="#7fae74" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.78 C-3.15 -9.450000000000001 -2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(315)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".5"/><path d="M0 -3.78 C3.15 -9.450000000000001 2.6999999999999997 -14.7 0 -18.900000000000002" transform="rotate(315)" fill="none" stroke="#3c6544" strokeWidth=".75" opacity=".35"/><circle r="8" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.1"/><circle cx="0" cy="-6.5" r="2" fill="#9a742f"/><circle cx="5.6" cy="-3" r="2" fill="#9a742f"/><circle cx="4.6" cy="4" r="2" fill="#9a742f"/><circle cx="-4.6" cy="4" r="2" fill="#9a742f"/><circle cx="-5.6" cy="-3" r="2" fill="#9a742f"/><circle cx="0" cy="0.5" r="2" fill="#9a742f"/></symbol><symbol id={`${uid}-cvBloom`} viewBox="-40 -40 80 80"><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(0)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(0)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(72)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(72)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(144)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(144)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(216)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(216)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-17" rx="11.5" ry="18" transform="rotate(288)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -4.5 L0 -32" transform="rotate(288)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(36)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(36)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(108)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(108)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(180)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(180)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(252)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(252)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><ellipse cx="0" cy="-11" rx="8" ry="12.5" transform="rotate(324)" fill="#f3ecd2" stroke="#3c6544" strokeWidth="1.15"/><path d="M0 -3.125 L0 -20.5" transform="rotate(324)" stroke="#3c6544" strokeWidth=".75" opacity=".45"/><circle r="6.6" fill="#9a742f" stroke="#3c6544" strokeWidth="1"/></symbol><symbol id={`${uid}-cvLeaf`} viewBox="-6 -52 52 58"><path d="M0 0 C4 -20 16 -38 38 -48 C36 -26 24 -8 0 0 Z" fill="#3c7f52" stroke="#24513a" strokeWidth="1.2"/><path d="M2 -2 C12 -16 22 -30 34 -44" fill="none" stroke="#24513a" strokeWidth="1" opacity=".65"/><path d="M10 -12 L20 -13 M16 -22 L27 -24 M22 -32 L32 -35" stroke="#24513a" strokeWidth=".8" opacity=".5"/></symbol><symbol id={`${uid}-cvBud`} viewBox="-20 -46 40 52"><path d="M0 2 C-13 -8 -15 -28 0 -44 C15 -28 13 -8 0 2 Z" fill="#e9e4bd" stroke="#3c6544" strokeWidth="1.2"/><path d="M0 0 C-5 -14 -5 -28 0 -40 M0 0 C5 -14 5 -28 0 -40" fill="none" stroke="#3c6544" strokeWidth=".9" opacity=".6"/><path d="M-9 2 Q0 -6 9 2 L5 8 L-5 8 Z" fill="#3c6544"/></symbol><symbol id={`${uid}-cvSprig`} viewBox="-26 -52 52 58"><path d="M0 4 C-2 -14 -8 -26 -16 -36 M0 4 C0 -16 0 -30 0 -44 M0 4 C3 -13 9 -24 16 -34" fill="none" stroke="#4d7a4a" strokeWidth="1.6" strokeLinecap="round"/><circle cx="-14" cy="-30" r="4.6" fill="#b9975a" stroke="#4d7a4a" strokeWidth=".9"/><circle cx="0" cy="-40" r="4.6" fill="#b9975a" stroke="#4d7a4a" strokeWidth=".9"/><circle cx="14" cy="-30" r="4.6" fill="#b9975a" stroke="#4d7a4a" strokeWidth=".9"/><circle cx="-8" cy="-18" r="4.6" fill="#b9975a" stroke="#4d7a4a" strokeWidth=".9"/><circle cx="9" cy="-17" r="4.6" fill="#b9975a" stroke="#4d7a4a" strokeWidth=".9"/><circle cx="0" cy="-26" r="4.6" fill="#b9975a" stroke="#4d7a4a" strokeWidth=".9"/></symbol></defs>
  
  {/* latar samar: gunung jauh, terasering teh, bambu di tepi */}
  
  
  <path d="M-20 470 C90 430 150 492 230 458 C300 430 360 470 420 448" fill="none" stroke="#5d8a5a" strokeWidth="10" opacity="0.2"/><path d="M-20 504 C90 464 150 526 230 492 C300 464 360 504 420 482" fill="none" stroke="#5d8a5a" strokeWidth="9" opacity="0.18000000000000002"/><path d="M-20 538 C90 498 150 560 230 526 C300 498 360 538 420 516" fill="none" stroke="#5d8a5a" strokeWidth="8" opacity="0.16"/><path d="M-20 572 C90 532 150 594 230 560 C300 532 360 572 420 550" fill="none" stroke="#5d8a5a" strokeWidth="7" opacity="0.14"/><path d="M-20 606 C90 566 150 628 230 594 C300 566 360 606 420 584" fill="none" stroke="#5d8a5a" strokeWidth="6" opacity="0.12000000000000001"/><path d="M-20 640 C90 600 150 662 230 628 C300 600 360 640 420 618" fill="none" stroke="#5d8a5a" strokeWidth="5" opacity="0.1"/>
  <g opacity=".28">
   <rect x="14" y="60" width="13" height="560" rx="6" fill="#8aa860"/>
   <rect x="373" y="44" width="13" height="576" rx="6" fill="#8aa860"/>
   <path d="M14 200 H27 M14 360 H27 M14 520 H27 M373 190 H386 M373 350 H386 M373 510 H386" stroke="#55763c" strokeWidth="4"/>
  </g>
  <use href={`#${uid}-cvPeony`} x="-62" y="-56" width="146" height="146"/><use href={`#${uid}-cvBloom`} x="54" y="26" width="66" height="66"/><use href={`#${uid}-cvLeaf`} x="88" y="66" width="46" height="51" transform="rotate(38 94 112)"/><use href={`#${uid}-cvPeony`} x="292" y="-58" width="168" height="168"/><use href={`#${uid}-cvBloom`} x="262" y="58" width="84" height="84"/><use href={`#${uid}-cvBud`} x="352" y="96" width="44" height="57" transform="rotate(24 374 124)"/><use href={`#${uid}-cvSprig`} x="300" y="96" width="58" height="65" transform="rotate(-18 329 128)"/><path d="M398 120 C372 200 402 280 378 360 C366 400 384 440 396 470" fill="none" stroke="#4d7a4a" strokeWidth="2.4"/><use href={`#${uid}-cvLeaf`} x="352" y="168" width="52" height="58" transform="rotate(128 358 220)"/><use href={`#${uid}-cvLeaf`} x="360" y="238" width="52" height="58" transform="rotate(152 366 290)"/><use href={`#${uid}-cvLeaf`} x="348" y="312" width="52" height="58" transform="rotate(124 354 364)"/><use href={`#${uid}-cvLeaf`} x="360" y="392" width="52" height="58" transform="rotate(150 366 444)"/><use href={`#${uid}-cvBloom`} x="338" y="452" width="66" height="66"/><path d="M2 150 C30 230 0 310 24 392 C36 432 18 472 6 500" fill="none" stroke="#4d7a4a" strokeWidth="2.4"/><use href={`#${uid}-cvLeaf`} x="2" y="196" width="52" height="58" transform="rotate(-118 8 248)"/><use href={`#${uid}-cvLeaf`} x="-4" y="268" width="52" height="58" transform="rotate(-146 2 320)"/><use href={`#${uid}-cvLeaf`} x="4" y="344" width="52" height="58" transform="rotate(-120 10 396)"/><use href={`#${uid}-cvBloom`} x="-34" y="408" width="92" height="92"/><use href={`#${uid}-cvPeony`} x="-52" y="478" width="118" height="118"/><use href={`#${uid}-cvSprig`} x="26" y="452" width="54" height="60" transform="rotate(16 53 482)"/><use href={`#${uid}-cvLeaf`} x="30" y="618" width="64" height="71" transform="rotate(-38 36 684)"/><use href={`#${uid}-cvLeaf`} x="306" y="618" width="64" height="71" transform="rotate(38 362 684)"/><use href={`#${uid}-cvSprig`} x="118" y="636" width="62" height="69" transform="rotate(-10 149 670)"/><use href={`#${uid}-cvSprig`} x="222" y="636" width="62" height="69" transform="rotate(10 253 670)"/><use href={`#${uid}-cvBloom`} x="84" y="648" width="78" height="78"/><use href={`#${uid}-cvBloom`} x="240" y="648" width="78" height="78"/><use href={`#${uid}-cvPeony`} x="-38" y="664" width="176" height="176"/><use href={`#${uid}-cvPeony`} x="262" y="660" width="184" height="184"/><use href={`#${uid}-cvPeony`} x="122" y="700" width="156" height="156"/><use href={`#${uid}-cvBud`} x="66" y="640" width="42" height="55" transform="rotate(-20 87 667)"/><use href={`#${uid}-cvBud`} x="292" y="640" width="42" height="55" transform="rotate(20 313 667)"/>
 </svg>
 <div className={styles.coverText}>
<p className={styles.coverMono} style={coverMonoSize ? { fontSize: coverMonoSize } : undefined} aria-hidden="true"><span className={styles.m1}>{monoFirst}</span><span className={styles.m2}>{monoSecond}</span></p>
<p className={styles.coverKind}>{props.eyebrow}</p>
<p className={styles.coverNames} style={{ "--cover-name-size": coverNameSize } as CSSProperties}>{props.brideName} <span className={styles.amp}>&amp;</span> {props.groomName}</p>
<p className={styles.coverTo}>Kepada Bapak/Ibu/Saudara/i</p>
<p className={styles.coverGuest} style={{ fontSize: coverGuestSize }}>{props.guestName}</p>
<button className={styles.openBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onOpen(); }}>Buka Undangan</button>
</div>
</div>

<div className={styles.vignette} aria-hidden="true"></div><div className={styles.grain} aria-hidden="true"></div>
      <p className={styles.scrollHint} aria-hidden="true">Gulir ke bawah</p>
      {phase === "playing" ? (
        <button className={styles.skipBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onSkip(); }}>Lewati</button>
      ) : null}
    </section>
  );
}
