"use client";

/**
 * Monogram Sakinah — porting prototipe final (Space
 * prototipe-animasi-monogram-sakinah, "Dua Rantai, Satu Medali Pusaka").
 * Adegan, aset SVG, CSS, dan timeline apply(t) ±17 detik di bawah adalah
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/tamu/monogram) dan fase engine (cover/playing/settled).
 * Tiga lapisan kedalaman selalu hadir dan berparallax saat kamera masuk:
 * latar depan tiang serambi/lentera/untaian melati, bagian tengah pintu
 * berukir + medali pusaka dua rantai dari roset keluarga yang diam,
 * latar belakang ruang akad (karpet, meja akad, mihrab di kejauhan).
 * Mata rantai oval terakhir selalu tepat menyambung ke bail medali
 * kiri-kanan. Bukan gambar ulang.
 */

import { useEffect, useId, useRef, type RefObject } from "react";
import styles from "./sakinah.module.css";

export type SakinahPhase = "cover" | "playing" | "settled";

export interface SakinahStageProps {
  phase: SakinahPhase;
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

const DUR = 17;
const CHAIN_LINKS = 16;

/** Rantai mata oval prototipe: dibangun sekali per instance, stroke
 *  memakai gradien brass ber-prefix uid agar unik antar-instance. */
function buildChains(root: HTMLElement, uid: string) {
  const NS = "http://www.w3.org/2000/svg";
  (["chainL", "chainR"] as const).forEach((name) => {
    const g = root.querySelector(`[data-sakinah="${name}"]`);
    if (!g) return;
    g.innerHTML = "";
    for (let i = 0; i < CHAIN_LINKS; i++) {
      const e = document.createElementNS(NS, "ellipse");
      e.setAttribute("fill", "none");
      e.setAttribute("stroke", `url(#${uid}-brass)`);
      e.setAttribute("stroke-width", "3");
      g.appendChild(e);
    }
  });
}

/** Timeline animasi prototipe apa adanya (render/apply(t), DUR 17 detik).
 *  sway = ayunan halus medali saat cover; playing mengendalikan Lewati. */
function applySakinah(root: HTMLElement, t: number, playing: boolean, sway: number) {
  const $ = (name: string) =>
    root.querySelector(`[data-sakinah="${name}"]`) as HTMLElement;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
  const easeIO = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
  const easeO = (v: number) => 1 - Math.pow(1 - v, 3);
  const easeWeight = (v: number) => {
    const c = 0.9;
    return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2);
  };
  const chamber = $("chamber"), wallWrap = $("wallWrap"), leafL = $("leafL"), leafR = $("leafR"),
    lockLayer = $("lockLayer"), lockGlow = $("lockGlow"), spill = $("lightSpill"),
    medallion = $("medallion"), medalMove = $("medalMove"),
    eyebrow = $("coverEyebrow"), coverNames = $("coverNames"), band = $("band"),
    butterfly = $("butterfly"), oval = $("oval"), fg = $("fg"), arch = $("archFrame"),
    skip = $("skip"), hint = $("scrollHint");
  const current = Math.max(0, Math.min(DUR, t));

  /* mata rantai oval; mata terakhir selalu tepat menyambung pada bail
     medali, sama di kiri (bailX-6) dan kanan (bailX+6) */
  const chain = (name: string, x0: number, y0: number, bx: number, by: number, sag: number) => {
    const g = root.querySelector(`[data-sakinah="${name}"]`);
    if (!g) return;
    const mx = (x0 + bx) / 2, my = (y0 + by) / 2 + sag;
    Array.from(g.children).forEach((node, i) => {
      const e = node as SVGElement;
      const u = i / (CHAIN_LINKS - 1);
      const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * mx + u * u * bx;
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * my + u * u * by;
      const dx = 2 * (1 - u) * (mx - x0) + 2 * u * (bx - mx);
      const dy = 2 * (1 - u) * (my - y0) + 2 * u * (by - my);
      const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      const big = i % 2 === 0;
      e.setAttribute("cx", x.toFixed(1));
      e.setAttribute("cy", y.toFixed(1));
      e.setAttribute("rx", big ? "8.4" : "6.2");
      e.setAttribute("ry", big ? "4.2" : "5.4");
      e.setAttribute("transform", `rotate(${ang.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`);
    });
  };

  /* kartu tamu dan tulisan sampul hilang lebih dulu */
  const coverOut = easeO(seg(current, 0.5, 2.2));
  [eyebrow, coverNames].forEach((el) => {
    el.style.opacity = String(1 - coverOut);
    el.style.transform = `translateY(${(-24 * coverOut).toFixed(1)}px)`;
    el.style.visibility = coverOut >= 1 ? "hidden" : "visible";
  });
  band.style.opacity = String(1 - seg(current, 0.5, 2.0));
  band.style.transform = `translateX(-50%) translateY(${(46 * easeIO(seg(current, 0.5, 2.4))).toFixed(1)}cqw) rotate(${(-2.5 * seg(current, 0.5, 2.4)).toFixed(2)}deg)`;
  band.style.pointerEvents = current > 0.05 ? "none" : "auto";
  band.style.visibility = coverOut >= 1 ? "hidden" : "visible";

  /* rantai tertarik, lalu medali terangkat membuka kunci;
     roset keluarga di dinding (di wallWrap) tetap diam */
  const tension = easeIO(seg(current, 1.2, 3.0));
  const dip = 6 * Math.sin(seg(current, 1.2, 2.6) * Math.PI) * (1 - seg(current, 2.6, 3.4));
  const lift = easeWeight(seg(current, 2.8, 4.6));
  const liftY = -118 * lift + dip;
  const swayAmp = (1 - tension) * sway;
  const bailX = 195 + swayAmp * 2.2, bailY = 212 + liftY;
  medalMove.setAttribute(
    "transform",
    `translate(${(swayAmp * 2.2).toFixed(2)} ${liftY.toFixed(1)}) rotate(${swayAmp.toFixed(2)} 195 212)`,
  );
  const sag = 56 * (1 - tension) + 5;
  chain("chainL", 64, 196, bailX - 6, bailY + 2, sag);
  chain("chainR", 326, 196, bailX + 6, bailY + 2, sag);
  const medalFade = 1 - seg(current, 5.8, 7.4);
  medallion.style.opacity = String(medalFade);
  medallion.style.visibility = medalFade <= 0 ? "hidden" : "visible";
  lockGlow.style.opacity = String(Math.sin(seg(current, 3.4, 5.2) * Math.PI) * 0.9);

  /* pintu terbuka, cahaya dari dalam ruang keluar */
  const open = easeIO(seg(current, 4.6, 7.6));
  leafL.style.transform = `rotateY(${(102 * open).toFixed(2)}deg)`;
  leafR.style.transform = `rotateY(${(-102 * open).toFixed(2)}deg)`;
  lockLayer.style.opacity = String(1 - seg(current, 4.6, 5.2));
  spill.style.opacity = String(
    Math.max(0.55 * (1 - seg(current, 7.6, 8.8)), Math.sin(seg(current, 4.6, 8.2) * Math.PI) * 0.9),
  );
  spill.style.width = (3.5 + 40 * open).toFixed(1) + "cqw";

  /* pandangan bergerak masuk mengikuti karpet; tiga lapisan bergerak
     dengan kecepatan berbeda: latar depan paling cepat, bagian tengah
     menyusul, latar belakang ruang akad paling lambat */
  const cam = easeIO(seg(current, 7.4, 11.6));
  wallWrap.style.transform = `scale(${(1 + 0.45 * cam).toFixed(3)})`;
  wallWrap.style.opacity = String(1 - seg(current, 10.0, 11.8));
  wallWrap.style.visibility = cam >= 1 ? "hidden" : "visible";
  chamber.style.transform = `scale(${(1 + 0.14 * cam).toFixed(3)}) translateY(${(1.4 * cam).toFixed(2)}%)`;
  fg.style.transform = `translateX(${((1 - cam) * sway * 0.35).toFixed(2)}cqw) scale(${(1 + 0.95 * cam).toFixed(3)})`;
  fg.style.opacity = String(1 - seg(current, 8.6, 11.4));
  fg.style.filter = `blur(${(5 * cam).toFixed(1)}px) drop-shadow(0 0 14px rgba(3,14,9,.5))`;
  fg.style.visibility = cam >= 1 ? "hidden" : "visible";
  arch.style.opacity = String(seg(current, 12.6, 14.6) * 0.9);

  /* kupu-kupu kecil terbang melintasi karpet */
  const fly = seg(current, 10.8, 14.4);
  const fx = -32 + 150 * easeIO(fly);
  const fy = -Math.sin(fly * Math.PI) * 16 + fly * -6;
  butterfly.style.opacity = String(fly <= 0 || fly >= 1 ? 0 : Math.min(1, fly * 8, (1 - fly) * 8));
  butterfly.style.transform = `translate(${fx.toFixed(1)}cqw,${fy.toFixed(1)}cqw) rotate(${(Math.sin(fly * Math.PI * 2) * 7).toFixed(1)}deg)`;

  /* panel oval mendarat terakhir, lalu berhenti */
  const pan = easeWeight(seg(current, 13.9, 16.3));
  oval.style.opacity = String(seg(current, 13.9, 15.4));
  oval.style.transform = `scale(${(0.8 + 0.2 * pan).toFixed(3)}) translateY(${((1 - pan) * 6).toFixed(2)}cqw)`;

  hint.style.opacity = String(seg(current, 16.2, DUR));
  const showSkip = playing && current > 0.2 && current < DUR - 0.3;
  skip.style.display = showSkip ? "block" : "none";
  skip.style.pointerEvents = showSkip ? "auto" : "none";
  skip.tabIndex = showSkip ? 0 : -1;
}

export function SakinahStage(props: SakinahStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = useRef<HTMLElement>(null);
  const { phase, headingRef } = props;
  const mono = props.monogram.replace(/\s*&\s*/, "·");
  /* nama panjang mengecil agar tetap satu baris di papan nama/panel */
  const coverNameSize = Math.min(12.4, 130 / Math.max(10, props.brideName.length + props.groomName.length + 3));
  const panelNameSize = Math.min(11.5, 104 / Math.max(7, Math.max(props.brideName.length, props.groomName.length)));

  useEffect(() => {
    if (rootRef.current) buildChains(rootRef.current, uid);
  }, [uid]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (phase === "settled") { applySakinah(root, DUR, false, 0); return; }
    if (phase === "playing") {
      if (reduced) { applySakinah(root, DUR, false, 0); return; }
      let raf = 0;
      const startAt = performance.now();
      const tick = (now: number) => {
        const t = (now - startAt) / 1000;
        applySakinah(root, t, true, 0);
        if (t < DUR) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }
    /* cover terkunci: diam, hanya ayunan halus medali; preview statik
       (bukan demo) dan reduced-motion benar-benar diam */
    const staticPreview = root.closest('[data-preview="true"]:not([data-demo="true"])');
    if (reduced || staticPreview) { applySakinah(root, 0, false, 0); return; }
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      applySakinah(root, 0, false, Math.sin((now - t0) / 1500) * 0.55);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  return (
    <section
      ref={rootRef}
      className={styles.stage}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
<svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs>
<radialGradient id={`${uid}-enamel`} cx="42%" cy="36%" r="78%"><stop offset="0%" stopColor="#2a5c46"/><stop offset="55%" stopColor="#173f30"/><stop offset="100%" stopColor="#0c2a20"/></radialGradient>
<linearGradient id={`${uid}-goldOld`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#e6c87e"/><stop offset="45%" stopColor="#b98f4a"/><stop offset="78%" stopColor="#8a6a34"/><stop offset="100%" stopColor="#d9b96e"/></linearGradient>
<linearGradient id={`${uid}-brass`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f0d896"/><stop offset="50%" stopColor="#c9a45c"/><stop offset="100%" stopColor="#9a7434"/></linearGradient>
<radialGradient id={`${uid}-glassGlow`} cx="50%" cy="46%" r="65%"><stop offset="0%" stopColor="#fff3cf"/><stop offset="55%" stopColor="#f2cf8a"/><stop offset="100%" stopColor="#c98f45"/></radialGradient>
<pattern id={`${uid}-girih`} width="54" height="54" patternUnits="userSpaceOnUse"><g fill="none" stroke="#e6c87e" strokeWidth="1"><rect x="14" y="14" width="26" height="26"/><rect x="14" y="14" width="26" height="26" transform="rotate(45 27 27)"/><circle cx="27" cy="27" r="4.5"/></g></pattern>
<pattern id={`${uid}-hatchG`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="none"/><path d="M0,0 L0,7" stroke="rgba(230,200,126,.10)" strokeWidth="1.4"/></pattern>
<pattern id={`${uid}-hatchP`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 L0,7" stroke="rgba(138,106,52,.12)" strokeWidth="1.4"/></pattern>
</defs></svg>


<div className={`${styles.layer} ${styles.chamber}`} data-sakinah="chamber"><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><radialGradient id={`${uid}-chamberGrad`} cx="50%" cy="28%" r="88%"><stop offset="0%" stopColor="#f7e8c2"/><stop offset="45%" stopColor="#ecd9ae"/><stop offset="78%" stopColor="#c8a15e"/><stop offset="100%" stopColor="#8a6a34"/></radialGradient></defs>
 <rect width="390" height="844" fill={`url(#${uid}-chamberGrad)`}/>
 <rect width="390" height="844" fill={`url(#${uid}-hatchP)`} opacity="0.5"/>
 <rect width="390" height="844" fill={`url(#${uid}-girih)`} opacity="0.08"/>
 <path d="M390,0 L185,844 L390,844 Z" fill="rgba(255,246,214,.18)"/>
 <g stroke="#8a6a34" strokeWidth="2.2" fill="rgba(255,243,207,.55)">
  <path d="M22,440 L22,210 C22,164 40,140 58,128 C76,140 94,164 94,210 L94,440 Z"/>
  <path d="M296,440 L296,210 C296,164 314,140 332,128 C350,140 368,164 368,210 L368,440 Z"/></g>
 <g stroke="rgba(138,106,52,.65)" strokeWidth="1.4"><path d="M58,132 L58,440 M22,250 L94,250 M22,340 L94,340 M332,132 L332,440 M296,250 L368,250 M296,340 L368,340"/></g>
 <g data-sakinah="mihrab" >
  <rect x="118" y="58" width="154" height="330" fill="rgba(247,232,194,.35)" stroke="#8a6a34" strokeWidth="2.4"/>
  <rect x="126" y="66" width="138" height="314" fill="none" stroke="#a97f3e"/>
  <g fill="none" stroke="#8a6a34" strokeWidth="1.3" opacity="1"><rect x="132.2" y="78.2" width="15.6" height="15.6"/><rect x="132.2" y="78.2" width="15.6" height="15.6" transform="rotate(45 140 86)"/></g><g fill="none" stroke="#8a6a34" strokeWidth="1.3" opacity="1"><rect x="242.2" y="78.2" width="15.6" height="15.6"/><rect x="242.2" y="78.2" width="15.6" height="15.6" transform="rotate(45 250 86)"/></g>
  <path d="M140,388 L140,190 C140,128 168,96 195,74 C222,96 250,128 250,190 L250,388" fill="#e9d6ae" stroke="#8a6a34" strokeWidth="2.6"/>
  <path d="M148,388 L148,194 C148,138 172,108 195,88 C218,108 242,138 242,194 L242,388" fill="#f2dfae" stroke="#a97f3e" strokeWidth="1.2"/>
  <path d="M160,117 L160,109 Q165.0,100 170,109 L170,117 Z" fill="#c8a15e" stroke="#6e5226" strokeWidth="0.8"/><path d="M162,117 L162,111 Q165.0,105 168,111 L168,117 Z" fill="#7a5a28" opacity="0.5"/><path d="M170,117 L170,109 Q175.0,100 180,109 L180,117 Z" fill="#c8a15e" stroke="#6e5226" strokeWidth="0.8"/><path d="M172,117 L172,111 Q175.0,105 178,111 L178,117 Z" fill="#7a5a28" opacity="0.5"/><path d="M180,117 L180,109 Q185.0,100 190,109 L190,117 Z" fill="#c8a15e" stroke="#6e5226" strokeWidth="0.8"/><path d="M182,117 L182,111 Q185.0,105 188,111 L188,117 Z" fill="#7a5a28" opacity="0.5"/><path d="M190,117 L190,109 Q195.0,100 200,109 L200,117 Z" fill="#c8a15e" stroke="#6e5226" strokeWidth="0.8"/><path d="M192,117 L192,111 Q195.0,105 198,111 L198,117 Z" fill="#7a5a28" opacity="0.5"/><path d="M200,117 L200,109 Q205.0,100 210,109 L210,117 Z" fill="#c8a15e" stroke="#6e5226" strokeWidth="0.8"/><path d="M202,117 L202,111 Q205.0,105 208,111 L208,117 Z" fill="#7a5a28" opacity="0.5"/><path d="M210,117 L210,109 Q215.0,100 220,109 L220,117 Z" fill="#c8a15e" stroke="#6e5226" strokeWidth="0.8"/><path d="M212,117 L212,111 Q215.0,105 218,111 L218,117 Z" fill="#7a5a28" opacity="0.5"/><path d="M220,117 L220,109 Q225.0,100 230,109 L230,117 Z" fill="#c8a15e" stroke="#6e5226" strokeWidth="0.8"/><path d="M222,117 L222,111 Q225.0,105 228,111 L228,117 Z" fill="#7a5a28" opacity="0.5"/><path d="M160,130 L160,122 Q165.85,113 171.7,122 L171.7,130 Z" fill="#b98f56" stroke="#6e5226" strokeWidth="0.8"/><path d="M162,130 L162,124 Q165.85,118 169.7,124 L169.7,130 Z" fill="#7a5a28" opacity="0.5"/><path d="M171.7,130 L171.7,122 Q177.54999999999998,113 183.39999999999998,122 L183.39999999999998,130 Z" fill="#b98f56" stroke="#6e5226" strokeWidth="0.8"/><path d="M173.7,130 L173.7,124 Q177.54999999999998,118 181.39999999999998,124 L181.39999999999998,130 Z" fill="#7a5a28" opacity="0.5"/><path d="M183.39999999999998,130 L183.39999999999998,122 Q189.24999999999997,113 195.09999999999997,122 L195.09999999999997,130 Z" fill="#b98f56" stroke="#6e5226" strokeWidth="0.8"/><path d="M185.39999999999998,130 L185.39999999999998,124 Q189.24999999999997,118 193.09999999999997,124 L193.09999999999997,130 Z" fill="#7a5a28" opacity="0.5"/><path d="M195.09999999999997,130 L195.09999999999997,122 Q200.94999999999996,113 206.79999999999995,122 L206.79999999999995,130 Z" fill="#b98f56" stroke="#6e5226" strokeWidth="0.8"/><path d="M197.09999999999997,130 L197.09999999999997,124 Q200.94999999999996,118 204.79999999999995,124 L204.79999999999995,130 Z" fill="#7a5a28" opacity="0.5"/><path d="M206.79999999999995,130 L206.79999999999995,122 Q212.64999999999995,113 218.49999999999994,122 L218.49999999999994,130 Z" fill="#b98f56" stroke="#6e5226" strokeWidth="0.8"/><path d="M208.79999999999995,130 L208.79999999999995,124 Q212.64999999999995,118 216.49999999999994,124 L216.49999999999994,130 Z" fill="#7a5a28" opacity="0.5"/><path d="M218.49999999999994,130 L218.49999999999994,122 Q224.34999999999994,113 230.19999999999993,122 L230.19999999999993,130 Z" fill="#b98f56" stroke="#6e5226" strokeWidth="0.8"/><path d="M220.49999999999994,130 L220.49999999999994,124 Q224.34999999999994,118 228.19999999999993,124 L228.19999999999993,130 Z" fill="#7a5a28" opacity="0.5"/><path d="M160,143 L160,135 Q167.0,126 174,135 L174,143 Z" fill="#a97f3e" stroke="#6e5226" strokeWidth="0.8"/><path d="M162,143 L162,137 Q167.0,131 172,137 L172,143 Z" fill="#7a5a28" opacity="0.5"/><path d="M174,143 L174,135 Q181.0,126 188,135 L188,143 Z" fill="#a97f3e" stroke="#6e5226" strokeWidth="0.8"/><path d="M176,143 L176,137 Q181.0,131 186,137 L186,143 Z" fill="#7a5a28" opacity="0.5"/><path d="M188,143 L188,135 Q195.0,126 202,135 L202,143 Z" fill="#a97f3e" stroke="#6e5226" strokeWidth="0.8"/><path d="M190,143 L190,137 Q195.0,131 200,137 L200,143 Z" fill="#7a5a28" opacity="0.5"/><path d="M202,143 L202,135 Q209.0,126 216,135 L216,143 Z" fill="#a97f3e" stroke="#6e5226" strokeWidth="0.8"/><path d="M204,143 L204,137 Q209.0,131 214,137 L214,143 Z" fill="#7a5a28" opacity="0.5"/><path d="M216,143 L216,135 Q223.0,126 230,135 L230,143 Z" fill="#a97f3e" stroke="#6e5226" strokeWidth="0.8"/><path d="M218,143 L218,137 Q223.0,131 228,137 L228,143 Z" fill="#7a5a28" opacity="0.5"/><path d="M160,156 L160,148 Q168.75,139 177.5,148 L177.5,156 Z" fill="#8a6a34" stroke="#6e5226" strokeWidth="0.8"/><path d="M162,156 L162,150 Q168.75,144 175.5,150 L175.5,156 Z" fill="#7a5a28" opacity="0.5"/><path d="M177.5,156 L177.5,148 Q186.25,139 195.0,148 L195.0,156 Z" fill="#8a6a34" stroke="#6e5226" strokeWidth="0.8"/><path d="M179.5,156 L179.5,150 Q186.25,144 193.0,150 L193.0,156 Z" fill="#7a5a28" opacity="0.5"/><path d="M195.0,156 L195.0,148 Q203.75,139 212.5,148 L212.5,156 Z" fill="#8a6a34" stroke="#6e5226" strokeWidth="0.8"/><path d="M197.0,156 L197.0,150 Q203.75,144 210.5,150 L210.5,156 Z" fill="#7a5a28" opacity="0.5"/><path d="M212.5,156 L212.5,148 Q221.25,139 230.0,148 L230.0,156 Z" fill="#8a6a34" stroke="#6e5226" strokeWidth="0.8"/><path d="M214.5,156 L214.5,150 Q221.25,144 228.0,150 L228.0,156 Z" fill="#7a5a28" opacity="0.5"/><rect x="152" y="168" width="86" height="17" fill="#173f30" stroke="#c9a45c"/><path d="M159,182 L159,171 M159,182 q5,2 9,0" stroke="#e6c87e" strokeWidth="1.5" fill="none" strokeLinecap="round"/><path d="M171,182 L171,175 M171,182 q5,2 9,0" stroke="#e6c87e" strokeWidth="1.5" fill="none" strokeLinecap="round"/><circle cx="175" cy="172" r="1.3" fill="#e6c87e"/><path d="M183,182 L183,169 M183,182 q5,2 9,0" stroke="#e6c87e" strokeWidth="1.5" fill="none" strokeLinecap="round"/><path d="M195,182 L195,174 M195,182 q5,2 9,0" stroke="#e6c87e" strokeWidth="1.5" fill="none" strokeLinecap="round"/><circle cx="199" cy="172" r="1.3" fill="#e6c87e"/><path d="M207,182 L207,172 M207,182 q5,2 9,0" stroke="#e6c87e" strokeWidth="1.5" fill="none" strokeLinecap="round"/><path d="M219,182 L219,171 M219,182 q5,2 9,0" stroke="#e6c87e" strokeWidth="1.5" fill="none" strokeLinecap="round"/><circle cx="223" cy="172" r="1.3" fill="#e6c87e"/><path d="M231,182 L231,171 M231,182 q5,2 9,0" stroke="#e6c87e" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
  <rect x="140" y="196" width="9" height="192" fill="#c8a15e"/><rect x="241" y="196" width="9" height="192" fill="#c8a15e"/>
  <rect x="136" y="188" width="17" height="10" fill="#a97f3e"/><rect x="237" y="188" width="17" height="10" fill="#a97f3e"/>
  <rect x="136" y="378" width="17" height="10" fill="#a97f3e"/><rect x="237" y="378" width="17" height="10" fill="#a97f3e"/>
  <g opacity="0.16"><g fill="none" stroke="#8a6a34" strokeWidth="1.2" opacity="1"><rect x="163.9" y="258.9" width="62.2" height="62.2"/><rect x="163.9" y="258.9" width="62.2" height="62.2" transform="rotate(45 195 290)"/></g><g fill="none" stroke="#8a6a34" strokeWidth="1" opacity="1"><rect x="173.8" y="268.8" width="42.4" height="42.4"/><rect x="173.8" y="268.8" width="42.4" height="42.4" transform="rotate(45 195 290)"/></g></g>
 </g>
 <path d="M0,560 L390,560 L390,844 L0,844 Z" fill="rgba(90,61,30,.18)"/>
 <g stroke="rgba(90,61,30,.35)" strokeWidth="1.2"><path d="M0,620 L390,620 M0,700 L390,700 M0,790 L390,790 M65,560 L10,844 M130,560 L105,844 M260,560 L285,844 M325,560 L380,844"/></g>
 <path d="M168,552 L222,552 L338,844 L52,844 Z" fill="#173f30"/>
 <path d="M168,552 L222,552 L338,844 L52,844 Z" fill={`url(#${uid}-hatchG)`} opacity="0.6"/>
 <path d="M168,552 L222,552 L338,844 L52,844 Z" fill="none" stroke="#c9a45c" strokeWidth="2.6"/>
 <path d="M180,552 L210,552 L302,844 L88,844 Z" fill="none" stroke="rgba(230,200,126,.6)" strokeWidth="1.6"/>
 <g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.4" opacity="1"><rect x="185.8" y="590.8" width="18.4" height="18.4"/><rect x="185.8" y="590.8" width="18.4" height="18.4" transform="rotate(45 195 600)"/></g><g fill="none" stroke="rgba(230,200,126,.8)" strokeWidth="1.5" opacity="1"><rect x="180.9" y="657.9" width="28.3" height="28.3"/><rect x="180.9" y="657.9" width="28.3" height="28.3" transform="rotate(45 195 672)"/></g><g fill="none" stroke="rgba(230,200,126,.85)" strokeWidth="1.6" opacity="1"><rect x="173.8" y="748.8" width="42.4" height="42.4"/><rect x="173.8" y="748.8" width="42.4" height="42.4" transform="rotate(45 195 770)"/></g>
 <g>
 <ellipse cx="195" cy="548" rx="118" ry="14" fill="rgba(74,48,18,.32)"/>
 <g stroke="#8a6a34" strokeWidth="3" fill="#173f30">
  <path d="M96,520 L96,430 C96,404 108,390 122,382 C136,390 148,404 148,430 L148,520"/>
  <path d="M242,520 L242,430 C242,404 254,390 268,382 C282,390 294,404 294,430 L294,520"/></g>
 <g fill="none" stroke="rgba(230,200,126,.55)" strokeWidth="1.4">
  <path d="M105,512 L105,432 C105,412 113,400 122,394 C131,400 139,412 139,432 L139,512"/>
  <path d="M251,512 L251,432 C251,412 259,400 268,394 C277,400 285,412 285,512"/></g>
 <g fill="none" stroke="rgba(230,200,126,.8)" strokeWidth="1.3" opacity="1"><rect x="112.8" y="438.8" width="18.4" height="18.4"/><rect x="112.8" y="438.8" width="18.4" height="18.4" transform="rotate(45 122 448)"/></g><g fill="none" stroke="rgba(230,200,126,.8)" strokeWidth="1.3" opacity="1"><rect x="258.8" y="438.8" width="18.4" height="18.4"/><rect x="258.8" y="438.8" width="18.4" height="18.4" transform="rotate(45 268 448)"/></g>
 <rect x="92" y="492" width="60" height="13" rx="5" fill="#f0deb2" stroke="#a97f3e"/>
 <rect x="238" y="492" width="60" height="13" rx="5" fill="#f0deb2" stroke="#a97f3e"/>
 <path d="M100,505 L97,542 M144,505 L147,542 M246,505 L243,542 M290,505 L293,542" stroke="#5a3d1e" strokeWidth="6" strokeLinecap="round"/>
 <path d="M118,470 L272,470 L288,528 L102,528 Z" fill="#f7efdb" stroke="#a97f3e" strokeWidth="2"/>
 <path d="M118,470 L272,470 L278,490 L112,490 Z" fill="#efe0bc"/>
 <path d="M102,528 L288,528 L288,528" stroke="#c9a45c"/>
 <path d="M112,490 L278,490" stroke="#c9a45c" strokeWidth="2"/>
 <g fill="none" stroke="#a97f3e" strokeWidth="1.3" opacity="1"><rect x="185.8" y="498.8" width="18.4" height="18.4"/><rect x="185.8" y="498.8" width="18.4" height="18.4" transform="rotate(45 195 508)"/></g>
 <path d="M120,528 L117,552 M270,528 L273,552" stroke="#5a3d1e" strokeWidth="7" strokeLinecap="round"/>
 <path d="M168,470 L196,436 M222,470 L194,436" stroke="#6b4a2a" strokeWidth="6" strokeLinecap="round"/>
 <path d="M195,424 C181,415 164,412 150,417 L150,452 C164,447 181,450 195,459 C209,450 226,447 240,452 L240,417 C226,412 209,415 195,424 Z" fill="#fdf8ec" stroke="#a97f3e" strokeWidth="2"/>
 <path d="M150,417 C164,412 181,415 195,424 C209,415 226,412 240,417 L240,425 C226,420 209,423 195,432 C181,423 164,420 150,425 Z" fill="#173f30"/>
 <path d="M195,424 L195,459" stroke="#c9b183" strokeWidth="1.6"/>
 <g stroke="#c9b183" strokeWidth="1.4" fill="none"><path d="M160,436 C170,433 182,434 189,439 M160,445 C170,442 182,443 189,448 M201,439 C208,434 220,433 230,436 M201,448 C208,443 220,442 230,445"/></g>
 <circle cx="243" cy="466" r="2.6" fill="#173f30"/><circle cx="242" cy="470" r="2.6" fill="#173f30"/><circle cx="238" cy="472" r="2.6" fill="#173f30"/><circle cx="232" cy="473" r="2.6" fill="#173f30"/><circle cx="226" cy="472" r="2.6" fill="#173f30"/><circle cx="222" cy="470" r="2.6" fill="#173f30"/><circle cx="221" cy="466" r="2.6" fill="#173f30"/><circle cx="222" cy="462" r="2.6" fill="#173f30"/><circle cx="226" cy="460" r="2.6" fill="#173f30"/><circle cx="232" cy="459" r="2.6" fill="#173f30"/><circle cx="238" cy="460" r="2.6" fill="#173f30"/><circle cx="242" cy="462" r="2.6" fill="#173f30"/><path d="M243,466 q8,6 6,14" stroke="#173f30" strokeWidth="1.6" fill="none"/><circle cx="249" cy="483" r="3" fill="#c9a45c"/>
 <rect x="172" y="462" width="46" height="10" rx="3" fill="#173f30" stroke="#c9a45c" strokeWidth="1.6"/>
 <path d="M174,462 L174,442 Q195,434 216,442 L216,462" fill="rgba(243,230,200,.35)" stroke="#c9a45c" strokeWidth="2"/>
 <circle cx="186" cy="455" r="8" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="3.2"/>
 <circle cx="204" cy="455" r="8" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="3.2"/>
 <circle cx="186" cy="446" r="2.8" fill="#fff8e6"/><circle cx="204" cy="446" r="2.8" fill="#fff8e6"/>
 <g transform="rotate(-4 140 452)"><rect x="126" y="434" width="28" height="36" fill="#f0deb2" stroke="#8a6a34" strokeWidth="3"/><rect x="131" y="439" width="18" height="26" fill="none" stroke="#c9a45c"/><g fill="none" stroke="#a97f3e" strokeWidth="1.1" opacity="1"><rect x="139.3" y="446.3" width="11.3" height="11.3"/><rect x="139.3" y="446.3" width="11.3" height="11.3" transform="rotate(45 145 452)"/></g></g>
 <ellipse cx="115.4" cy="452.2" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(4 115.4 452.2)"/><ellipse cx="112.8" cy="455.3" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(76 112.8 455.3)"/><ellipse cx="109.1" cy="453.8" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(148 109.1 453.8)"/><ellipse cx="109.4" cy="449.8" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(220 109.4 449.8)"/><ellipse cx="113.3" cy="448.8" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(292 113.3 448.8)"/><circle cx="112" cy="452" r="1.6" fill="#e6c87e"/><circle cx="112" cy="452" r="0.7" fill="#8a6a34"/><ellipse cx="115.3" cy="463.9" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(15 115.3 463.9)"/><ellipse cx="112.2" cy="466.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(87 112.2 466.4)"/><ellipse cx="108.8" cy="464.2" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(159 108.8 464.2)"/><ellipse cx="109.9" cy="460.3" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(231 109.9 460.3)"/><ellipse cx="113.9" cy="460.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(303 113.9 460.1)"/><circle cx="112" cy="463" r="1.6" fill="#e6c87e"/><circle cx="112" cy="463" r="0.7" fill="#8a6a34"/><ellipse cx="125.3" cy="452.8" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(14 125.3 452.8)"/><ellipse cx="122.2" cy="455.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(86 122.2 455.4)"/><ellipse cx="118.8" cy="453.3" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(158 118.8 453.3)"/><ellipse cx="119.8" cy="449.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(230 119.8 449.4)"/><ellipse cx="123.8" cy="449.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(302 123.8 449.1)"/><circle cx="122" cy="452" r="1.6" fill="#e6c87e"/><circle cx="122" cy="452" r="0.7" fill="#8a6a34"/><ellipse cx="125.1" cy="464.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(25 125.1 464.4)"/><ellipse cx="121.6" cy="466.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(97 121.6 466.4)"/><ellipse cx="118.7" cy="463.7" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(169 118.7 463.7)"/><ellipse cx="120.3" cy="460.0" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(241 120.3 460.0)"/><ellipse cx="124.3" cy="460.5" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(313 124.3 460.5)"/><circle cx="122" cy="463" r="1.6" fill="#e6c87e"/><circle cx="122" cy="463" r="0.7" fill="#8a6a34"/><ellipse cx="135.1" cy="453.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(24 135.1 453.4)"/><ellipse cx="131.6" cy="455.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(96 131.6 455.4)"/><ellipse cx="128.7" cy="452.7" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(168 128.7 452.7)"/><ellipse cx="130.3" cy="449.0" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(240 130.3 449.0)"/><ellipse cx="134.3" cy="449.5" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(312 134.3 449.5)"/><circle cx="132" cy="452" r="1.6" fill="#e6c87e"/><circle cx="132" cy="452" r="0.7" fill="#8a6a34"/><ellipse cx="134.8" cy="465.0" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(35 134.8 465.0)"/><ellipse cx="131.0" cy="466.3" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(107 131.0 466.3)"/><ellipse cx="128.6" cy="463.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(179 128.6 463.1)"/><ellipse cx="130.9" cy="459.8" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(251 130.9 459.8)"/><ellipse cx="134.7" cy="460.9" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(323 134.7 460.9)"/><circle cx="132" cy="463" r="1.6" fill="#e6c87e"/><circle cx="132" cy="463" r="0.7" fill="#8a6a34"/><ellipse cx="259.8" cy="454.9" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(58 259.8 454.9)"/><ellipse cx="255.8" cy="454.6" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(130 255.8 454.6)"/><ellipse cx="254.8" cy="450.7" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(202 254.8 450.7)"/><ellipse cx="258.2" cy="448.6" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(274 258.2 448.6)"/><ellipse cx="261.3" cy="451.2" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(346 261.3 451.2)"/><circle cx="258" cy="452" r="1.6" fill="#e6c87e"/><circle cx="258" cy="452" r="0.7" fill="#8a6a34"/><ellipse cx="259.2" cy="466.2" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(69 259.2 466.2)"/><ellipse cx="255.3" cy="465.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(141 255.3 465.1)"/><ellipse cx="255.1" cy="461.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(213 255.1 461.1)"/><ellipse cx="258.9" cy="459.7" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(285 258.9 459.7)"/><ellipse cx="261.4" cy="462.8" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(357 261.4 462.8)"/><circle cx="258" cy="463" r="1.6" fill="#e6c87e"/><circle cx="258" cy="463" r="0.7" fill="#8a6a34"/><ellipse cx="271.4" cy="452.5" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(8 271.4 452.5)"/><ellipse cx="268.6" cy="455.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(80 268.6 455.4)"/><ellipse cx="265.0" cy="453.6" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(152 265.0 453.6)"/><ellipse cx="265.5" cy="449.6" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(224 265.5 449.6)"/><ellipse cx="269.5" cy="448.9" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(296 269.5 448.9)"/><circle cx="268" cy="452" r="1.6" fill="#e6c87e"/><circle cx="268" cy="452" r="0.7" fill="#8a6a34"/><ellipse cx="271.2" cy="464.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(19 271.2 464.1)"/><ellipse cx="267.9" cy="466.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(91 267.9 466.4)"/><ellipse cx="264.7" cy="464.0" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(163 264.7 464.0)"/><ellipse cx="266.0" cy="460.2" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(235 266.0 460.2)"/><ellipse cx="270.1" cy="460.3" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(307 270.1 460.3)"/><circle cx="268" cy="463" r="1.6" fill="#e6c87e"/><circle cx="268" cy="463" r="0.7" fill="#8a6a34"/><ellipse cx="281.0" cy="453.6" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(28 281.0 453.6)"/><ellipse cx="277.4" cy="455.4" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(100 277.4 455.4)"/><ellipse cx="274.6" cy="452.5" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(172 274.6 452.5)"/><ellipse cx="276.5" cy="448.9" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(244 276.5 448.9)"/><ellipse cx="280.5" cy="449.6" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(316 280.5 449.6)"/><circle cx="278" cy="452" r="1.6" fill="#e6c87e"/><circle cx="278" cy="452" r="0.7" fill="#8a6a34"/><ellipse cx="280.7" cy="465.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(39 280.7 465.1)"/><ellipse cx="276.8" cy="466.2" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(111 276.8 466.2)"/><ellipse cx="274.6" cy="462.8" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(183 274.6 462.8)"/><ellipse cx="277.1" cy="459.7" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(255 277.1 459.7)"/><ellipse cx="280.9" cy="461.1" rx="3.6" ry="2.2" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(327 280.9 461.1)"/><circle cx="278" cy="463" r="1.6" fill="#e6c87e"/><circle cx="278" cy="463" r="0.7" fill="#8a6a34"/></g>
 <g transform="translate(104 150) scale(0.62)" opacity="0.97">
 <g fill="none" stroke="#8a6a34" strokeWidth="2.4"><ellipse cx="0" cy="6" rx="3.4" ry="6"/><ellipse cx="0" cy="17" rx="5.4" ry="3.4"/><ellipse cx="0" cy="28" rx="3.4" ry="6"/></g>
 <circle cx="0" cy="39" r="4.4" fill={`url(#${uid}-brass)`}/>
 <path d="M0,43 C-15,51 -22,61 -24,72 L24,72 C22,61 15,51 0,43 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <g fill="none" stroke="#5a3d1e" strokeWidth="1.1" opacity="1"><rect x="-4.9" y="55.1" width="9.9" height="9.9"/><rect x="-4.9" y="55.1" width="9.9" height="9.9" transform="rotate(45 0 60)"/></g>
 <path d="M-22,72 L22,72 L15,138 L-15,138 Z" fill={`url(#${uid}-glassGlow)`} stroke="#8a6a34" strokeWidth="2.4"/>
 <g stroke="#8a6a34" strokeWidth="1.8"><path d="M-11,72 L-8,138 M0,72 L0,138 M11,72 L8,138 M-20,94 L20,94 M-18,116 L18,116"/></g>
 <ellipse cx="0" cy="106" rx="6" ry="11" fill="#fff3cf"/><ellipse cx="0" cy="110" rx="3" ry="6" fill="#c98f45"/>
 <path d="M-15,138 L15,138 L8,150 L-8,150 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <circle cx="0" cy="158" r="4.6" fill={`url(#${uid}-brass)`}/>
 <g stroke="#a97f3e" strokeWidth="1.8" strokeLinecap="round"><path d="M-5,163 L-9,182 M0,163 L0,185 M5,163 L9,182"/></g></g><g transform="translate(286 150) scale(0.62)" opacity="0.97">
 <g fill="none" stroke="#8a6a34" strokeWidth="2.4"><ellipse cx="0" cy="6" rx="3.4" ry="6"/><ellipse cx="0" cy="17" rx="5.4" ry="3.4"/><ellipse cx="0" cy="28" rx="3.4" ry="6"/></g>
 <circle cx="0" cy="39" r="4.4" fill={`url(#${uid}-brass)`}/>
 <path d="M0,43 C-15,51 -22,61 -24,72 L24,72 C22,61 15,51 0,43 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <g fill="none" stroke="#5a3d1e" strokeWidth="1.1" opacity="1"><rect x="-4.9" y="55.1" width="9.9" height="9.9"/><rect x="-4.9" y="55.1" width="9.9" height="9.9" transform="rotate(45 0 60)"/></g>
 <path d="M-22,72 L22,72 L15,138 L-15,138 Z" fill={`url(#${uid}-glassGlow)`} stroke="#8a6a34" strokeWidth="2.4"/>
 <g stroke="#8a6a34" strokeWidth="1.8"><path d="M-11,72 L-8,138 M0,72 L0,138 M11,72 L8,138 M-20,94 L20,94 M-18,116 L18,116"/></g>
 <ellipse cx="0" cy="106" rx="6" ry="11" fill="#fff3cf"/><ellipse cx="0" cy="110" rx="3" ry="6" fill="#c98f45"/>
 <path d="M-15,138 L15,138 L8,150 L-8,150 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <circle cx="0" cy="158" r="4.6" fill={`url(#${uid}-brass)`}/>
 <g stroke="#a97f3e" strokeWidth="1.8" strokeLinecap="round"><path d="M-5,163 L-9,182 M0,163 L0,185 M5,163 L9,182"/></g></g>
</svg></div>

<div className={`${styles.layer} ${styles.wallWrap}`} data-sakinah="wallWrap">
 <div className={styles.layer}><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><radialGradient id={`${uid}-wallGrad`} cx="50%" cy="32%" r="88%"><stop offset="0%" stopColor="#1d4a38"/><stop offset="55%" stopColor="#123528"/><stop offset="100%" stopColor="#081f16"/></radialGradient>
 <clipPath id={`${uid}-wallClip`} ><path clipRule="evenodd" d="M0,0 H390 V844 H0 Z M62,768 L62,300 C62,175 120,95 195,82 C270,95 328,175 328,300 L328,768 Z"/></clipPath></defs>
 <g clipPath={`url(#${uid}-wallClip)`}>
  <rect width="390" height="844" fill={`url(#${uid}-wallGrad)`}/>
  <rect width="390" height="844" fill={`url(#${uid}-hatchG)`} opacity="0.55"/>
  <rect width="390" height="844" fill={`url(#${uid}-girih)`} opacity="0.11"/>
  <g fill="none" stroke="rgba(230,200,126,.28)" strokeWidth="1.4">
   <rect x="12" y="300" width="38" height="300"/><rect x="340" y="300" width="38" height="300"/>
   <rect x="18" y="312" width="26" height="276"/><rect x="346" y="312" width="26" height="276"/></g>
  <g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.2" opacity="1"><rect x="22.5" y="371.5" width="17.0" height="17.0"/><rect x="22.5" y="371.5" width="17.0" height="17.0" transform="rotate(45 31 380)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.2" opacity="1"><rect x="350.5" y="371.5" width="17.0" height="17.0"/><rect x="350.5" y="371.5" width="17.0" height="17.0" transform="rotate(45 359 380)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.2" opacity="1"><rect x="22.5" y="511.5" width="17.0" height="17.0"/><rect x="22.5" y="511.5" width="17.0" height="17.0" transform="rotate(45 31 520)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.2" opacity="1"><rect x="350.5" y="511.5" width="17.0" height="17.0"/><rect x="350.5" y="511.5" width="17.0" height="17.0" transform="rotate(45 359 520)"/></g>
  <rect y="768" width="390" height="76" fill="#0a261c"/>
  <g stroke="rgba(230,200,126,.22)"><path d="M0,796 L390,796 M0,822 L390,822"/></g>
 </g>
 <path d="M62,768 L62,300 C62,175 120,95 195,82 C270,95 328,175 328,300 L328,768" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="2.8"/>
 <path d="M74,768 L74,304 C74,190 128,112 195,102 C262,112 316,190 316,304 L316,768" fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.2"/>
 <g fill="none" stroke="rgba(230,200,126,.65)" strokeWidth="1.2" opacity="1"><rect x="78.9" y="142.9" width="14.1" height="14.1"/><rect x="78.9" y="142.9" width="14.1" height="14.1" transform="rotate(45 86 150)"/></g><g fill="none" stroke="rgba(230,200,126,.65)" strokeWidth="1.2" opacity="1"><rect x="296.9" y="142.9" width="14.1" height="14.1"/><rect x="296.9" y="142.9" width="14.1" height="14.1" transform="rotate(45 304 150)"/></g>
 <g><circle cx="64" cy="196" r="24" fill="#0e2f23" stroke={`url(#${uid}-brass)`} strokeWidth="2.6"/>
<circle cx="64" cy="196" r="19" fill="none" stroke="rgba(230,200,126,.6)" strokeDasharray="2 3.4"/>
<g fill="none" stroke="#e6c87e" strokeWidth="1.8" opacity="1"><rect x="54.8" y="186.8" width="18.4" height="18.4"/><rect x="54.8" y="186.8" width="18.4" height="18.4" transform="rotate(45 64 196)"/></g><circle cx="64" cy="196" r="4.6" fill={`url(#${uid}-brass)`} stroke="#6e5226"/></g><g><circle cx="326" cy="196" r="24" fill="#0e2f23" stroke={`url(#${uid}-brass)`} strokeWidth="2.6"/>
<circle cx="326" cy="196" r="19" fill="none" stroke="rgba(230,200,126,.6)" strokeDasharray="2 3.4"/>
<g fill="none" stroke="#e6c87e" strokeWidth="1.8" opacity="1"><rect x="316.8" y="186.8" width="18.4" height="18.4"/><rect x="316.8" y="186.8" width="18.4" height="18.4" transform="rotate(45 326 196)"/></g><circle cx="326" cy="196" r="4.6" fill={`url(#${uid}-brass)`} stroke="#6e5226"/></g>
 <rect x="52" y="768" width="286" height="12" fill="#173f30" stroke="rgba(230,200,126,.5)"/>
</svg></div>
 <div className={styles.doors}>
  <div className={`${styles.leaf} ${styles.left}`} data-sakinah="leafL" ><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id={`${uid}-doorL`} x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stopColor="#1c4a38"/><stop offset=".5" stopColor="#123528"/><stop offset="1" stopColor="#0a261c"/></linearGradient>
 <clipPath id={`${uid}-clipL`} ><path d="M70,768 L70,300 C70,185 124,108 195,96 L195,768 Z"/></clipPath></defs>
 <g clipPath={`url(#${uid}-clipL)`}>
  <rect x="70" y="96" width="125" height="672" fill={`url(#${uid}-doorL)`}/>
  <rect x="70" y="96" width="125" height="672" fill={`url(#${uid}-hatchG)`} opacity="0.5"/>
  <g stroke="rgba(0,0,0,.35)" strokeWidth="1.4"><path d="M88,96 L88,760"/><path d="M106,96 L106,760"/><path d="M124,96 L124,760"/><path d="M142,96 L142,760"/><path d="M160,96 L160,760"/><path d="M178,96 L178,760"/></g>
  <rect x="86" y="118" width="93" height="128" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="92" y="124" width="81" height="116" fill="none" stroke="rgba(230,200,126,.28)"/><rect x="86" y="262" width="93" height="238" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="92" y="268" width="81" height="226" fill="none" stroke="rgba(230,200,126,.28)"/><rect x="86" y="516" width="93" height="128" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="92" y="522" width="81" height="116" fill="none" stroke="rgba(230,200,126,.28)"/><rect x="86" y="660" width="93" height="72" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="92" y="666" width="81" height="60" fill="none" stroke="rgba(230,200,126,.28)"/>
  <g fill="none" stroke="rgba(230,200,126,.9)" strokeWidth="2" opacity="1"><rect x="108.0" y="158.0" width="48.1" height="48.1"/><rect x="108.0" y="158.0" width="48.1" height="48.1" transform="rotate(45 132 182)"/></g><g fill="none" stroke="rgba(230,200,126,.7)" strokeWidth="1.4" opacity="1"><rect x="117.9" y="167.9" width="28.3" height="28.3"/><rect x="117.9" y="167.9" width="28.3" height="28.3" transform="rotate(45 132 182)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="100.0" y="280.0" width="24.0" height="24.0"/><rect x="100.0" y="280.0" width="24.0" height="24.0" transform="rotate(45 112 292)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="100.0" y="332.0" width="24.0" height="24.0"/><rect x="100.0" y="332.0" width="24.0" height="24.0" transform="rotate(45 112 344)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="100.0" y="384.0" width="24.0" height="24.0"/><rect x="100.0" y="384.0" width="24.0" height="24.0" transform="rotate(45 112 396)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="100.0" y="436.0" width="24.0" height="24.0"/><rect x="100.0" y="436.0" width="24.0" height="24.0" transform="rotate(45 112 448)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="142.0" y="280.0" width="24.0" height="24.0"/><rect x="142.0" y="280.0" width="24.0" height="24.0" transform="rotate(45 154 292)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="142.0" y="332.0" width="24.0" height="24.0"/><rect x="142.0" y="332.0" width="24.0" height="24.0" transform="rotate(45 154 344)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="142.0" y="384.0" width="24.0" height="24.0"/><rect x="142.0" y="384.0" width="24.0" height="24.0" transform="rotate(45 154 396)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="142.0" y="436.0" width="24.0" height="24.0"/><rect x="142.0" y="436.0" width="24.0" height="24.0" transform="rotate(45 154 448)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.9)" strokeWidth="2" opacity="1"><rect x="108.0" y="556.0" width="48.1" height="48.1"/><rect x="108.0" y="556.0" width="48.1" height="48.1" transform="rotate(45 132 580)"/></g><g fill="none" stroke="rgba(230,200,126,.7)" strokeWidth="1.4" opacity="1"><rect x="117.9" y="565.9" width="28.3" height="28.3"/><rect x="117.9" y="565.9" width="28.3" height="28.3" transform="rotate(45 132 580)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="93.6" y="131.6" width="12.7" height="12.7"/><rect x="93.6" y="131.6" width="12.7" height="12.7" transform="rotate(45 100 138)"/></g><g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="158.6" y="131.6" width="12.7" height="12.7"/><rect x="158.6" y="131.6" width="12.7" height="12.7" transform="rotate(45 165 138)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="93.6" y="619.6" width="12.7" height="12.7"/><rect x="93.6" y="619.6" width="12.7" height="12.7" transform="rotate(45 100 626)"/></g><g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="158.6" y="619.6" width="12.7" height="12.7"/><rect x="158.6" y="619.6" width="12.7" height="12.7" transform="rotate(45 165 626)"/></g>
  <circle cx="82" cy="116" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="115" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="152" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="151" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="188" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="187" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="224" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="223" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="260" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="259" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="296" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="295" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="332" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="331" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="368" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="367" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="404" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="403" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="440" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="439" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="476" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="475" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="512" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="511" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="548" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="547" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="584" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="583" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="620" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="619" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="656" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="655" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="692" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="691" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="82" cy="728" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="81" cy="727" r="1.2" fill="#fff3cf" opacity=".8"/><g><rect x="74" y="150" width="26" height="12" rx="3" fill={`url(#${uid}-brass)`} stroke="#6e5226"/><circle cx="80" cy="156" r="2.4" fill="#5a3d1e"/><circle cx="94" cy="156" r="2.4" fill="#5a3d1e"/></g><g><rect x="74" y="430" width="26" height="12" rx="3" fill={`url(#${uid}-brass)`} stroke="#6e5226"/><circle cx="80" cy="436" r="2.4" fill="#5a3d1e"/><circle cx="94" cy="436" r="2.4" fill="#5a3d1e"/></g><g><rect x="74" y="690" width="26" height="12" rx="3" fill={`url(#${uid}-brass)`} stroke="#6e5226"/><circle cx="80" cy="696" r="2.4" fill="#5a3d1e"/><circle cx="94" cy="696" r="2.4" fill="#5a3d1e"/></g>
  <g><g fill="none" stroke="#c9a45c" strokeWidth="2" opacity="1"><rect x="164.0" y="380.0" width="24.0" height="24.0"/><rect x="164.0" y="380.0" width="24.0" height="24.0" transform="rotate(45 176 392)"/></g>
   <circle cx="176" cy="392" r="10" fill={`url(#${uid}-brass)`} stroke="#6e5226" strokeWidth="1.6"/>
   <circle cx="176" cy="392" r="4" fill="#5a3d1e"/>
   <circle cx="176" cy="420" r="17" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="5"/></g>
 </g>
 <path d="M70,768 L70,300 C70,185 124,108 195,96" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="2.4"/>
 <path d="M195,96 L195,768" stroke="rgba(230,200,126,.35)" strokeWidth="1.4"/>
</svg></div>
  <div className={`${styles.leaf} ${styles.right}`} data-sakinah="leafR" ><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id={`${uid}-doorR`} x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stopColor="#1c4a38"/><stop offset=".5" stopColor="#123528"/><stop offset="1" stopColor="#0a261c"/></linearGradient>
 <clipPath id={`${uid}-clipR`} ><path d="M320,768 L320,300 C320,185 266,108 195,96 L195,768 Z"/></clipPath></defs>
 <g clipPath={`url(#${uid}-clipR)`}>
  <rect x="195" y="96" width="125" height="672" fill={`url(#${uid}-doorR)`}/>
  <rect x="195" y="96" width="125" height="672" fill={`url(#${uid}-hatchG)`} opacity="0.5"/>
  <g stroke="rgba(0,0,0,.35)" strokeWidth="1.4"><path d="M213,96 L213,760"/><path d="M231,96 L231,760"/><path d="M249,96 L249,760"/><path d="M267,96 L267,760"/><path d="M285,96 L285,760"/><path d="M303,96 L303,760"/></g>
  <rect x="211" y="118" width="93" height="128" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="217" y="124" width="81" height="116" fill="none" stroke="rgba(230,200,126,.28)"/><rect x="211" y="262" width="93" height="238" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="217" y="268" width="81" height="226" fill="none" stroke="rgba(230,200,126,.28)"/><rect x="211" y="516" width="93" height="128" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="217" y="522" width="81" height="116" fill="none" stroke="rgba(230,200,126,.28)"/><rect x="211" y="660" width="93" height="72" fill="rgba(0,0,0,.18)" stroke="rgba(230,200,126,.55)" strokeWidth="1.6"/><rect x="217" y="666" width="81" height="60" fill="none" stroke="rgba(230,200,126,.28)"/>
  <g fill="none" stroke="rgba(230,200,126,.9)" strokeWidth="2" opacity="1"><rect x="233.0" y="158.0" width="48.1" height="48.1"/><rect x="233.0" y="158.0" width="48.1" height="48.1" transform="rotate(45 257 182)"/></g><g fill="none" stroke="rgba(230,200,126,.7)" strokeWidth="1.4" opacity="1"><rect x="242.9" y="167.9" width="28.3" height="28.3"/><rect x="242.9" y="167.9" width="28.3" height="28.3" transform="rotate(45 257 182)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="225.0" y="280.0" width="24.0" height="24.0"/><rect x="225.0" y="280.0" width="24.0" height="24.0" transform="rotate(45 237 292)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="225.0" y="332.0" width="24.0" height="24.0"/><rect x="225.0" y="332.0" width="24.0" height="24.0" transform="rotate(45 237 344)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="225.0" y="384.0" width="24.0" height="24.0"/><rect x="225.0" y="384.0" width="24.0" height="24.0" transform="rotate(45 237 396)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="225.0" y="436.0" width="24.0" height="24.0"/><rect x="225.0" y="436.0" width="24.0" height="24.0" transform="rotate(45 237 448)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="267.0" y="280.0" width="24.0" height="24.0"/><rect x="267.0" y="280.0" width="24.0" height="24.0" transform="rotate(45 279 292)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="267.0" y="332.0" width="24.0" height="24.0"/><rect x="267.0" y="332.0" width="24.0" height="24.0" transform="rotate(45 279 344)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="267.0" y="384.0" width="24.0" height="24.0"/><rect x="267.0" y="384.0" width="24.0" height="24.0" transform="rotate(45 279 396)"/></g><g fill="none" stroke="rgba(230,200,126,.5)" strokeWidth="1.1" opacity="1"><rect x="267.0" y="436.0" width="24.0" height="24.0"/><rect x="267.0" y="436.0" width="24.0" height="24.0" transform="rotate(45 279 448)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.9)" strokeWidth="2" opacity="1"><rect x="233.0" y="556.0" width="48.1" height="48.1"/><rect x="233.0" y="556.0" width="48.1" height="48.1" transform="rotate(45 257 580)"/></g><g fill="none" stroke="rgba(230,200,126,.7)" strokeWidth="1.4" opacity="1"><rect x="242.9" y="565.9" width="28.3" height="28.3"/><rect x="242.9" y="565.9" width="28.3" height="28.3" transform="rotate(45 257 580)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="218.6" y="131.6" width="12.7" height="12.7"/><rect x="218.6" y="131.6" width="12.7" height="12.7" transform="rotate(45 225 138)"/></g><g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="283.6" y="131.6" width="12.7" height="12.7"/><rect x="283.6" y="131.6" width="12.7" height="12.7" transform="rotate(45 290 138)"/></g>
  <g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="218.6" y="619.6" width="12.7" height="12.7"/><rect x="218.6" y="619.6" width="12.7" height="12.7" transform="rotate(45 225 626)"/></g><g fill="none" stroke="rgba(230,200,126,.75)" strokeWidth="1.2" opacity="1"><rect x="283.6" y="619.6" width="12.7" height="12.7"/><rect x="283.6" y="619.6" width="12.7" height="12.7" transform="rotate(45 290 626)"/></g>
  <circle cx="308" cy="116" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="115" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="152" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="151" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="188" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="187" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="224" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="223" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="260" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="259" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="296" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="295" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="332" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="331" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="368" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="367" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="404" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="403" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="440" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="439" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="476" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="475" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="512" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="511" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="548" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="547" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="584" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="583" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="620" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="619" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="656" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="655" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="692" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="691" r="1.2" fill="#fff3cf" opacity=".8"/><circle cx="308" cy="728" r="3.4" fill={`url(#${uid}-brass)`}/><circle cx="307" cy="727" r="1.2" fill="#fff3cf" opacity=".8"/><g><rect x="290" y="150" width="26" height="12" rx="3" fill={`url(#${uid}-brass)`} stroke="#6e5226"/><circle cx="296" cy="156" r="2.4" fill="#5a3d1e"/><circle cx="310" cy="156" r="2.4" fill="#5a3d1e"/></g><g><rect x="290" y="430" width="26" height="12" rx="3" fill={`url(#${uid}-brass)`} stroke="#6e5226"/><circle cx="296" cy="436" r="2.4" fill="#5a3d1e"/><circle cx="310" cy="436" r="2.4" fill="#5a3d1e"/></g><g><rect x="290" y="690" width="26" height="12" rx="3" fill={`url(#${uid}-brass)`} stroke="#6e5226"/><circle cx="296" cy="696" r="2.4" fill="#5a3d1e"/><circle cx="310" cy="696" r="2.4" fill="#5a3d1e"/></g>
  <g><g fill="none" stroke="#c9a45c" strokeWidth="2" opacity="1"><rect x="202.0" y="380.0" width="24.0" height="24.0"/><rect x="202.0" y="380.0" width="24.0" height="24.0" transform="rotate(45 214 392)"/></g>
   <circle cx="214" cy="392" r="10" fill={`url(#${uid}-brass)`} stroke="#6e5226" strokeWidth="1.6"/>
   <circle cx="214" cy="392" r="4" fill="#5a3d1e"/>
   <circle cx="214" cy="420" r="17" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="5"/></g>
 </g>
 <path d="M320,768 L320,300 C320,185 266,108 195,96" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="2.4"/>
 <path d="M195,96 L195,768" stroke="rgba(230,200,126,.35)" strokeWidth="1.4"/>
</svg></div>
 </div>
 <div className={styles.lockLayer} data-sakinah="lockLayer" ><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect x="181" y="368" width="28" height="74" rx="9" fill={`url(#${uid}-brass)`} stroke="#6e5226" strokeWidth="2"/>
  <rect x="186" y="374" width="18" height="62" rx="6" fill="none" stroke="rgba(90,61,30,.6)"/>
  <g fill="none" stroke="#5a3d1e" strokeWidth="1.2"><rect x="189.3" y="380.3" width="11.3" height="11.3"/><rect x="189.3" y="380.3" width="11.3" height="11.3" transform="rotate(45 195 386)"/></g>
  <circle cx="195" cy="408" r="5.5" fill="#2c1e08"/><path d="M192,410 L198,410 L196.5,422 L193.5,422 Z" fill="#2c1e08"/>
  <circle cx="195" cy="434" r="2.6" fill="#5a3d1e"/>
 </svg></div>
 <div className={styles.lockGlow} data-sakinah="lockGlow"></div>
 <div className={styles.lightSpill} data-sakinah="lightSpill" ></div>
</div>

<div className={styles.medalLayer} data-sakinah="medallion" ><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <g data-sakinah="chainL" ></g><g data-sakinah="chainR" ></g>
 <g data-sakinah="medalMove" >
  <path d="M195,214 L183,238 M195,214 L207,238" stroke="#c9a45c" strokeWidth="4" strokeLinecap="round"/>
  <circle cx="195" cy="212" r="11" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="5"/>
  <g data-sakinah="medalBody" >
   <ellipse cx="195" cy="308" rx="66" ry="86" fill="rgba(0,0,0,.4)"/>
   <circle cx="257.0" cy="300.0" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="255.9" cy="314.7" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="252.8" cy="328.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="247.7" cy="342.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="240.8" cy="353.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="232.4" cy="363.8" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="222.6" cy="371.6" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="212.0" cy="376.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="200.7" cy="379.7" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="189.3" cy="379.7" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="178.0" cy="376.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="167.4" cy="371.6" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="157.6" cy="363.8" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="149.2" cy="353.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="142.3" cy="342.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="137.2" cy="328.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="134.1" cy="314.7" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="133.0" cy="300.0" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="134.1" cy="285.3" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="137.2" cy="271.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="142.3" cy="257.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="149.2" cy="246.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="157.6" cy="236.2" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="167.4" cy="228.4" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="178.0" cy="223.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="189.3" cy="220.3" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="200.7" cy="220.3" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="212.0" cy="223.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="222.6" cy="228.4" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="232.4" cy="236.2" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="240.8" cy="246.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="247.7" cy="257.9" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="252.8" cy="271.1" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/><circle cx="255.9" cy="285.3" r="5.2" fill={`url(#${uid}-brass)`} stroke="#8a6a34" strokeWidth="0.8"/>
   <ellipse cx="195" cy="300" rx="62" ry="80" fill={`url(#${uid}-goldOld)`} stroke="#6e5226" strokeWidth="2"/>
   <ellipse cx="157" cy="248" rx="9" ry="5.4" fill="#5f4a22" opacity="0.28"/><ellipse cx="235" cy="348" rx="11" ry="6.6" fill="#5f4a22" opacity="0.28"/><ellipse cx="151" cy="330" rx="7" ry="4.2" fill="#5f4a22" opacity="0.28"/><ellipse cx="229" cy="242" rx="6" ry="3.6" fill="#5f4a22" opacity="0.28"/><ellipse cx="195" cy="372" rx="8" ry="4.8" fill="#5f4a22" opacity="0.28"/>
   <ellipse cx="195" cy="300" rx="54" ry="71" fill="none" stroke="#8a6a34" strokeWidth="2.4"/>
   <circle cx="245.0" cy="300.0" r="1.9" fill="#e6c87e"/><circle cx="244.4" cy="310.3" r="1.9" fill="#e6c87e"/><circle cx="242.6" cy="320.4" r="1.9" fill="#e6c87e"/><circle cx="239.6" cy="330.0" r="1.9" fill="#e6c87e"/><circle cx="235.5" cy="338.8" r="1.9" fill="#e6c87e"/><circle cx="230.4" cy="346.7" r="1.9" fill="#e6c87e"/><circle cx="224.4" cy="353.4" r="1.9" fill="#e6c87e"/><circle cx="217.7" cy="358.8" r="1.9" fill="#e6c87e"/><circle cx="210.5" cy="362.8" r="1.9" fill="#e6c87e"/><circle cx="202.8" cy="365.2" r="1.9" fill="#e6c87e"/><circle cx="195.0" cy="366.0" r="1.9" fill="#e6c87e"/><circle cx="187.2" cy="365.2" r="1.9" fill="#e6c87e"/><circle cx="179.5" cy="362.8" r="1.9" fill="#e6c87e"/><circle cx="172.3" cy="358.8" r="1.9" fill="#e6c87e"/><circle cx="165.6" cy="353.4" r="1.9" fill="#e6c87e"/><circle cx="159.6" cy="346.7" r="1.9" fill="#e6c87e"/><circle cx="154.5" cy="338.8" r="1.9" fill="#e6c87e"/><circle cx="150.4" cy="330.0" r="1.9" fill="#e6c87e"/><circle cx="147.4" cy="320.4" r="1.9" fill="#e6c87e"/><circle cx="145.6" cy="310.3" r="1.9" fill="#e6c87e"/><circle cx="145.0" cy="300.0" r="1.9" fill="#e6c87e"/><circle cx="145.6" cy="289.7" r="1.9" fill="#e6c87e"/><circle cx="147.4" cy="279.6" r="1.9" fill="#e6c87e"/><circle cx="150.4" cy="270.0" r="1.9" fill="#e6c87e"/><circle cx="154.5" cy="261.2" r="1.9" fill="#e6c87e"/><circle cx="159.6" cy="253.3" r="1.9" fill="#e6c87e"/><circle cx="165.6" cy="246.6" r="1.9" fill="#e6c87e"/><circle cx="172.3" cy="241.2" r="1.9" fill="#e6c87e"/><circle cx="179.5" cy="237.2" r="1.9" fill="#e6c87e"/><circle cx="187.2" cy="234.8" r="1.9" fill="#e6c87e"/><circle cx="195.0" cy="234.0" r="1.9" fill="#e6c87e"/><circle cx="202.8" cy="234.8" r="1.9" fill="#e6c87e"/><circle cx="210.5" cy="237.2" r="1.9" fill="#e6c87e"/><circle cx="217.7" cy="241.2" r="1.9" fill="#e6c87e"/><circle cx="224.4" cy="246.6" r="1.9" fill="#e6c87e"/><circle cx="230.4" cy="253.3" r="1.9" fill="#e6c87e"/><circle cx="235.5" cy="261.2" r="1.9" fill="#e6c87e"/><circle cx="239.6" cy="270.0" r="1.9" fill="#e6c87e"/><circle cx="242.6" cy="279.6" r="1.9" fill="#e6c87e"/><circle cx="244.4" cy="289.7" r="1.9" fill="#e6c87e"/>
   <ellipse cx="195" cy="300" rx="46" ry="61" fill={`url(#${uid}-goldOld)`} stroke="#6e5226" strokeWidth="2"/>
   <ellipse cx="195" cy="300" rx="42" ry="57" fill="none" stroke={`url(#${uid}-enamel)`} strokeWidth="5"/>
   <ellipse cx="195" cy="300" rx="38.5" ry="53.5" fill="none" stroke="#8a6a34" strokeWidth="1.2"/>
   <ellipse cx="178" cy="262" rx="20" ry="34" fill="rgba(255,244,205,.14)" transform="rotate(-18 178 262)"/>
   <path d="M165,254 q-16,-2 -14,-14 q2,-9 9,-7 M225,254 q16,-2 14,-14 q-2,-9 -9,-7 M165,346 q-16,2 -14,14 q2,9 9,7 M225,346 q16,2 14,14 q-2,9 -9,7" fill="none" stroke="rgba(90,61,30,.75)" strokeWidth="1.8" strokeLinecap="round"/>
   <g fill="none" stroke="#6e5226" strokeWidth="1.4" opacity="1"><rect x="188.6" y="245.6" width="12.7" height="12.7"/><rect x="188.6" y="245.6" width="12.7" height="12.7" transform="rotate(45 195 252)"/></g>
    <text data-sakinah="medalMono" x="195" y="314" textAnchor="middle" fontSize="46" fontWeight="700" letterSpacing="3" fill="#33230a">{mono}</text>

   <g fill="none" stroke="#6e5226" strokeWidth="2.2"><circle cx="181" cy="336" r="13"/><circle cx="209" cy="336" r="13"/></g>
   <circle cx="181" cy="322" r="3" fill="#fff3cf"/><circle cx="209" cy="322" r="3" fill="#fff3cf"/>
   <g stroke="#8a6a34" strokeWidth="2"><path d="M257,272 L257,328"/></g>
   <g fill={`url(#${uid}-brass)`} stroke="#6e5226"><rect x="253" y="276" width="8" height="12" rx="3"/><rect x="253" y="294" width="8" height="12" rx="3"/><rect x="253" y="312" width="8" height="12" rx="3"/></g>
   <circle cx="133" cy="300" r="5" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
   <path d="M195,380 q0,10 -8,14 M195,380 q0,10 8,14" stroke="#c9a45c" strokeWidth="2.4" fill="none"/>
   <circle cx="195" cy="402" r="6" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
  </g>
 </g>
</svg></div>

      <p className={styles.coverEyebrow} data-sakinah="coverEyebrow">{props.eyebrow}</p>
      <div className={styles.coverNames} data-sakinah="coverNames" aria-hidden={phase !== "cover"}>
        <h1 className={styles.names} style={{ fontSize: `${coverNameSize}cqw` }}>
          {props.brideName} <span className={styles.amp}>&amp;</span> {props.groomName}
        </h1>
        <div className={styles.coverRule} aria-hidden="true"></div>
        <p className={styles.date}>{props.displayDate}</p>
        <p className={styles.story}>Dua hati,<br />satu ikatan suci</p>
        <p className={styles.coverLines}>
          {props.day} <span aria-hidden="true">·</span> {props.city}
        </p>
      </div>

      <div
        className={styles.band}
        data-sakinah="band"
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <p className={styles.to}>Kepada Yth. Bapak/Ibu/Saudara/i</p>
        <p className={styles.guest}>{props.guestName}</p>
        <button className={styles.openBtn} type="button" onClick={props.onOpen}>
          Buka Undangan
        </button>
      </div>

<div className={styles.butterfly} data-sakinah="butterfly" aria-hidden="true"><svg viewBox="0 0 120 90">
 <g className={styles.wingL}><path d="M58,42 C34,12 10,8 6,26 C3,40 22,50 56,50 Z" fill="#fdf6e0" stroke="#8a6a34" strokeWidth="2.4"/>
 <path d="M56,52 C36,56 18,66 24,78 C29,88 48,78 57,60 Z" fill="#f3e6c8" stroke="#8a6a34" strokeWidth="2.4"/>
 <path d="M54,46 C40,34 26,26 14,24 M54,54 C42,62 34,70 30,76" fill="none" stroke="#b98f4a" strokeWidth="1.6"/>
 <circle cx="26" cy="32" r="4" fill="#173f30"/><circle cx="38" cy="68" r="3" fill="#c9a45c"/></g>
 <g className={styles.wingR}><path d="M62,42 C86,12 110,8 114,26 C117,40 98,50 64,50 Z" fill="#fdf6e0" stroke="#8a6a34" strokeWidth="2.4"/>
 <path d="M64,52 C84,56 102,66 96,78 C91,88 72,78 63,60 Z" fill="#f3e6c8" stroke="#8a6a34" strokeWidth="2.4"/>
 <path d="M66,46 C80,34 94,26 106,24 M66,54 C78,62 86,70 90,76" fill="none" stroke="#b98f4a" strokeWidth="1.6"/>
 <circle cx="94" cy="32" r="4" fill="#173f30"/><circle cx="82" cy="68" r="3" fill="#c9a45c"/></g>
 <ellipse cx="60" cy="52" rx="4.5" ry="17" fill="#173f30"/>
 <circle cx="60" cy="33" r="5" fill="#173f30"/>
 <path d="M57,29 C50,18 42,14 34,14 M63,29 C70,18 78,14 86,14" fill="none" stroke="#8a6a34" strokeWidth="2" strokeLinecap="round"/>
 <circle cx="34" cy="14" r="2.6" fill="#c9a45c"/><circle cx="86" cy="14" r="2.6" fill="#c9a45c"/>
</svg></div>

      <div
        className={styles.panelWrap}
        style={{ pointerEvents: phase === "settled" ? "auto" : "none" }}
      >
        <section
          className={styles.oval}
          data-sakinah="oval"
          aria-label="Panel nama mempelai"
          aria-hidden={phase === "cover"}
        >
          <svg className={styles.crest} viewBox="0 0 80 34"><path d="M4,17h24M52,17h24" stroke="#8a6a34" strokeWidth="2"/><rect x="33" y="10" width="14" height="14" transform="rotate(45 40 17)" fill="#fdf6e0" stroke="#8a6a34" strokeWidth="2"/><circle cx="40" cy="17" r="2.6" fill="#173f30"/></svg>
          <svg className={styles.footOrn} viewBox="0 0 80 30"><path d="M6,15 C22,6 32,6 40,15 C48,6 58,6 74,15" fill="none" stroke="#8a6a34" strokeWidth="2"/><circle cx="40" cy="18" r="3" fill="#c9a45c"/></svg>
          <div className={styles.ovalContent}>
            <p className={styles.ovalMono} aria-hidden="true">{mono}</p>
            <p className={styles.ovalEyebrow}>{props.eyebrow}</p>
            <h2
              ref={headingRef}
              tabIndex={-1}
              aria-label={`${props.brideName} dan ${props.groomName}`}
            >
              <span className={styles.ovalName} style={{ fontSize: `${panelNameSize}cqw` }} aria-hidden="true">
                {props.brideName}
              </span>
              <span className={styles.ovalAmp} aria-hidden="true">&amp;</span>
              <span className={styles.ovalName} style={{ fontSize: `${panelNameSize}cqw` }} aria-hidden="true">
                {props.groomName}
              </span>
            </h2>
            <div className={styles.ovalRule} aria-hidden="true"></div>
            <p className={styles.ovalDate}>{props.day} · {props.displayDate}</p>
            {props.city ? <p className={styles.ovalPlace}>{props.city}</p> : null}
            {props.showQrButton ? (
              <button type="button" className={styles.qrBtn} onClick={props.onShowQr}>
                Tampilkan QR Check-in
              </button>
            ) : null}
          </div>
        </section>
      </div>

<div className={styles.fg} data-sakinah="fg" ><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><filter id={`${uid}-fgBlur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>
 <linearGradient id={`${uid}-fgShadeL`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="rgba(3,14,9,.5)"/><stop offset="1" stopColor="rgba(3,14,9,0)"/></linearGradient>
 <linearGradient id={`${uid}-fgShadeR`} x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="rgba(3,14,9,.5)"/><stop offset="1" stopColor="rgba(3,14,9,0)"/></linearGradient></defs>
 <g filter={`url(#${uid}-fgBlur)`}>
  <rect x="24" y="0" width="46" height="844" fill={`url(#${uid}-fgShadeL)`}/><rect x="320" y="0" width="46" height="844" fill={`url(#${uid}-fgShadeR)`}/>
  <rect x="-6" y="0" width="32" height="844" fill="#05170f"/><rect x="364" y="0" width="32" height="844" fill="#05170f"/>
  <rect x="-6" y="70" width="36" height="26" fill="#0e2f23"/><rect x="360" y="70" width="36" height="26" fill="#0e2f23"/>
  <rect x="-6" y="740" width="36" height="26" fill="#0e2f23"/><rect x="360" y="740" width="36" height="26" fill="#0e2f23"/>
  <path d="M-6,96 L30,96 M-6,740 L30,740 M360,96 L396,96 M360,740 L396,740" stroke="rgba(230,200,126,.75)" strokeWidth="2"/>
  <path d="M26,0 L26,844 M364,0 L364,844" stroke="rgba(230,200,126,.85)" strokeWidth="2.4"/>
  <path d="M32,0 L32,844 M358,0 L358,844" stroke="rgba(230,200,126,.28)" strokeWidth="1.2"/>
  <g transform="translate(52 0) scale(0.95)" opacity="0.97">
 <g fill="none" stroke="#8a6a34" strokeWidth="2.4"><ellipse cx="0" cy="6" rx="3.4" ry="6"/><ellipse cx="0" cy="17" rx="5.4" ry="3.4"/><ellipse cx="0" cy="28" rx="3.4" ry="6"/></g>
 <circle cx="0" cy="39" r="4.4" fill={`url(#${uid}-brass)`}/>
 <path d="M0,43 C-15,51 -22,61 -24,72 L24,72 C22,61 15,51 0,43 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <g fill="none" stroke="#5a3d1e" strokeWidth="1.1" opacity="1"><rect x="-4.9" y="55.1" width="9.9" height="9.9"/><rect x="-4.9" y="55.1" width="9.9" height="9.9" transform="rotate(45 0 60)"/></g>
 <path d="M-22,72 L22,72 L15,138 L-15,138 Z" fill={`url(#${uid}-glassGlow)`} stroke="#8a6a34" strokeWidth="2.4"/>
 <g stroke="#8a6a34" strokeWidth="1.8"><path d="M-11,72 L-8,138 M0,72 L0,138 M11,72 L8,138 M-20,94 L20,94 M-18,116 L18,116"/></g>
 <ellipse cx="0" cy="106" rx="6" ry="11" fill="#fff3cf"/><ellipse cx="0" cy="110" rx="3" ry="6" fill="#c98f45"/>
 <path d="M-15,138 L15,138 L8,150 L-8,150 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <circle cx="0" cy="158" r="4.6" fill={`url(#${uid}-brass)`}/>
 <g stroke="#a97f3e" strokeWidth="1.8" strokeLinecap="round"><path d="M-5,163 L-9,182 M0,163 L0,185 M5,163 L9,182"/></g></g><g transform="translate(338 0) scale(0.95)" opacity="0.97">
 <g fill="none" stroke="#8a6a34" strokeWidth="2.4"><ellipse cx="0" cy="6" rx="3.4" ry="6"/><ellipse cx="0" cy="17" rx="5.4" ry="3.4"/><ellipse cx="0" cy="28" rx="3.4" ry="6"/></g>
 <circle cx="0" cy="39" r="4.4" fill={`url(#${uid}-brass)`}/>
 <path d="M0,43 C-15,51 -22,61 -24,72 L24,72 C22,61 15,51 0,43 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <g fill="none" stroke="#5a3d1e" strokeWidth="1.1" opacity="1"><rect x="-4.9" y="55.1" width="9.9" height="9.9"/><rect x="-4.9" y="55.1" width="9.9" height="9.9" transform="rotate(45 0 60)"/></g>
 <path d="M-22,72 L22,72 L15,138 L-15,138 Z" fill={`url(#${uid}-glassGlow)`} stroke="#8a6a34" strokeWidth="2.4"/>
 <g stroke="#8a6a34" strokeWidth="1.8"><path d="M-11,72 L-8,138 M0,72 L0,138 M11,72 L8,138 M-20,94 L20,94 M-18,116 L18,116"/></g>
 <ellipse cx="0" cy="106" rx="6" ry="11" fill="#fff3cf"/><ellipse cx="0" cy="110" rx="3" ry="6" fill="#c98f45"/>
 <path d="M-15,138 L15,138 L8,150 L-8,150 Z" fill={`url(#${uid}-brass)`} stroke="#6e5226"/>
 <circle cx="0" cy="158" r="4.6" fill={`url(#${uid}-brass)`}/>
 <g stroke="#a97f3e" strokeWidth="1.8" strokeLinecap="round"><path d="M-5,163 L-9,182 M0,163 L0,185 M5,163 L9,182"/></g></g>
  <path d="M24,0 C20,120 28,260 24,400" fill="none" stroke="#2a5c46" strokeWidth="2"/><ellipse cx="36.6" cy="26.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(0 36.6 26.0)"/><ellipse cx="33.4" cy="30.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(72 33.4 30.4)"/><ellipse cx="28.2" cy="28.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(144 28.2 28.7)"/><ellipse cx="28.2" cy="23.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(216 28.2 23.3)"/><ellipse cx="33.4" cy="21.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(288 33.4 21.6)"/><circle cx="32" cy="26" r="2.2" fill="#e6c87e"/><circle cx="32" cy="26" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="40" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 40)"/><ellipse cx="19.5" cy="63.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(41 19.5 63.1)"/><ellipse cx="14.2" cy="64.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(113 14.2 64.3)"/><ellipse cx="11.4" cy="59.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(185 11.4 59.6)"/><ellipse cx="15.0" cy="55.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(257 15.0 55.5)"/><ellipse cx="20.0" cy="57.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(329 20.0 57.6)"/><circle cx="16" cy="60" r="2.2" fill="#e6c87e"/><circle cx="16" cy="60" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="74" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 74)"/><ellipse cx="32.6" cy="98.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(82 32.6 98.6)"/><ellipse cx="27.8" cy="96.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(154 27.8 96.0)"/><ellipse cx="28.8" cy="90.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(226 28.8 90.7)"/><ellipse cx="34.2" cy="89.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(298 34.2 89.9)"/><ellipse cx="36.6" cy="94.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(370 36.6 94.8)"/><circle cx="32" cy="94" r="2.2" fill="#e6c87e"/><circle cx="32" cy="94" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="108" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 108)"/><ellipse cx="13.5" cy="131.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(123 13.5 131.9)"/><ellipse cx="11.5" cy="126.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(195 11.5 126.8)"/><ellipse cx="15.8" cy="123.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(267 15.8 123.4)"/><ellipse cx="20.3" cy="126.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(339 20.3 126.3)"/><ellipse cx="18.9" cy="131.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(411 18.9 131.6)"/><circle cx="16" cy="128" r="2.2" fill="#e6c87e"/><circle cx="16" cy="128" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="142" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 142)"/><ellipse cx="27.5" cy="163.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(164 27.5 163.3)"/><ellipse cx="29.4" cy="158.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(236 29.4 158.1)"/><ellipse cx="34.9" cy="158.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(308 34.9 158.3)"/><ellipse cx="36.4" cy="163.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(380 36.4 163.6)"/><ellipse cx="31.8" cy="166.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(452 31.8 166.6)"/><circle cx="32" cy="162" r="2.2" fill="#e6c87e"/><circle cx="32" cy="162" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="176" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 176)"/><ellipse cx="11.8" cy="194.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(205 11.8 194.0)"/><ellipse cx="16.6" cy="191.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(277 16.6 191.4)"/><ellipse cx="20.6" cy="195.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(349 20.6 195.1)"/><ellipse cx="18.3" cy="200.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(421 18.3 200.1)"/><ellipse cx="12.8" cy="199.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(493 12.8 199.4)"/><circle cx="16" cy="196" r="2.2" fill="#e6c87e"/><circle cx="16" cy="196" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="210" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 210)"/><ellipse cx="30.1" cy="225.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(246 30.1 225.8)"/><ellipse cx="35.5" cy="226.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(318 35.5 226.9)"/><ellipse cx="36.0" cy="232.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(390 36.0 232.3)"/><ellipse cx="31.0" cy="234.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(462 31.0 234.5)"/><ellipse cx="27.4" cy="230.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(534 27.4 230.5)"/><circle cx="32" cy="230" r="2.2" fill="#e6c87e"/><circle cx="32" cy="230" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="244" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 244)"/><ellipse cx="17.4" cy="259.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(287 17.4 259.6)"/><ellipse cx="20.6" cy="263.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(359 20.6 263.9)"/><ellipse cx="17.5" cy="268.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(431 17.5 268.4)"/><ellipse cx="12.3" cy="266.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(503 12.3 266.8)"/><ellipse cx="12.2" cy="261.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(575 12.2 261.3)"/><circle cx="16" cy="264" r="2.2" fill="#e6c87e"/><circle cx="16" cy="264" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="278" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 278)"/><ellipse cx="35.9" cy="295.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(328 35.9 295.5)"/><ellipse cx="35.6" cy="301.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(400 35.6 301.0)"/><ellipse cx="30.3" cy="302.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(472 30.3 302.3)"/><ellipse cx="27.4" cy="297.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(544 27.4 297.7)"/><ellipse cx="30.9" cy="293.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(616 30.9 293.5)"/><circle cx="32" cy="298" r="2.2" fill="#e6c87e"/><circle cx="32" cy="298" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="312" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 312)"/><ellipse cx="20.6" cy="332.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(9 20.6 332.7)"/><ellipse cx="16.7" cy="336.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(81 16.7 336.6)"/><ellipse cx="11.9" cy="334.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(153 11.9 334.1)"/><ellipse cx="12.7" cy="328.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(225 12.7 328.7)"/><ellipse cx="18.1" cy="327.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(297 18.1 327.9)"/><circle cx="16" cy="332" r="2.2" fill="#e6c87e"/><circle cx="16" cy="332" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="346" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 346)"/><ellipse cx="35.0" cy="369.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(50 35.0 369.6)"/><ellipse cx="29.5" cy="369.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(122 29.5 369.9)"/><ellipse cx="27.5" cy="364.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(194 27.5 364.9)"/><ellipse cx="31.7" cy="361.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(266 31.7 361.4)"/><ellipse cx="36.3" cy="364.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(338 36.3 364.3)"/><circle cx="32" cy="366" r="2.2" fill="#e6c87e"/><circle cx="32" cy="366" r="1.0" fill="#8a6a34"/><ellipse cx="14" cy="380" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(32 14 380)"/><path d="M366,0 C370,120 362,260 366,400" fill="none" stroke="#2a5c46" strokeWidth="2"/><ellipse cx="362.6" cy="26.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(0 362.6 26.0)"/><ellipse cx="359.4" cy="30.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(72 359.4 30.4)"/><ellipse cx="354.2" cy="28.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(144 354.2 28.7)"/><ellipse cx="354.2" cy="23.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(216 354.2 23.3)"/><ellipse cx="359.4" cy="21.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(288 359.4 21.6)"/><circle cx="358" cy="26" r="2.2" fill="#e6c87e"/><circle cx="358" cy="26" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="40" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 40)"/><ellipse cx="377.5" cy="63.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(41 377.5 63.1)"/><ellipse cx="372.2" cy="64.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(113 372.2 64.3)"/><ellipse cx="369.4" cy="59.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(185 369.4 59.6)"/><ellipse cx="373.0" cy="55.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(257 373.0 55.5)"/><ellipse cx="378.0" cy="57.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(329 378.0 57.6)"/><circle cx="374" cy="60" r="2.2" fill="#e6c87e"/><circle cx="374" cy="60" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="74" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 74)"/><ellipse cx="358.6" cy="98.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(82 358.6 98.6)"/><ellipse cx="353.8" cy="96.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(154 353.8 96.0)"/><ellipse cx="354.8" cy="90.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(226 354.8 90.7)"/><ellipse cx="360.2" cy="89.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(298 360.2 89.9)"/><ellipse cx="362.6" cy="94.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(370 362.6 94.8)"/><circle cx="358" cy="94" r="2.2" fill="#e6c87e"/><circle cx="358" cy="94" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="108" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 108)"/><ellipse cx="371.5" cy="131.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(123 371.5 131.9)"/><ellipse cx="369.5" cy="126.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(195 369.5 126.8)"/><ellipse cx="373.8" cy="123.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(267 373.8 123.4)"/><ellipse cx="378.3" cy="126.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(339 378.3 126.3)"/><ellipse cx="376.9" cy="131.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(411 376.9 131.6)"/><circle cx="374" cy="128" r="2.2" fill="#e6c87e"/><circle cx="374" cy="128" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="142" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 142)"/><ellipse cx="353.5" cy="163.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(164 353.5 163.3)"/><ellipse cx="355.4" cy="158.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(236 355.4 158.1)"/><ellipse cx="360.9" cy="158.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(308 360.9 158.3)"/><ellipse cx="362.4" cy="163.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(380 362.4 163.6)"/><ellipse cx="357.8" cy="166.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(452 357.8 166.6)"/><circle cx="358" cy="162" r="2.2" fill="#e6c87e"/><circle cx="358" cy="162" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="176" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 176)"/><ellipse cx="369.8" cy="194.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(205 369.8 194.0)"/><ellipse cx="374.6" cy="191.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(277 374.6 191.4)"/><ellipse cx="378.6" cy="195.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(349 378.6 195.1)"/><ellipse cx="376.3" cy="200.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(421 376.3 200.1)"/><ellipse cx="370.8" cy="199.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(493 370.8 199.4)"/><circle cx="374" cy="196" r="2.2" fill="#e6c87e"/><circle cx="374" cy="196" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="210" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 210)"/><ellipse cx="356.1" cy="225.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(246 356.1 225.8)"/><ellipse cx="361.5" cy="226.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(318 361.5 226.9)"/><ellipse cx="362.0" cy="232.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(390 362.0 232.3)"/><ellipse cx="357.0" cy="234.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(462 357.0 234.5)"/><ellipse cx="353.4" cy="230.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(534 353.4 230.5)"/><circle cx="358" cy="230" r="2.2" fill="#e6c87e"/><circle cx="358" cy="230" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="244" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 244)"/><ellipse cx="375.4" cy="259.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(287 375.4 259.6)"/><ellipse cx="378.6" cy="263.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(359 378.6 263.9)"/><ellipse cx="375.5" cy="268.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(431 375.5 268.4)"/><ellipse cx="370.3" cy="266.8" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(503 370.3 266.8)"/><ellipse cx="370.2" cy="261.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(575 370.2 261.3)"/><circle cx="374" cy="264" r="2.2" fill="#e6c87e"/><circle cx="374" cy="264" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="278" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 278)"/><ellipse cx="361.9" cy="295.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(328 361.9 295.5)"/><ellipse cx="361.6" cy="301.0" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(400 361.6 301.0)"/><ellipse cx="356.3" cy="302.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(472 356.3 302.3)"/><ellipse cx="353.4" cy="297.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(544 353.4 297.7)"/><ellipse cx="356.9" cy="293.5" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(616 356.9 293.5)"/><circle cx="358" cy="298" r="2.2" fill="#e6c87e"/><circle cx="358" cy="298" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="312" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 312)"/><ellipse cx="378.6" cy="332.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(9 378.6 332.7)"/><ellipse cx="374.7" cy="336.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(81 374.7 336.6)"/><ellipse cx="369.9" cy="334.1" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(153 369.9 334.1)"/><ellipse cx="370.7" cy="328.7" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(225 370.7 328.7)"/><ellipse cx="376.1" cy="327.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(297 376.1 327.9)"/><circle cx="374" cy="332" r="2.2" fill="#e6c87e"/><circle cx="374" cy="332" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="346" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 346)"/><ellipse cx="361.0" cy="369.6" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(50 361.0 369.6)"/><ellipse cx="355.5" cy="369.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(122 355.5 369.9)"/><ellipse cx="353.5" cy="364.9" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(194 353.5 364.9)"/><ellipse cx="357.7" cy="361.4" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(266 357.7 361.4)"/><ellipse cx="362.3" cy="364.3" rx="5.0" ry="3.0" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(338 362.3 364.3)"/><circle cx="358" cy="366" r="2.2" fill="#e6c87e"/><circle cx="358" cy="366" r="1.0" fill="#8a6a34"/><ellipse cx="376" cy="380" rx="8" ry="3.6" fill="#2a5c46" transform="rotate(-32 376 380)"/>
  <ellipse cx="20" cy="806" rx="26" ry="9" fill="#173f30" stroke="#2a5c46" transform="rotate(-30 20 806)"/><ellipse cx="70" cy="826" rx="26" ry="9" fill="#173f30" stroke="#2a5c46" transform="rotate(24 70 826)"/><ellipse cx="370" cy="806" rx="26" ry="9" fill="#173f30" stroke="#2a5c46" transform="rotate(30 370 806)"/><ellipse cx="320" cy="826" rx="26" ry="9" fill="#173f30" stroke="#2a5c46" transform="rotate(-24 320 826)"/><ellipse cx="35.2" cy="791.9" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(20 35.2 791.9)"/><ellipse cx="29.8" cy="795.6" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(92 29.8 795.6)"/><ellipse cx="24.6" cy="791.5" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(164 24.6 791.5)"/><ellipse cx="26.9" cy="785.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(236 26.9 785.4)"/><ellipse cx="33.4" cy="785.6" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(308 33.4 785.6)"/><circle cx="30" cy="790" r="2.7" fill="#e6c87e"/><circle cx="30" cy="790" r="1.2" fill="#8a6a34"/><ellipse cx="59.9" cy="817.2" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(70 59.9 817.2)"/><ellipse cx="53.6" cy="815.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(142 53.6 815.4)"/><ellipse cx="53.4" cy="808.9" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(214 53.4 808.9)"/><ellipse cx="59.5" cy="806.6" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(286 59.5 806.6)"/><ellipse cx="63.6" cy="811.8" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(358 63.6 811.8)"/><circle cx="58" cy="812" r="2.7" fill="#e6c87e"/><circle cx="58" cy="812" r="1.2" fill="#8a6a34"/><ellipse cx="22.1" cy="827.7" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(42 22.1 827.7)"/><ellipse cx="15.7" cy="829.1" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(114 15.7 829.1)"/><ellipse cx="12.5" cy="823.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(186 12.5 823.4)"/><ellipse cx="16.8" cy="818.5" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(258 16.8 818.5)"/><ellipse cx="22.8" cy="821.2" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(330 22.8 821.2)"/><circle cx="18" cy="824" r="2.7" fill="#e6c87e"/><circle cx="18" cy="824" r="1.2" fill="#8a6a34"/><ellipse cx="85.3" cy="797.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(76 85.3 797.4)"/><ellipse cx="79.3" cy="795.0" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(148 79.3 795.0)"/><ellipse cx="79.7" cy="788.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(220 79.7 788.4)"/><ellipse cx="86.1" cy="786.8" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(292 86.1 786.8)"/><ellipse cx="89.6" cy="792.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(364 89.6 792.4)"/><circle cx="84" cy="792" r="2.7" fill="#e6c87e"/><circle cx="84" cy="792" r="1.2" fill="#8a6a34"/><ellipse cx="53.5" cy="763.0" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(10 53.5 763.0)"/><ellipse cx="48.8" cy="767.5" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(82 48.8 767.5)"/><ellipse cx="43.0" cy="764.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(154 43.0 764.4)"/><ellipse cx="44.1" cy="758.0" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(226 44.1 758.0)"/><ellipse cx="50.6" cy="757.1" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(298 50.6 757.1)"/><circle cx="48" cy="762" r="2.7" fill="#e6c87e"/><circle cx="48" cy="762" r="1.2" fill="#8a6a34"/><ellipse cx="361.9" cy="795.2" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(70 361.9 795.2)"/><ellipse cx="355.6" cy="793.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(142 355.6 793.4)"/><ellipse cx="355.4" cy="786.9" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(214 355.4 786.9)"/><ellipse cx="361.5" cy="784.6" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(286 361.5 784.6)"/><ellipse cx="365.6" cy="789.8" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(358 365.6 789.8)"/><circle cx="360" cy="790" r="2.7" fill="#e6c87e"/><circle cx="360" cy="790" r="1.2" fill="#8a6a34"/><ellipse cx="336.5" cy="815.3" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(36 336.5 815.3)"/><ellipse cx="330.3" cy="817.3" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(108 330.3 817.3)"/><ellipse cx="326.4" cy="812.0" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(180 326.4 812.0)"/><ellipse cx="330.3" cy="806.7" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(252 330.3 806.7)"/><ellipse cx="336.5" cy="808.7" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(324 336.5 808.7)"/><circle cx="332" cy="812" r="2.7" fill="#e6c87e"/><circle cx="332" cy="812" r="1.2" fill="#8a6a34"/><ellipse cx="375.7" cy="828.1" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(48 375.7 828.1)"/><ellipse cx="369.2" cy="828.8" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(120 369.2 828.8)"/><ellipse cx="366.5" cy="822.8" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(192 366.5 822.8)"/><ellipse cx="371.4" cy="818.5" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(264 371.4 818.5)"/><ellipse cx="377.1" cy="821.7" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(336 377.1 821.7)"/><circle cx="372" cy="824" r="2.7" fill="#e6c87e"/><circle cx="372" cy="824" r="1.2" fill="#8a6a34"/><ellipse cx="310.0" cy="795.9" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(44 310.0 795.9)"/><ellipse cx="303.6" cy="797.0" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(116 303.6 797.0)"/><ellipse cx="300.5" cy="791.2" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(188 300.5 791.2)"/><ellipse cx="305.0" cy="786.5" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(260 305.0 786.5)"/><ellipse cx="310.9" cy="789.4" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(332 310.9 789.4)"/><circle cx="306" cy="792" r="2.7" fill="#e6c87e"/><circle cx="306" cy="792" r="1.2" fill="#8a6a34"/><ellipse cx="347.5" cy="762.6" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(6 347.5 762.6)"/><ellipse cx="343.2" cy="767.5" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(78 343.2 767.5)"/><ellipse cx="337.2" cy="764.8" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(150 337.2 764.8)"/><ellipse cx="337.9" cy="758.3" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(222 337.9 758.3)"/><ellipse cx="344.3" cy="756.9" rx="5.9" ry="3.6" fill="#fdf6e0" stroke="#c9a45c" strokeWidth="0.8" transform="rotate(294 344.3 756.9)"/><circle cx="342" cy="762" r="2.7" fill="#e6c87e"/><circle cx="342" cy="762" r="1.2" fill="#8a6a34"/>
 </g>
</svg></div>
<div className={styles.archFrame} data-sakinah="archFrame" ><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <path clipRule="evenodd" d="M0,0 H390 V844 H0 Z M36,844 L36,320 C36,165 105,58 195,44 C285,58 354,165 354,320 L354,844 Z" fill="rgba(8,31,22,.5)"/>
 <path d="M36,844 L36,320 C36,165 105,58 195,44 C285,58 354,165 354,320 L354,844" fill="none" stroke="rgba(230,200,126,.6)" strokeWidth="2"/>
</svg></div>
<div className={styles.vignette}></div>
<div className={styles.grain}></div>

      <button
        type="button"
        className={styles.skipBtn}
        data-sakinah="skip"
        onClick={(e) => { e.stopPropagation(); props.onSkip(); }}
      >
        Lewati
      </button>
      <p className={styles.scrollHint} data-sakinah="scrollHint" aria-hidden="true">
        Gulir ke bawah
      </p>
    </section>
  );
}
