"use client";

/**
 * Kamboja Bali — porting prototipe final yang disetujui user
 * (kamboja-bali.html, "Melewati Gerbang Terbelah"): sampul krem terang
 * bermonogram bertaut di depan candi bentar samar, kamera berjalan
 * melewati celah gerbang yang sudah terbelah sejak awal menuju halaman
 * taman kamboja berkabut, bunga jepun gugur utuh dan kupu-kupu
 * melintas, panel oval berbingkai anyaman janur dengan satu bunga di
 * puncak mendarat terakhir lalu diam. Aset SVG/CSS dan timeline JS
 * apply(t) 9,5 detik di bawah adalah prototipe apa adanya (defs
 * duplikat di prototipe dirapikan jadi satu set ber-prefix uid tanpa
 * mengubah tampilan); komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 */

import { useEffect, useId, useRef, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import styles from "./kamboja.module.css";

export type KambojaPhase = "cover" | "playing" | "settled";

export interface KambojaStageProps {
  phase: KambojaPhase;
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

/** Bunga kamboja gugur prototipe (array BUNGA apa adanya). */
const BUNGA = [
  { mulai: 1.25, durasi: 2.77, x: 206, darat: 663, ukuran: 49, merah: false, rotAwal: 81, putar: -197, goyang: 1.64, fase: 3.41 },
  { mulai: 1.6, durasi: 2.9, x: 352, darat: 678, ukuran: 49, merah: false, rotAwal: 285, putar: 170, goyang: 1.32, fase: 4.54 },
  { mulai: 2.0, durasi: 2.7, x: 110, darat: 803, ukuran: 32, merah: true, rotAwal: 179, putar: -163, goyang: 1.72, fase: 5.59 },
  { mulai: 2.5, durasi: 2.93, x: 320, darat: 691, ukuran: 36, merah: false, rotAwal: 4, putar: -241, goyang: 1.8, fase: 5.52 },
  { mulai: 3.0, durasi: 2.21, x: 132, darat: 667, ukuran: 45, merah: true, rotAwal: 168, putar: -170, goyang: 1.57, fase: 5.44 },
  { mulai: 3.5, durasi: 3.15, x: 85, darat: 665, ukuran: 47, merah: true, rotAwal: 53, putar: 278, goyang: 1.28, fase: 0.14 },
  { mulai: 4.0, durasi: 2.12, x: 326, darat: 663, ukuran: 33, merah: false, rotAwal: 110, putar: 285, goyang: 1.32, fase: 5.79 },
  { mulai: 4.5, durasi: 2.87, x: 185, darat: 771, ukuran: 43, merah: false, rotAwal: 11, putar: -239, goyang: 1.91, fase: 2.35 },
  { mulai: 5.0, durasi: 2.44, x: 209, darat: 723, ukuran: 48, merah: false, rotAwal: 301, putar: -323, goyang: 1.52, fase: 0.47 },
  { mulai: 5.5, durasi: 2.49, x: 79, darat: 772, ukuran: 33, merah: true, rotAwal: 23, putar: 167, goyang: 1.72, fase: 4.44 },
  { mulai: 5.9, durasi: 3.2, x: 174, darat: 805, ukuran: 41, merah: true, rotAwal: 122, putar: 329, goyang: 1.22, fase: 5.27 },
  { mulai: 6.3, durasi: 2.36, x: 331, darat: 787, ukuran: 48, merah: true, rotAwal: 174, putar: -255, goyang: 1.41, fase: 0.58 },
  { mulai: 6.7, durasi: 2.24, x: 233, darat: 811, ukuran: 40, merah: false, rotAwal: 286, putar: -127, goyang: 1.98, fase: 0.58 },
  { mulai: 7.2, durasi: 2.38, x: 62, darat: 731, ukuran: 34, merah: true, rotAwal: 247, putar: -137, goyang: 1.38, fase: 3.12 },
];

type GRef = RefObject<SVGGElement | null>;
type IndexedGRef = (index: number) => (el: SVGGElement | null) => void;

interface StageRefs {
  sampul: HTMLDivElement | null;
  panel: HTMLElement | null;
  bungaPuncak: HTMLDivElement | null;
  langit: SVGGElement | null;
  taman: SVGGElement | null;
  depan: SVGGElement | null;
  kiri: SVGGElement | null;
  kanan: SVGGElement | null;
  tangga: SVGGElement | null;
  canang: SVGGElement | null;
  janur: SVGGElement | null;
  pohonGerbang: SVGGElement | null;
  rantingKiri: SVGGElement | null;
  rantingKanan: SVGGElement | null;
  bingkai: SVGGElement | null;
  kupuWrap: SVGGElement | null;
  kupu: SVGGElement | null;
  wings: Array<SVGGElement | null>;
  kabut: Array<SVGGElement | null>;
  bungaEls: Array<SVGUseElement | null>;
}

function clamp01(v: number) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function seg(t: number, a: number, b: number) { return clamp01((t - a) / (b - a)); }
function easeIO(x: number) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function easeOut(x: number) { return 1 - Math.pow(1 - x, 3); }
function easeIn(x: number) { return x * x; }
function tr(el: SVGGElement | null, dx: number, dy: number, s: number, cx: number, cy: number, op?: number) {
  if (!el) return;
  el.setAttribute("transform", `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) translate(${cx} ${cy}) scale(${s.toFixed(4)}) translate(${-cx} ${-cy})`);
  if (op !== undefined) el.setAttribute("opacity", op.toFixed(3));
}

/** Timeline prototipe apply(t) apa adanya (tanpa teks status penjelasan). */
function apply(t: number, r: StageRefs) {
  /* sampul terangkat memudar */
  const c = easeIO(seg(t, 0.12, 1.15));
  if (r.sampul) {
    r.sampul.style.opacity = (1 - c).toFixed(3);
    r.sampul.style.transform = `translateY(${(-54 * c).toFixed(1)}px)`;
    r.sampul.style.pointerEvents = c > 0.5 ? "none" : "auto";
    r.sampul.style.visibility = c >= 1 ? "hidden" : "visible";
  }
  /* berjalan melewati celah: 2,2–5,6 dtk */
  const p = easeIO(seg(t, 2.2, 5.6));
  const pLambat = easeIO(seg(t, 2.2, 5.9));
  tr(r.langit, 0, -8 * pLambat, 1 + 0.07 * pLambat, 195, 520);
  tr(r.taman, 0, -14 * p, 1 + 0.17 * p, 195, 600);
  tr(r.kiri, -205 * p, 26 * p, 1 + 0.62 * p, 150, 712, 1 - seg(p, 0.82, 1));
  tr(r.kanan, 205 * p, 26 * p, 1 + 0.62 * p, 240, 712, 1 - seg(p, 0.82, 1));
  tr(r.tangga, 0, 120 * p, 1 + 0.55 * p, 195, 760, 1 - seg(p, 0.7, 0.98));
  tr(r.canang, 150 * p, 170 * p, 1 + 0.5 * p, 292, 742, 1 - seg(p, 0.72, 0.97));
  const sway = Math.sin(t * 1.4) * 1.6 * (1 - p);
  tr(r.janur, 0, -190 * p + sway, 1 + 0.85 * p, 195, 240, 1 - seg(p, 0.62, 0.95));
  tr(r.pohonGerbang, -150 * p, 40 * p, 1 + 0.55 * p, 30, 746, 1 - seg(p, 0.7, 0.98));
  tr(r.depan, 0, 150 * p, 1 + 0.72 * p, 195, 844, 1 - seg(p, 0.75, 1));
  tr(r.rantingKiri, -120 * p, -90 * p, 1 + 0.95 * p, 40, 30, 1 - seg(p, 0.55, 0.92));
  tr(r.rantingKanan, 120 * p, -90 * p, 1 + 0.95 * p, 350, 30, 1 - seg(p, 0.55, 0.92));
  /* kabut pagi bergeser sangat pelan */
  r.kabut.forEach((g) => {
    if (!g) return;
    const fase = parseFloat(g.getAttribute("data-fase") || "") || 0;
    g.setAttribute("transform", `translate(${(Math.sin(t * 0.32 + fase) * 9).toFixed(1)} 0)`);
  });
  /* bingkai tepi tumbuh saat halaman ditahan */
  const q = easeOut(seg(t, 5.7, 6.9));
  tr(r.bingkai, 0, 0, 0.965 + 0.035 * q, 195, 422, q);
  /* kupu-kupu melintas 5,8–7,9 dtk */
  const u = seg(t, 5.8, 7.9);
  if (u > 0 && u < 1) {
    const kx = -46 + 482 * u;
    const ky = 452 - 150 * u + Math.sin(u * 9.4) * 24 - Math.sin(u * Math.PI) * 34;
    const arah = 18 - 26 * u + Math.cos(u * 9.4) * 7;
    const kepak = 0.32 + 0.68 * Math.abs(Math.sin(t * 11));
    r.kupuWrap?.setAttribute("opacity", Math.min(1, Math.min(u, 1 - u) * 7).toFixed(3));
    r.kupu?.setAttribute("transform", `translate(${kx.toFixed(1)} ${ky.toFixed(1)}) rotate(${arah.toFixed(1)}) scale(0.62)`);
    r.wings.forEach((w) => {
      w?.setAttribute("transform", `scale(${kepak.toFixed(3)} 1)`);
    });
  } else {
    r.kupuWrap?.setAttribute("opacity", "0");
  }
  /* bunga gugur utuh lalu mendarat */
  BUNGA.forEach((b, i) => {
    const el = r.bungaEls[i];
    if (!el) return;
    const v = seg(t, b.mulai, b.mulai + b.durasi);
    if (v <= 0) { el.setAttribute("opacity", "0"); return; }
    const y = -34 + (b.darat + 34) * easeIn(v) * 0.25 + (b.darat + 34) * v * 0.75;
    const x = b.x + Math.sin(t * b.goyang + b.fase) * 17 * (1 - v * 0.75);
    const rot = b.rotAwal + b.putar * v;
    const datar = v >= 1 ? 0.55 : 1 - 0.45 * seg(v, 0.92, 1);
    el.setAttribute("opacity", (0.35 + 0.65 * seg(v, 0, 0.08)).toFixed(3));
    el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(1 ${datar.toFixed(3)})`);
  });
  /* panel oval mendarat terakhir, bunga puncak menyusul */
  const rp = easeOut(seg(t, 7.0, 8.55));
  if (r.panel) {
    r.panel.style.opacity = rp.toFixed(3);
    r.panel.style.transform = `translate(-50%,-50%) translateY(${(30 * (1 - rp)).toFixed(1)}px) scale(${(0.8 + 0.2 * rp).toFixed(4)})`;
  }
  const s = easeOut(seg(t, 8.15, 8.85));
  if (r.bungaPuncak) {
    r.bungaPuncak.style.opacity = s.toFixed(3);
    r.bungaPuncak.style.transform = `translateX(-50%) translateY(${(-36 * (1 - s)).toFixed(1)}px) rotate(${(-14 * (1 - s)).toFixed(1)}deg)`;
  }
}

function KambojaDefs({ uid }: { uid: string }) {
  return (
  <defs>
  <radialGradient id={`${uid}-grad-jepunPutih`} cx="50%" cy="88%" r="95%">
   <stop offset="0%" stopColor="#f6c453"/>
   <stop offset="42%" stopColor="#fffdf4"/>
   <stop offset="100%" stopColor="#f7ead0"/>
  </radialGradient>
  <radialGradient id={`${uid}-grad-jepunMerah`} cx="50%" cy="88%" r="95%">
   <stop offset="0%" stopColor="#f2a03d"/>
   <stop offset="42%" stopColor="#f6c3d4"/>
   <stop offset="100%" stopColor="#d96f9b"/>
  </radialGradient>
  <radialGradient id={`${uid}-grad-daun`} cx="50%" cy="100%" r="110%">
   <stop offset="0%" stopColor="#2c6339"/>
   <stop offset="60%" stopColor="#3e7f45"/>
   <stop offset="100%" stopColor="#5da354"/>
  </radialGradient>
  <symbol id={`${uid}-jepunPutih`} viewBox="-52 -52 104 104">
   <g transform="rotate(-76)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunPutih)`} stroke="#d9b47c" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#e3cf9e" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#e3cf9e" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(-4)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunPutih)`} stroke="#d9b47c" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#e3cf9e" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#e3cf9e" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(68)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunPutih)`} stroke="#d9b47c" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#e3cf9e" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#e3cf9e" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(140)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunPutih)`} stroke="#d9b47c" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#e3cf9e" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#e3cf9e" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(212)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunPutih)`} stroke="#d9b47c" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#e3cf9e" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#e3cf9e" strokeWidth="1" opacity=".35"/>
   </g>
   <circle r="8.5" fill="#f6c453"/>
   <circle r="4.2" fill="#e8a13a"/>
   <circle cx="-1.6" cy="-1.8" r="1.5" fill="#fff8e2" opacity=".9"/>
  </symbol>
  <symbol id={`${uid}-jepunMerah`} viewBox="-52 -52 104 104">
   <g transform="rotate(-76)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunMerah)`} stroke="#b94a78" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#d96f9b" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#d96f9b" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(-4)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunMerah)`} stroke="#b94a78" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#d96f9b" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#d96f9b" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(68)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunMerah)`} stroke="#b94a78" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#d96f9b" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#d96f9b" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(140)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunMerah)`} stroke="#b94a78" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#d96f9b" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#d96f9b" strokeWidth="1" opacity=".35"/>
   </g>
   <g transform="rotate(212)">
    <path d="M0 2 C 13.2 -7.6, 24.2 -21.8, 17.9 -37.0 C 12.2 -42.8, -3.2 -42.0, -15.0 -30.2 C -22.9 -17.6, -13.2 -4.2, 0 2 Z" fill={`url(#${uid}-grad-jepunMerah)`} stroke="#b94a78" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="M2 -4 C 8 -14, 13 -26, 15 -36" fill="none" stroke="#d96f9b" strokeWidth="1.3" opacity=".55"/>
    <path d="M-3 -4 C -8 -13, -11 -23, -9 -32" fill="none" stroke="#d96f9b" strokeWidth="1" opacity=".35"/>
   </g>
   <circle r="8.5" fill="#f2a03d"/>
   <circle r="4.2" fill="#e2703a"/>
   <circle cx="-1.6" cy="-1.8" r="1.5" fill="#fff8e2" opacity=".9"/>
  </symbol>
  <symbol id={`${uid}-daun`} viewBox="-16 -58 32 62">
   <path d="M0 2 C 11 -10, 15 -32, 4 -56 C 2 -58, -2 -58, -4 -55 C -14 -34, -12 -12, 0 2 Z" fill={`url(#${uid}-grad-daun)`} stroke="#1d4a2c" strokeWidth="1.4"/>
   <path d="M0 0 C 1 -18, 2 -36, 2 -53" fill="none" stroke="#cfe3b8" strokeWidth="1.6" opacity=".8"/>
   <path d="M1.0 -8.0 q 6 -3 9 -8 M1.0 -8.0 q -6 -3 -9 -8" fill="none" stroke="#2c6339" strokeWidth=".9" opacity=".6"/>
   <path d="M1.2 -16.0 q 6 -3 9 -8 M1.2 -16.0 q -6 -3 -9 -8" fill="none" stroke="#2c6339" strokeWidth=".9" opacity=".6"/>
   <path d="M1.4 -24.0 q 6 -3 9 -8 M1.4 -24.0 q -6 -3 -9 -8" fill="none" stroke="#2c6339" strokeWidth=".9" opacity=".6"/>
   <path d="M1.6 -32.0 q 6 -3 9 -8 M1.6 -32.0 q -6 -3 -9 -8" fill="none" stroke="#2c6339" strokeWidth=".9" opacity=".6"/>
   <path d="M1.8 -40.0 q 6 -3 9 -8 M1.8 -40.0 q -6 -3 -9 -8" fill="none" stroke="#2c6339" strokeWidth=".9" opacity=".6"/>
  </symbol>
  <linearGradient id={`${uid}-grad-langit`} x1="0" y1="0" x2="0" y2="1">
   <stop offset="0%" stopColor="#fdf6dc"/>
   <stop offset="45%" stopColor="#f3eed2"/>
   <stop offset="78%" stopColor="#e3ecca"/>
   <stop offset="100%" stopColor="#d7e6c2"/>
  </linearGradient>
  <radialGradient id={`${uid}-grad-matahari`} cx="50%" cy="50%" r="50%">
   <stop offset="0%" stopColor="#fff3c4" stopOpacity=".95"/>
   <stop offset="45%" stopColor="#fbe9ae" stopOpacity=".55"/>
   <stop offset="100%" stopColor="#fbe9ae" stopOpacity="0"/>
  </radialGradient>
  <linearGradient id={`${uid}-grad-rumput`} x1="0" y1="0" x2="0" y2="1">
   <stop offset="0%" stopColor="#8fbf72"/>
   <stop offset="35%" stopColor="#6fa855"/>
   <stop offset="100%" stopColor="#4c8a44"/>
  </linearGradient>
  <linearGradient id={`${uid}-grad-batuL`} x1="0" y1="0" x2="1" y2="0">
   <stop offset="0%" stopColor="#9d9782"/>
   <stop offset="55%" stopColor="#b9b3a2"/>
   <stop offset="100%" stopColor="#cfc7ae"/>
  </linearGradient>
  <linearGradient id={`${uid}-grad-batuR`} x1="0" y1="0" x2="1" y2="0">
   <stop offset="0%" stopColor="#8d8772"/>
   <stop offset="55%" stopColor="#a8a28f"/>
   <stop offset="100%" stopColor="#948e78"/>
  </linearGradient>
  <linearGradient id={`${uid}-grad-baleDalam`} x1="0" y1="0" x2="0" y2="1">
   <stop offset="0%" stopColor="#000" stopOpacity=".45"/>
   <stop offset="100%" stopColor="#000" stopOpacity="0"/>
  </linearGradient>
  <filter id={`${uid}-kabutBlur`} x="-40%" y="-40%" width="180%" height="180%">
   <feGaussianBlur stdDeviation="13"/>
  </filter>
  <filter id={`${uid}-dekatBlur`} x="-20%" y="-20%" width="140%" height="140%">
   <feGaussianBlur stdDeviation="1.1"/>
  </filter>
  <radialGradient id={`${uid}-grad-panel`} cx="50%" cy="34%" r="80%">
   <stop offset="0%" stopColor="#fffef8"/>
   <stop offset="100%" stopColor="#f3ecd2"/>
  </radialGradient>
  <radialGradient id={`${uid}-grad-sampulTengah`} cx="50%" cy="42%" r="62%">
   <stop offset="0%" stopColor="#fffdf2" stopOpacity=".62"/>
   <stop offset="70%" stopColor="#fffdf2" stopOpacity=".30"/>
   <stop offset="100%" stopColor="#fffdf2" stopOpacity="0"/>
  </radialGradient>
  </defs>
  );
}

function LapisanLangit({ uid, langitRef, kabutRef }: { uid: string; langitRef: GRef; kabutRef: IndexedGRef }) {
  return (
 <g ref={langitRef}>
  <rect x="-80" y="-60" width="550" height="700" fill={`url(#${uid}-grad-langit)`}/>
  <circle cx="330" cy="96" r="170" fill={`url(#${uid}-grad-matahari)`}/>
  <circle cx="330" cy="96" r="34" fill="#fff6d8" opacity=".9"/>
  <path d="M420 -40 L340 560 L294 560 L352 -40 Z" fill="#fff2c0" opacity="0.05"/>
  <path d="M354 -40 L274 560 L228 560 L286 -40 Z" fill="#fff2c0" opacity="0.062"/>
  <path d="M288 -40 L208 560 L162 560 L220 -40 Z" fill="#fff2c0" opacity="0.07400000000000001"/>
  <path d="M222 -40 L142 560 L96 560 L154 -40 Z" fill="#fff2c0" opacity="0.08600000000000001"/>
  <path d="M-80 540 L60 428 L150 496 L238 420 L340 512 L470 452 L470 560 L-80 560 Z" fill="#a9bfa0" opacity=".55"/>
  <g opacity=".72">
   <rect x="236.5" y="506.9" width="51.0" height="45.1" fill="#74846a"/>
   <path d="M197.3 506.9 Q229.7 486.3 262.0 490.3 Q294.3 486.3 326.7 506.9 Q262.0 513.8 197.3 506.9 Z" fill="#74846a"/>
   <path d="M204.7 487.3 Q233.3 466.7 262.0 470.7 Q290.7 466.7 319.3 487.3 Q262.0 494.2 204.7 487.3 Z" fill="#74846a"/>
   <path d="M212.0 467.7 Q237.0 447.1 262.0 451.1 Q287.0 447.1 312.0 467.7 Q262.0 474.6 212.0 467.7 Z" fill="#74846a"/>
   <path d="M219.4 448.1 Q240.7 427.5 262.0 431.5 Q283.3 427.5 304.6 448.1 Q262.0 455.0 219.4 448.1 Z" fill="#74846a"/>
   <path d="M226.7 428.5 Q244.4 407.9 262.0 411.9 Q279.6 407.9 297.3 428.5 Q262.0 435.4 226.7 428.5 Z" fill="#74846a"/>
   <path d="M234.1 408.9 Q248.0 388.3 262.0 392.3 Q276.0 388.3 289.9 408.9 Q262.0 415.8 234.1 408.9 Z" fill="#74846a"/>
   <path d="M241.4 389.3 Q251.7 368.7 262.0 372.7 Q272.3 368.7 282.6 389.3 Q262.0 396.2 241.4 389.3 Z" fill="#74846a"/>
   <path d="M262.0 371.7 l-3.4 -15.7 h6.9 Z" fill="#74846a"/>
   <path d="M201.2 505.9 Q262.0 511.8 322.8 505.9" fill="none" stroke="#5d6b52" strokeWidth="1.4" opacity=".65"/>
   <path d="M208.6 486.3 Q262.0 492.2 315.4 486.3" fill="none" stroke="#5d6b52" strokeWidth="1.4" opacity=".65"/>
   <path d="M215.9 466.7 Q262.0 472.6 308.1 466.7" fill="none" stroke="#5d6b52" strokeWidth="1.4" opacity=".65"/>
   <path d="M223.3 447.1 Q262.0 453.0 300.7 447.1" fill="none" stroke="#5d6b52" strokeWidth="1.4" opacity=".65"/>
   <path d="M230.6 427.5 Q262.0 433.4 293.4 427.5" fill="none" stroke="#5d6b52" strokeWidth="1.4" opacity=".65"/>
   <path d="M238.0 407.9 Q262.0 413.8 286.0 407.9" fill="none" stroke="#5d6b52" strokeWidth="1.4" opacity=".65"/>
   <path d="M245.3 388.3 Q262.0 394.2 278.7 388.3" fill="none" stroke="#5d6b52" strokeWidth="1.4" opacity=".65"/>
  </g>
  <path d="M-80 556 Q30 512 110 540 Q190 508 268 538 Q350 512 470 544 L470 590 L-80 590 Z" fill="#7ba468" opacity=".8"/>
  <circle cx="-50.5" cy="547.7" r="21.7" fill="#6b9a58" opacity="0.8"/>
  <circle cx="-14.2" cy="542.7" r="29.5" fill="#6b9a58" opacity="0.5"/>
  <circle cx="17.5" cy="547.0" r="30.2" fill="#6b9a58" opacity="0.5"/>
  <circle cx="45.4" cy="545.6" r="27.0" fill="#6b9a58" opacity="0.8"/>
  <circle cx="87.6" cy="539.7" r="20.1" fill="#6b9a58" opacity="0.5"/>
  <circle cx="113.0" cy="543.1" r="18.7" fill="#6b9a58" opacity="0.8"/>
  <circle cx="146.5" cy="540.8" r="30.9" fill="#6b9a58" opacity="0.7"/>
  <circle cx="182.3" cy="543.8" r="19.6" fill="#6b9a58" opacity="0.6"/>
  <circle cx="224.0" cy="543.5" r="29.7" fill="#6b9a58" opacity="0.7"/>
  <circle cx="246.1" cy="537.6" r="28.0" fill="#6b9a58" opacity="0.5"/>
  <circle cx="283.2" cy="545.5" r="26.0" fill="#6b9a58" opacity="0.7"/>
  <circle cx="317.0" cy="550.8" r="18.3" fill="#6b9a58" opacity="0.8"/>
  <circle cx="354.0" cy="538.4" r="25.5" fill="#6b9a58" opacity="0.6"/>
  <circle cx="385.3" cy="543.5" r="19.3" fill="#6b9a58" opacity="0.7"/>
  <circle cx="419.7" cy="541.3" r="28.6" fill="#6b9a58" opacity="0.8"/>
  <circle cx="457.9" cy="549.8" r="18.9" fill="#6b9a58" opacity="0.6"/>
  <g filter={`url(#${uid}-kabutBlur)`} opacity=".5">
   <ellipse cx="96" cy="150" rx="86" ry="17" fill="#fffdf0"/>
  </g>
  <g filter={`url(#${uid}-kabutBlur)`} opacity=".5">
   <ellipse cx="268" cy="104" rx="104" ry="17" fill="#fffdf0"/>
  </g>
  <g filter={`url(#${uid}-kabutBlur)`} opacity=".5">
   <ellipse cx="180" cy="224" rx="120" ry="17" fill="#fffdf0"/>
  </g>
  <g ref={kabutRef(0)} data-fase="0">
   <g filter={`url(#${uid}-kabutBlur)`} opacity="0.55">
    <ellipse cx="39.8" cy="516.1" rx="86.4" ry="29.9" fill="#fffdf0"/>
    <ellipse cx="110.0" cy="514.8" rx="116.1" ry="26.0" fill="#fffdf0"/>
    <ellipse cx="189.3" cy="522.6" rx="103.0" ry="30.7" fill="#fffdf0"/>
    <ellipse cx="286.1" cy="515.5" rx="91.1" ry="25.5" fill="#fffdf0"/>
    <ellipse cx="367.8" cy="524.1" rx="79.2" ry="30.0" fill="#fffdf0"/>
   </g>
  </g>
 </g>
  );
}

function LapisanTaman({ uid, tamanRef, kabutRef }: { uid: string; tamanRef: GRef; kabutRef: IndexedGRef }) {
  return (
 <g ref={tamanRef}>
  <path d="M-80 548 L470 548 L470 900 L-80 900 Z" fill={`url(#${uid}-grad-rumput)`}/>
  <ellipse cx="195" cy="640" rx="250" ry="120" fill="#a8cf84" opacity=".35"/>
  <path d="M250 844 L120 600 L196 588 L380 844 Z" fill="#2e5a33" opacity=".13"/>
  <ellipse cx="92.0" cy="657.2" rx="82.6" ry="11.2" fill="#2e5a33" opacity=".28"/>
  <path d="M16.3 652.0 L167.7 652.0 L160.8 638.2 L23.2 638.2 Z" fill="#9a947c" stroke="#655f4b" strokeWidth="1.6"/>
  <path d="M24.9 638.2 L159.1 638.2 L153.9 626.2 L30.1 626.2 Z" fill="#aca586" stroke="#655f4b" strokeWidth="1.6"/>
  <path d="M35.2 650.3 L37.8 640.0" stroke="#655f4b" strokeWidth="1" opacity=".5"/>
  <path d="M54.2 650.3 L56.7 640.0" stroke="#655f4b" strokeWidth="1" opacity=".5"/>
  <path d="M73.1 650.3 L75.7 640.0" stroke="#655f4b" strokeWidth="1" opacity=".5"/>
  <path d="M92.0 650.3 L94.6 640.0" stroke="#655f4b" strokeWidth="1" opacity=".5"/>
  <path d="M110.9 650.3 L113.5 640.0" stroke="#655f4b" strokeWidth="1" opacity=".5"/>
  <path d="M129.8 650.3 L132.4 640.0" stroke="#655f4b" strokeWidth="1" opacity=".5"/>
  <path d="M148.8 650.3 L151.3 640.0" stroke="#655f4b" strokeWidth="1" opacity=".5"/>
  <rect x="31.8" y="617.6" width="120.4" height="9.5" fill="#7a5636" stroke="#4e3620" strokeWidth="1.4"/>
  <rect x="47.3" y="607.3" width="89.4" height="11.2" rx="3.4" fill="#a33f35"/>
  <rect x="47.3" y="607.3" width="89.4" height="4.3" rx="2.1" fill="#c05a4a"/>
  <rect x="59.3" y="598.7" width="22.4" height="10.3" rx="4.3" fill="#e8d9ae" stroke="#b39b5e" strokeWidth="1.2"/>
  <rect x="114.4" y="598.7" width="22.4" height="10.3" rx="4.3" fill="#e8d9ae" stroke="#b39b5e" strokeWidth="1.2"/>
  <rect x="37.0" y="550.5" width="110.1" height="68.8" fill="#3d2c1c" opacity=".88"/>
  <rect x="37.0" y="550.5" width="110.1" height="68.8" fill={`url(#${uid}-grad-baleDalam)`}/>
  <rect x="38.2" y="547.1" width="7.7" height="72.2" fill="#6b4a2c" stroke="#3f2a16" strokeWidth="1.3" opacity="0.55"/>
  <rect x="38.2" y="547.1" width="2.6" height="72.2" fill="#96703f" opacity="0.55"/>
  <rect x="138.0" y="547.1" width="7.7" height="72.2" fill="#6b4a2c" stroke="#3f2a16" strokeWidth="1.3" opacity="0.55"/>
  <rect x="138.0" y="547.1" width="2.6" height="72.2" fill="#96703f" opacity="0.55"/>
  <rect x="33.1" y="547.1" width="7.7" height="72.2" fill="#6b4a2c" stroke="#3f2a16" strokeWidth="1.3" opacity="1"/>
  <rect x="33.1" y="547.1" width="2.6" height="72.2" fill="#96703f" opacity="1"/>
  <rect x="143.2" y="547.1" width="7.7" height="72.2" fill="#6b4a2c" stroke="#3f2a16" strokeWidth="1.3" opacity="1"/>
  <rect x="143.2" y="547.1" width="2.6" height="72.2" fill="#96703f" opacity="1"/>
  <rect x="30.1" y="540.2" width="123.8" height="8.6" fill="#5d3f24" stroke="#3f2a16" strokeWidth="1.3"/>
  <path d="M66.2 521.3 Q77.8 497.2 92.0 483.4 Q106.2 497.2 117.8 521.3 Q104.9 510.1 92.0 512.7 Q79.1 510.1 66.2 521.3 Z" fill="#4a3a26" stroke="#33271a" strokeWidth="1.6"/>
  <path d="M73.1 512.7 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M75.8 509.2 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M78.5 505.8 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M81.2 502.4 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M83.9 498.9 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M86.6 495.5 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M89.3 492.0 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M92.0 488.6 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M94.7 492.0 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M97.4 495.5 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M100.1 498.9 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M102.8 502.4 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M105.5 505.8 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M108.2 509.2 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M110.9 512.7 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M69.6 515.3 l1.1 9.4" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M72.4 514.6 l1.2 6.2" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M75.2 514.0 l1.3 6.9" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M78.0 513.3 l-0.5 8.1" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M80.8 512.8 l-0.3 7.3" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M83.6 512.2 l-1.5 7.6" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M86.4 511.7 l-0.8 6.5" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M89.2 511.3 l-0.6 8.7" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M92.0 511.0 l-1.5 9.8" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M94.8 511.3 l-1.1 9.6" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M97.6 511.7 l-0.0 10.1" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M100.4 512.2 l-1.5 6.5" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M103.2 512.8 l-1.2 9.6" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M106.0 513.3 l-0.2 8.4" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M108.8 514.0 l-1.7 8.9" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M111.6 514.6 l0.8 8.7" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M114.4 515.3 l-0.2 6.1" stroke="#4a3a26" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M38.7 545.4 Q62.7 521.3 92.0 507.5 Q121.3 521.3 145.3 545.4 Q118.7 534.2 92.0 536.8 Q65.3 534.2 38.7 545.4 Z" fill="#584631" stroke="#33271a" strokeWidth="1.6"/>
  <path d="M45.6 536.8 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M52.2 533.3 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M58.8 529.9 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M65.5 526.4 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M72.1 523.0 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M78.7 519.6 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M85.4 516.1 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M92.0 512.7 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M98.6 516.1 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M105.3 519.6 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M111.9 523.0 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M118.5 526.4 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M125.2 529.9 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M131.8 533.3 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M138.4 536.8 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M42.1 539.3 l-1.2 9.7" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M48.4 538.7 l-1.2 8.2" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M54.6 538.0 l-0.5 9.7" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M60.8 537.4 l-0.6 9.4" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M67.1 536.8 l0.4 10.3" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M73.3 536.3 l1.0 8.0" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M79.5 535.8 l-0.8 6.5" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M85.8 535.4 l1.2 8.1" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M92.0 535.0 l-0.1 6.1" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M98.2 535.4 l-0.4 9.0" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M104.5 535.8 l1.4 7.6" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M110.7 536.3 l-1.0 8.3" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M116.9 536.8 l-1.4 7.2" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M123.2 537.4 l-1.4 8.0" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M129.4 538.0 l-0.7 7.6" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M135.6 538.7 l1.2 9.7" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M141.9 539.3 l0.4 8.8" stroke="#584631" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M9.4 571.2 Q46.6 547.1 92.0 533.3 Q137.4 547.1 174.6 571.2 Q133.3 560.0 92.0 562.6 Q50.7 560.0 9.4 571.2 Z" fill="#67543a" stroke="#33271a" strokeWidth="1.6"/>
  <path d="M16.3 562.6 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M27.1 559.1 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M37.9 555.7 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M48.8 552.2 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M59.6 548.8 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M70.4 545.4 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M81.2 541.9 q2.6 10.3 5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M92.0 538.5 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M102.8 541.9 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M113.6 545.4 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M124.4 548.8 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M135.2 552.2 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M146.1 555.7 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M156.9 559.1 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M167.7 562.6 q-2.6 10.3 -5.2 20.6" stroke="#2e2114" strokeWidth="1.1" opacity=".5" fill="none"/>
  <path d="M12.9 565.1 l-0.6 10.2" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M22.8 564.5 l0.5 8.2" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M32.7 563.8 l-1.1 10.2" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M42.6 563.2 l1.0 6.2" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M52.4 562.6 l0.4 10.1" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M62.3 562.1 l0.7 6.2" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M72.2 561.6 l0.1 8.4" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M82.1 561.2 l-1.4 7.2" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M92.0 560.8 l1.5 6.8" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M101.9 561.2 l-1.1 9.3" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M111.8 561.6 l1.0 6.7" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M121.7 562.1 l-0.1 8.7" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M131.6 562.6 l0.1 6.5" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M141.4 563.2 l1.0 10.0" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M151.3 563.8 l-0.1 7.9" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M161.2 564.5 l0.0 8.0" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M171.1 565.1 l-1.2 9.7" stroke="#67543a" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M78.2 480.0 Q92.0 469.7 105.8 480.0 L100.6 486.9 L83.4 486.9 Z" fill="#3a2c1c"/>
  <ellipse cx="317.9" cy="680.0" rx="65.1" ry="9.7" fill="#2e5a33" opacity=".3"/>
  <path d="M345.1 674.6 L337.8 627.0 L344.6 575.1 L332.2 535.1 L317.7 538.8 L326.4 579.8 L315.6 622.9 L318.9 677.4 Z" fill="#5d4632"/>
  <path d="M315.6 622.9 L326.4 579.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M338.0 625.4 Q326.7 627.0 315.4 624.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="331.2" cy="625.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M344.9 577.3 Q335.5 579.4 326.1 577.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="339.3" cy="577.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M329.2 542.1 L358.6 515.6 L383.2 493.6 L379.4 488.8 L352.6 508.0 L320.8 531.9 Z" fill="#5d4632"/>
  <path d="M352.6 508.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M358.6 515.5 Q355.6 513.8 352.5 508.0" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="356.8" cy="513.3" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M383.8 492.6 L389.6 480.6 L396.3 474.8 L394.4 472.4 L387.0 477.1 L378.8 489.8 Z" fill="#5d4632"/>
  <path d="M387.0 477.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M390.0 480.3 Q388.3 480.9 386.6 477.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="389.0" cy="479.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M384.1 491.0 L382.6 476.0 L381.1 468.1 L378.0 468.5 L378.2 476.5 L378.4 491.4 Z" fill="#5d4632"/>
  <path d="M378.2 476.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M382.6 476.1 Q380.4 478.2 378.2 476.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="381.3" cy="476.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M383.6 489.5 L374.3 478.6 L366.1 475.7 L364.8 478.5 L372.5 482.7 L379.0 492.9 Z" fill="#5d4632"/>
  <path d="M372.5 482.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M374.8 479.0 Q373.4 482.6 371.9 482.3" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="373.9" cy="480.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M331.0 539.7 L346.8 500.6 L354.3 469.2 L348.4 467.4 L337.5 497.8 L319.0 534.2 Z" fill="#5d4632"/>
  <path d="M337.5 497.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M346.6 500.9 Q342.1 501.2 337.6 497.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="343.9" cy="499.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M353.8 469.7 L359.7 457.8 L366.4 452.0 L364.5 449.5 L357.1 454.2 L348.9 466.9 Z" fill="#5d4632"/>
  <path d="M357.1 454.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M360.1 457.4 Q358.4 458.0 356.7 454.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="359.1" cy="456.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M354.2 468.2 L352.7 453.1 L351.1 445.3 L348.1 445.6 L348.3 453.6 L348.5 468.5 Z" fill="#5d4632"/>
  <path d="M348.3 453.6" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M352.7 453.2 Q350.5 455.4 348.3 453.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="351.4" cy="453.3" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M353.6 466.6 L344.3 455.7 L336.1 452.8 L334.9 455.6 L342.5 459.8 L349.1 470.0 Z" fill="#5d4632"/>
  <path d="M342.5 459.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M344.9 456.1 Q343.4 459.8 342.0 459.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="344.0" cy="457.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M331.5 535.9 L323.1 494.3 L321.0 459.5 L314.8 459.6 L313.4 494.4 L318.4 538.0 Z" fill="#5d4632"/>
  <path d="M313.4 494.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M323.1 493.9 Q318.3 496.4 313.5 494.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="320.2" cy="494.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M320.4 460.9 L326.3 449.0 L332.9 443.2 L331.1 440.7 L323.6 445.4 L315.4 458.1 Z" fill="#5d4632"/>
  <path d="M323.6 445.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M326.7 448.6 Q325.0 449.2 323.2 445.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="325.6" cy="447.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M320.8 459.4 L319.2 444.3 L317.7 436.5 L314.6 436.8 L314.9 444.8 L315.1 459.7 Z" fill="#5d4632"/>
  <path d="M314.9 444.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M319.2 444.4 Q317.0 446.6 314.8 444.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="317.9" cy="444.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M320.2 457.8 L310.9 446.9 L302.7 444.0 L301.5 446.8 L309.1 451.0 L315.6 461.2 Z" fill="#5d4632"/>
  <path d="M309.1 451.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M311.5 447.3 Q310.0 451.0 308.5 450.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="310.6" cy="448.3" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M330.6 533.5 L307.3 499.5 L287.1 471.9 L281.9 475.3 L299.2 504.8 L319.4 540.5 Z" fill="#5d4632"/>
  <path d="M299.2 504.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M307.3 499.5 Q303.2 504.1 299.1 504.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="304.9" cy="501.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M287.0 475.0 L292.8 463.0 L299.5 457.2 L297.6 454.8 L290.2 459.5 L282.0 472.2 Z" fill="#5d4632"/>
  <path d="M290.2 459.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M293.2 462.7 Q291.5 463.3 289.8 459.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="292.2" cy="461.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M287.3 473.4 L285.8 458.4 L284.3 450.5 L281.2 450.9 L281.4 458.9 L281.6 473.8 Z" fill="#5d4632"/>
  <path d="M281.4 458.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M285.8 458.5 Q283.6 460.6 281.4 458.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="284.5" cy="458.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M286.8 471.9 L277.5 461.0 L269.3 458.1 L268.0 460.9 L275.7 465.1 L282.2 475.3 Z" fill="#5d4632"/>
  <path d="M275.7 465.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M278.0 461.4 Q276.6 465.0 275.1 464.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="277.1" cy="462.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M328.3 531.3 L294.3 513.3 L261.2 499.0 L258.5 504.5 L290.0 521.9 L321.6 542.6 Z" fill="#5d4632"/>
  <path d="M290.0 521.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M294.4 513.3 Q292.1 519.6 289.8 521.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="293.1" cy="515.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M262.3 503.2 L268.2 491.2 L274.8 485.4 L273.0 482.9 L265.6 487.7 L257.4 500.3 Z" fill="#5d4632"/>
  <path d="M265.6 487.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M268.6 490.8 Q266.9 491.4 265.2 488.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="267.6" cy="490.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M262.7 501.6 L261.1 486.6 L259.6 478.7 L256.5 479.1 L256.8 487.0 L257.0 501.9 Z" fill="#5d4632"/>
  <path d="M256.8 487.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M261.2 486.6 Q259.0 488.8 256.8 487.0" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="259.8" cy="486.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M262.1 500.0 L252.8 489.2 L244.6 486.3 L243.4 489.1 L251.0 493.2 L257.6 503.5 Z" fill="#5d4632"/>
  <path d="M251.0 493.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M253.4 489.6 Q251.9 493.2 250.5 492.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="252.5" cy="490.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <g transform="translate(395.4 473.6) scale(0.7)">
   <use href={`#${uid}-daun`} x="-14.1" y="-55.7" width="28.2" height="55.7" transform="rotate(-60.6)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-11.7" y="-40.8" width="23.5" height="40.8" transform="rotate(-38.5)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-14.5" y="-44.6" width="29.0" height="44.6" transform="rotate(-7.5)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-13.0" y="-50.7" width="26.0" height="50.7" transform="rotate(11.1)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-12.3" y="-53.0" width="24.6" height="53.0" transform="rotate(41.4)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-13.2" y="-42.1" width="26.5" height="42.1" transform="rotate(53.4)" opacity="1.0"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(402.2 465.4) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(387.1 469.5) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(405.0 462.6) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(384.4 466.7) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(379.5 468.3) scale(0.7)">
   <use href={`#${uid}-daun`} x="-14.6" y="-52.0" width="29.2" height="52.0" transform="rotate(-60.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-15.4" y="-42.5" width="30.9" height="42.5" transform="rotate(-25.9)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-12.1" y="-49.8" width="24.3" height="49.8" transform="rotate(-9.2)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.2" y="-56.5" width="22.3" height="56.5" transform="rotate(16.1)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-13.3" y="-54.3" width="26.6" height="54.3" transform="rotate(31.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.9" y="-56.7" width="27.9" height="56.7" transform="rotate(52.6)" opacity="1.0"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-10.3" y="-10.3" width="20.6" height="20.6" transform="translate(383.6 458.7) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(389.1 457.3) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(368.5 461.5) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(365.4 477.1) scale(0.7)">
   <use href={`#${uid}-daun`} x="-15.1" y="-48.3" width="30.2" height="48.3" transform="rotate(-62.7)" opacity="0.6"/>
   <use href={`#${uid}-daun`} x="-13.5" y="-41.4" width="27.0" height="41.4" transform="rotate(-29.1)" opacity="0.6"/>
   <use href={`#${uid}-daun`} x="-12.1" y="-42.3" width="24.2" height="42.3" transform="rotate(-15.4)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.9" y="-52.8" width="27.8" height="52.8" transform="rotate(13.4)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-15.0" y="-56.1" width="30.0" height="56.1" transform="rotate(65.0)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(372.3 468.9) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(357.2 473.0) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(375.0 466.1) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(354.5 470.3) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(365.4 450.7) scale(0.7)">
   <use href={`#${uid}-daun`} x="-11.1" y="-43.9" width="22.3" height="43.9" transform="rotate(-6.8)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.2" y="-47.9" width="26.4" height="47.9" transform="rotate(41.8)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-11.9" y="-49.4" width="23.8" height="49.4" transform="rotate(67.8)" opacity="0.7"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-10.3" y="-10.3" width="20.6" height="20.6" transform="translate(369.6 441.1) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(375.0 439.7) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(354.5 443.9) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(349.6 445.4) scale(0.7)">
   <use href={`#${uid}-daun`} x="-12.7" y="-57.0" width="25.5" height="57.0" transform="rotate(-31.2)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-12.9" y="-41.0" width="25.8" height="41.0" transform="rotate(10.8)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-11.5" y="-50.0" width="23.0" height="50.0" transform="rotate(54.1)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(356.5 437.2) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(341.4 441.3) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(359.2 434.5) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(338.6 438.6) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(335.5 454.2) scale(0.7)">
   <use href={`#${uid}-daun`} x="-11.7" y="-55.9" width="23.3" height="55.9" transform="rotate(-51.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-12.2" y="-48.3" width="24.4" height="48.3" transform="rotate(-28.6)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.2" y="-41.5" width="26.4" height="41.5" transform="rotate(-11.7)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.3" y="-46.3" width="24.5" height="46.3" transform="rotate(45.4)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-14.9" y="-49.5" width="29.9" height="49.5" transform="rotate(59.0)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-10.3" y="-10.3" width="20.6" height="20.6" transform="translate(339.6 444.6) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(345.1 443.3) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(324.5 447.4) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(332.0 441.9) scale(0.7)">
   <use href={`#${uid}-daun`} x="-15.4" y="-45.4" width="30.8" height="45.4" transform="rotate(-57.4)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-13.0" y="-40.6" width="26.0" height="40.6" transform="rotate(-36.1)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.8" y="-54.9" width="23.7" height="54.9" transform="rotate(19.0)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-12.2" y="-42.2" width="24.3" height="42.2" transform="rotate(32.1)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-14.4" y="-51.2" width="28.8" height="51.2" transform="rotate(55.8)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(338.9 433.7) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(323.8 437.8) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(341.6 430.9) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(321.0 435.1) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(316.2 436.6) scale(0.7)">
   <use href={`#${uid}-daun`} x="-11.7" y="-56.1" width="23.4" height="56.1" transform="rotate(-50.3)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.9" y="-44.6" width="25.7" height="44.6" transform="rotate(-33.1)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-14.9" y="-48.3" width="29.8" height="48.3" transform="rotate(-10.4)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-11.2" y="-47.4" width="22.5" height="47.4" transform="rotate(16.7)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-11.2" y="-40.7" width="22.4" height="40.7" transform="rotate(35.1)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.6" y="-53.9" width="27.3" height="53.9" transform="rotate(61.5)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-10.3" y="-10.3" width="20.6" height="20.6" transform="translate(320.3 427.0) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(325.8 425.7) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(305.2 429.8) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(302.1 445.4) scale(0.7)">
   <use href={`#${uid}-daun`} x="-15.5" y="-46.4" width="30.9" height="46.4" transform="rotate(-50.9)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-14.5" y="-55.8" width="29.1" height="55.8" transform="rotate(-5.1)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-14.4" y="-44.6" width="28.7" height="44.6" transform="rotate(9.1)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-11.9" y="-53.0" width="23.8" height="53.0" transform="rotate(43.4)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-11.9" y="-52.8" width="23.9" height="52.8" transform="rotate(60.4)" opacity="1.0"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(308.9 437.2) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(293.8 441.3) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(311.7 434.5) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(291.1 438.6) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(298.6 456.0) scale(0.7)">
   <use href={`#${uid}-daun`} x="-11.1" y="-44.4" width="22.1" height="44.4" transform="rotate(-58.7)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-15.1" y="-53.1" width="30.2" height="53.1" transform="rotate(-31.6)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-15.4" y="-48.3" width="30.8" height="48.3" transform="rotate(-11.8)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-13.8" y="-56.0" width="27.6" height="56.0" transform="rotate(14.9)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.6" y="-52.5" width="23.2" height="52.5" transform="rotate(36.7)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-12.7" y="-43.2" width="25.3" height="43.2" transform="rotate(65.7)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-10.3" y="-10.3" width="20.6" height="20.6" transform="translate(302.7 446.4) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(308.2 445.0) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(287.6 449.1) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(282.7 450.7) scale(0.7)">
   <use href={`#${uid}-daun`} x="-12.6" y="-50.0" width="25.1" height="50.0" transform="rotate(-49.3)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.0" y="-43.5" width="25.9" height="43.5" transform="rotate(-35.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-14.5" y="-40.3" width="28.9" height="40.3" transform="rotate(-14.1)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.4" y="-53.9" width="26.8" height="53.9" transform="rotate(10.4)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.2" y="-45.7" width="24.4" height="45.7" transform="rotate(42.1)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-12.9" y="-48.8" width="25.8" height="48.8" transform="rotate(67.6)" opacity="0.6"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(289.6 442.5) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(274.5 446.6) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(292.3 439.7) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(271.7 443.9) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(268.6 459.5) scale(0.7)">
   <use href={`#${uid}-daun`} x="-13.4" y="-49.5" width="26.7" height="49.5" transform="rotate(-52.7)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.9" y="-43.4" width="23.7" height="43.4" transform="rotate(-30.2)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-13.4" y="-43.4" width="26.7" height="43.4" transform="rotate(20.7)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-14.1" y="-45.0" width="28.1" height="45.0" transform="rotate(33.7)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-11.7" y="-43.6" width="23.3" height="43.6" transform="rotate(63.6)" opacity="0.7"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-10.3" y="-10.3" width="20.6" height="20.6" transform="translate(272.8 449.9) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(278.2 448.5) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(257.7 452.7) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(273.9 484.2) scale(0.7)">
   <use href={`#${uid}-daun`} x="-12.0" y="-55.5" width="24.1" height="55.5" transform="rotate(-60.5)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-15.4" y="-48.4" width="30.8" height="48.4" transform="rotate(-31.5)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.1" y="-48.9" width="22.1" height="48.9" transform="rotate(-5.3)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.1" y="-56.6" width="22.2" height="56.6" transform="rotate(10.2)" opacity="0.6"/>
   <use href={`#${uid}-daun`} x="-11.6" y="-44.1" width="23.3" height="44.1" transform="rotate(35.9)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-11.9" y="-40.6" width="23.8" height="40.6" transform="rotate(58.8)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(280.8 475.9) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(265.7 480.0) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(283.5 473.2) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(262.9 477.3) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(258.1 478.9) scale(0.7)">
   <use href={`#${uid}-daun`} x="-14.3" y="-53.6" width="28.6" height="53.6" transform="rotate(-59.5)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.6" y="-47.1" width="25.1" height="47.1" transform="rotate(-14.0)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-11.7" y="-47.4" width="23.4" height="47.4" transform="rotate(17.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.2" y="-51.9" width="22.5" height="51.9" transform="rotate(67.2)" opacity="0.8"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-10.3" y="-10.3" width="20.6" height="20.6" transform="translate(262.2 469.3) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(267.7 467.9) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(247.1 472.0) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(244.0 487.7) scale(0.7)">
   <use href={`#${uid}-daun`} x="-13.4" y="-55.2" width="26.8" height="55.2" transform="rotate(-58.7)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-12.7" y="-45.3" width="25.4" height="45.3" transform="rotate(-28.6)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-13.3" y="-50.9" width="26.5" height="50.9" transform="rotate(-8.8)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-15.4" y="-53.8" width="30.8" height="53.8" transform="rotate(13.7)" opacity="0.6"/>
   <use href={`#${uid}-daun`} x="-12.3" y="-46.0" width="24.5" height="46.0" transform="rotate(45.2)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.3" y="-42.1" width="22.5" height="42.1" transform="rotate(62.6)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-11.7" y="-11.7" width="23.3" height="23.3" transform="translate(250.9 479.4) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-9.6" y="-9.6" width="19.2" height="19.2" transform="translate(235.8 483.6) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(253.6 476.7) rotate(28) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(233.0 480.8) rotate(-34) scale(0.7)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g opacity=".8">
   <ellipse cx="38.0" cy="582.0" rx="37.0" ry="5.5" fill="#2e5a33" opacity=".3"/>
   <path d="M37.5 578.8 L39.3 547.8 L33.2 523.3 L38.1 500.1 L29.9 497.9 L22.8 520.7 L26.7 550.2 L22.5 577.2 Z" fill="#6b5138"/>
   <path d="M26.7 550.2 L22.8 520.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M39.4 548.8 Q33.0 551.0 26.6 549.2" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="35.6" cy="548.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M33.3 522.1 Q28.0 524.0 22.7 521.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="30.1" cy="522.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M36.9 496.7 L24.0 482.3 L2.9 471.5 L1.1 474.5 L21.2 487.1 L31.1 501.3 Z" fill="#6b5138"/>
   <path d="M21.2 487.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M24.3 482.6 Q22.6 486.7 20.9 486.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="23.3" cy="483.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M3.4 472.2 L-1.2 465.0 L-5.5 462.3 L-6.5 463.7 L-2.8 467.0 L0.6 473.8 Z" fill="#6b5138"/>
   <path d="M-2.8 467.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-1.0 465.2 Q-2.0 468.0 -3.0 466.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-1.6" cy="465.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M3.6 473.1 L3.7 464.6 L3.9 460.1 L2.1 459.9 L1.3 464.4 L0.4 472.9 Z" fill="#6b5138"/>
   <path d="M1.3 464.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M3.7 464.6 Q2.5 466.5 1.3 464.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="3.0" cy="464.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M3.3 474.0 L7.0 468.1 L11.4 465.8 L10.6 464.2 L6.0 465.9 L0.7 472.0 Z" fill="#6b5138"/>
   <path d="M6.0 465.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M7.3 467.9 Q6.5 469.0 5.7 466.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="6.8" cy="467.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M37.7 498.4 L32.6 476.1 L20.5 459.1 L17.5 460.9 L27.9 479.0 L30.3 499.6 Z" fill="#6b5138"/>
   <path d="M27.9 479.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M32.8 476.6 Q30.2 479.6 27.7 478.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="31.3" cy="477.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M20.4 459.2 L15.8 452.0 L11.5 449.3 L10.5 450.7 L14.2 454.0 L17.6 460.8 Z" fill="#6b5138"/>
   <path d="M14.2 454.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M16.0 452.2 Q15.0 455.0 14.0 453.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="15.4" cy="452.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M20.6 460.1 L20.7 451.6 L20.9 447.1 L19.1 446.9 L18.3 451.4 L17.4 459.9 Z" fill="#6b5138"/>
   <path d="M18.3 451.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M20.7 451.6 Q19.5 453.5 18.3 451.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="20.0" cy="451.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M20.3 461.0 L24.0 455.1 L28.4 452.8 L27.6 451.2 L23.0 452.9 L17.7 459.0 Z" fill="#6b5138"/>
   <path d="M23.0 452.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M24.3 454.9 Q23.5 456.0 22.7 453.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="23.8" cy="454.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M37.7 499.0 L36.5 475.4 L39.7 455.4 L36.3 454.6 L31.1 474.2 L30.3 499.0 Z" fill="#6b5138"/>
   <path d="M31.1 474.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M36.5 475.0 Q33.8 476.8 31.1 474.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="34.9" cy="474.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M39.4 454.2 L34.8 447.0 L30.5 444.3 L29.5 445.7 L33.2 449.0 L36.6 455.8 Z" fill="#6b5138"/>
   <path d="M33.2 449.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M35.0 447.2 Q34.0 450.0 33.0 448.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="34.4" cy="447.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M39.6 455.1 L39.7 446.6 L39.9 442.1 L38.1 441.9 L37.3 446.4 L36.4 454.9 Z" fill="#6b5138"/>
   <path d="M37.3 446.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M39.7 446.6 Q38.5 448.5 37.3 446.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="39.0" cy="446.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M39.3 456.0 L43.0 450.1 L47.4 447.8 L46.6 446.2 L42.0 447.9 L36.7 454.0 Z" fill="#6b5138"/>
   <path d="M42.0 447.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M43.3 449.9 Q42.5 451.0 41.7 448.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="42.8" cy="449.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M37.5 500.5 L44.4 481.0 L58.3 464.2 L55.7 461.8 L40.3 477.4 L30.5 497.5 Z" fill="#6b5138"/>
   <path d="M40.3 477.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M44.7 480.7 Q42.4 481.2 40.0 477.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="43.3" cy="479.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M58.4 462.2 L53.8 455.0 L49.5 452.3 L48.5 453.7 L52.2 457.0 L55.6 463.8 Z" fill="#6b5138"/>
   <path d="M52.2 457.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M54.0 455.2 Q53.0 458.0 52.0 456.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="53.4" cy="455.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M58.6 463.1 L58.7 454.6 L58.9 450.1 L57.1 449.9 L56.3 454.4 L55.4 462.9 Z" fill="#6b5138"/>
   <path d="M56.3 454.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M58.7 454.6 Q57.5 456.5 56.3 454.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="58.0" cy="454.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M58.3 464.0 L62.0 458.1 L66.4 455.8 L65.6 454.2 L61.0 455.9 L55.7 462.0 Z" fill="#6b5138"/>
   <path d="M61.0 455.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M62.3 457.9 Q61.5 459.0 60.7 456.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="61.8" cy="457.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M36.3 502.0 L49.7 490.6 L71.7 480.6 L70.3 477.4 L47.6 485.4 L31.7 496.0 Z" fill="#6b5138"/>
   <path d="M47.6 485.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M50.0 490.4 Q48.7 490.0 47.3 485.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="49.2" cy="489.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M72.4 478.2 L67.8 471.0 L63.5 468.3 L62.5 469.7 L66.2 473.0 L69.6 479.8 Z" fill="#6b5138"/>
   <path d="M66.2 473.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M68.0 471.2 Q67.0 474.0 66.0 472.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="67.4" cy="471.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M72.6 479.1 L72.7 470.6 L72.9 466.1 L71.1 465.9 L70.3 470.4 L69.4 478.9 Z" fill="#6b5138"/>
   <path d="M70.3 470.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M72.7 470.6 Q71.5 472.5 70.3 470.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="72.0" cy="470.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M72.3 480.0 L76.0 474.1 L80.4 471.8 L79.6 470.2 L75.0 471.9 L69.7 478.0 Z" fill="#6b5138"/>
   <path d="M75.0 471.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M76.3 473.9 Q75.5 475.0 74.7 472.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="75.8" cy="473.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(-6.0 463.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-12.7" y="-54.6" width="25.4" height="54.6" transform="rotate(-60.7)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.5" y="-41.1" width="29.0" height="41.1" transform="rotate(-31.2)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-50.8" width="26.0" height="50.8" transform="rotate(-14.9)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.8" y="-46.8" width="27.6" height="46.8" transform="rotate(33.4)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.1" y="-50.2" width="22.2" height="50.2" transform="rotate(52.6)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(-2.1 458.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(-10.7 460.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-0.5 456.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-12.2 459.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(3.0 460.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-12.4" y="-54.0" width="24.8" height="54.0" transform="rotate(-58.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.4" y="-49.4" width="28.9" height="49.4" transform="rotate(-27.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.5" y="-51.2" width="23.1" height="51.2" transform="rotate(8.5)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-5.9" y="-5.9" width="11.7" height="11.7" transform="translate(5.3 454.5) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(8.5 453.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-3.2 456.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(11.0 465.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-11.4" y="-40.9" width="22.8" height="40.9" transform="rotate(-62.9)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.6" y="-54.0" width="27.1" height="54.0" transform="rotate(-37.4)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.0" y="-43.0" width="28.1" height="43.0" transform="rotate(-7.4)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.2" y="-46.6" width="22.3" height="46.6" transform="rotate(10.3)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.1" y="-48.2" width="26.1" height="48.2" transform="rotate(45.0)" opacity="0.6"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(14.9 460.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(6.3 462.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(16.5 458.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(4.8 461.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(11.0 450.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-14.5" y="-44.0" width="29.0" height="44.0" transform="rotate(-52.5)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-15.1" y="-41.7" width="30.2" height="41.7" transform="rotate(-38.9)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-12.5" y="-52.2" width="25.0" height="52.2" transform="rotate(-6.5)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.9" y="-52.1" width="29.9" height="52.1" transform="rotate(14.6)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.6" y="-42.1" width="23.3" height="42.1" transform="rotate(46.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.9" y="-52.8" width="27.8" height="52.8" transform="rotate(63.5)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-5.9" y="-5.9" width="11.7" height="11.7" transform="translate(13.3 444.5) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(16.5 443.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(4.8 446.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(20.0 447.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-14.4" y="-48.8" width="28.8" height="48.8" transform="rotate(-38.9)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.3" y="-43.0" width="22.5" height="43.0" transform="rotate(-11.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.1" y="-47.2" width="26.2" height="47.2" transform="rotate(11.4)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-49.6" width="26.5" height="49.6" transform="rotate(30.9)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.4" y="-48.2" width="28.8" height="48.2" transform="rotate(54.2)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(23.9 442.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(15.3 444.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(25.5 440.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(13.8 443.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(28.0 452.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-14.0" y="-42.8" width="28.0" height="42.8" transform="rotate(-48.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-45.8" width="26.8" height="45.8" transform="rotate(-30.4)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.1" y="-40.4" width="22.2" height="40.4" transform="rotate(-4.6)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-13.1" y="-53.4" width="26.1" height="53.4" transform="rotate(12.8)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-11.9" y="-52.6" width="23.7" height="52.6" transform="rotate(33.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.5" y="-52.9" width="23.1" height="52.9" transform="rotate(52.5)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-5.9" y="-5.9" width="11.7" height="11.7" transform="translate(30.3 446.5) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(33.5 445.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(21.8 448.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(30.0 445.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-13.3" y="-56.9" width="26.5" height="56.9" transform="rotate(-52.3)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-14.3" y="-42.9" width="28.7" height="42.9" transform="rotate(-32.9)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-12.7" y="-41.0" width="25.4" height="41.0" transform="rotate(-17.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-50.1" width="26.6" height="50.1" transform="rotate(21.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.6" y="-45.0" width="25.2" height="45.0" transform="rotate(57.2)" opacity="1.0"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(33.9 440.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(25.3 442.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(35.5 438.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(23.8 441.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(39.0 442.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-14.1" y="-42.8" width="28.2" height="42.8" transform="rotate(-56.9)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.3" y="-55.3" width="30.6" height="55.3" transform="rotate(-5.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.4" y="-44.2" width="30.8" height="44.2" transform="rotate(11.9)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.4" y="-52.1" width="24.9" height="52.1" transform="rotate(43.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.2" y="-51.1" width="26.5" height="51.1" transform="rotate(56.1)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-5.9" y="-5.9" width="11.7" height="11.7" transform="translate(41.3 436.5) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(44.5 435.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(32.8 438.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(47.0 447.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-12.2" y="-40.4" width="24.4" height="40.4" transform="rotate(-53.1)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.4" y="-41.0" width="30.8" height="41.0" transform="rotate(-31.8)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-11.4" y="-55.9" width="22.9" height="55.9" transform="rotate(-7.7)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.3" y="-56.6" width="28.6" height="56.6" transform="rotate(21.1)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.2" y="-55.0" width="26.4" height="55.0" transform="rotate(42.5)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.8" y="-41.8" width="29.5" height="41.8" transform="rotate(52.4)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(50.9 442.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(42.3 444.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(52.5 440.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(40.8 443.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(49.0 453.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-15.4" y="-54.2" width="30.7" height="54.2" transform="rotate(-59.2)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-55.6" width="26.1" height="55.6" transform="rotate(-38.9)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-15.4" y="-52.9" width="30.8" height="52.9" transform="rotate(-7.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.0" y="-53.7" width="28.0" height="53.7" transform="rotate(6.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.7" y="-51.3" width="27.3" height="51.3" transform="rotate(35.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.5" y="-49.5" width="24.9" height="49.5" transform="rotate(56.3)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-5.9" y="-5.9" width="11.7" height="11.7" transform="translate(51.3 447.5) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(54.5 446.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(42.8 449.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(58.0 450.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-11.9" y="-49.4" width="23.7" height="49.4" transform="rotate(-60.8)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.1" y="-54.9" width="22.2" height="54.9" transform="rotate(-12.2)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.4" y="-53.8" width="24.9" height="53.8" transform="rotate(13.2)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.5" y="-49.6" width="23.0" height="49.6" transform="rotate(36.4)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-53.9" width="26.8" height="53.9" transform="rotate(56.0)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(61.9 445.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(53.3 447.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(63.5 443.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(51.8 446.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(66.0 455.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-13.9" y="-49.6" width="27.8" height="49.6" transform="rotate(-54.5)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.8" y="-49.6" width="25.5" height="49.6" transform="rotate(-29.2)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.9" y="-41.6" width="23.7" height="41.6" transform="rotate(-4.5)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-49.0" width="25.9" height="49.0" transform="rotate(35.5)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.7" y="-40.6" width="29.4" height="40.6" transform="rotate(56.4)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-5.9" y="-5.9" width="11.7" height="11.7" transform="translate(68.3 449.5) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(71.5 448.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(59.8 451.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(63.0 469.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-13.0" y="-40.7" width="26.0" height="40.7" transform="rotate(-58.2)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-56.4" width="26.9" height="56.4" transform="rotate(-36.7)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.0" y="-50.0" width="29.9" height="50.0" transform="rotate(-17.6)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.7" y="-50.9" width="25.5" height="50.9" transform="rotate(12.4)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.2" y="-54.6" width="24.3" height="54.6" transform="rotate(42.2)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-50.6" width="25.8" height="50.6" transform="rotate(67.2)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(66.9 464.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(58.3 466.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(68.5 462.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(56.8 465.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(72.0 466.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-13.2" y="-50.4" width="26.3" height="50.4" transform="rotate(-54.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.5" y="-56.5" width="26.9" height="56.5" transform="rotate(-34.7)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-14.4" y="-48.9" width="28.8" height="48.9" transform="rotate(-3.8)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-15.0" y="-54.2" width="30.0" height="54.2" transform="rotate(19.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.3" y="-54.0" width="28.6" height="54.0" transform="rotate(41.3)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-13.7" y="-53.8" width="27.5" height="53.8" transform="rotate(56.3)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-5.9" y="-5.9" width="11.7" height="11.7" transform="translate(74.3 460.5) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(77.5 459.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(65.8 462.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(80.0 471.0) scale(0.4)">
    <use href={`#${uid}-daun`} x="-12.8" y="-48.3" width="25.5" height="48.3" transform="rotate(-63.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-53.7" width="25.9" height="53.7" transform="rotate(-29.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.2" y="-52.2" width="24.4" height="52.2" transform="rotate(20.6)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.3" y="-53.4" width="22.7" height="53.4" transform="rotate(61.3)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-6.6" y="-6.6" width="13.3" height="13.3" transform="translate(83.9 466.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-5.5" y="-5.5" width="10.9" height="10.9" transform="translate(75.3 468.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(85.5 464.8) rotate(28) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(73.8 467.1) rotate(-34) scale(0.4)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
  </g>
  <path d="M208.4 566.0 L205.4 568.6 L197.4 570.1 L188.2 569.5 L182.2 567.4 L182.9 564.7 L188.6 562.7 L197.2 562.2 L205.3 563.4 Z" fill="#b3ac97" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M187.8 564.7 Q195.0 562.9 201.5 565.0" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="186.6" cy="567.9" r="2.8" fill="#5d7d43" opacity="0.3"/>
  <circle cx="187.2" cy="567.6" r="2.9" fill="#5d7d43" opacity="0.6"/>
  <circle cx="186.3" cy="568.1" r="2.2" fill="#5d7d43" opacity="0.6"/>
  <circle cx="188.6" cy="568.4" r="3.8" fill="#5d7d43" opacity="0.4"/>
  <path d="M211.4 573.8 L207.6 577.0 L197.9 578.5 L187.5 577.9 L180.6 575.4 L179.9 572.2 L187.1 569.6 L197.8 569.5 L206.2 571.1 Z" fill="#a39c85" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M186.8 572.3 Q195.2 570.2 202.8 572.6" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="185.5" cy="574.7" r="2.3" fill="#5d7d43" opacity="0.3"/>
  <circle cx="184.4" cy="576.8" r="4.3" fill="#5d7d43" opacity="0.5"/>
  <circle cx="189.0" cy="575.5" r="3.7" fill="#5d7d43" opacity="0.4"/>
  <circle cx="185.8" cy="575.9" r="4.9" fill="#5d7d43" opacity="0.3"/>
  <use href={`#${uid}-jepunMerah`} x="-7.1" y="-7.1" width="14.1" height="14.1" transform="translate(202.1 575.8) rotate(335.7) scale(1 0.6)" opacity="1.0"/>
  <path d="M212.3 589.0 L208.3 592.8 L196.2 594.3 L184.3 593.5 L175.1 590.9 L176.0 587.1 L184.3 584.4 L196.1 583.8 L207.3 585.4 Z" fill="#bcb49e" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M182.7 587.1 Q193.0 584.4 202.5 587.4" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="178.8" cy="590.3" r="2.6" fill="#5d7d43" opacity="0.4"/>
  <circle cx="182.1" cy="590.5" r="2.7" fill="#5d7d43" opacity="0.3"/>
  <circle cx="179.4" cy="591.6" r="2.5" fill="#5d7d43" opacity="0.3"/>
  <circle cx="182.8" cy="592.7" r="2.7" fill="#5d7d43" opacity="0.3"/>
  <path d="M219.5 609.0 L213.8 613.3 L200.9 615.8 L186.1 614.7 L175.1 611.4 L176.4 606.8 L185.6 603.2 L200.9 602.2 L214.3 604.7 Z" fill="#b3ac97" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M184.1 606.7 Q196.9 603.4 208.6 607.2" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="183.1" cy="612.1" r="4.0" fill="#5d7d43" opacity="0.6"/>
  <circle cx="181.2" cy="612.5" r="3.5" fill="#5d7d43" opacity="0.6"/>
  <circle cx="186.7" cy="611.9" r="4.4" fill="#5d7d43" opacity="0.4"/>
  <circle cx="185.6" cy="612.2" r="4.5" fill="#5d7d43" opacity="0.6"/>
  <path d="M226.6 633.2 L218.6 638.4 L203.0 641.9 L182.5 641.2 L170.8 636.2 L172.9 630.5 L184.2 626.1 L203.1 624.2 L219.2 627.8 Z" fill="#a39c85" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M182.1 630.4 Q197.8 626.4 212.1 630.9" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="181.0" cy="634.0" r="3.0" fill="#5d7d43" opacity="0.4"/>
  <circle cx="177.8" cy="638.6" r="1.9" fill="#5d7d43" opacity="0.3"/>
  <circle cx="179.9" cy="635.0" r="2.4" fill="#5d7d43" opacity="0.4"/>
  <circle cx="180.7" cy="638.7" r="3.3" fill="#5d7d43" opacity="0.6"/>
  <use href={`#${uid}-jepunMerah`} x="-8.0" y="-8.0" width="16.0" height="16.0" transform="translate(210.7 635.2) rotate(359.5) scale(1 0.6)" opacity="1.0"/>
  <path d="M229.3 661.0 L219.2 667.5 L199.7 671.7 L176.8 669.6 L159.9 664.6 L160.8 657.4 L176.5 652.2 L199.2 651.1 L219.2 654.5 Z" fill="#bcb49e" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M174.6 657.6 Q193.4 652.8 210.5 658.2" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="173.5" cy="665.1" r="2.2" fill="#5d7d43" opacity="0.5"/>
  <circle cx="175.4" cy="661.8" r="3.8" fill="#5d7d43" opacity="0.6"/>
  <circle cx="169.1" cy="668.1" r="3.5" fill="#5d7d43" opacity="0.3"/>
  <circle cx="172.9" cy="665.1" r="3.8" fill="#5d7d43" opacity="0.4"/>
  <path d="M231.9 692.0 L220.1 699.5 L196.8 703.1 L170.6 702.2 L152.5 696.1 L150.7 687.7 L171.4 682.2 L197.2 680.1 L218.9 684.8 Z" fill="#b3ac97" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M168.1 688.0 Q190.3 682.3 210.5 688.8" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="165.8" cy="697.0" r="2.4" fill="#5d7d43" opacity="0.3"/>
  <circle cx="169.6" cy="698.7" r="4.8" fill="#5d7d43" opacity="0.4"/>
  <circle cx="167.1" cy="700.6" r="3.3" fill="#5d7d43" opacity="0.4"/>
  <circle cx="166.5" cy="693.0" r="2.5" fill="#5d7d43" opacity="0.5"/>
  <path d="M234.3 726.0 L222.1 734.5 L196.9 740.6 L163.9 738.7 L147.7 730.4 L145.1 721.3 L163.8 713.3 L196.8 711.5 L224.7 716.8 Z" fill="#a39c85" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M162.5 721.3 Q188.3 714.7 211.8 722.2" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="159.9" cy="731.6" r="4.8" fill="#5d7d43" opacity="0.3"/>
  <circle cx="154.2" cy="729.5" r="4.2" fill="#5d7d43" opacity="0.5"/>
  <circle cx="168.1" cy="729.7" r="1.7" fill="#5d7d43" opacity="0.5"/>
  <circle cx="164.0" cy="736.3" r="3.8" fill="#5d7d43" opacity="0.5"/>
  <use href={`#${uid}-jepunMerah`} x="-9.3" y="-9.3" width="18.6" height="18.6" transform="translate(209.5 728.0) rotate(141.0) scale(1 0.6)" opacity="1.0"/>
  <ellipse cx="1.5" cy="765.8" rx="62.0" ry="16.1" fill="#b7dd8e" opacity="0.2"/>
  <ellipse cx="17.7" cy="647.1" rx="63.5" ry="14.4" fill="#2e5a33" opacity="0.2"/>
  <ellipse cx="52.2" cy="799.4" rx="45.3" ry="9.7" fill="#b7dd8e" opacity="0.2"/>
  <ellipse cx="25.0" cy="786.1" rx="82.6" ry="20.2" fill="#2e5a33" opacity="0.2"/>
  <ellipse cx="325.0" cy="781.8" rx="44.5" ry="13.4" fill="#b7dd8e" opacity="0.2"/>
  <ellipse cx="145.0" cy="613.1" rx="85.7" ry="10.3" fill="#2e5a33" opacity="0.1"/>
  <ellipse cx="115.5" cy="626.4" rx="77.5" ry="12.6" fill="#b7dd8e" opacity="0.1"/>
  <ellipse cx="42.4" cy="780.5" rx="47.0" ry="17.4" fill="#2e5a33" opacity="0.2"/>
  <ellipse cx="235.3" cy="661.4" rx="80.8" ry="14.8" fill="#b7dd8e" opacity="0.1"/>
  <path d="M96.5 671.6 q3.0 -7.3 5.1 -12.1" fill="none" stroke="#2f6634" strokeWidth="1.7" strokeLinecap="round" opacity="0.6"/>
  <path d="M357.3 703.5 q-1.6 -8.0 -2.8 -13.4" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="0.7"/>
  <path d="M365.8 712.1 q-1.8 -9.3 -3.1 -15.5" fill="none" stroke="#3c7a3e" strokeWidth="1.9" strokeLinecap="round" opacity="0.7"/>
  <path d="M101.6 799.3 q-1.8 -10.8 -3.1 -17.9" fill="none" stroke="#4c8a44" strokeWidth="2.2" strokeLinecap="round" opacity="0.8"/>
  <path d="M19.4 833.2 q3.5 -12.3 6.0 -20.5" fill="none" stroke="#3c7a3e" strokeWidth="2.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M375.8 596.7 q-4.8 -5.6 -8.1 -9.4" fill="none" stroke="#2f6634" strokeWidth="1.5" strokeLinecap="round" opacity="0.8"/>
  <path d="M300.2 730.7 q1.1 -10.3 1.9 -17.2" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M369.8 595.2 q-1.1 -7.2 -1.9 -11.9" fill="none" stroke="#5d9a4c" strokeWidth="1.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M10.7 821.5 q-5.0 -10.8 -8.5 -18.1" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M289.8 816.1 q2.9 -12.3 5.0 -20.5" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M9.6 799.9 q5.0 -11.0 8.5 -18.3" fill="none" stroke="#4c8a44" strokeWidth="2.2" strokeLinecap="round" opacity="0.8"/>
  <path d="M262.5 728.5 q2.5 -8.9 4.2 -14.8" fill="none" stroke="#3c7a3e" strokeWidth="2.0" strokeLinecap="round" opacity="0.8"/>
  <path d="M356.8 748.5 q4.7 -11.4 8.0 -19.0" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M94.8 729.6 q-3.2 -10.3 -5.5 -17.1" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="1.0"/>
  <path d="M73.0 601.1 q-2.8 -5.0 -4.8 -8.4" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="1.0"/>
  <path d="M127.1 758.7 q5.3 -11.0 9.1 -18.4" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="1.0"/>
  <path d="M321.9 801.0 q-2.7 -10.6 -4.6 -17.7" fill="none" stroke="#3c7a3e" strokeWidth="2.2" strokeLinecap="round" opacity="0.7"/>
  <path d="M149.3 639.0 q0.1 -7.3 0.2 -12.2" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <path d="M292.6 692.8 q-3.6 -9.7 -6.2 -16.2" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M68.8 692.9 q3.0 -9.7 5.0 -16.2" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M356.0 673.7 q-3.2 -9.6 -5.5 -16.0" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M56.0 787.4 q5.1 -11.4 8.6 -19.1" fill="none" stroke="#2f6634" strokeWidth="2.2" strokeLinecap="round" opacity="0.7"/>
  <path d="M385.3 583.6 q2.6 -6.3 4.5 -10.5" fill="none" stroke="#5d9a4c" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M338.3 743.8 q-2.9 -10.0 -5.0 -16.7" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.8"/>
  <path d="M281.8 611.1 q-4.3 -7.2 -7.3 -12.0" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
  <path d="M350.1 795.5 q5.4 -11.1 9.2 -18.5" fill="none" stroke="#2f6634" strokeWidth="2.2" strokeLinecap="round" opacity="0.8"/>
  <path d="M60.0 715.7 q-0.8 -9.4 -1.4 -15.7" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="0.6"/>
  <path d="M384.2 749.2 q0.0 -11.3 0.0 -18.9" fill="none" stroke="#4c8a44" strokeWidth="2.0" strokeLinecap="round" opacity="1.0"/>
  <path d="M312.6 743.2 q4.3 -8.9 7.3 -14.8" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="1.0"/>
  <path d="M389.2 644.2 q2.5 -6.8 4.3 -11.4" fill="none" stroke="#5d9a4c" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <path d="M127.5 681.6 q-3.0 -7.8 -5.0 -13.0" fill="none" stroke="#2f6634" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M83.5 765.7 q2.2 -9.6 3.7 -16.1" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M342.9 697.9 q-4.9 -9.5 -8.3 -15.8" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M26.0 705.5 q0.6 -8.8 1.1 -14.7" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.7"/>
  <path d="M50.7 786.8 q4.3 -12.1 7.3 -20.2" fill="none" stroke="#4c8a44" strokeWidth="2.2" strokeLinecap="round" opacity="1.0"/>
  <path d="M347.4 705.6 q1.2 -10.6 2.1 -17.7" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="1.0"/>
  <path d="M44.8 745.3 q2.1 -9.8 3.5 -16.3" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.6"/>
  <path d="M251.2 624.3 q-0.8 -7.6 -1.4 -12.6" fill="none" stroke="#5d9a4c" strokeWidth="1.6" strokeLinecap="round" opacity="0.6"/>
  <path d="M14.1 831.0 q-2.5 -13.8 -4.3 -23.0" fill="none" stroke="#2f6634" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M104.3 689.7 q0.6 -9.3 1.0 -15.4" fill="none" stroke="#5d9a4c" strokeWidth="1.8" strokeLinecap="round" opacity="0.9"/>
  <path d="M353.5 636.7 q-4.9 -6.3 -8.3 -10.5" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.7"/>
  <path d="M39.7 646.3 q-3.2 -6.7 -5.4 -11.1" fill="none" stroke="#2f6634" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <path d="M387.8 711.2 q-3.1 -9.1 -5.3 -15.1" fill="none" stroke="#5d9a4c" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M290.7 594.8 q3.7 -6.0 6.2 -10.0" fill="none" stroke="#3c7a3e" strokeWidth="1.4" strokeLinecap="round" opacity="0.7"/>
  <path d="M317.4 820.7 q0.1 -11.3 0.1 -18.9" fill="none" stroke="#3c7a3e" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M105.9 814.9 q-2.9 -11.3 -4.9 -18.8" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M87.5 595.8 q1.7 -6.1 2.9 -10.1" fill="none" stroke="#3c7a3e" strokeWidth="1.5" strokeLinecap="round" opacity="0.8"/>
  <path d="M117.3 805.2 q1.3 -11.7 2.2 -19.4" fill="none" stroke="#3c7a3e" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M21.8 737.3 q-4.2 -9.0 -7.1 -15.0" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M322.1 741.0 q2.9 -11.3 5.0 -18.9" fill="none" stroke="#3c7a3e" strokeWidth="2.0" strokeLinecap="round" opacity="0.8"/>
  <path d="M383.0 605.3 q-2.9 -6.8 -5.0 -11.3" fill="none" stroke="#4c8a44" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
  <path d="M70.0 772.2 q-3.1 -9.7 -5.3 -16.2" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M268.8 651.4 q4.1 -8.1 7.0 -13.6" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.9"/>
  <path d="M87.5 752.6 q-4.5 -10.5 -7.6 -17.5" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.7"/>
  <path d="M360.0 596.9 q1.4 -6.4 2.4 -10.6" fill="none" stroke="#4c8a44" strokeWidth="1.5" strokeLinecap="round" opacity="0.9"/>
  <path d="M77.0 657.1 q5.1 -6.9 8.7 -11.5" fill="none" stroke="#2f6634" strokeWidth="1.7" strokeLinecap="round" opacity="0.7"/>
  <path d="M365.2 813.1 q4.8 -12.4 8.1 -20.6" fill="none" stroke="#3c7a3e" strokeWidth="2.3" strokeLinecap="round" opacity="1.0"/>
  <path d="M21.7 704.9 q4.4 -9.9 7.4 -16.5" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.9"/>
  <path d="M5.6 741.4 q1.6 -9.9 2.8 -16.4" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M120.2 644.7 q-5.1 -6.6 -8.8 -11.0" fill="none" stroke="#5d9a4c" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M328.1 694.3 q-1.0 -9.3 -1.6 -15.5" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.9"/>
  <path d="M13.0 839.3 q-0.5 -13.5 -0.8 -22.5" fill="none" stroke="#3c7a3e" strokeWidth="2.4" strokeLinecap="round" opacity="0.7"/>
  <path d="M298.6 685.5 q-1.7 -7.3 -2.9 -12.1" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M258.4 688.8 q0.6 -9.3 1.0 -15.4" fill="none" stroke="#2f6634" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M384.8 716.2 q2.2 -8.6 3.8 -14.3" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="0.6"/>
  <path d="M140.3 583.6 q3.2 -5.1 5.5 -8.5" fill="none" stroke="#3c7a3e" strokeWidth="1.4" strokeLinecap="round" opacity="0.7"/>
  <path d="M103.3 780.9 q2.7 -10.2 4.6 -17.0" fill="none" stroke="#3c7a3e" strokeWidth="2.2" strokeLinecap="round" opacity="0.7"/>
  <path d="M66.3 824.1 q2.4 -11.8 4.1 -19.7" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M29.0 654.6 q-0.1 -8.9 -0.2 -14.8" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M129.6 638.8 q3.7 -6.3 6.3 -10.5" fill="none" stroke="#5d9a4c" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M366.2 586.2 q5.4 -6.7 9.2 -11.2" fill="none" stroke="#5d9a4c" strokeWidth="1.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M265.1 677.6 q3.0 -7.7 5.1 -12.8" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M44.3 827.9 q2.9 -12.6 4.9 -20.9" fill="none" stroke="#5d9a4c" strokeWidth="2.3" strokeLinecap="round" opacity="0.7"/>
  <path d="M43.0 828.0 q-5.0 -13.3 -8.6 -22.2" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M4.3 781.2 q-2.5 -9.7 -4.3 -16.2" fill="none" stroke="#2f6634" strokeWidth="2.2" strokeLinecap="round" opacity="0.8"/>
  <path d="M107.2 726.0 q-1.2 -9.1 -2.1 -15.2" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.9"/>
  <path d="M368.6 841.1 q3.1 -11.5 5.3 -19.2" fill="none" stroke="#2f6634" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M77.7 753.4 q5.3 -11.9 9.0 -19.8" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M52.1 832.1 q2.1 -12.8 3.6 -21.3" fill="none" stroke="#4c8a44" strokeWidth="2.4" strokeLinecap="round" opacity="0.7"/>
  <path d="M139.9 684.6 q-4.6 -8.0 -7.9 -13.4" fill="none" stroke="#5d9a4c" strokeWidth="1.8" strokeLinecap="round" opacity="0.7"/>
  <path d="M38.5 736.9 q2.5 -9.9 4.2 -16.4" fill="none" stroke="#4c8a44" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M16.9 734.0 q3.7 -10.9 6.4 -18.2" fill="none" stroke="#3c7a3e" strokeWidth="2.0" strokeLinecap="round" opacity="0.6"/>
  <path d="M33.3 777.6 q1.6 -10.6 2.7 -17.6" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M121.9 703.7 q-2.0 -9.1 -3.5 -15.1" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="1.0"/>
  <path d="M377.5 633.3 q5.0 -6.9 8.4 -11.5" fill="none" stroke="#5d9a4c" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <path d="M99.2 696.9 q-0.8 -10.0 -1.3 -16.7" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M257.7 641.7 q-5.4 -7.9 -9.3 -13.1" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <path d="M331.9 631.1 q0.1 -8.6 0.1 -14.3" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.6"/>
  <path d="M324.8 672.6 q4.2 -7.6 7.2 -12.7" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.6"/>
  <path d="M121.6 569.4 q-2.8 -6.5 -4.7 -10.8" fill="none" stroke="#2f6634" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M111.1 623.8 q3.3 -5.6 5.6 -9.3" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M106.2 670.8 q-0.0 -9.5 -0.0 -15.8" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.9"/>
  <path d="M15.7 838.5 q2.4 -11.9 4.1 -19.9" fill="none" stroke="#2f6634" strokeWidth="2.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M68.8 669.3 q-1.1 -8.4 -1.9 -14.0" fill="none" stroke="#3c7a3e" strokeWidth="1.7" strokeLinecap="round" opacity="0.6"/>
  <path d="M55.4 720.9 q-2.5 -8.1 -4.3 -13.5" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="1.0"/>
  <path d="M122.5 666.6 q-1.0 -7.9 -1.6 -13.1" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.6"/>
  <path d="M371.3 598.8 q-3.5 -7.4 -5.9 -12.3" fill="none" stroke="#2f6634" strokeWidth="1.5" strokeLinecap="round" opacity="0.8"/>
  <path d="M29.8 838.7 q-3.0 -11.5 -5.1 -19.2" fill="none" stroke="#5d9a4c" strokeWidth="2.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M288.4 746.8 q1.2 -11.4 2.0 -19.0" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.7"/>
  <path d="M325.1 837.3 q-1.0 -12.5 -1.7 -20.8" fill="none" stroke="#2f6634" strokeWidth="2.4" strokeLinecap="round" opacity="1.0"/>
  <path d="M106.4 779.1 q3.7 -9.9 6.2 -16.5" fill="none" stroke="#3c7a3e" strokeWidth="2.2" strokeLinecap="round" opacity="0.9"/>
  <path d="M308.8 778.4 q-3.9 -11.0 -6.7 -18.3" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.7"/>
  <path d="M113.3 776.8 q1.3 -12.3 2.1 -20.6" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M22.8 742.8 q-1.7 -10.4 -2.8 -17.3" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M305.8 614.5 q-2.8 -6.7 -4.8 -11.2" fill="none" stroke="#3c7a3e" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
  <path d="M8.0 773.8 q3.2 -11.4 5.5 -19.0" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M26.7 705.1 q4.5 -9.9 7.6 -16.5" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M347.4 824.2 q0.5 -11.2 0.8 -18.7" fill="none" stroke="#2f6634" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M286.5 655.0 q1.1 -7.6 1.8 -12.6" fill="none" stroke="#3c7a3e" strokeWidth="1.7" strokeLinecap="round" opacity="1.0"/>
  <path d="M104.3 710.4 q-3.7 -9.2 -6.2 -15.4" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="0.7"/>
  <path d="M98.8 760.2 q-3.2 -9.9 -5.4 -16.6" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M292.5 841.0 q3.9 -14.3 6.6 -23.8" fill="none" stroke="#3c7a3e" strokeWidth="2.4" strokeLinecap="round" opacity="0.9"/>
  <path d="M288.7 620.1 q-2.7 -7.6 -4.6 -12.6" fill="none" stroke="#3c7a3e" strokeWidth="1.5" strokeLinecap="round" opacity="1.0"/>
  <path d="M32.9 718.9 q5.3 -8.5 9.0 -14.1" fill="none" stroke="#3c7a3e" strokeWidth="1.9" strokeLinecap="round" opacity="0.6"/>
  <path d="M384.7 639.9 q3.0 -7.6 5.1 -12.6" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <path d="M49.7 755.0 q5.1 -11.6 8.7 -19.3" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.7"/>
  <path d="M370.4 667.6 q-2.7 -9.4 -4.6 -15.7" fill="none" stroke="#4c8a44" strokeWidth="1.7" strokeLinecap="round" opacity="0.6"/>
  <path d="M328.1 801.0 q-5.0 -10.9 -8.5 -18.1" fill="none" stroke="#3c7a3e" strokeWidth="2.2" strokeLinecap="round" opacity="0.8"/>
  <path d="M128.4 654.0 q0.7 -6.3 1.2 -10.4" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.9"/>
  <path d="M244.0 648.6 q2.9 -6.4 4.9 -10.7" fill="none" stroke="#2f6634" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M74.1 833.9 q-4.6 -11.4 -7.9 -18.9" fill="none" stroke="#3c7a3e" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M119.0 821.9 q2.8 -12.9 4.7 -21.4" fill="none" stroke="#2f6634" strokeWidth="2.3" strokeLinecap="round" opacity="1.0"/>
  <path d="M296.5 743.9 q2.3 -11.2 4.0 -18.6" fill="none" stroke="#3c7a3e" strokeWidth="2.0" strokeLinecap="round" opacity="1.0"/>
  <path d="M281.8 564.8 q-4.2 -6.2 -7.1 -10.3" fill="none" stroke="#5d9a4c" strokeWidth="1.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M362.4 816.7 q-5.3 -12.7 -9.0 -21.2" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M375.5 810.2 q4.5 -12.4 7.7 -20.6" fill="none" stroke="#5d9a4c" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M348.0 667.0 q-3.5 -8.2 -5.9 -13.7" fill="none" stroke="#3c7a3e" strokeWidth="1.7" strokeLinecap="round" opacity="0.9"/>
  <path d="M353.4 827.5 q-0.3 -13.4 -0.5 -22.3" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M259.2 610.3 q-1.9 -6.1 -3.3 -10.2" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="0.9"/>
  <path d="M23.4 677.2 q-3.9 -9.2 -6.7 -15.4" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M327.8 825.7 q-0.6 -13.8 -1.0 -22.9" fill="none" stroke="#2f6634" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M319.7 583.7 q-0.9 -4.4 -1.5 -7.3" fill="none" stroke="#3c7a3e" strokeWidth="1.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M265.1 690.9 q-2.1 -8.1 -3.7 -13.6" fill="none" stroke="#5d9a4c" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M337.6 593.4 q-1.7 -6.9 -3.0 -11.6" fill="none" stroke="#5d9a4c" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M348.9 800.5 q0.9 -11.0 1.5 -18.3" fill="none" stroke="#4c8a44" strokeWidth="2.2" strokeLinecap="round" opacity="0.6"/>
  <path d="M304.8 828.2 q2.5 -13.8 4.3 -23.0" fill="none" stroke="#2f6634" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M17.3 811.8 q4.7 -11.5 8.1 -19.1" fill="none" stroke="#3c7a3e" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M380.6 726.9 q0.1 -9.8 0.1 -16.4" fill="none" stroke="#3c7a3e" strokeWidth="2.0" strokeLinecap="round" opacity="1.0"/>
  <path d="M284.2 813.3 q-4.9 -11.5 -8.3 -19.2" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M126.2 625.7 q0.2 -8.0 0.3 -13.3" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="0.7"/>
  <path d="M118.5 746.6 q1.3 -11.5 2.3 -19.1" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M11.1 760.4 q5.4 -11.2 9.2 -18.6" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="0.8"/>
  <path d="M321.7 811.8 q1.0 -11.5 1.6 -19.2" fill="none" stroke="#3c7a3e" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M79.4 797.8 q2.8 -11.4 4.8 -19.0" fill="none" stroke="#3c7a3e" strokeWidth="2.2" strokeLinecap="round" opacity="0.9"/>
  <path d="M35.5 591.3 q-3.7 -5.7 -6.3 -9.5" fill="none" stroke="#4c8a44" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M26.1 769.4 q-2.4 -11.4 -4.1 -18.9" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M272.2 803.6 q1.8 -13.0 3.0 -21.6" fill="none" stroke="#2f6634" strokeWidth="2.2" strokeLinecap="round" opacity="0.9"/>
  <path d="M273.1 798.3 q4.5 -12.3 7.6 -20.5" fill="none" stroke="#2f6634" strokeWidth="2.2" strokeLinecap="round" opacity="0.7"/>
  <path d="M147.2 602.0 q0.6 -7.3 1.0 -12.2" fill="none" stroke="#4c8a44" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
  <path d="M152.4 597.3 q2.8 -6.9 4.7 -11.6" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
  <path d="M16.1 648.2 q1.0 -6.2 1.6 -10.3" fill="none" stroke="#3c7a3e" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M259.9 729.9 q-4.5 -9.3 -7.7 -15.5" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.6"/>
  <path d="M49.7 666.7 q3.7 -9.5 6.2 -15.8" fill="none" stroke="#2f6634" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M67.5 762.7 q2.0 -12.0 3.4 -20.1" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M307.4 730.9 q2.6 -10.2 4.5 -17.0" fill="none" stroke="#4c8a44" strokeWidth="2.0" strokeLinecap="round" opacity="0.6"/>
  <path d="M368.3 838.1 q-3.3 -12.8 -5.5 -21.4" fill="none" stroke="#4c8a44" strokeWidth="2.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M99.9 831.7 q-2.6 -12.9 -4.4 -21.4" fill="none" stroke="#3c7a3e" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M282.3 614.9 q-1.6 -5.5 -2.8 -9.2" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="0.8"/>
  <path d="M347.0 660.8 q1.4 -8.5 2.3 -14.1" fill="none" stroke="#2f6634" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M308.3 609.5 q1.6 -7.1 2.8 -11.8" fill="none" stroke="#2f6634" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
  <path d="M128.2 771.3 q-1.5 -12.4 -2.6 -20.6" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.8"/>
  <path d="M328.1 817.2 q2.8 -12.6 4.8 -20.9" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M124.9 676.3 q-1.3 -7.2 -2.2 -12.0" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M43.2 820.2 q-3.2 -13.2 -5.5 -22.0" fill="none" stroke="#3c7a3e" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M129.4 636.2 q2.3 -8.4 3.9 -14.1" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="1.0"/>
  <path d="M343.2 559.0 q1.2 -6.6 2.1 -10.9" fill="none" stroke="#5d9a4c" strokeWidth="1.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M271.6 767.5 q2.5 -9.6 4.3 -15.9" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M253.2 643.7 q-2.9 -6.7 -4.9 -11.2" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.6"/>
  <path d="M84.2 611.2 q-2.4 -7.0 -4.0 -11.7" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
  <path d="M54.2 716.1 q2.7 -8.5 4.5 -14.1" fill="none" stroke="#5d9a4c" strokeWidth="1.9" strokeLinecap="round" opacity="0.7"/>
  <path d="M314.1 741.2 q-3.5 -9.8 -6.0 -16.4" fill="none" stroke="#4c8a44" strokeWidth="2.0" strokeLinecap="round" opacity="0.6"/>
  <path d="M386.9 717.3 q-3.1 -8.1 -5.2 -13.4" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M59.7 803.3 q-1.5 -13.2 -2.6 -22.1" fill="none" stroke="#2f6634" strokeWidth="2.2" strokeLinecap="round" opacity="0.6"/>
  <path d="M288.1 765.4 q2.8 -11.2 4.7 -18.7" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M123.0 723.3 q4.9 -11.1 8.4 -18.5" fill="none" stroke="#5d9a4c" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M109.5 843.1 q-2.6 -12.3 -4.5 -20.5" fill="none" stroke="#4c8a44" strokeWidth="2.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M297.1 629.6 q-2.8 -6.8 -4.7 -11.4" fill="none" stroke="#2f6634" strokeWidth="1.6" strokeLinecap="round" opacity="0.7"/>
  <path d="M261.7 587.2 q-2.2 -4.5 -3.8 -7.6" fill="none" stroke="#4c8a44" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M131.7 630.8 q0.5 -7.0 0.8 -11.7" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.6"/>
  <path d="M54.4 759.9 q4.3 -10.9 7.3 -18.1" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M357.6 738.4 q-3.0 -8.8 -5.1 -14.6" fill="none" stroke="#3c7a3e" strokeWidth="2.0" strokeLinecap="round" opacity="1.0"/>
  <path d="M79.6 760.7 q-3.1 -9.9 -5.2 -16.5" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M132.6 713.3 q-4.7 -8.5 -8.0 -14.1" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M297.5 753.1 q4.9 -9.5 8.3 -15.8" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.8"/>
  <path d="M286.0 669.1 q-3.8 -7.1 -6.4 -11.8" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.6"/>
  <path d="M100.0 683.3 q3.8 -8.9 6.5 -14.9" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="1.0"/>
  <path d="M43.0 761.2 q3.0 -10.6 5.0 -17.6" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.7"/>
  <path d="M43.8 775.9 q2.8 -11.3 4.7 -18.8" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M79.2 756.4 q2.4 -10.5 4.2 -17.6" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M362.8 813.3 q-2.4 -12.4 -4.0 -20.6" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="1.0"/>
  <path d="M108.2 687.5 q2.0 -10.0 3.5 -16.7" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M388.5 731.7 q-4.0 -11.1 -6.8 -18.5" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.6"/>
  <path d="M48.4 573.8 q5.1 -4.5 8.6 -7.6" fill="none" stroke="#3c7a3e" strokeWidth="1.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M360.1 587.3 q-2.0 -6.5 -3.4 -10.8" fill="none" stroke="#2f6634" strokeWidth="1.4" strokeLinecap="round" opacity="0.9"/>
  <path d="M254.8 576.4 q-1.8 -4.3 -3.1 -7.2" fill="none" stroke="#4c8a44" strokeWidth="1.4" strokeLinecap="round" opacity="0.9"/>
  <path d="M66.3 640.8 q-2.4 -8.1 -4.1 -13.5" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="1.0"/>
  <path d="M68.2 732.0 q2.2 -9.8 3.8 -16.3" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M15.9 691.0 q3.6 -7.4 6.2 -12.3" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.9"/>
  <path d="M52.6 794.2 q-5.1 -12.1 -8.6 -20.1" fill="none" stroke="#3c7a3e" strokeWidth="2.2" strokeLinecap="round" opacity="0.9"/>
  <path d="M377.0 829.9 q5.3 -11.9 9.0 -19.8" fill="none" stroke="#2f6634" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M104.3 692.4 q1.8 -8.9 3.1 -14.9" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M33.0 622.1 q3.6 -8.0 6.0 -13.3" fill="none" stroke="#2f6634" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M118.8 560.2 q3.5 -3.9 5.9 -6.4" fill="none" stroke="#4c8a44" strokeWidth="1.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M8.4 734.6 q1.1 -11.0 1.9 -18.4" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.8"/>
  <path d="M347.0 673.0 q-2.6 -9.7 -4.4 -16.2" fill="none" stroke="#3c7a3e" strokeWidth="1.7" strokeLinecap="round" opacity="0.9"/>
  <path d="M276.0 690.2 q-0.6 -8.7 -1.0 -14.5" fill="none" stroke="#2f6634" strokeWidth="1.8" strokeLinecap="round" opacity="0.7"/>
  <path d="M133.5 635.5 q-2.5 -7.0 -4.3 -11.7" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M350.5 701.7 q2.7 -7.6 4.6 -12.7" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="1.0"/>
  <path d="M265.8 721.3 q-3.7 -10.3 -6.3 -17.1" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M246.3 557.2 q-1.8 -5.7 -3.0 -9.5" fill="none" stroke="#2f6634" strokeWidth="1.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M280.5 587.5 q2.2 -7.3 3.7 -12.1" fill="none" stroke="#3c7a3e" strokeWidth="1.4" strokeLinecap="round" opacity="0.9"/>
  <path d="M38.6 616.3 q3.9 -8.2 6.6 -13.6" fill="none" stroke="#3c7a3e" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
  <path d="M88.9 788.1 q0.2 -9.9 0.3 -16.6" fill="none" stroke="#5d9a4c" strokeWidth="2.2" strokeLinecap="round" opacity="0.9"/>
  <path d="M115.3 682.2 q1.6 -8.2 2.8 -13.7" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.9"/>
  <path d="M13.9 767.1 q3.1 -11.3 5.2 -18.8" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.7"/>
  <path d="M137.1 608.6 q1.2 -5.3 2.0 -8.9" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="0.9"/>
  <path d="M278.5 803.8 q4.4 -10.4 7.4 -17.4" fill="none" stroke="#5d9a4c" strokeWidth="2.2" strokeLinecap="round" opacity="0.7"/>
  <path d="M43.2 830.4 q-0.0 -12.9 -0.1 -21.5" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M56.9 742.1 q-4.3 -8.7 -7.3 -14.6" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M33.3 781.2 q0.4 -11.2 0.7 -18.6" fill="none" stroke="#5d9a4c" strokeWidth="2.2" strokeLinecap="round" opacity="0.9"/>
  <path d="M383.5 699.2 q-0.2 -9.2 -0.3 -15.4" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.7"/>
  <path d="M262.2 625.1 q-5.4 -6.3 -9.2 -10.6" fill="none" stroke="#5d9a4c" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M11.3 614.1 q0.3 -5.4 0.4 -9.1" fill="none" stroke="#5d9a4c" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
  <path d="M339.5 657.7 q5.2 -7.9 8.8 -13.2" fill="none" stroke="#4c8a44" strokeWidth="1.7" strokeLinecap="round" opacity="0.9"/>
  <path d="M94.9 621.1 q-4.3 -5.9 -7.3 -9.9" fill="none" stroke="#2f6634" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
  <path d="M51.0 772.7 q-2.5 -10.8 -4.2 -18.0" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M39.1 842.7 q-0.0 -12.0 -0.1 -20.0" fill="none" stroke="#3c7a3e" strokeWidth="2.4" strokeLinecap="round" opacity="0.9"/>
  <path d="M123.9 624.6 q4.4 -7.2 7.5 -12.0" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.6"/>
  <path d="M353.2 642.5 q3.4 -7.0 5.7 -11.7" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M127.9 728.0 q-3.6 -9.3 -6.0 -15.5" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="1.0"/>
  <path d="M354.4 691.2 q-1.0 -10.0 -1.8 -16.6" fill="none" stroke="#5d9a4c" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M43.9 740.9 q-4.1 -10.8 -6.9 -18.0" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.8"/>
  <path d="M148.2 618.9 q-3.3 -6.8 -5.7 -11.4" fill="none" stroke="#3c7a3e" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
  <path d="M111.7 756.3 q-0.1 -11.2 -0.2 -18.6" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-11.0" y="-11.0" width="21.9" height="21.9" transform="translate(184.4 644.2) rotate(24.9) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-14.5" y="-14.5" width="29.0" height="29.0" transform="translate(101.6 797.1) rotate(191.4) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-13.9" y="-13.9" width="27.9" height="27.9" transform="translate(35.0 795.3) rotate(242.9) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-11.6" y="-11.6" width="23.3" height="23.3" transform="translate(107.7 693.1) rotate(244.4) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-15.8" y="-15.8" width="31.6" height="31.6" transform="translate(352.1 825.8) rotate(78.6) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-11.2" y="-11.2" width="22.5" height="22.5" transform="translate(223.8 657.9) rotate(302.0) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-15.2" y="-15.2" width="30.5" height="30.5" transform="translate(348.4 787.5) rotate(327.6) scale(1 0.5)" opacity="1.0"/>
  <use href={`#${uid}-jepunMerah`} x="-15.2" y="-15.2" width="30.5" height="30.5" transform="translate(170.6 792.7) rotate(175.9) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunMerah`} x="-15.1" y="-15.1" width="30.2" height="30.2" transform="translate(283.6 807.3) rotate(54.7) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-11.9" y="-11.9" width="23.7" height="23.7" transform="translate(366.7 673.9) rotate(7.0) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-15.2" y="-15.2" width="30.4" height="30.4" transform="translate(156.7 837.6) rotate(178.6) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-12.8" y="-12.8" width="25.6" height="25.6" transform="translate(135.4 740.6) rotate(155.0) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-9.8" y="-9.8" width="19.6" height="19.6" transform="translate(296.0 680.1) rotate(306.0) scale(1 0.5)" opacity="0.8"/>
  <use href={`#${uid}-jepunMerah`} x="-11.9" y="-11.9" width="23.8" height="23.8" transform="translate(12.2 737.9) rotate(202.9) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-16.5" y="-16.5" width="33.0" height="33.0" transform="translate(210.3 820.3) rotate(38.2) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-15.2" y="-15.2" width="30.5" height="30.5" transform="translate(280.8 834.2) rotate(253.8) scale(1 0.5)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-12.9" y="-12.9" width="25.8" height="25.8" transform="translate(249.0 742.6) rotate(176.3) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-12.4" y="-12.4" width="24.9" height="24.9" transform="translate(230.3 687.7) rotate(254.6) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunMerah`} x="-14.6" y="-14.6" width="29.1" height="29.1" transform="translate(302.4 787.7) rotate(108.4) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunMerah`} x="-10.6" y="-10.6" width="21.2" height="21.2" transform="translate(324.2 686.7) rotate(27.8) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-15.6" y="-15.6" width="31.3" height="31.3" transform="translate(328.9 842.3) rotate(149.1) scale(1 0.7)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-7.7" y="-7.7" width="15.4" height="15.4" transform="translate(184.3 607.9) rotate(177.4) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-15.4" y="-15.4" width="30.8" height="30.8" transform="translate(359.3 808.7) rotate(105.8) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-15.2" y="-15.2" width="30.4" height="30.4" transform="translate(21.1 791.3) rotate(172.8) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-14.4" y="-14.4" width="28.9" height="28.9" transform="translate(357.2 762.0) rotate(312.5) scale(1 0.6)" opacity="0.8"/>
  <use href={`#${uid}-jepunPutih`} x="-14.2" y="-14.2" width="28.4" height="28.4" transform="translate(231.9 752.7) rotate(157.5) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-10.0" y="-10.0" width="20.0" height="20.0" transform="translate(150.0 612.8) rotate(8.9) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunMerah`} x="-15.5" y="-15.5" width="30.9" height="30.9" transform="translate(179.5 832.3) rotate(149.4) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(187.9 708.2) rotate(251.2) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-14.8" y="-14.8" width="29.7" height="29.7" transform="translate(116.3 835.4) rotate(112.9) scale(1 0.5)" opacity="1.0"/>
  <g ref={kabutRef(1)} data-fase="2.1">
   <g filter={`url(#${uid}-kabutBlur)`} opacity="0.34">
    <ellipse cx="16.3" cy="596.0" rx="114.1" ry="26.4" fill="#fffdf0"/>
    <ellipse cx="149.2" cy="600.2" rx="89.2" ry="22.7" fill="#fffdf0"/>
    <ellipse cx="251.0" cy="595.8" rx="94.4" ry="26.3" fill="#fffdf0"/>
    <ellipse cx="355.0" cy="592.3" rx="89.2" ry="24.7" fill="#fffdf0"/>
   </g>
  </g>
  <g ref={kabutRef(2)} data-fase="4.0">
   <g filter={`url(#${uid}-kabutBlur)`} opacity="0.26">
    <ellipse cx="26.4" cy="454.1" rx="76.3" ry="27.0" fill="#fffdf0"/>
    <ellipse cx="146.9" cy="446.5" rx="116.5" ry="24.3" fill="#fffdf0"/>
    <ellipse cx="239.9" cy="452.7" rx="105.3" ry="18.4" fill="#fffdf0"/>
    <ellipse cx="356.1" cy="458.5" rx="94.6" ry="25.8" fill="#fffdf0"/>
   </g>
  </g>
  <g opacity=".92">
   <path d="M400.8 114.4 L351.1 144.8 L307.2 154.2 L268.8 143.4 L267.2 148.6 L304.8 161.8 L352.9 155.2 L407.2 125.6 Z" fill="#5d4632"/>
   <path d="M352.9 155.2 L304.8 161.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M350.1 145.1 Q352.0 152.0 353.9 154.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="351.2" cy="148.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M306.2 154.0 Q306.0 160.0 305.8 162.0" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="306.1" cy="156.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(268.0 146.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-14.6" y="-54.9" width="29.3" height="54.9" transform="rotate(-36.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.4" y="-42.6" width="24.8" height="42.6" transform="rotate(-10.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-56.0" width="26.1" height="56.0" transform="rotate(16.0)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-12.1" y="-50.4" width="24.2" height="50.4" transform="rotate(42.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-44.5" width="26.0" height="44.5" transform="rotate(68.0)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-15.3" y="-15.3" width="30.6" height="30.6" transform="translate(262.9 140.9) rotate(-22.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.5" y="-11.5" width="22.9" height="22.9" transform="translate(279.9 151.1) rotate(32.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(279.9 132.4) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(254.4 137.5) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(348.0 152.0) scale(0.7)">
    <use href={`#${uid}-daun`} x="-12.7" y="-42.8" width="25.3" height="42.8" transform="rotate(-12.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-40.6" width="26.0" height="40.6" transform="rotate(16.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-15.2" y="-46.4" width="30.3" height="46.4" transform="rotate(44.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.3" y="-54.2" width="28.6" height="54.2" transform="rotate(72.0)" opacity="1.0"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-10.8" y="-10.8" width="21.6" height="21.6" transform="translate(348.0 149.1) rotate(16.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(358.1 140.5) rotate(28) scale(0.7)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(336.5 144.8) rotate(-34) scale(0.7)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
  </g>
 </g>
  );
}

function KupuKupu({ kupuWrapRef, kupuRef, wingRef }: { kupuWrapRef: GRef; kupuRef: GRef; wingRef: IndexedGRef }) {
  return (
 <g ref={kupuWrapRef}opacity="0">
  <g ref={kupuRef}>
   <g ref={wingRef(0)} data-side="-1">
    <path d="M0 -6 C -16.0 -30, -40.0 -42, -52.0 -34 C -60.0 -28, -52.0 -8, -34.0 2 C -20.0 9, -6.0 6, 0 2 Z" fill="#4a3423" stroke="#2c1d12" strokeWidth="1.6"/>
    <path d="M-8.0 -8 C -22.0 -24, -38.0 -32, -48.0 -30 C -40.0 -16, -26.0 -6, -12.0 -2 Z" fill="#f0e2bc" opacity=".92"/>
    <circle cx="-46.0" cy="-20.0" r="3.2" fill="#f6ecd2"/>
    <circle cx="-38.0" cy="-8.0" r="2.6" fill="#f6ecd2"/>
    <circle cx="-28.0" cy="1.0" r="2.2" fill="#f6ecd2"/>
    <path d="M0 4 C -20.0 2, -38.0 10, -40.0 24 C -41.0 34, -34.0 40, -27.0 40 L -31.0 52 L -21.0 43 C -10.0 42, -2.0 30, 0 16 Z" fill="#54391f" stroke="#2c1d12" strokeWidth="1.6"/>
    <path d="M-6.0 10 C -18.0 8, -30.0 14, -32.0 24 C -22.0 26, -12.0 20, -6.0 16 Z" fill="#e8d9ae" opacity=".9"/>
    <circle cx="-27.0" cy="33" r="4.6" fill="#d96f32"/>
    <circle cx="-27.0" cy="33" r="2.2" fill="#2c1d12"/>
    <path d="M0 0 C -18.0 -12, -34.0 -22, -48.0 -30 M0 6 C -16.0 12, -28.0 20, -36.0 30" fill="none" stroke="#2c1d12" strokeWidth="1" opacity=".55"/>
   </g>
   <g ref={wingRef(1)} data-side="1">
    <path d="M0 -6 C 16.0 -30, 40.0 -42, 52.0 -34 C 60.0 -28, 52.0 -8, 34.0 2 C 20.0 9, 6.0 6, 0 2 Z" fill="#4a3423" stroke="#2c1d12" strokeWidth="1.6"/>
    <path d="M8.0 -8 C 22.0 -24, 38.0 -32, 48.0 -30 C 40.0 -16, 26.0 -6, 12.0 -2 Z" fill="#f0e2bc" opacity=".92"/>
    <circle cx="46.0" cy="-20.0" r="3.2" fill="#f6ecd2"/>
    <circle cx="38.0" cy="-8.0" r="2.6" fill="#f6ecd2"/>
    <circle cx="28.0" cy="1.0" r="2.2" fill="#f6ecd2"/>
    <path d="M0 4 C 20.0 2, 38.0 10, 40.0 24 C 41.0 34, 34.0 40, 27.0 40 L 31.0 52 L 21.0 43 C 10.0 42, 2.0 30, 0 16 Z" fill="#54391f" stroke="#2c1d12" strokeWidth="1.6"/>
    <path d="M6.0 10 C 18.0 8, 30.0 14, 32.0 24 C 22.0 26, 12.0 20, 6.0 16 Z" fill="#e8d9ae" opacity=".9"/>
    <circle cx="27.0" cy="33" r="4.6" fill="#d96f32"/>
    <circle cx="27.0" cy="33" r="2.2" fill="#2c1d12"/>
    <path d="M0 0 C 18.0 -12, 34.0 -22, 48.0 -30 M0 6 C 16.0 12, 28.0 20, 36.0 30" fill="none" stroke="#2c1d12" strokeWidth="1" opacity=".55"/>
   </g>
   <path d="M0 -14 C 3.4 -4, 3.6 14, 1.6 34 C .8 40, -.8 40, -1.6 34 C -3.6 14, -3.4 -4, 0 -14 Z" fill="#33241a"/>
   <path d="M-3 -4 Q0 -1.6 3 -4" fill="none" stroke="#5d4632" strokeWidth="1.2"/>
   <path d="M-3 4 Q0 6.4 3 4" fill="none" stroke="#5d4632" strokeWidth="1.2"/>
   <path d="M-3 12 Q0 14.4 3 12" fill="none" stroke="#5d4632" strokeWidth="1.2"/>
   <path d="M-3 20 Q0 22.4 3 20" fill="none" stroke="#5d4632" strokeWidth="1.2"/>
   <path d="M-3 28 Q0 30.4 3 28" fill="none" stroke="#5d4632" strokeWidth="1.2"/>
   <circle cx="0" cy="-17" r="5.4" fill="#33241a"/>
   <circle cx="-3" cy="-18.5" r="2.1" fill="#17100b"/>
   <circle cx="3" cy="-18.5" r="2.1" fill="#17100b"/>
   <circle cx="-3.7" cy="-19.4" r=".7" fill="#fff"/>
   <circle cx="2.3" cy="-19.4" r=".7" fill="#fff"/>
   <path d="M-2 -21 C -9 -32, -16 -38, -24 -40 M2 -21 C 9 -32, 16 -38, 24 -40" fill="none" stroke="#33241a" strokeWidth="1.7" strokeLinecap="round"/>
   <circle cx="-25" cy="-40" r="2.6" fill="#33241a"/>
   <circle cx="25" cy="-40" r="2.6" fill="#33241a"/>
   <path d="M-3 2 q-9 5 -13 13 M3 2 q9 5 13 13 M-3 12 q-8 7 -10 15 M3 12 q8 7 10 15" fill="none" stroke="#33241a" strokeWidth="1.5" strokeLinecap="round"/>
  </g>
 </g>
  );
}

function LapisanGerbang({ uid, pohonGerbangRef, kiriRef, kananRef, tanggaRef, canangRef, janurRef }: { uid: string; pohonGerbangRef: GRef; kiriRef: GRef; kananRef: GRef; tanggaRef: GRef; canangRef: GRef; janurRef: GRef }) {
  return (
 <g>
  <ellipse cx="168" cy="748" rx="215" ry="26" fill="#2e5a33" opacity=".26"/>
  <g ref={pohonGerbangRef}>
   <ellipse cx="42.6" cy="750.0" rx="77.0" ry="11.4" fill="#2e5a33" opacity=".3"/>
   <path d="M41.5 747.6 L45.4 683.2 L32.6 632.3 L42.9 583.9 L25.8 579.4 L11.1 626.7 L19.1 688.1 L10.5 744.4 Z" fill="#5d4632"/>
   <path d="M19.1 688.1 L11.1 626.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M45.6 685.2 Q32.2 687.7 18.9 686.2" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="37.6" cy="685.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M32.9 629.7 Q21.8 631.5 10.7 629.3" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="26.3" cy="629.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M40.4 576.8 L13.4 547.0 L-30.4 524.4 L-34.0 530.8 L7.8 556.9 L28.2 586.5 Z" fill="#5d4632"/>
   <path d="M7.8 556.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M14.2 547.5 Q10.6 553.9 7.0 556.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="12.1" cy="550.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M-29.3 525.9 L-39.0 511.0 L-47.8 505.3 L-50.0 508.3 L-42.1 515.1 L-35.2 529.3 Z" fill="#5d4632"/>
   <path d="M-42.1 515.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-38.5 511.4 Q-40.6 515.0 -42.6 514.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-39.7" cy="512.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M-28.9 527.8 L-28.6 510.2 L-28.4 500.8 L-32.0 500.4 L-33.8 509.6 L-35.6 527.4 Z" fill="#5d4632"/>
   <path d="M-33.8 509.6" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-28.6 510.1 Q-31.2 511.9 -33.8 509.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-30.2" cy="510.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M-29.5 529.6 L-21.8 517.5 L-12.8 512.6 L-14.3 509.3 L-23.9 512.7 L-34.9 525.6 Z" fill="#5d4632"/>
   <path d="M-23.9 512.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-21.2 517.1 Q-22.9 517.1 -24.6 513.2" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-22.2" cy="515.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M42.0 580.3 L31.3 534.0 L6.2 498.6 L0.1 502.5 L21.7 540.2 L26.6 583.0 Z" fill="#5d4632"/>
   <path d="M21.7 540.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M31.9 535.0 Q26.5 539.1 21.2 539.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="28.7" cy="536.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M6.1 498.9 L-3.6 483.9 L-12.4 478.3 L-14.6 481.2 L-6.8 488.1 L0.2 502.2 Z" fill="#5d4632"/>
   <path d="M-6.8 488.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-3.2 484.4 Q-5.2 488.0 -7.2 487.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-4.4" cy="485.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M6.5 500.8 L6.7 483.2 L7.0 473.7 L3.4 473.3 L1.6 482.6 L-0.3 500.4 Z" fill="#5d4632"/>
   <path d="M1.6 482.6" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M6.8 483.1 Q4.2 484.9 1.6 482.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="5.2" cy="483.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M5.8 502.6 L13.5 490.5 L22.6 485.6 L21.1 482.3 L11.4 485.7 L0.4 498.5 Z" fill="#5d4632"/>
   <path d="M11.4 485.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M14.2 490.0 Q12.5 490.1 10.8 486.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="13.2" cy="488.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M42.1 581.6 L39.5 532.5 L46.2 490.9 L39.1 489.4 L28.3 530.2 L26.5 581.7 Z" fill="#5d4632"/>
   <path d="M28.3 530.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M39.6 531.9 Q33.9 533.3 28.2 530.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="36.2" cy="531.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M45.6 488.5 L35.9 473.5 L27.1 467.9 L24.9 470.8 L32.8 477.7 L39.7 491.8 Z" fill="#5d4632"/>
   <path d="M32.8 477.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M36.4 474.0 Q34.3 477.6 32.3 477.2" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="35.1" cy="475.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M46.0 490.4 L46.3 472.8 L46.5 463.3 L42.9 462.9 L41.1 472.2 L39.3 490.0 Z" fill="#5d4632"/>
   <path d="M41.1 472.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M46.3 472.7 Q43.7 474.5 41.1 472.3" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="44.7" cy="472.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M45.3 492.2 L53.1 480.1 L62.1 475.2 L60.6 471.9 L50.9 475.3 L39.9 488.1 Z" fill="#5d4632"/>
   <path d="M50.9 475.3" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M53.7 479.6 Q52.0 479.7 50.3 475.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="52.7" cy="478.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M41.5 584.7 L55.9 544.3 L84.9 509.2 L79.5 504.4 L47.4 536.7 L27.1 578.6 Z" fill="#5d4632"/>
   <path d="M47.4 536.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M56.5 543.6 Q51.7 542.5 46.9 537.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="53.6" cy="541.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M85.1 505.1 L75.4 490.2 L66.6 484.5 L64.4 487.5 L72.3 494.3 L79.2 508.5 Z" fill="#5d4632"/>
   <path d="M72.3 494.3" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M75.9 490.6 Q73.8 494.2 71.8 493.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="74.7" cy="491.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M85.5 507.0 L85.8 489.4 L86.0 480.0 L82.4 479.6 L80.6 488.8 L78.8 506.6 Z" fill="#5d4632"/>
   <path d="M80.6 488.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M85.8 489.3 Q83.2 491.1 80.6 488.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="84.2" cy="489.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M84.9 508.8 L92.6 496.7 L101.6 491.8 L100.1 488.5 L90.5 491.9 L79.5 504.8 Z" fill="#5d4632"/>
   <path d="M90.5 491.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M93.2 496.3 Q91.5 496.3 89.8 492.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="92.2" cy="495.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M39.0 587.9 L66.9 564.1 L112.6 543.5 L109.9 536.7 L62.7 553.5 L29.6 575.4 Z" fill="#5d4632"/>
   <path d="M62.7 553.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M67.5 563.8 Q64.8 560.8 62.1 553.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="65.9" cy="560.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M114.2 538.4 L104.5 523.4 L95.7 517.8 L93.5 520.7 L101.4 527.6 L108.3 541.8 Z" fill="#5d4632"/>
   <path d="M101.4 527.6" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M105.0 523.9 Q103.0 527.5 100.9 527.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="103.8" cy="524.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M114.7 540.3 L114.9 522.7 L115.2 513.2 L111.6 512.8 L109.7 522.1 L107.9 539.9 Z" fill="#5d4632"/>
   <path d="M109.7 522.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M114.9 522.6 Q112.3 524.4 109.7 522.2" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="113.4" cy="522.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M114.0 542.1 L121.7 530.0 L130.7 525.1 L129.3 521.8 L119.6 525.2 L108.6 538.1 Z" fill="#5d4632"/>
   <path d="M119.6 525.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M122.4 529.5 Q120.6 529.6 118.9 525.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="121.3" cy="528.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(-48.9 506.8) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.1" y="-50.1" width="22.1" height="50.1" transform="rotate(-58.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.8" y="-42.4" width="27.7" height="42.4" transform="rotate(-34.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-54.1" width="25.7" height="54.1" transform="rotate(20.8)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-15.1" y="-50.0" width="30.1" height="50.0" transform="rotate(61.7)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(-40.8 497.1) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(-58.6 501.9) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-37.5 493.8) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-61.9 498.7) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-30.2 500.6) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.1" y="-42.3" width="22.1" height="42.3" transform="rotate(-29.2)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.3" y="-55.6" width="24.6" height="55.6" transform="rotate(36.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.0" y="-43.1" width="24.0" height="43.1" transform="rotate(55.8)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-12.2" y="-12.2" width="24.3" height="24.3" transform="translate(-25.3 489.2) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-18.8 487.6) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-43.1 492.4) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-13.5 511.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.9" y="-54.5" width="23.8" height="54.5" transform="rotate(-30.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-15.4" y="-44.9" width="30.7" height="44.9" transform="rotate(-4.5)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.5" y="-53.4" width="29.1" height="53.4" transform="rotate(31.2)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.0" y="-49.9" width="24.0" height="49.9" transform="rotate(61.1)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(-5.4 501.2) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(-23.3 506.1) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-2.2 498.0) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-26.5 502.8) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-13.5 479.8) scale(0.8)">
    <use href={`#${uid}-daun`} x="-14.1" y="-50.3" width="28.2" height="50.3" transform="rotate(-25.2)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.9" y="-55.1" width="23.8" height="55.1" transform="rotate(-10.6)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.1" y="-51.8" width="22.2" height="51.8" transform="rotate(7.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.4" y="-43.4" width="24.9" height="43.4" transform="rotate(32.5)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.3" y="-56.2" width="30.6" height="56.2" transform="rotate(61.3)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-12.2" y="-12.2" width="24.3" height="24.3" transform="translate(-8.7 468.4) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-2.2 466.8) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-26.5 471.6) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(5.2 473.5) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.7" y="-51.9" width="23.5" height="51.9" transform="rotate(-60.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-49.8" width="26.7" height="49.8" transform="rotate(-37.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.3" y="-40.9" width="22.6" height="40.9" transform="rotate(-3.4)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-15.1" y="-52.1" width="30.1" height="52.1" transform="rotate(6.5)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.1" y="-43.6" width="24.2" height="43.6" transform="rotate(43.6)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.2" y="-51.5" width="24.5" height="51.5" transform="rotate(65.1)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(13.3 463.8) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(-4.5 468.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(16.6 460.5) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-7.8 465.4) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(21.8 483.9) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.5" y="-55.9" width="25.0" height="55.9" transform="rotate(-50.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.3" y="-41.5" width="30.7" height="41.5" transform="rotate(-24.5)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.9" y="-51.4" width="27.8" height="51.4" transform="rotate(-3.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.4" y="-50.7" width="28.7" height="50.7" transform="rotate(19.3)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-13.9" y="-50.7" width="27.9" height="50.7" transform="rotate(44.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.2" y="-42.3" width="28.4" height="42.3" transform="rotate(54.2)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-12.2" y="-12.2" width="24.3" height="24.3" transform="translate(26.7 472.6) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(33.2 470.9) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(8.9 475.8) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(26.0 469.4) scale(0.8)">
    <use href={`#${uid}-daun`} x="-13.8" y="-40.8" width="27.6" height="40.8" transform="rotate(-53.9)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-51.8" width="26.5" height="51.8" transform="rotate(-28.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.3" y="-51.1" width="30.7" height="51.1" transform="rotate(-9.7)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.2" y="-50.9" width="24.4" height="50.9" transform="rotate(43.3)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(34.1 459.6) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(16.3 464.5) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(37.4 456.4) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(13.0 461.2) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(44.7 463.1) scale(0.8)">
    <use href={`#${uid}-daun`} x="-13.7" y="-52.9" width="27.4" height="52.9" transform="rotate(-59.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.8" y="-54.7" width="29.5" height="54.7" transform="rotate(-31.7)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.8" y="-50.6" width="23.7" height="50.6" transform="rotate(-16.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.1" y="-50.6" width="24.2" height="50.6" transform="rotate(19.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.5" y="-40.4" width="29.1" height="40.4" transform="rotate(32.7)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-15.1" y="-55.4" width="30.2" height="55.4" transform="rotate(62.3)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-12.2" y="-12.2" width="24.3" height="24.3" transform="translate(49.6 451.8) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(56.1 450.1) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(31.7 455.0) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(61.4 473.5) scale(0.8)">
    <use href={`#${uid}-daun`} x="-13.0" y="-40.2" width="25.9" height="40.2" transform="rotate(-50.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.4" y="-40.4" width="30.7" height="40.4" transform="rotate(-31.8)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.2" y="-52.6" width="28.5" height="52.6" transform="rotate(-14.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.6" y="-48.2" width="25.2" height="48.2" transform="rotate(7.4)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.2" y="-57.0" width="28.5" height="57.0" transform="rotate(38.5)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.6" y="-45.7" width="25.2" height="45.7" transform="rotate(52.7)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(69.5 463.8) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(51.6 468.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(72.7 460.5) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(48.4 465.4) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(65.5 486.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-14.6" y="-45.3" width="29.2" height="45.3" transform="rotate(-62.2)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.5" y="-56.3" width="29.0" height="56.3" transform="rotate(-8.6)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.1" y="-53.9" width="24.2" height="53.9" transform="rotate(21.4)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.5" y="-40.7" width="29.0" height="40.7" transform="rotate(44.5)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.8" y="-45.2" width="27.7" height="45.2" transform="rotate(62.7)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-12.2" y="-12.2" width="24.3" height="24.3" transform="translate(70.4 474.6) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(76.9 473.0) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(52.5 477.9) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(84.2 479.8) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.3" y="-53.8" width="22.6" height="53.8" transform="rotate(-39.3)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.8" y="-42.8" width="27.5" height="42.8" transform="rotate(-14.9)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.8" y="-55.7" width="23.5" height="55.7" transform="rotate(33.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.8" y="-40.4" width="25.6" height="40.4" transform="rotate(62.1)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(92.4 470.0) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(74.5 474.9) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(95.6 466.8) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(71.3 471.6) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(100.9 490.2) scale(0.8)">
    <use href={`#${uid}-daun`} x="-15.2" y="-43.3" width="30.4" height="43.3" transform="rotate(-24.9)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.8" y="-49.2" width="25.7" height="49.2" transform="rotate(-16.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.0" y="-55.5" width="23.9" height="55.5" transform="rotate(18.5)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.2" y="-44.6" width="30.5" height="44.6" transform="rotate(30.7)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.9" y="-53.0" width="29.9" height="53.0" transform="rotate(63.6)" opacity="0.6"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-12.2" y="-12.2" width="24.3" height="24.3" transform="translate(105.7 478.8) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(112.2 477.2) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(87.9 482.0) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(94.6 519.3) scale(0.8)">
    <use href={`#${uid}-daun`} x="-15.1" y="-50.3" width="30.1" height="50.3" transform="rotate(-49.5)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.7" y="-47.5" width="27.5" height="47.5" transform="rotate(-38.9)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.1" y="-45.6" width="22.2" height="45.6" transform="rotate(-5.3)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-52.4" width="26.5" height="52.4" transform="rotate(15.8)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-51.7" width="25.8" height="51.7" transform="rotate(44.7)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-53.4" width="26.0" height="53.4" transform="rotate(58.4)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(102.8 509.5) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(84.9 514.4) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(106.0 506.3) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(81.7 511.2) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(113.4 513.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.4" y="-53.4" width="24.8" height="53.4" transform="rotate(-55.8)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.4" y="-47.8" width="28.9" height="47.8" transform="rotate(-34.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.3" y="-46.5" width="24.5" height="46.5" transform="rotate(-11.8)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.0" y="-40.8" width="27.9" height="40.8" transform="rotate(31.7)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.9" y="-50.5" width="27.8" height="50.5" transform="rotate(55.4)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-12.2" y="-12.2" width="24.3" height="24.3" transform="translate(118.2 501.7) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(124.7 500.1) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(100.4 504.9) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(130.0 523.4) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.9" y="-48.9" width="25.8" height="48.9" transform="rotate(-58.7)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.4" y="-44.0" width="28.8" height="44.0" transform="rotate(-11.4)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-15.3" y="-56.0" width="30.6" height="56.0" transform="rotate(36.4)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.1" y="-41.3" width="26.1" height="41.3" transform="rotate(65.4)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.8" y="-13.8" width="27.6" height="27.6" transform="translate(138.1 513.7) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.4" y="-11.4" width="22.7" height="22.7" transform="translate(120.3 518.6) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(141.4 510.5) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(117.0 515.3) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
  </g>
  <g ref={kiriRef}>
   <path d="M147.0 712.0 L147.0 644.0 L147.0 638.0 L148.0 589.0 L150.0 584.0 L152.0 540.0 L154.0 535.0 L156.0 496.0 L158.0 491.0 L160.0 455.0 L162.0 450.0 L164.0 417.0 L166.0 412.0 L168.0 382.0 L170.0 377.0 L172.0 349.0 L174.0 343.0 L176.0 317.0 L178.0 311.0 L180.0 288.0 L185.0 274.0 L184.0 261.0 L178.0 247.0 L164.0 258.0 L152.0 276.0 L135.0 288.0 L135.0 311.0 L125.0 317.0 L125.0 343.0 L113.0 349.0 L113.0 377.0 L101.0 382.0 L101.0 412.0 L87.0 417.0 L87.0 450.0 L72.0 455.0 L72.0 491.0 L55.0 496.0 L55.0 535.0 L38.0 540.0 L38.0 584.0 L22.0 589.0 L22.0 638.0 L6.0 644.0 L4.0 712.0 Z" fill={`url(#${uid}-grad-batuL)`} stroke="#57523f" strokeWidth="2.2" strokeLinejoin="round"/>
   <path d="M147.0 712.0 L147.0 644.0 L147.0 638.0 L148.0 589.0 L150.0 584.0 L152.0 540.0 L154.0 535.0 L156.0 496.0 L158.0 491.0 L160.0 455.0 L162.0 450.0 L164.0 417.0 L166.0 412.0 L168.0 382.0 L170.0 377.0 L172.0 349.0 L174.0 343.0 L176.0 317.0 L178.0 311.0 L180.0 288.0 L185.0 274.0 L184.0 261.0 L178.0 247.0 L172.0 300.0 L168.0 318.0 L167.0 288.0 L165.0 311.0 L163.0 317.0 L161.0 343.0 L159.0 349.0 L157.0 377.0 L155.0 382.0 L153.0 412.0 L151.0 417.0 L149.0 450.0 L147.0 455.0 L145.0 491.0 L143.0 496.0 L141.0 535.0 L139.0 540.0 L137.0 584.0 L135.0 589.0 L134.0 638.0 Z" fill="#ddd3ba" opacity=".85"/>
   <path d="M134.0 638.0 L135.0 589.0 L137.0 584.0 L139.0 540.0 L141.0 535.0 L143.0 496.0 L145.0 491.0 L147.0 455.0 L149.0 450.0 L151.0 417.0 L153.0 412.0 L155.0 382.0 L157.0 377.0 L159.0 349.0 L161.0 343.0 L163.0 317.0 L165.0 311.0 L167.0 288.0" fill="none" stroke="#6f6a58" strokeWidth="1.4" opacity=".6"/>
   <path d="M6.0 644.0 L134.0 644.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M6.0 647.5 L134.0 647.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M22.0 589.0 L135.0 589.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M22.0 592.5 L135.0 592.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M38.0 540.0 L139.0 540.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M38.0 543.5 L139.0 543.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M55.0 496.0 L143.0 496.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M55.0 499.5 L143.0 499.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M72.0 455.0 L147.0 455.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M72.0 458.5 L147.0 458.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M87.0 417.0 L151.0 417.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M87.0 420.5 L151.0 420.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M101.0 382.0 L155.0 382.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M101.0 385.5 L155.0 385.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M113.0 349.0 L159.0 349.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M113.0 352.5 L159.0 352.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M125.0 317.0 L163.0 317.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M125.0 320.5 L163.0 320.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <rect x="34.0" y="645.0" width="98.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="38.0" y="649.0" width="90.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 83.0 672)">
    <g transform="translate(83.0 672.0) scale(0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="48.0" y="583.0" width="86.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="52.0" y="587.0" width="78.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 91.0 610)">
    <g transform="translate(91.0 610.0) scale(-0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="62.0" y="530.0" width="76.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="66.0" y="534.0" width="68.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 100.0 557)">
    <g transform="translate(100.0 557.0) scale(0.9 0.9)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="78.0" y="484.0" width="64.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="82.0" y="488.0" width="56.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 110.0 511)">
    <g transform="translate(110.0 511.0) scale(0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="94.0" y="451.0" width="52.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="98.0" y="455.0" width="44.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 120.0 469)">
    <g transform="translate(120.0 469.0) scale(-0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="106.0" y="413.0" width="44.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="110.0" y="417.0" width="36.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 128.0 431)">
    <g transform="translate(128.0 431.0) scale(0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="118.0" y="379.0" width="36.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="122.0" y="383.0" width="28.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 136.0 397)">
    <g transform="translate(136.0 397.0) scale(-0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="128.0" y="347.0" width="30.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="132.0" y="351.0" width="22.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 143.0 365)">
    <g transform="translate(143.0 365.0) scale(0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="140.0" y="319.0" width="22.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="144.0" y="323.0" width="14.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 151.0 337)">
    <g transform="translate(151.0 337.0) scale(0.4 0.4)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <path d="M13.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M26.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M39.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M52.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M65.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M78.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M91.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M104.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M117.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M29.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M42.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M55.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M68.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M81.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M94.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M107.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M120.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M45.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M58.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M71.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M84.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M97.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M110.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M123.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M62.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M75.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M88.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M101.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M114.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M127.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M79.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M92.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M105.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M118.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M131.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M94.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M107.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M120.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M133.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M108.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M121.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M134.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M147.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M120.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M133.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M146.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M159.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M132.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M145.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M158.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M171.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M139.0 304.9 h74.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M129.0 319.0 h70.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M129.0 335.3 h60.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M117.0 348.4 h61.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M117.0 365.8 h71.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M105.0 382.3 h46.6" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M105.0 398.4 h65.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M105.0 412.9 h61.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M91.0 429.1 h72.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M91.0 445.8 h73.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M76.0 461.5 h58.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M76.0 479.6 h74.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M59.0 495.5 h52.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M59.0 508.2 h54.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M59.0 526.1 h64.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M42.0 540.5 h73.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M42.0 560.2 h55.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M42.0 573.5 h68.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 590.8 h51.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 607.8 h47.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 624.3 h67.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 637.5 h59.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M10.0 654.8 h55.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M10.0 669.5 h49.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M8.0 687.8 h73.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M8.0 701.0 h60.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <circle cx="125.1" cy="683.8" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="44.3" cy="630.8" r="2.4" fill="#e6dec6" opacity="0.3"/>
   <circle cx="147.3" cy="290.1" r="2.0" fill="#e6dec6" opacity="0.2"/>
   <circle cx="145.9" cy="329.1" r="2.4" fill="#e6dec6" opacity="0.3"/>
   <circle cx="121.6" cy="448.0" r="2.4" fill="#6f6a58" opacity="0.4"/>
   <circle cx="63.8" cy="571.0" r="0.9" fill="#6f6a58" opacity="0.3"/>
   <circle cx="149.1" cy="329.4" r="2.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="117.5" cy="441.2" r="2.3" fill="#6f6a58" opacity="0.2"/>
   <circle cx="140.9" cy="472.2" r="2.5" fill="#6f6a58" opacity="0.4"/>
   <circle cx="155.0" cy="267.7" r="1.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="120.1" cy="372.8" r="2.5" fill="#e6dec6" opacity="0.2"/>
   <circle cx="102.4" cy="472.0" r="2.6" fill="#6f6a58" opacity="0.3"/>
   <circle cx="121.1" cy="461.2" r="1.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="118.9" cy="663.4" r="1.4" fill="#6f6a58" opacity="0.3"/>
   <circle cx="105.8" cy="524.7" r="1.8" fill="#e6dec6" opacity="0.3"/>
   <circle cx="151.2" cy="336.4" r="1.8" fill="#e6dec6" opacity="0.3"/>
   <circle cx="78.2" cy="691.3" r="1.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="78.8" cy="632.5" r="2.5" fill="#6f6a58" opacity="0.4"/>
   <circle cx="118.8" cy="475.6" r="0.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="132.0" cy="401.2" r="1.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="150.6" cy="340.8" r="1.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="112.8" cy="694.7" r="2.0" fill="#e6dec6" opacity="0.4"/>
   <circle cx="122.1" cy="584.7" r="0.9" fill="#e6dec6" opacity="0.3"/>
   <circle cx="110.7" cy="484.6" r="2.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="69.3" cy="554.1" r="1.8" fill="#6f6a58" opacity="0.2"/>
   <circle cx="74.6" cy="618.0" r="1.5" fill="#6f6a58" opacity="0.2"/>
   <circle cx="159.4" cy="286.8" r="2.3" fill="#e6dec6" opacity="0.3"/>
   <circle cx="67.3" cy="593.2" r="2.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="91.1" cy="481.6" r="2.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="56.7" cy="623.0" r="0.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="121.9" cy="538.3" r="1.3" fill="#6f6a58" opacity="0.3"/>
   <circle cx="42.6" cy="650.7" r="2.4" fill="#e6dec6" opacity="0.4"/>
   <circle cx="149.7" cy="316.3" r="2.3" fill="#e6dec6" opacity="0.4"/>
   <circle cx="145.3" cy="324.8" r="1.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="162.1" cy="287.7" r="2.4" fill="#e6dec6" opacity="0.2"/>
   <circle cx="122.2" cy="349.0" r="1.4" fill="#6f6a58" opacity="0.4"/>
   <circle cx="156.0" cy="307.5" r="2.3" fill="#e6dec6" opacity="0.3"/>
   <circle cx="117.0" cy="425.6" r="1.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="92.0" cy="673.9" r="0.9" fill="#e6dec6" opacity="0.2"/>
   <circle cx="52.3" cy="559.9" r="1.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="90.3" cy="623.9" r="1.2" fill="#6f6a58" opacity="0.2"/>
   <circle cx="136.2" cy="405.2" r="1.6" fill="#6f6a58" opacity="0.4"/>
   <circle cx="93.9" cy="624.1" r="2.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="95.4" cy="457.9" r="2.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="79.8" cy="489.6" r="2.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="116.7" cy="483.6" r="1.3" fill="#6f6a58" opacity="0.4"/>
   <circle cx="132.3" cy="356.0" r="0.8" fill="#6f6a58" opacity="0.3"/>
   <circle cx="145.0" cy="296.2" r="1.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="79.9" cy="576.5" r="1.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="109.7" cy="556.4" r="2.3" fill="#e6dec6" opacity="0.2"/>
   <circle cx="137.5" cy="377.1" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="127.0" cy="488.3" r="0.9" fill="#e6dec6" opacity="0.2"/>
   <circle cx="118.8" cy="502.4" r="1.3" fill="#6f6a58" opacity="0.4"/>
   <circle cx="149.8" cy="371.1" r="1.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="27.1" cy="647.6" r="2.0" fill="#e6dec6" opacity="0.3"/>
   <circle cx="154.7" cy="284.7" r="1.1" fill="#e6dec6" opacity="0.3"/>
   <circle cx="96.6" cy="485.3" r="1.7" fill="#e6dec6" opacity="0.2"/>
   <circle cx="159.1" cy="312.6" r="2.6" fill="#6f6a58" opacity="0.3"/>
   <circle cx="158.6" cy="351.0" r="1.9" fill="#6f6a58" opacity="0.4"/>
   <circle cx="147.0" cy="297.5" r="1.3" fill="#e6dec6" opacity="0.4"/>
   <circle cx="101.8" cy="516.8" r="1.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="150.2" cy="379.4" r="1.6" fill="#6f6a58" opacity="0.4"/>
   <circle cx="150.2" cy="350.0" r="1.7" fill="#e6dec6" opacity="0.5"/>
   <circle cx="150.2" cy="305.8" r="2.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="102.8" cy="552.3" r="2.2" fill="#6f6a58" opacity="0.5"/>
   <circle cx="112.4" cy="487.2" r="1.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="128.1" cy="467.3" r="1.5" fill="#6f6a58" opacity="0.3"/>
   <circle cx="132.8" cy="561.8" r="0.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="121.7" cy="654.5" r="1.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="153.2" cy="274.1" r="2.5" fill="#6f6a58" opacity="0.2"/>
   <circle cx="154.5" cy="363.5" r="0.9" fill="#e6dec6" opacity="0.2"/>
   <circle cx="82.7" cy="458.8" r="1.7" fill="#6f6a58" opacity="0.3"/>
   <circle cx="103.5" cy="425.5" r="1.0" fill="#e6dec6" opacity="0.2"/>
   <circle cx="150.4" cy="385.8" r="2.7" fill="#e6dec6" opacity="0.4"/>
   <circle cx="36.2" cy="610.9" r="1.7" fill="#6f6a58" opacity="0.2"/>
   <circle cx="145.5" cy="426.0" r="2.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="154.7" cy="337.9" r="1.2" fill="#e6dec6" opacity="0.4"/>
   <circle cx="144.6" cy="276.0" r="1.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="62.8" cy="566.5" r="2.4" fill="#6f6a58" opacity="0.4"/>
   <circle cx="136.3" cy="379.4" r="0.8" fill="#6f6a58" opacity="0.2"/>
   <circle cx="76.7" cy="701.1" r="1.7" fill="#6f6a58" opacity="0.2"/>
   <circle cx="148.7" cy="327.8" r="1.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="85.1" cy="684.8" r="1.7" fill="#e6dec6" opacity="0.2"/>
   <circle cx="21.9" cy="654.1" r="1.6" fill="#6f6a58" opacity="0.2"/>
   <circle cx="114.5" cy="396.0" r="0.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="143.0" cy="309.9" r="1.6" fill="#6f6a58" opacity="0.3"/>
   <circle cx="141.6" cy="464.7" r="2.3" fill="#6f6a58" opacity="0.4"/>
   <circle cx="137.4" cy="372.1" r="1.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="36.3" cy="658.9" r="2.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="47.2" cy="661.3" r="1.2" fill="#6f6a58" opacity="0.3"/>
   <path d="M20.0 640.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 650.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 660.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 670.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 680.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 690.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 700.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <circle cx="30.3" cy="696.7" r="4.4" fill="#5d7d43" opacity="0.4"/>
   <circle cx="48.2" cy="701.2" r="2.6" fill="#5d7d43" opacity="0.5"/>
   <circle cx="49.7" cy="689.7" r="3.0" fill="#5d7d43" opacity="0.4"/>
   <circle cx="29.1" cy="713.4" r="1.8" fill="#5d7d43" opacity="0.4"/>
   <circle cx="44.4" cy="712.3" r="4.1" fill="#5d7d43" opacity="0.4"/>
   <circle cx="43.4" cy="703.2" r="4.7" fill="#5d7d43" opacity="0.4"/>
   <circle cx="30.4" cy="706.1" r="4.7" fill="#5d7d43" opacity="0.4"/>
   <circle cx="40.1" cy="703.0" r="3.0" fill="#5d7d43" opacity="0.5"/>
   <circle cx="27.6" cy="696.1" r="4.4" fill="#5d7d43" opacity="0.3"/>
   <circle cx="58.1" cy="702.8" r="4.0" fill="#5d7d43" opacity="0.3"/>
   <circle cx="54.8" cy="694.5" r="1.9" fill="#5d7d43" opacity="0.3"/>
   <circle cx="45.6" cy="701.3" r="3.2" fill="#5d7d43" opacity="0.3"/>
   <circle cx="117.6" cy="711.2" r="3.7" fill="#5d7d43" opacity="0.3"/>
   <circle cx="145.3" cy="708.6" r="3.5" fill="#5d7d43" opacity="0.4"/>
   <circle cx="128.0" cy="706.0" r="3.1" fill="#5d7d43" opacity="0.6"/>
   <circle cx="110.9" cy="706.1" r="2.4" fill="#5d7d43" opacity="0.4"/>
   <circle cx="127.9" cy="701.7" r="1.7" fill="#5d7d43" opacity="0.6"/>
   <circle cx="127.4" cy="705.5" r="2.4" fill="#5d7d43" opacity="0.3"/>
   <circle cx="127.7" cy="708.8" r="2.9" fill="#5d7d43" opacity="0.6"/>
   <circle cx="127.5" cy="700.5" r="4.4" fill="#5d7d43" opacity="0.4"/>
   <circle cx="63.0" cy="575.1" r="4.6" fill="#5d7d43" opacity="0.5"/>
   <circle cx="79.9" cy="582.5" r="4.9" fill="#5d7d43" opacity="0.6"/>
   <circle cx="67.6" cy="573.4" r="4.9" fill="#5d7d43" opacity="0.5"/>
   <circle cx="69.7" cy="582.2" r="2.1" fill="#5d7d43" opacity="0.3"/>
   <circle cx="76.8" cy="574.9" r="4.8" fill="#5d7d43" opacity="0.5"/>
   <circle cx="74.1" cy="575.9" r="3.0" fill="#5d7d43" opacity="0.3"/>
   <path d="M6.0 712 h152.0 v16 h-152.0 Z" fill="#8f8974" stroke="#57523f" strokeWidth="1.8"/>
   <path d="M0.0 728 h160.0 v14 h-160.0 Z" fill="#7d7762" stroke="#57523f" strokeWidth="1.8"/>
  </g>
  <g ref={kananRef}>
   <path d="M243.0 712.0 L243.0 644.0 L243.0 638.0 L242.0 589.0 L240.0 584.0 L238.0 540.0 L236.0 535.0 L234.0 496.0 L232.0 491.0 L230.0 455.0 L228.0 450.0 L226.0 417.0 L224.0 412.0 L222.0 382.0 L220.0 377.0 L218.0 349.0 L216.0 343.0 L214.0 317.0 L212.0 311.0 L210.0 288.0 L205.0 274.0 L206.0 261.0 L212.0 247.0 L226.0 258.0 L238.0 276.0 L255.0 288.0 L255.0 311.0 L265.0 317.0 L265.0 343.0 L277.0 349.0 L277.0 377.0 L289.0 382.0 L289.0 412.0 L303.0 417.0 L303.0 450.0 L318.0 455.0 L318.0 491.0 L335.0 496.0 L335.0 535.0 L352.0 540.0 L352.0 584.0 L368.0 589.0 L368.0 638.0 L384.0 644.0 L386.0 712.0 Z" fill={`url(#${uid}-grad-batuR)`} stroke="#57523f" strokeWidth="2.2" strokeLinejoin="round"/>
   <path d="M243.0 712.0 L243.0 644.0 L243.0 638.0 L242.0 589.0 L240.0 584.0 L238.0 540.0 L236.0 535.0 L234.0 496.0 L232.0 491.0 L230.0 455.0 L228.0 450.0 L226.0 417.0 L224.0 412.0 L222.0 382.0 L220.0 377.0 L218.0 349.0 L216.0 343.0 L214.0 317.0 L212.0 311.0 L210.0 288.0 L205.0 274.0 L206.0 261.0 L212.0 247.0 L218.0 300.0 L222.0 318.0 L223.0 288.0 L225.0 311.0 L227.0 317.0 L229.0 343.0 L231.0 349.0 L233.0 377.0 L235.0 382.0 L237.0 412.0 L239.0 417.0 L241.0 450.0 L243.0 455.0 L245.0 491.0 L247.0 496.0 L249.0 535.0 L251.0 540.0 L253.0 584.0 L255.0 589.0 L256.0 638.0 Z" fill="#8d8772" opacity=".85"/>
   <path d="M256.0 638.0 L255.0 589.0 L253.0 584.0 L251.0 540.0 L249.0 535.0 L247.0 496.0 L245.0 491.0 L243.0 455.0 L241.0 450.0 L239.0 417.0 L237.0 412.0 L235.0 382.0 L233.0 377.0 L231.0 349.0 L229.0 343.0 L227.0 317.0 L225.0 311.0 L223.0 288.0" fill="none" stroke="#6f6a58" strokeWidth="1.4" opacity=".6"/>
   <path d="M384.0 644.0 L256.0 644.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M384.0 647.5 L256.0 647.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M368.0 589.0 L255.0 589.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M368.0 592.5 L255.0 592.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M352.0 540.0 L251.0 540.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M352.0 543.5 L251.0 543.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M335.0 496.0 L247.0 496.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M335.0 499.5 L247.0 499.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M318.0 455.0 L243.0 455.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M318.0 458.5 L243.0 458.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M303.0 417.0 L239.0 417.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M303.0 420.5 L239.0 420.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M289.0 382.0 L235.0 382.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M289.0 385.5 L235.0 385.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M277.0 349.0 L231.0 349.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M277.0 352.5 L231.0 352.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M265.0 317.0 L227.0 317.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M265.0 320.5 L227.0 320.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <rect x="258.0" y="645.0" width="98.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="262.0" y="649.0" width="90.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 307.0 672)">
    <g transform="translate(307.0 672.0) scale(-0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="256.0" y="583.0" width="86.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="260.0" y="587.0" width="78.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 299.0 610)">
    <g transform="translate(299.0 610.0) scale(0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="252.0" y="530.0" width="76.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="256.0" y="534.0" width="68.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 290.0 557)">
    <g transform="translate(290.0 557.0) scale(-0.9 0.9)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="248.0" y="484.0" width="64.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="252.0" y="488.0" width="56.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 280.0 511)">
    <g transform="translate(280.0 511.0) scale(-0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="244.0" y="451.0" width="52.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="248.0" y="455.0" width="44.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 270.0 469)">
    <g transform="translate(270.0 469.0) scale(0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="240.0" y="413.0" width="44.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="244.0" y="417.0" width="36.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 262.0 431)">
    <g transform="translate(262.0 431.0) scale(-0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="236.0" y="379.0" width="36.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="240.0" y="383.0" width="28.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 254.0 397)">
    <g transform="translate(254.0 397.0) scale(0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="232.0" y="347.0" width="30.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="236.0" y="351.0" width="22.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 247.0 365)">
    <g transform="translate(247.0 365.0) scale(-0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="228.0" y="319.0" width="22.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="232.0" y="323.0" width="14.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 239.0 337)">
    <g transform="translate(239.0 337.0) scale(-0.4 0.4)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <path d="M377.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M364.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M351.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M338.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M325.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M312.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M299.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M286.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M273.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M361.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M348.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M335.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M322.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M309.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M296.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M283.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M270.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M345.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M332.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M319.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M306.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M293.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M280.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M267.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M328.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M315.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M302.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M289.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M276.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M263.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M311.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M298.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M285.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M272.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M259.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M296.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M283.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M270.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M257.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M282.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M269.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M256.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M243.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M270.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M257.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M244.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M231.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M258.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M245.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M232.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M219.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M251.0 303.8 h-65.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M261.0 319.8 h-66.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M261.0 333.9 h-63.6" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M273.0 350.1 h-68.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M273.0 364.2 h-59.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M285.0 380.2 h-57.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M285.0 399.4 h-52.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M299.0 415.4 h-60.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M299.0 429.7 h-73.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M299.0 448.0 h-56.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M314.0 463.2 h-61.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M314.0 476.1 h-61.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M314.0 493.1 h-66.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M331.0 511.1 h-61.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M331.0 525.9 h-51.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M348.0 543.0 h-62.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M348.0 560.1 h-63.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M348.0 572.6 h-64.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 590.9 h-54.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 605.8 h-67.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 623.9 h-50.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 636.2 h-52.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M380.0 654.3 h-56.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M380.0 669.9 h-58.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M382.0 686.6 h-56.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M382.0 704.6 h-72.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <circle cx="229.0" cy="344.1" r="1.1" fill="#e6dec6" opacity="0.2"/>
   <circle cx="240.3" cy="385.9" r="1.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="247.7" cy="341.2" r="1.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="280.9" cy="601.0" r="2.5" fill="#6f6a58" opacity="0.4"/>
   <circle cx="241.2" cy="404.7" r="1.7" fill="#6f6a58" opacity="0.3"/>
   <circle cx="275.8" cy="490.3" r="1.2" fill="#6f6a58" opacity="0.2"/>
   <circle cx="236.0" cy="393.8" r="2.2" fill="#e6dec6" opacity="0.4"/>
   <circle cx="347.0" cy="690.1" r="1.5" fill="#6f6a58" opacity="0.3"/>
   <circle cx="345.7" cy="691.2" r="1.1" fill="#e6dec6" opacity="0.4"/>
   <circle cx="236.7" cy="296.2" r="1.1" fill="#e6dec6" opacity="0.3"/>
   <circle cx="249.8" cy="328.9" r="1.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="224.0" cy="295.5" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="273.5" cy="427.1" r="1.7" fill="#6f6a58" opacity="0.3"/>
   <circle cx="250.3" cy="440.8" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="247.8" cy="265.9" r="1.6" fill="#6f6a58" opacity="0.4"/>
   <circle cx="230.4" cy="283.0" r="1.2" fill="#6f6a58" opacity="0.2"/>
   <circle cx="281.8" cy="661.7" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="301.2" cy="563.6" r="2.1" fill="#6f6a58" opacity="0.3"/>
   <circle cx="250.8" cy="356.0" r="1.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="256.7" cy="371.0" r="1.9" fill="#6f6a58" opacity="0.4"/>
   <circle cx="231.8" cy="342.0" r="1.8" fill="#e6dec6" opacity="0.3"/>
   <circle cx="335.7" cy="605.5" r="1.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="250.8" cy="484.1" r="1.6" fill="#6f6a58" opacity="0.4"/>
   <circle cx="244.3" cy="309.3" r="1.8" fill="#6f6a58" opacity="0.2"/>
   <circle cx="239.3" cy="356.3" r="2.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="265.3" cy="617.7" r="2.0" fill="#e6dec6" opacity="0.2"/>
   <circle cx="334.6" cy="663.2" r="1.4" fill="#6f6a58" opacity="0.3"/>
   <circle cx="323.5" cy="614.1" r="1.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="248.6" cy="448.2" r="2.1" fill="#6f6a58" opacity="0.2"/>
   <circle cx="361.3" cy="617.3" r="2.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="289.3" cy="534.8" r="1.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="251.0" cy="332.4" r="1.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="276.1" cy="421.5" r="2.5" fill="#e6dec6" opacity="0.2"/>
   <circle cx="237.9" cy="325.6" r="2.4" fill="#6f6a58" opacity="0.3"/>
   <circle cx="253.4" cy="449.9" r="1.6" fill="#6f6a58" opacity="0.2"/>
   <circle cx="235.4" cy="269.6" r="1.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="286.9" cy="530.7" r="2.0" fill="#e6dec6" opacity="0.3"/>
   <circle cx="271.4" cy="436.3" r="1.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="240.3" cy="308.0" r="0.8" fill="#e6dec6" opacity="0.4"/>
   <circle cx="246.4" cy="357.5" r="1.7" fill="#6f6a58" opacity="0.3"/>
   <circle cx="265.6" cy="434.0" r="1.9" fill="#e6dec6" opacity="0.3"/>
   <circle cx="356.3" cy="642.1" r="0.8" fill="#e6dec6" opacity="0.4"/>
   <circle cx="224.6" cy="283.8" r="1.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="299.1" cy="500.9" r="1.2" fill="#e6dec6" opacity="0.5"/>
   <circle cx="304.1" cy="465.4" r="2.4" fill="#e6dec6" opacity="0.4"/>
   <circle cx="238.6" cy="365.2" r="1.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="281.3" cy="615.3" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="307.1" cy="453.2" r="2.1" fill="#e6dec6" opacity="0.3"/>
   <circle cx="287.0" cy="427.9" r="2.3" fill="#6f6a58" opacity="0.2"/>
   <circle cx="252.3" cy="364.5" r="1.9" fill="#6f6a58" opacity="0.3"/>
   <circle cx="307.6" cy="682.5" r="2.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="262.7" cy="493.8" r="2.2" fill="#e6dec6" opacity="0.2"/>
   <circle cx="247.0" cy="338.2" r="2.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="236.5" cy="333.6" r="1.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="371.5" cy="647.9" r="1.2" fill="#6f6a58" opacity="0.2"/>
   <circle cx="286.5" cy="693.8" r="2.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="291.5" cy="670.7" r="1.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="377.4" cy="706.0" r="1.5" fill="#6f6a58" opacity="0.4"/>
   <circle cx="326.7" cy="690.4" r="1.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="244.0" cy="282.0" r="2.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="232.2" cy="344.7" r="1.3" fill="#6f6a58" opacity="0.4"/>
   <circle cx="342.0" cy="648.4" r="1.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="261.7" cy="502.5" r="1.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="310.7" cy="552.9" r="1.0" fill="#e6dec6" opacity="0.2"/>
   <circle cx="260.3" cy="399.5" r="1.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="341.4" cy="692.8" r="1.0" fill="#e6dec6" opacity="0.2"/>
   <circle cx="250.7" cy="316.6" r="2.4" fill="#e6dec6" opacity="0.4"/>
   <circle cx="251.4" cy="332.8" r="1.4" fill="#e6dec6" opacity="0.2"/>
   <circle cx="255.6" cy="379.3" r="0.9" fill="#e6dec6" opacity="0.3"/>
   <circle cx="255.7" cy="547.4" r="2.3" fill="#6f6a58" opacity="0.3"/>
   <circle cx="232.9" cy="292.6" r="2.4" fill="#e6dec6" opacity="0.3"/>
   <circle cx="244.9" cy="274.8" r="2.3" fill="#6f6a58" opacity="0.3"/>
   <circle cx="232.2" cy="277.0" r="1.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="266.3" cy="361.5" r="2.2" fill="#e6dec6" opacity="0.4"/>
   <circle cx="265.7" cy="562.4" r="0.9" fill="#6f6a58" opacity="0.3"/>
   <circle cx="268.0" cy="537.5" r="2.2" fill="#e6dec6" opacity="0.4"/>
   <circle cx="252.2" cy="372.8" r="0.9" fill="#6f6a58" opacity="0.4"/>
   <circle cx="280.4" cy="443.4" r="1.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="270.4" cy="409.0" r="1.5" fill="#e6dec6" opacity="0.4"/>
   <circle cx="247.3" cy="300.8" r="1.2" fill="#e6dec6" opacity="0.4"/>
   <circle cx="304.7" cy="512.1" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="320.1" cy="669.3" r="2.4" fill="#e6dec6" opacity="0.4"/>
   <circle cx="352.4" cy="604.0" r="1.5" fill="#6f6a58" opacity="0.2"/>
   <circle cx="262.9" cy="375.7" r="1.8" fill="#e6dec6" opacity="0.2"/>
   <circle cx="325.5" cy="528.3" r="2.5" fill="#6f6a58" opacity="0.4"/>
   <circle cx="336.7" cy="691.7" r="1.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="298.0" cy="694.6" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="283.2" cy="655.5" r="2.6" fill="#6f6a58" opacity="0.2"/>
   <circle cx="291.8" cy="623.6" r="2.4" fill="#6f6a58" opacity="0.4"/>
   <circle cx="232.3" cy="279.0" r="1.1" fill="#e6dec6" opacity="0.4"/>
   <path d="M252.0 640.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 650.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 660.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 670.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 680.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 690.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 700.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <circle cx="353.2" cy="700.1" r="3.4" fill="#5d7d43" opacity="0.5"/>
   <circle cx="376.2" cy="696.4" r="4.7" fill="#5d7d43" opacity="0.6"/>
   <circle cx="345.9" cy="692.3" r="3.5" fill="#5d7d43" opacity="0.4"/>
   <circle cx="363.8" cy="696.8" r="3.3" fill="#5d7d43" opacity="0.4"/>
   <circle cx="371.4" cy="697.2" r="1.9" fill="#5d7d43" opacity="0.6"/>
   <circle cx="360.7" cy="706.2" r="1.8" fill="#5d7d43" opacity="0.6"/>
   <circle cx="357.1" cy="688.2" r="3.6" fill="#5d7d43" opacity="0.3"/>
   <circle cx="374.3" cy="706.5" r="2.0" fill="#5d7d43" opacity="0.5"/>
   <circle cx="348.2" cy="711.5" r="3.5" fill="#5d7d43" opacity="0.3"/>
   <circle cx="352.2" cy="709.2" r="3.3" fill="#5d7d43" opacity="0.5"/>
   <circle cx="338.5" cy="690.7" r="3.1" fill="#5d7d43" opacity="0.3"/>
   <circle cx="361.5" cy="697.5" r="2.3" fill="#5d7d43" opacity="0.5"/>
   <circle cx="256.5" cy="710.3" r="3.1" fill="#5d7d43" opacity="0.5"/>
   <circle cx="262.1" cy="711.3" r="3.9" fill="#5d7d43" opacity="0.6"/>
   <circle cx="257.9" cy="702.1" r="3.6" fill="#5d7d43" opacity="0.3"/>
   <circle cx="266.6" cy="698.1" r="4.7" fill="#5d7d43" opacity="0.4"/>
   <circle cx="260.9" cy="702.8" r="4.0" fill="#5d7d43" opacity="0.4"/>
   <circle cx="257.0" cy="712.1" r="4.5" fill="#5d7d43" opacity="0.5"/>
   <circle cx="266.0" cy="714.3" r="3.7" fill="#5d7d43" opacity="0.6"/>
   <circle cx="269.8" cy="711.5" r="2.2" fill="#5d7d43" opacity="0.5"/>
   <circle cx="314.3" cy="584.7" r="4.0" fill="#5d7d43" opacity="0.3"/>
   <circle cx="327.8" cy="577.7" r="2.6" fill="#5d7d43" opacity="0.3"/>
   <circle cx="316.8" cy="573.0" r="4.5" fill="#5d7d43" opacity="0.3"/>
   <circle cx="322.0" cy="578.3" r="4.1" fill="#5d7d43" opacity="0.3"/>
   <circle cx="319.9" cy="578.0" r="3.2" fill="#5d7d43" opacity="0.6"/>
   <circle cx="317.4" cy="575.5" r="3.2" fill="#5d7d43" opacity="0.6"/>
   <path d="M384.0 712 h-152.0 v16 h152.0 Z" fill="#8f8974" stroke="#57523f" strokeWidth="1.8"/>
   <path d="M390.0 728 h-160.0 v14 h160.0 Z" fill="#7d7762" stroke="#57523f" strokeWidth="1.8"/>
  </g>
  <g ref={tanggaRef}>
   <path d="M99.0 712 h192.0 l10 16 h-212.0 Z" fill="#b9b3a2" stroke="#655f4b" strokeWidth="1.7"/>
   <path d="M105.0 715 h180.0" stroke="#e8e0c8" strokeWidth="1.6" opacity=".75"/>
   <path d="M83.0 728 h224.0 l10 16 h-244.0 Z" fill="#a8a28f" stroke="#655f4b" strokeWidth="1.7"/>
   <path d="M89.0 731 h212.0" stroke="#e8e0c8" strokeWidth="1.6" opacity=".75"/>
   <path d="M67.0 744 h256.0 l10 16 h-276.0 Z" fill="#b9b3a2" stroke="#655f4b" strokeWidth="1.7"/>
   <path d="M73.0 747 h244.0" stroke="#e8e0c8" strokeWidth="1.6" opacity=".75"/>
   <circle cx="137.2" cy="755.7" r="3.0" fill="#5d7d43" opacity="0.3"/>
   <circle cx="123.0" cy="751.5" r="2.6" fill="#5d7d43" opacity="0.5"/>
   <circle cx="130.5" cy="754.3" r="4.5" fill="#5d7d43" opacity="0.4"/>
   <circle cx="119.0" cy="759.2" r="4.3" fill="#5d7d43" opacity="0.3"/>
   <circle cx="128.4" cy="749.5" r="2.7" fill="#5d7d43" opacity="0.4"/>
   <circle cx="124.9" cy="753.8" r="4.9" fill="#5d7d43" opacity="0.4"/>
   <circle cx="262.2" cy="735.6" r="4.3" fill="#5d7d43" opacity="0.3"/>
   <circle cx="251.8" cy="742.3" r="4.6" fill="#5d7d43" opacity="0.5"/>
   <circle cx="266.1" cy="732.2" r="3.6" fill="#5d7d43" opacity="0.5"/>
   <circle cx="263.6" cy="737.0" r="3.4" fill="#5d7d43" opacity="0.5"/>
   <circle cx="262.1" cy="738.1" r="4.4" fill="#5d7d43" opacity="0.4"/>
  </g>
  <g ref={canangRef}>
   <ellipse cx="292.0" cy="754.6" rx="31.5" ry="6.3" fill="#2e5a33" opacity=".3"/>
   <path d="M260.5 750.4 Q292.0 737.8 323.5 750.4 Q292.0 758.8 260.5 750.4 Z" fill="#4d7d3a" stroke="#33591f" strokeWidth="1.2"/>
   <path d="M266.8 744.1 L317.2 744.1 L310.9 754.6 L273.1 754.6 Z" fill="#e6d194" stroke="#b39b5e" strokeWidth="1.3"/>
   <path d="M271.0 744.1 l3.2 10.5" stroke="#b39b5e" strokeWidth="1.1" opacity=".8"/>
   <path d="M279.4 744.1 l3.2 10.5" stroke="#b39b5e" strokeWidth="1.1" opacity=".8"/>
   <path d="M287.8 744.1 l3.2 10.5" stroke="#b39b5e" strokeWidth="1.1" opacity=".8"/>
   <path d="M296.2 744.1 l3.2 10.5" stroke="#b39b5e" strokeWidth="1.1" opacity=".8"/>
   <path d="M304.6 744.1 l3.2 10.5" stroke="#b39b5e" strokeWidth="1.1" opacity=".8"/>
   <path d="M313.0 744.1 l3.2 10.5" stroke="#b39b5e" strokeWidth="1.1" opacity=".8"/>
   <path d="M268.9 749.4 h46.2" stroke="#b39b5e" strokeWidth="1.1" opacity=".8"/>
   <circle cx="275.8" cy="739.9" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="273.9" cy="742.5" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="270.9" cy="741.5" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="270.9" cy="738.3" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="273.9" cy="737.3" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="273.1" cy="739.9" r="1.6" fill="#e8a13a"/>
   <circle cx="282.1" cy="736.8" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="280.2" cy="739.3" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="277.2" cy="738.4" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="277.2" cy="735.1" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="280.2" cy="734.2" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="279.4" cy="736.8" r="1.6" fill="#e8a13a"/>
   <circle cx="288.4" cy="739.9" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="286.5" cy="742.5" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="283.5" cy="741.5" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="283.5" cy="738.3" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="286.5" cy="737.3" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="285.7" cy="739.9" r="1.6" fill="#e8a13a"/>
   <circle cx="294.7" cy="736.8" r="2.4" fill="#b79ce0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="292.8" cy="739.3" r="2.4" fill="#b79ce0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="289.8" cy="738.4" r="2.4" fill="#b79ce0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="289.8" cy="735.1" r="2.4" fill="#b79ce0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="292.8" cy="734.2" r="2.4" fill="#b79ce0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="292.0" cy="736.8" r="1.6" fill="#e8a13a"/>
   <circle cx="301.0" cy="739.9" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="299.1" cy="742.5" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="296.1" cy="741.5" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="296.1" cy="738.3" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="299.1" cy="737.3" r="2.4" fill="#ffffff" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="298.3" cy="739.9" r="1.6" fill="#e8a13a"/>
   <circle cx="307.3" cy="736.8" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="305.4" cy="739.3" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="302.4" cy="738.4" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="302.4" cy="735.1" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="305.4" cy="734.2" r="2.4" fill="#e88bb0" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="304.6" cy="736.8" r="1.6" fill="#e8a13a"/>
   <circle cx="313.6" cy="739.9" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="311.7" cy="742.5" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="308.7" cy="741.5" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="308.7" cy="738.3" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="311.7" cy="737.3" r="2.4" fill="#f2c94c" stroke="#a98a4e" strokeWidth=".5"/>
   <circle cx="310.9" cy="739.9" r="1.6" fill="#e8a13a"/>
   <path d="M306.7 742.0 L313.0 714.7" stroke="#8a5a33" strokeWidth="1.6"/>
   <circle cx="313.0" cy="713.6" r="1.9" fill="#e2703a"/>
   <path d="M313.0 710.5 q-7.4 -9.5 -2.1 -17.9 q5.2 -8.4 -1.1 -15.8" fill="none" stroke="#ffffff" strokeWidth="2" opacity=".75" strokeLinecap="round"/>
  </g>
  <g ref={janurRef}>
   <path d="M77.0 420.0 Q86.4 315.0 195.0 292.0" fill="none" stroke="#7d9b3f" strokeWidth="6.5" strokeLinecap="round"/>
   <path d="M77.0 420.0 Q86.4 315.0 195.0 292.0" fill="none" stroke="#b9cf7d" strokeWidth="2" strokeLinecap="round"/>
   <path d="M74.4 420.0 Q69.6 437.2 74.0 451.2 Q78.1 435.6 79.6 420.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M76.0 407.2 Q66.5 424.3 73.7 438.3 Q78.7 422.8 81.2 407.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M78.3 395.0 Q70.3 418.7 76.7 438.1 Q81.4 416.6 83.5 395.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M81.4 383.5 Q70.1 405.2 78.5 423.0 Q83.8 403.2 86.6 383.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M85.3 372.6 Q80.9 396.5 85.1 416.1 Q89.1 394.3 90.5 372.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M90.0 362.4 Q81.6 386.7 88.2 406.7 Q93.0 384.5 95.2 362.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M95.4 352.8 Q89.5 381.2 94.6 404.5 Q98.9 378.7 100.6 352.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M101.6 343.8 Q90.9 370.9 98.9 393.1 Q104.2 368.5 106.8 343.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M108.6 335.5 Q102.9 361.8 107.9 383.3 Q112.2 359.4 113.8 335.5 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M116.4 327.8 Q109.7 353.0 115.3 373.5 Q119.7 350.7 121.6 327.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M124.9 320.8 Q113.5 350.4 121.9 374.6 Q127.3 347.7 130.1 320.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M134.2 314.4 Q127.8 340.8 133.2 362.3 Q137.6 338.4 139.4 314.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M144.3 308.6 Q131.3 331.3 140.7 349.8 Q146.4 329.2 149.5 308.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M155.2 303.5 Q145.4 325.3 152.8 343.0 Q157.9 323.3 160.4 303.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M166.8 299.0 Q157.1 322.7 164.5 342.1 Q169.5 320.6 172.0 299.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M179.2 295.2 Q166.4 313.3 175.6 328.1 Q181.3 311.6 184.4 295.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M192.4 292.0 Q182.2 307.7 189.9 320.6 Q195.0 306.3 197.6 292.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M77.0 420.0 q-16.0 4.0 -14.0 18.0 q2.0 11.0 11.0 8.0" fill="none" stroke="#a9c46a" strokeWidth="3.4" strokeLinecap="round"/>
   <path d="M313.0 420.0 Q303.6 315.0 195.0 292.0" fill="none" stroke="#7d9b3f" strokeWidth="6.5" strokeLinecap="round"/>
   <path d="M313.0 420.0 Q303.6 315.0 195.0 292.0" fill="none" stroke="#b9cf7d" strokeWidth="2" strokeLinecap="round"/>
   <path d="M310.4 420.0 Q320.6 435.5 316.0 448.1 Q317.1 434.1 315.6 420.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M308.8 407.2 Q317.6 428.8 313.9 446.4 Q315.3 426.8 314.0 407.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M306.5 395.0 Q320.9 415.7 313.8 432.6 Q314.0 413.8 311.7 395.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M303.4 383.5 Q320.7 406.2 311.9 424.8 Q311.5 404.2 308.6 383.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M299.5 372.6 Q312.9 396.8 306.4 416.5 Q306.8 394.6 304.7 372.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M294.8 362.4 Q308.2 389.4 301.7 411.4 Q302.2 386.9 300.0 362.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M289.4 352.8 Q307.3 379.7 298.1 401.8 Q297.7 377.3 294.6 352.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M283.2 343.8 Q299.3 374.4 291.2 399.4 Q291.1 371.6 288.4 343.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M276.2 335.5 Q288.9 363.4 282.8 386.1 Q283.4 360.8 281.4 335.5 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M268.4 327.8 Q281.7 354.9 275.3 377.1 Q275.7 352.5 273.6 327.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M259.9 320.8 Q273.6 350.0 266.9 373.9 Q267.3 347.3 265.1 320.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M250.6 314.4 Q266.0 340.6 258.3 362.0 Q258.3 338.2 255.8 314.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M240.5 308.6 Q249.6 335.7 245.7 357.8 Q247.0 333.2 245.7 308.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M229.6 303.5 Q247.4 329.4 238.3 350.6 Q237.9 327.1 234.8 303.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M218.0 299.0 Q228.8 319.4 223.9 336.1 Q224.8 317.6 223.2 299.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M205.6 295.2 Q218.1 314.1 212.2 329.5 Q212.8 312.4 210.8 295.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M192.4 292.0 Q210.1 309.5 201.0 323.9 Q200.6 308.0 197.6 292.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M313.0 420.0 q16.0 4.0 14.0 18.0 q-2.0 11.0 -11.0 8.0" fill="none" stroke="#a9c46a" strokeWidth="3.4" strokeLinecap="round"/>
   <rect x="184.0" y="285.0" width="22" height="15" rx="4" fill="#e6d194" stroke="#b39b5e" strokeWidth="1.4"/>
   <path d="M184.0 292.0 h22 M195.0 285.0 v15" stroke="#b39b5e" strokeWidth="1.2"/>
   <use href={`#${uid}-jepunPutih`} x="-15.0" y="-15.0" width="30.0" height="30.0" transform="translate(195.0 276.0) rotate(12.0) scale(1 1.0)" opacity="1.0"/>
  </g>
 </g>
  );
}

function LapisanDepan({ uid, depanRef }: { uid: string; depanRef: GRef }) {
  return (
 <g ref={depanRef}>
  <path d="M245.2 764.0 L236.2 774.4 L203.4 778.3 L171.0 776.5 L147.2 769.2 L144.4 758.5 L167.6 749.7 L204.7 747.5 L233.6 754.3 Z" fill="#b3ac97" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M166.4 758.8 Q195.0 751.5 221.0 759.8" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="162.7" cy="765.9" r="3.8" fill="#5d7d43" opacity="0.3"/>
  <circle cx="162.5" cy="767.3" r="3.6" fill="#5d7d43" opacity="0.6"/>
  <circle cx="163.3" cy="764.3" r="2.5" fill="#5d7d43" opacity="0.6"/>
  <circle cx="155.9" cy="771.4" r="3.9" fill="#5d7d43" opacity="0.3"/>
  <path d="M252.6 797.5 L241.9 809.1 L206.3 815.2 L165.7 813.1 L139.1 803.7 L140.8 791.5 L166.9 782.4 L205.7 780.7 L239.7 786.4 Z" fill="#a39c85" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M162.7 791.4 Q195.8 783.0 226.0 792.6" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="154.8" cy="798.3" r="3.6" fill="#5d7d43" opacity="0.4"/>
  <circle cx="149.2" cy="805.1" r="4.4" fill="#5d7d43" opacity="0.5"/>
  <circle cx="156.5" cy="802.9" r="5.0" fill="#5d7d43" opacity="0.5"/>
  <circle cx="165.2" cy="809.7" r="1.9" fill="#5d7d43" opacity="0.6"/>
  <use href={`#${uid}-jepunMerah`} x="-10.2" y="-10.2" width="20.4" height="20.4" transform="translate(223.0 799.5) rotate(184.7) scale(1 0.6)" opacity="1.0"/>
  <path d="M276.4 862.0 L258.7 876.5 L213.0 882.2 L165.9 880.3 L126.0 870.2 L133.6 854.6 L162.6 842.0 L213.3 841.2 L254.9 848.5 Z" fill="#bcb49e" stroke="#6f6a58" strokeWidth="1.6" strokeLinejoin="round"/>
  <path d="M160.4 854.6 Q201.1 844.2 238.1 856.1" fill="none" stroke="#e2dbc4" strokeWidth="2" opacity=".8"/>
  <circle cx="148.6" cy="873.0" r="4.2" fill="#5d7d43" opacity="0.3"/>
  <circle cx="151.2" cy="868.8" r="3.9" fill="#5d7d43" opacity="0.3"/>
  <circle cx="166.8" cy="877.8" r="2.9" fill="#5d7d43" opacity="0.4"/>
  <circle cx="156.6" cy="870.8" r="4.3" fill="#5d7d43" opacity="0.6"/>
  <path d="M71.5 766.5 q-1.4 -7.1 -2.4 -11.8" fill="none" stroke="#2f6634" strokeWidth="1.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M29.6 825.3 q-0.2 -9.9 -0.4 -16.5" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.7"/>
  <path d="M116.4 801.1 q1.8 -8.3 3.1 -13.8" fill="none" stroke="#2f6634" strokeWidth="1.8" strokeLinecap="round" opacity="0.9"/>
  <path d="M102.3 846.0 q-1.4 -12.3 -2.4 -20.5" fill="none" stroke="#4c8a44" strokeWidth="2.4" strokeLinecap="round" opacity="0.9"/>
  <path d="M307.6 769.7 q4.8 -5.1 8.2 -8.6" fill="none" stroke="#2f6634" strokeWidth="1.4" strokeLinecap="round" opacity="0.6"/>
  <path d="M41.8 826.6 q-0.5 -10.6 -0.9 -17.6" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.7"/>
  <path d="M33.1 819.2 q-2.3 -11.4 -3.8 -19.0" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.8"/>
  <path d="M121.7 807.1 q-3.5 -9.7 -5.9 -16.2" fill="none" stroke="#5d9a4c" strokeWidth="1.9" strokeLinecap="round" opacity="0.9"/>
  <path d="M0.8 809.6 q-2.8 -7.9 -4.7 -13.2" fill="none" stroke="#5d9a4c" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M39.5 798.9 q-5.3 -8.3 -9.0 -13.9" fill="none" stroke="#3c7a3e" strokeWidth="1.8" strokeLinecap="round" opacity="0.9"/>
  <path d="M263.7 784.2 q3.8 -5.7 6.5 -9.5" fill="none" stroke="#2f6634" strokeWidth="1.6" strokeLinecap="round" opacity="0.9"/>
  <path d="M104.7 780.9 q-0.8 -6.1 -1.4 -10.1" fill="none" stroke="#2f6634" strokeWidth="1.6" strokeLinecap="round" opacity="1.0"/>
  <path d="M364.6 821.8 q-3.4 -10.8 -5.8 -18.0" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="0.8"/>
  <path d="M115.9 822.6 q-4.9 -11.2 -8.4 -18.7" fill="none" stroke="#4c8a44" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M352.0 810.2 q0.8 -10.5 1.3 -17.5" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.7"/>
  <path d="M268.5 785.1 q-2.5 -6.2 -4.2 -10.3" fill="none" stroke="#4c8a44" strokeWidth="1.6" strokeLinecap="round" opacity="0.7"/>
  <path d="M336.1 829.6 q5.3 -12.0 9.1 -20.0" fill="none" stroke="#2f6634" strokeWidth="2.2" strokeLinecap="round" opacity="0.9"/>
  <path d="M275.1 839.1 q-1.9 -13.4 -3.2 -22.3" fill="none" stroke="#5d9a4c" strokeWidth="2.3" strokeLinecap="round" opacity="0.6"/>
  <path d="M70.2 847.1 q4.3 -13.8 7.3 -22.9" fill="none" stroke="#4c8a44" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M359.2 847.5 q4.0 -11.2 6.8 -18.7" fill="none" stroke="#2f6634" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M322.1 785.8 q2.7 -8.3 4.6 -13.8" fill="none" stroke="#5d9a4c" strokeWidth="1.6" strokeLinecap="round" opacity="0.6"/>
  <path d="M304.1 837.8 q-0.7 -11.6 -1.2 -19.3" fill="none" stroke="#2f6634" strokeWidth="2.3" strokeLinecap="round" opacity="0.8"/>
  <path d="M29.0 814.6 q2.5 -8.4 4.2 -14.0" fill="none" stroke="#4c8a44" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M46.2 800.6 q4.7 -9.6 8.0 -16.0" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.7"/>
  <path d="M284.4 797.4 q4.8 -9.1 8.2 -15.2" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M345.6 832.5 q-3.2 -10.9 -5.4 -18.2" fill="none" stroke="#4c8a44" strokeWidth="2.2" strokeLinecap="round" opacity="0.6"/>
  <path d="M280.6 849.2 q-4.7 -11.5 -8.0 -19.2" fill="none" stroke="#2f6634" strokeWidth="2.4" strokeLinecap="round" opacity="0.7"/>
  <path d="M37.0 819.8 q3.7 -10.3 6.3 -17.1" fill="none" stroke="#4c8a44" strokeWidth="2.0" strokeLinecap="round" opacity="0.7"/>
  <path d="M288.2 820.5 q0.7 -11.2 1.2 -18.7" fill="none" stroke="#5d9a4c" strokeWidth="2.0" strokeLinecap="round" opacity="0.8"/>
  <path d="M353.1 778.4 q5.1 -5.9 8.7 -9.8" fill="none" stroke="#2f6634" strokeWidth="1.5" strokeLinecap="round" opacity="0.9"/>
  <path d="M389.0 841.5 q1.9 -12.0 3.3 -20.0" fill="none" stroke="#4c8a44" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M54.0 835.6 q1.7 -13.1 2.8 -21.8" fill="none" stroke="#4c8a44" strokeWidth="2.2" strokeLinecap="round" opacity="0.8"/>
  <path d="M77.5 849.8 q1.2 -14.1 2.1 -23.5" fill="none" stroke="#5d9a4c" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M45.5 785.0 q2.1 -8.3 3.6 -13.8" fill="none" stroke="#2f6634" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <path d="M73.6 811.1 q4.4 -10.3 7.5 -17.1" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M100.1 800.6 q-1.5 -7.8 -2.5 -13.0" fill="none" stroke="#5d9a4c" strokeWidth="1.8" strokeLinecap="round" opacity="0.9"/>
  <path d="M104.1 805.5 q1.4 -8.4 2.4 -14.0" fill="none" stroke="#3c7a3e" strokeWidth="1.9" strokeLinecap="round" opacity="0.6"/>
  <path d="M102.0 794.0 q2.9 -9.4 5.0 -15.6" fill="none" stroke="#5d9a4c" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M57.6 774.5 q2.8 -7.4 4.8 -12.3" fill="none" stroke="#2f6634" strokeWidth="1.5" strokeLinecap="round" opacity="0.8"/>
  <path d="M355.6 798.9 q-3.1 -7.6 -5.3 -12.7" fill="none" stroke="#2f6634" strokeWidth="1.8" strokeLinecap="round" opacity="0.6"/>
  <path d="M330.0 822.2 q4.8 -11.6 8.1 -19.3" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.8"/>
  <path d="M364.7 766.3 q-2.9 -4.2 -4.9 -7.0" fill="none" stroke="#5d9a4c" strokeWidth="1.4" strokeLinecap="round" opacity="1.0"/>
  <path d="M48.3 806.2 q-3.9 -10.5 -6.7 -17.5" fill="none" stroke="#5d9a4c" strokeWidth="1.9" strokeLinecap="round" opacity="1.0"/>
  <path d="M334.1 806.7 q1.0 -7.8 1.7 -13.0" fill="none" stroke="#3c7a3e" strokeWidth="1.9" strokeLinecap="round" opacity="0.8"/>
  <path d="M382.8 813.1 q-0.3 -11.0 -0.5 -18.3" fill="none" stroke="#4c8a44" strokeWidth="1.9" strokeLinecap="round" opacity="0.6"/>
  <path d="M279.0 835.5 q4.2 -12.4 7.1 -20.7" fill="none" stroke="#3c7a3e" strokeWidth="2.2" strokeLinecap="round" opacity="0.7"/>
  <path d="M375.9 847.3 q-0.9 -12.5 -1.5 -20.9" fill="none" stroke="#4c8a44" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M81.3 846.9 q-1.4 -12.2 -2.4 -20.3" fill="none" stroke="#4c8a44" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M90.9 827.4 q0.5 -10.9 0.9 -18.2" fill="none" stroke="#5d9a4c" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M102.5 767.3 q-3.5 -6.2 -5.9 -10.4" fill="none" stroke="#3c7a3e" strokeWidth="1.4" strokeLinecap="round" opacity="0.9"/>
  <path d="M310.2 839.2 q-3.1 -10.9 -5.3 -18.2" fill="none" stroke="#3c7a3e" strokeWidth="2.3" strokeLinecap="round" opacity="0.9"/>
  <path d="M332.7 800.4 q0.5 -7.7 0.8 -12.8" fill="none" stroke="#4c8a44" strokeWidth="1.8" strokeLinecap="round" opacity="0.7"/>
  <path d="M9.4 787.2 q3.5 -8.7 6.0 -14.6" fill="none" stroke="#3c7a3e" strokeWidth="1.6" strokeLinecap="round" opacity="0.6"/>
  <path d="M50.8 813.1 q4.8 -10.9 8.2 -18.1" fill="none" stroke="#2f6634" strokeWidth="1.9" strokeLinecap="round" opacity="0.7"/>
  <path d="M370.7 815.4 q0.8 -10.4 1.4 -17.3" fill="none" stroke="#4c8a44" strokeWidth="2.0" strokeLinecap="round" opacity="0.6"/>
  <path d="M47.8 849.7 q5.3 -13.2 8.9 -22.0" fill="none" stroke="#3c7a3e" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
  <path d="M284.5 829.2 q3.3 -12.6 5.6 -21.0" fill="none" stroke="#3c7a3e" strokeWidth="2.1" strokeLinecap="round" opacity="0.6"/>
  <path d="M107.6 815.2 q-3.1 -8.6 -5.2 -14.4" fill="none" stroke="#2f6634" strokeWidth="2.0" strokeLinecap="round" opacity="0.9"/>
  <path d="M89.6 796.6 q-5.1 -7.7 -8.7 -12.8" fill="none" stroke="#3c7a3e" strokeWidth="1.7" strokeLinecap="round" opacity="0.8"/>
  <path d="M97.2 828.8 q1.5 -11.3 2.6 -18.9" fill="none" stroke="#2f6634" strokeWidth="2.1" strokeLinecap="round" opacity="0.9"/>
  <path d="M318.7 848.9 q-1.0 -12.5 -1.8 -20.9" fill="none" stroke="#5d9a4c" strokeWidth="2.4" strokeLinecap="round" opacity="0.7"/>
  <use href={`#${uid}-jepunPutih`} x="-19.1" y="-19.1" width="38.2" height="38.2" transform="translate(301.1 840.1) rotate(229.5) scale(1 0.6)" opacity="0.8"/>
  <use href={`#${uid}-jepunPutih`} x="-14.4" y="-14.4" width="28.8" height="28.8" transform="translate(16.2 793.9) rotate(119.3) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-13.3" y="-13.3" width="26.5" height="26.5" transform="translate(51.8 793.1) rotate(54.7) scale(1 0.5)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-16.8" y="-16.8" width="33.7" height="33.7" transform="translate(144.5 821.7) rotate(303.6) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-19.6" y="-19.6" width="39.2" height="39.2" transform="translate(22.9 840.1) rotate(111.0) scale(1 0.5)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-16.2" y="-16.2" width="32.4" height="32.4" transform="translate(143.9 827.2) rotate(268.6) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-14.9" y="-14.9" width="29.8" height="29.8" transform="translate(87.9 798.7) rotate(4.3) scale(1 0.5)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-13.2" y="-13.2" width="26.4" height="26.4" transform="translate(210.3 792.6) rotate(162.2) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-16.7" y="-16.7" width="33.4" height="33.4" transform="translate(10.4 821.6) rotate(233.4) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunMerah`} x="-12.3" y="-12.3" width="24.6" height="24.6" transform="translate(118.4 776.3) rotate(357.5) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-14.7" y="-14.7" width="29.4" height="29.4" transform="translate(329.9 802.9) rotate(244.2) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-12.5" y="-12.5" width="25.0" height="25.0" transform="translate(75.8 792.0) rotate(266.2) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunMerah`} x="-15.5" y="-15.5" width="30.9" height="30.9" transform="translate(142.8 813.7) rotate(346.5) scale(1 0.6)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-14.8" y="-14.8" width="29.7" height="29.7" transform="translate(215.4 797.6) rotate(4.4) scale(1 0.7)" opacity="0.8"/>
  <use href={`#${uid}-jepunPutih`} x="-14.5" y="-14.5" width="29.1" height="29.1" transform="translate(335.8 799.6) rotate(87.7) scale(1 0.6)" opacity="0.9"/>
  <use href={`#${uid}-jepunPutih`} x="-16.6" y="-16.6" width="33.2" height="33.2" transform="translate(276.4 816.0) rotate(112.5) scale(1 0.6)" opacity="0.9"/>
 </g>
  );
}

function RantingKiri({ uid, rantingKiriRef }: { uid: string; rantingKiriRef: GRef }) {
  return (
 <g ref={rantingKiriRef}filter={`url(#${uid}-dekatBlur)`}>
  <path d="M-19.7 1.7 L36.8 26.7 L92.9 35.1 L138.6 25.4 L137.4 18.6 L91.1 24.9 L39.2 13.3 L-12.3 -13.7 Z" fill="#5d4632"/>
  <path d="M39.2 13.3 L91.1 24.9" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M35.8 26.5 Q38.0 22.0 40.2 13.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="37.1" cy="22.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M91.9 35.2 Q92.0 32.0 92.1 24.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="92.0" cy="32.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M34.6 23.0 L63.2 53.9 L86.1 85.3 L89.9 82.7 L68.8 50.1 L41.4 17.0 Z" fill="#5d4632"/>
  <path d="M68.8 50.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M63.3 54.1 Q66.0 54.0 68.7 49.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="64.9" cy="52.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <g transform="translate(138.0 22.0) scale(0.9)">
   <use href={`#${uid}-daun`} x="-14.6" y="-43.2" width="29.2" height="43.2" transform="rotate(-70.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-12.1" y="-56.6" width="24.2" height="56.6" transform="rotate(-44.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.4" y="-51.0" width="26.8" height="51.0" transform="rotate(-18.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-11.5" y="-54.5" width="23.0" height="54.5" transform="rotate(8.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-14.7" y="-55.9" width="29.5" height="55.9" transform="rotate(34.0)" opacity="0.6"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-19.0" y="-19.0" width="38.0" height="38.0" transform="translate(145.6 14.4) rotate(24.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunMerah`} x="-14.2" y="-14.2" width="28.5" height="28.5" transform="translate(122.8 25.8) rotate(-36.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(151.3 6.8) rotate(28) scale(0.9)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(122.8 12.5) rotate(-34) scale(0.9)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(88.0 84.0) scale(0.8)">
   <use href={`#${uid}-daun`} x="-12.6" y="-41.4" width="25.2" height="41.4" transform="rotate(-58.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-14.0" y="-45.3" width="28.0" height="45.3" transform="rotate(-30.0)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-14.8" y="-46.0" width="29.7" height="46.0" transform="rotate(-4.0)" opacity="0.6"/>
   <use href={`#${uid}-daun`} x="-11.7" y="-50.7" width="23.4" height="50.7" transform="rotate(24.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-12.5" y="-45.2" width="25.0" height="45.2" transform="rotate(50.0)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-13.6" y="-13.6" width="27.2" height="27.2" transform="translate(92.8 79.2) rotate(52.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(99.2 71.2) rotate(28) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(75.2 76.0) rotate(-34) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(30.0 12.0) scale(0.8)">
   <use href={`#${uid}-daun`} x="-15.3" y="-55.3" width="30.6" height="55.3" transform="rotate(-80.0)" opacity="0.6"/>
   <use href={`#${uid}-daun`} x="-11.2" y="-40.4" width="22.3" height="40.4" transform="rotate(-52.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-13.8" y="-43.7" width="27.6" height="43.7" transform="rotate(-24.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-14.1" y="-52.1" width="28.2" height="52.1" transform="rotate(4.0)" opacity="1.0"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-15.3" y="-15.3" width="30.6" height="30.6" transform="translate(26.6 8.6) rotate(-18.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(41.9 -1.6) rotate(28) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(16.4 3.5) rotate(-34) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
 </g>
  );
}

function RantingKanan({ uid, rantingKananRef }: { uid: string; rantingKananRef: GRef }) {
  return (
 <g ref={rantingKananRef}filter={`url(#${uid}-dekatBlur)`}>
  <path d="M402.5 -15.8 L350.7 9.3 L301.1 21.0 L256.8 12.6 L255.2 19.4 L298.9 31.0 L353.3 22.7 L409.5 -0.2 Z" fill="#5d4632"/>
  <path d="M353.3 22.7 L298.9 31.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M349.9 9.5 Q352.0 18.0 354.1 22.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="351.2" cy="13.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M300.0 20.8 Q300.0 28.0 300.0 31.2" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="300.0" cy="23.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <path d="M348.5 13.2 L323.1 46.2 L304.1 78.8 L307.9 81.2 L328.9 49.8 L355.5 18.8 Z" fill="#5d4632"/>
  <path d="M328.9 49.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
  <path d="M323.3 46.0 Q326.0 50.0 328.7 50.0" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
  <circle cx="324.9" cy="47.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
  <g transform="translate(256.0 16.0) scale(0.9)">
   <use href={`#${uid}-daun`} x="-15.5" y="-48.4" width="30.9" height="48.4" transform="rotate(-34.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.6" y="-40.9" width="27.2" height="40.9" transform="rotate(-8.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-15.5" y="-56.6" width="30.9" height="56.6" transform="rotate(18.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.4" y="-47.7" width="22.9" height="47.7" transform="rotate(44.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.4" y="-40.9" width="22.8" height="40.9" transform="rotate(70.0)" opacity="0.7"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-19.0" y="-19.0" width="38.0" height="38.0" transform="translate(248.4 8.4) rotate(-24.0) scale(1 1.0)" opacity="1.0"/>
  <use href={`#${uid}-jepunPutih`} x="-14.2" y="-14.2" width="28.5" height="28.5" transform="translate(271.2 19.8) rotate(36.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(269.3 0.8) rotate(28) scale(0.9)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(240.8 6.5) rotate(-34) scale(0.9)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(306.0 80.0) scale(0.8)">
   <use href={`#${uid}-daun`} x="-13.4" y="-54.6" width="26.7" height="54.6" transform="rotate(-50.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-12.5" y="-49.2" width="24.9" height="49.2" transform="rotate(-24.0)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-12.5" y="-40.9" width="24.9" height="40.9" transform="rotate(4.0)" opacity="0.6"/>
   <use href={`#${uid}-daun`} x="-14.0" y="-47.4" width="28.0" height="47.4" transform="rotate(30.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.9" y="-49.7" width="27.7" height="49.7" transform="rotate(58.0)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-13.6" y="-13.6" width="27.2" height="27.2" transform="translate(301.2 75.2) rotate(-52.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(317.2 67.2) rotate(28) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(293.2 72.0) rotate(-34) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(362.0 10.0) scale(0.8)">
   <use href={`#${uid}-daun`} x="-14.7" y="-47.8" width="29.4" height="47.8" transform="rotate(-4.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-11.5" y="-53.8" width="23.0" height="53.8" transform="rotate(24.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.3" y="-52.9" width="24.5" height="52.9" transform="rotate(52.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.6" y="-45.6" width="25.2" height="45.6" transform="rotate(80.0)" opacity="0.7"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-15.3" y="-15.3" width="30.6" height="30.6" transform="translate(365.4 6.6) rotate(18.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(373.9 -3.6) rotate(28) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
  <g transform="translate(348.4 1.5) rotate(-34) scale(0.8)">
   <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
   <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
  </g>
 </g>
  );
}

function BingkaiTepi({ uid, bingkaiRef }: { uid: string; bingkaiRef: GRef }) {
  return (
 <g ref={bingkaiRef}opacity="0">
  <rect x="13" y="13" width="364" height="818" rx="26" fill="none" stroke="#8aa64c" strokeWidth="2.4" opacity=".85"/>
  <rect x="21" y="21" width="348" height="802" rx="21" fill="none" stroke="#c3d488" strokeWidth="1.4" opacity=".8"/>
  <path d="M24.0 17 l7 7.0 M31.0 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M24.0 827 l7 -7.0 M31.0 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M37.6 17 l7 7.0 M44.6 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M37.6 827 l7 -7.0 M44.6 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M51.2 17 l7 7.0 M58.2 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M51.2 827 l7 -7.0 M58.2 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M64.8 17 l7 7.0 M71.8 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M64.8 827 l7 -7.0 M71.8 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M78.4 17 l7 7.0 M85.4 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M78.4 827 l7 -7.0 M85.4 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M92.0 17 l7 7.0 M99.0 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M92.0 827 l7 -7.0 M99.0 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M105.6 17 l7 7.0 M112.6 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M105.6 827 l7 -7.0 M112.6 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M119.2 17 l7 7.0 M126.2 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M119.2 827 l7 -7.0 M126.2 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M132.8 17 l7 7.0 M139.8 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M132.8 827 l7 -7.0 M139.8 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M146.4 17 l7 7.0 M153.4 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M146.4 827 l7 -7.0 M153.4 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M160.0 17 l7 7.0 M167.0 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M160.0 827 l7 -7.0 M167.0 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M173.6 17 l7 7.0 M180.6 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M173.6 827 l7 -7.0 M180.6 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M187.2 17 l7 7.0 M194.2 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M187.2 827 l7 -7.0 M194.2 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M200.8 17 l7 7.0 M207.8 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M200.8 827 l7 -7.0 M207.8 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M214.4 17 l7 7.0 M221.4 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M214.4 827 l7 -7.0 M221.4 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M228.0 17 l7 7.0 M235.0 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M228.0 827 l7 -7.0 M235.0 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M241.6 17 l7 7.0 M248.6 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M241.6 827 l7 -7.0 M248.6 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M255.2 17 l7 7.0 M262.2 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M255.2 827 l7 -7.0 M262.2 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M268.8 17 l7 7.0 M275.8 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M268.8 827 l7 -7.0 M275.8 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M282.4 17 l7 7.0 M289.4 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M282.4 827 l7 -7.0 M289.4 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M296.0 17 l7 7.0 M303.0 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M296.0 827 l7 -7.0 M303.0 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M309.6 17 l7 7.0 M316.6 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M309.6 827 l7 -7.0 M316.6 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M323.2 17 l7 7.0 M330.2 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M323.2 827 l7 -7.0 M330.2 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M336.8 17 l7 7.0 M343.8 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M336.8 827 l7 -7.0 M343.8 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M350.4 17 l7 7.0 M357.4 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M350.4 827 l7 -7.0 M357.4 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M364.0 17 l7 7.0 M371.0 17 l-7 7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M364.0 827 l7 -7.0 M371.0 827 l-7 -7.0" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 30.0 l7.0 7 M17 37.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 30.0 l-7.0 7 M373 37.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 44.2 l7.0 7 M17 51.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 44.2 l-7.0 7 M373 51.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 58.4 l7.0 7 M17 65.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 58.4 l-7.0 7 M373 65.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 72.6 l7.0 7 M17 79.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 72.6 l-7.0 7 M373 79.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 86.8 l7.0 7 M17 93.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 86.8 l-7.0 7 M373 93.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 101.0 l7.0 7 M17 108.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 101.0 l-7.0 7 M373 108.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 115.2 l7.0 7 M17 122.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 115.2 l-7.0 7 M373 122.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 129.4 l7.0 7 M17 136.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 129.4 l-7.0 7 M373 136.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 143.6 l7.0 7 M17 150.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 143.6 l-7.0 7 M373 150.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 157.8 l7.0 7 M17 164.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 157.8 l-7.0 7 M373 164.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 172.0 l7.0 7 M17 179.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 172.0 l-7.0 7 M373 179.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 186.2 l7.0 7 M17 193.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 186.2 l-7.0 7 M373 193.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 200.4 l7.0 7 M17 207.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 200.4 l-7.0 7 M373 207.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 214.6 l7.0 7 M17 221.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 214.6 l-7.0 7 M373 221.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 228.8 l7.0 7 M17 235.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 228.8 l-7.0 7 M373 235.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 243.0 l7.0 7 M17 250.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 243.0 l-7.0 7 M373 250.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 257.2 l7.0 7 M17 264.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 257.2 l-7.0 7 M373 264.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 271.4 l7.0 7 M17 278.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 271.4 l-7.0 7 M373 278.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 285.6 l7.0 7 M17 292.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 285.6 l-7.0 7 M373 292.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 299.8 l7.0 7 M17 306.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 299.8 l-7.0 7 M373 306.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 314.0 l7.0 7 M17 321.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 314.0 l-7.0 7 M373 321.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 328.2 l7.0 7 M17 335.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 328.2 l-7.0 7 M373 335.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 342.4 l7.0 7 M17 349.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 342.4 l-7.0 7 M373 349.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 356.6 l7.0 7 M17 363.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 356.6 l-7.0 7 M373 363.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 370.8 l7.0 7 M17 377.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 370.8 l-7.0 7 M373 377.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 385.0 l7.0 7 M17 392.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 385.0 l-7.0 7 M373 392.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 399.2 l7.0 7 M17 406.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 399.2 l-7.0 7 M373 406.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 413.4 l7.0 7 M17 420.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 413.4 l-7.0 7 M373 420.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 427.6 l7.0 7 M17 434.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 427.6 l-7.0 7 M373 434.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 441.8 l7.0 7 M17 448.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 441.8 l-7.0 7 M373 448.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 456.0 l7.0 7 M17 463.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 456.0 l-7.0 7 M373 463.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 470.2 l7.0 7 M17 477.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 470.2 l-7.0 7 M373 477.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 484.4 l7.0 7 M17 491.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 484.4 l-7.0 7 M373 491.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 498.6 l7.0 7 M17 505.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 498.6 l-7.0 7 M373 505.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 512.8 l7.0 7 M17 519.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 512.8 l-7.0 7 M373 519.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 527.0 l7.0 7 M17 534.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 527.0 l-7.0 7 M373 534.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 541.2 l7.0 7 M17 548.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 541.2 l-7.0 7 M373 548.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 555.4 l7.0 7 M17 562.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 555.4 l-7.0 7 M373 562.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 569.6 l7.0 7 M17 576.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 569.6 l-7.0 7 M373 576.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 583.8 l7.0 7 M17 590.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 583.8 l-7.0 7 M373 590.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 598.0 l7.0 7 M17 605.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 598.0 l-7.0 7 M373 605.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 612.2 l7.0 7 M17 619.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 612.2 l-7.0 7 M373 619.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 626.4 l7.0 7 M17 633.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 626.4 l-7.0 7 M373 633.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 640.6 l7.0 7 M17 647.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 640.6 l-7.0 7 M373 647.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 654.8 l7.0 7 M17 661.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 654.8 l-7.0 7 M373 661.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 669.0 l7.0 7 M17 676.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 669.0 l-7.0 7 M373 676.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 683.2 l7.0 7 M17 690.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 683.2 l-7.0 7 M373 690.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 697.4 l7.0 7 M17 704.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 697.4 l-7.0 7 M373 704.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 711.6 l7.0 7 M17 718.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 711.6 l-7.0 7 M373 718.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 725.8 l7.0 7 M17 732.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 725.8 l-7.0 7 M373 732.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 740.0 l7.0 7 M17 747.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 740.0 l-7.0 7 M373 747.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 754.2 l7.0 7 M17 761.2 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 754.2 l-7.0 7 M373 761.2 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 768.4 l7.0 7 M17 775.4 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 768.4 l-7.0 7 M373 775.4 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 782.6 l7.0 7 M17 789.6 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 782.6 l-7.0 7 M373 789.6 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 796.8 l7.0 7 M17 803.8 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 796.8 l-7.0 7 M373 803.8 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M17 811.0 l7.0 7 M17 818.0 l7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <path d="M373 811.0 l-7.0 7 M373 818.0 l-7.0 -7" stroke="#a9c46a" strokeWidth="1.8" opacity=".8"/>
  <g transform="translate(30.0 44.0) scale(0.9)">
   <use href={`#${uid}-daun`} x="-13.1" y="-47.2" width="26.3" height="47.2" transform="rotate(90.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.0" y="-44.2" width="22.0" height="44.2" transform="rotate(114.0)" opacity="0.8"/>
   <use href={`#${uid}-daun`} x="-11.6" y="-42.3" width="23.3" height="42.3" transform="rotate(140.0)" opacity="1.0"/>
   <use href={`#${uid}-daun`} x="-13.6" y="-46.4" width="27.2" height="46.4" transform="rotate(164.0)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-17.0" y="-17.0" width="34.0" height="34.0" transform="translate(44.0 60.0) rotate(129.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(360.0 44.0) scale(0.9)">
   <use href={`#${uid}-daun`} x="-12.6" y="-55.9" width="25.2" height="55.9" transform="rotate(-166.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.2" y="-47.2" width="22.4" height="47.2" transform="rotate(-142.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-13.7" y="-48.9" width="27.3" height="48.9" transform="rotate(-116.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.9" y="-52.2" width="23.9" height="52.2" transform="rotate(-92.0)" opacity="0.7"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-17.0" y="-17.0" width="34.0" height="34.0" transform="translate(346.0 60.0) rotate(247.0) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(30.0 800.0) scale(0.9)">
   <use href={`#${uid}-daun`} x="-11.8" y="-54.6" width="23.6" height="54.6" transform="rotate(14.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-13.4" y="-43.3" width="26.9" height="43.3" transform="rotate(38.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.5" y="-51.8" width="23.1" height="51.8" transform="rotate(64.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.8" y="-43.4" width="25.5" height="43.4" transform="rotate(88.0)" opacity="0.6"/>
  </g>
  <use href={`#${uid}-jepunPutih`} x="-17.0" y="-17.0" width="34.0" height="34.0" transform="translate(44.0 784.0) rotate(339.9) scale(1 1.0)" opacity="1.0"/>
  <g transform="translate(360.0 800.0) scale(0.9)">
   <use href={`#${uid}-daun`} x="-13.1" y="-46.3" width="26.1" height="46.3" transform="rotate(-90.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.3" y="-45.9" width="24.6" height="45.9" transform="rotate(-66.0)" opacity="0.9"/>
   <use href={`#${uid}-daun`} x="-11.1" y="-49.6" width="22.2" height="49.6" transform="rotate(-40.0)" opacity="0.7"/>
   <use href={`#${uid}-daun`} x="-12.5" y="-50.6" width="25.0" height="50.6" transform="rotate(-16.0)" opacity="0.9"/>
  </g>
  <use href={`#${uid}-jepunMerah`} x="-17.0" y="-17.0" width="34.0" height="34.0" transform="translate(346.0 784.0) rotate(313.5) scale(1 1.0)" opacity="1.0"/>
 </g>
  );
}

function PanelArt({ uid }: { uid: string }) {
  return (
 <svg className={styles.panelSvg} viewBox="0 0 320 462" aria-hidden="true">
  <ellipse cx="160" cy="231" rx="128" ry="198" fill="#fffdf2"/>
  <ellipse cx="160" cy="231" rx="128" ry="198" fill={`url(#${uid}-grad-panel)`}/>
  <g transform="translate(304.7 231.0) rotate(88.2)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(294.9 246.3) rotate(93.4)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(302.8 262.9) rotate(95.8)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(292.3 276.8) rotate(97.2)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(298.2 294.3) rotate(99.8)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(286.1 306.0) rotate(105.5)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(289.9 323.8) rotate(109.0)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(277.3 333.7) rotate(110.6)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(280.1 352.5) rotate(113.4)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(264.9 357.9) rotate(118.2)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(266.6 377.7) rotate(120.3)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(252.0 381.3) rotate(125.4)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(250.5 399.4) rotate(130.7)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(236.3 400.8) rotate(135.2)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(232.3 416.8) rotate(139.9)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(219.1 417.1) rotate(146.1)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(212.6 429.9) rotate(147.9)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(200.0 427.6) rotate(155.3)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(192.1 439.4) rotate(161.4)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(180.3 435.3) rotate(165.6)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(170.8 444.9) rotate(172.6)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(160.0 436.1) rotate(178.2)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(149.2 445.4) rotate(-174.9)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(140.0 432.2) rotate(-166.7)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(127.7 441.0) rotate(-159.8)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(120.5 425.2) rotate(-153.4)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(107.2 430.8) rotate(-149.7)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(101.2 416.1) rotate(-143.5)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(87.9 416.4) rotate(-137.7)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(83.5 401.3) rotate(-133.3)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(70.4 397.8) rotate(-129.2)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(67.3 382.5) rotate(-124.5)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(54.7 376.0) rotate(-121.3)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(53.2 360.2) rotate(-116.1)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(40.6 351.8) rotate(-112.6)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(42.2 334.2) rotate(-112.7)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(29.6 324.2) rotate(-105.9)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(35.1 305.4) rotate(-102.8)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(21.0 294.7) rotate(-99.9)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(28.9 276.4) rotate(-97.7)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(16.2 263.2) rotate(-97.7)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(25.6 246.3) rotate(-92.5)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(14.6 231.0) rotate(-91.2)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(24.8 215.6) rotate(-86.6)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(17.1 199.1) rotate(-84.9)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(27.6 185.2) rotate(-80.2)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(22.4 168.0) rotate(-79.5)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(33.6 155.8) rotate(-76.7)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(29.8 138.0) rotate(-72.6)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(42.7 128.3) rotate(-70.1)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(40.4 110.0) rotate(-67.1)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(54.2 103.0) rotate(-60.3)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(54.0 85.0) rotate(-60.2)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(68.1 80.7) rotate(-53.4)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(68.8 61.4) rotate(-50.4)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(83.7 61.2) rotate(-47.2)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(87.3 44.1) rotate(-41.3)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(101.0 45.2) rotate(-34.9)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(107.4 32.0) rotate(-31.7)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(119.9 33.8) rotate(-24.7)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(128.1 24.0) rotate(-18.8)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(139.6 26.0) rotate(-12.5)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(149.2 18.5) rotate(-7.4)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(160.0 25.4) rotate(1.2)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(170.8 17.5) rotate(4.7)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(180.1 28.1) rotate(12.8)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(192.2 21.3) rotate(18.1)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(199.4 36.9) rotate(25.3)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(213.3 29.4) rotate(29.4)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(218.1 47.9) rotate(35.9)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(232.1 45.7) rotate(42.9)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(236.5 60.7) rotate(46.3)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(249.8 63.8) rotate(49.8)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(252.9 79.0) rotate(53.5)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(265.0 86.3) rotate(57.2)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(266.6 102.0) rotate(60.3)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(279.1 110.5) rotate(64.0)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(277.2 128.3) rotate(69.8)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(290.4 137.7) rotate(71.0)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(285.4 156.3) rotate(76.5)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(298.6 167.5) rotate(77.1)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#cfe08a" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(290.6 185.7) rotate(80.9)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#8fb04f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(303.2 198.9) rotate(82.3)">
   <rect x="-11.1" y="-7.8" width="22.3" height="15.5" rx="2.8" fill="#e3ecae" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <g transform="translate(294.5 215.7) rotate(86.9)">
   <rect x="-11.1" y="-6.5" width="22.3" height="13.0" rx="2.3" fill="#7d9b3f" stroke="#7d9440" strokeWidth="1.1"/>
   <path d="M-9.1 0 h18.3" stroke="#8aa64c" strokeWidth="1" opacity=".65"/>
  </g>
  <ellipse cx="160" cy="231" rx="123" ry="193" fill="none" stroke="#a8894a" strokeWidth="1.6" opacity=".8"/>
  <ellipse cx="160" cy="231" rx="153" ry="223" fill="none" stroke="#8aa64c" strokeWidth="1.2" opacity=".55"/>
  <path d="M308.3 279.4 q16.4 -0.3 27.3 6.1" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(-4.4 308.3 279.4)"/>
  <path d="M279.3 368.6 q13.5 6.6 22.4 17.7" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(4.1 279.3 368.6)"/>
  <path d="M226.6 430.6 q5.5 7.3 9.1 18.8" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(1.5 226.6 430.6)"/>
  <path d="M160.7 453.0 q0.1 14.6 0.1 31.0" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(-3.4 160.7 453.0)"/>
  <path d="M94.7 431.4 q-8.1 13.1 -13.5 28.4" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(3.3 94.7 431.4)"/>
  <path d="M41.6 370.2 q-13.5 6.8 -22.4 18.1" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(2.8 41.6 370.2)"/>
  <path d="M12.0 281.4 q-13.0 -1.0 -21.6 5.0" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(-2.5 12.0 281.4)"/>
  <path d="M11.7 182.6 q-12.6 -6.8 -20.9 -4.7" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(3.0 11.7 182.6)"/>
  <path d="M40.7 93.4 q-14.9 -15.8 -24.8 -19.6" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(2.3 40.7 93.4)"/>
  <path d="M93.4 31.4 q-8.1 -20.7 -13.6 -27.9" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(-3.6 93.4 31.4)"/>
  <path d="M159.3 9.0 q-0.1 -21.6 -0.1 -29.3" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(1.4 159.3 9.0)"/>
  <path d="M225.3 30.5 q5.8 -16.3 9.7 -20.5" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(0.9 225.3 30.5)"/>
  <path d="M278.4 91.8 q11.1 -12.9 18.4 -14.8" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(4.7 278.4 91.8)"/>
  <path d="M308.0 180.6 q13.6 -7.2 22.6 -5.3" fill="none" stroke="#9db95c" strokeWidth="3" strokeLinecap="round" transform="rotate(-2.8 308.0 180.6)"/>
 </svg>
  );
}

function BungaPuncakArt({ uid }: { uid: string }) {
  return (
 <svg viewBox="-52 -52 104 104" aria-hidden="true">
  <use href={`#${uid}-jepunPutih`} x="-46" y="-46" width="92" height="92"/>
  <use href={`#${uid}-daun`} x="-34" y="-6" width="30" height="56" transform="rotate(-52)"/>
  <use href={`#${uid}-daun`} x="6" y="-6" width="30" height="56" transform="rotate(52)"/>
 </svg>
  );
}

function SampulArt({ uid }: { uid: string }) {
  return (
 <svg className={styles.sampulSvg} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="390" height="844" fill={`url(#${uid}-grad-langit)`}/>
  <circle cx="332" cy="92" r="150" fill={`url(#${uid}-grad-matahari)`}/>
  <g opacity=".66">
   <ellipse cx="42.3" cy="752.0" rx="75.5" ry="11.2" fill="#2e5a33" opacity=".3"/>
   <path d="M41.2 749.6 L45.0 686.5 L32.4 636.5 L42.5 589.0 L25.8 584.7 L11.4 631.0 L19.2 691.2 L10.8 746.4 Z" fill="#5d4632"/>
   <path d="M19.2 691.2 L11.4 631.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M45.2 688.4 Q32.1 690.8 19.0 689.3" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="37.4" cy="688.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M32.8 634.0 Q21.9 635.8 11.0 633.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="26.3" cy="633.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M40.1 582.1 L13.7 552.8 L-29.4 530.7 L-32.9 536.9 L8.1 562.5 L28.2 591.6 Z" fill="#5d4632"/>
   <path d="M8.1 562.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M14.4 553.3 Q10.9 559.7 7.4 562.0" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="12.3" cy="555.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M-28.2 532.2 L-37.8 517.5 L-46.4 512.0 L-48.5 514.8 L-40.8 521.6 L-34.0 535.4 Z" fill="#5d4632"/>
   <path d="M-40.8 521.6" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-37.3 517.9 Q-39.3 521.5 -41.3 521.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-38.5" cy="518.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M-27.8 534.0 L-27.6 516.7 L-27.3 507.5 L-30.9 507.1 L-32.6 516.2 L-34.4 533.6 Z" fill="#5d4632"/>
   <path d="M-32.6 516.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-27.6 516.7 Q-30.1 518.5 -32.6 516.3" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-29.1" cy="516.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M-28.5 535.8 L-20.9 523.9 L-12.0 519.1 L-13.5 515.8 L-23.0 519.2 L-33.8 531.8 Z" fill="#5d4632"/>
   <path d="M-23.0 519.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-20.2 523.5 Q-21.9 523.6 -23.6 519.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-21.3" cy="522.3" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M41.7 585.5 L31.2 540.1 L6.6 505.4 L0.6 509.2 L21.8 546.1 L26.6 588.2 Z" fill="#5d4632"/>
   <path d="M21.8 546.1" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M31.7 541.1 Q26.5 545.1 21.3 545.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="28.6" cy="542.3" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M6.4 505.6 L-3.1 491.0 L-11.7 485.5 L-13.8 488.3 L-6.1 495.0 L0.7 508.9 Z" fill="#5d4632"/>
   <path d="M-6.1 495.0" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M-2.6 491.4 Q-4.6 495.0 -6.6 494.6" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="-3.8" cy="492.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M6.9 507.5 L7.1 490.2 L7.4 481.0 L3.8 480.6 L2.0 489.7 L0.3 507.1 Z" fill="#5d4632"/>
   <path d="M2.0 489.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M7.1 490.1 Q4.6 491.9 2.0 489.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="5.6" cy="490.0" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M6.2 509.3 L13.8 497.4 L22.6 492.6 L21.2 489.3 L11.7 492.7 L0.9 505.3 Z" fill="#5d4632"/>
   <path d="M11.7 492.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M14.4 496.9 Q12.7 497.0 11.0 493.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="13.4" cy="495.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M41.8 586.8 L39.2 538.6 L45.8 497.8 L38.8 496.3 L28.3 536.3 L26.5 586.9 Z" fill="#5d4632"/>
   <path d="M28.3 536.3" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M39.3 538.0 Q33.8 539.5 28.2 537.0" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="36.0" cy="537.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M45.2 495.4 L35.7 480.8 L27.1 475.3 L24.9 478.1 L32.6 484.8 L39.4 498.7 Z" fill="#5d4632"/>
   <path d="M32.6 484.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M36.2 481.2 Q34.2 484.8 32.2 484.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="35.0" cy="482.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M45.6 497.3 L45.9 480.0 L46.1 470.8 L42.6 470.4 L40.8 479.5 L39.0 496.9 Z" fill="#5d4632"/>
   <path d="M40.8 479.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M45.9 479.9 Q43.3 481.7 40.8 479.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="44.4" cy="479.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M45.0 499.1 L52.5 487.2 L61.4 482.4 L60.0 479.1 L50.5 482.5 L39.7 495.1 Z" fill="#5d4632"/>
   <path d="M50.5 482.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M53.2 486.7 Q51.5 486.8 49.8 482.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="52.2" cy="485.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M41.2 589.8 L55.4 550.2 L83.7 515.8 L78.4 511.0 L47.0 542.7 L27.1 583.9 Z" fill="#5d4632"/>
   <path d="M47.0 542.7" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M55.9 549.5 Q51.2 548.4 46.5 543.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="53.1" cy="547.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M84.0 511.8 L74.4 497.1 L65.8 491.6 L63.7 494.4 L71.4 501.2 L78.2 515.0 Z" fill="#5d4632"/>
   <path d="M71.4 501.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M74.9 497.5 Q72.9 501.1 70.9 500.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="73.7" cy="498.5" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M84.4 513.6 L84.6 496.3 L84.9 487.1 L81.3 486.7 L79.6 495.8 L77.8 513.2 Z" fill="#5d4632"/>
   <path d="M79.6 495.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M84.6 496.3 Q82.1 498.1 79.6 495.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="83.1" cy="496.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M83.7 515.4 L91.3 503.5 L100.2 498.7 L98.7 495.4 L89.2 498.8 L78.4 511.4 Z" fill="#5d4632"/>
   <path d="M89.2 498.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M92.0 503.1 Q90.3 503.2 88.6 499.3" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="90.9" cy="501.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M38.8 593.0 L66.1 569.6 L111.0 549.4 L108.3 542.7 L62.0 559.2 L29.6 580.7 Z" fill="#5d4632"/>
   <path d="M62.0 559.2" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M66.7 569.3 Q64.0 566.4 61.4 559.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="65.1" cy="566.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M112.5 544.4 L103.0 529.7 L94.4 524.2 L92.2 527.1 L99.9 533.8 L106.8 547.7 Z" fill="#5d4632"/>
   <path d="M99.9 533.8" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M103.5 530.2 Q101.5 533.8 99.5 533.4" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="102.3" cy="531.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M112.9 546.2 L113.2 529.0 L113.5 519.7 L109.9 519.3 L108.1 528.4 L106.3 545.8 Z" fill="#5d4632"/>
   <path d="M108.1 528.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M113.2 528.9 Q110.7 530.7 108.1 528.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="111.7" cy="528.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M112.3 548.0 L119.9 536.1 L128.7 531.4 L127.3 528.1 L117.8 531.5 L107.0 544.1 Z" fill="#5d4632"/>
   <path d="M117.8 531.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M120.5 535.7 Q118.8 535.8 117.1 531.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="119.5" cy="534.6" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(-47.4 513.4) scale(0.8)">
    <use href={`#${uid}-daun`} x="-14.0" y="-56.7" width="28.1" height="56.7" transform="rotate(-60.5)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-14.7" y="-46.5" width="29.3" height="46.5" transform="rotate(-8.7)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.2" y="-54.5" width="30.4" height="54.5" transform="rotate(17.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.0" y="-46.6" width="24.0" height="46.6" transform="rotate(43.5)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-11.0" y="-41.9" width="22.0" height="41.9" transform="rotate(63.5)" opacity="0.6"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(-39.5 503.9) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(-57.0 508.6) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-36.3 500.7) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-60.2 505.4) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-29.1 507.3) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.9" y="-55.5" width="23.7" height="55.5" transform="rotate(-48.9)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-15.1" y="-42.5" width="30.2" height="42.5" transform="rotate(-35.2)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-44.8" width="26.1" height="44.8" transform="rotate(7.1)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.6" y="-41.8" width="25.3" height="41.8" transform="rotate(30.4)" opacity="1.0"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-11.9" y="-11.9" width="23.9" height="23.9" transform="translate(-24.3 496.1) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-17.9 494.6) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-41.8 499.3) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-12.8 517.5) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.7" y="-47.5" width="25.3" height="47.5" transform="rotate(-55.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-40.5" width="26.7" height="40.5" transform="rotate(-35.7)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.0" y="-42.1" width="26.0" height="42.1" transform="rotate(-8.4)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-14.6" y="-47.2" width="29.2" height="47.2" transform="rotate(18.8)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-13.5" y="-41.5" width="26.9" height="41.5" transform="rotate(33.9)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-14.7" y="-42.7" width="29.4" height="42.7" transform="rotate(56.9)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(-4.8 507.9) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(-22.3 512.7) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-1.6 504.8) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-25.5 509.5) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-12.8 486.9) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.6" y="-48.9" width="25.2" height="48.9" transform="rotate(-54.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.1" y="-43.1" width="26.1" height="43.1" transform="rotate(-35.8)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.0" y="-53.4" width="22.1" height="53.4" transform="rotate(32.2)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.7" y="-56.0" width="29.4" height="56.0" transform="rotate(66.7)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-11.9" y="-11.9" width="23.9" height="23.9" transform="translate(-8.0 475.7) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(-1.6 474.2) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-25.5 478.9) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(5.6 480.8) scale(0.8)">
    <use href={`#${uid}-daun`} x="-14.9" y="-54.7" width="29.8" height="54.7" transform="rotate(-59.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-44.6" width="26.7" height="44.6" transform="rotate(-35.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.0" y="-53.1" width="28.0" height="53.1" transform="rotate(-9.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.0" y="-42.3" width="28.0" height="42.3" transform="rotate(11.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.7" y="-48.8" width="27.5" height="48.8" transform="rotate(57.5)" opacity="0.6"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(13.6 471.2) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(-3.9 476.0) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(16.7 468.0) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(-7.1 472.8) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(21.9 491.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-15.0" y="-56.5" width="30.0" height="56.5" transform="rotate(-49.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.3" y="-45.7" width="28.7" height="45.7" transform="rotate(-32.2)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-56.3" width="26.7" height="56.3" transform="rotate(-15.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.5" y="-50.6" width="30.9" height="50.6" transform="rotate(7.3)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.5" y="-46.4" width="30.9" height="46.4" transform="rotate(64.8)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-11.9" y="-11.9" width="23.9" height="23.9" transform="translate(26.7 479.8) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(33.1 478.2) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(9.2 483.0) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(26.0 476.7) scale(0.8)">
    <use href={`#${uid}-daun`} x="-15.3" y="-40.5" width="30.7" height="40.5" transform="rotate(-54.3)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.2" y="-54.2" width="28.4" height="54.2" transform="rotate(-29.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.0" y="-51.8" width="28.1" height="51.8" transform="rotate(-17.5)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-11.5" y="-53.5" width="22.9" height="53.5" transform="rotate(7.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.7" y="-50.8" width="29.4" height="50.8" transform="rotate(34.3)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(34.0 467.1) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(16.5 471.9) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(37.1 464.0) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(13.3 468.7) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(44.4 470.6) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.2" y="-46.5" width="24.5" height="46.5" transform="rotate(-58.4)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-45.2" width="25.7" height="45.2" transform="rotate(-27.5)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-15.3" y="-43.3" width="30.6" height="43.3" transform="rotate(-10.6)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.2" y="-47.8" width="24.5" height="47.8" transform="rotate(6.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.3" y="-53.7" width="24.7" height="53.7" transform="rotate(53.7)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-11.9" y="-11.9" width="23.9" height="23.9" transform="translate(49.1 459.4) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(55.5 457.8) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(31.6 462.6) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(60.7 480.8) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.0" y="-46.9" width="24.1" height="46.9" transform="rotate(-48.5)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.5" y="-44.3" width="29.0" height="44.3" transform="rotate(-26.2)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.3" y="-42.9" width="28.7" height="42.9" transform="rotate(-7.2)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.1" y="-47.0" width="28.2" height="47.0" transform="rotate(17.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.9" y="-56.6" width="29.8" height="56.6" transform="rotate(32.2)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-15.0" y="-47.5" width="30.1" height="47.5" transform="rotate(52.6)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(68.6 471.2) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(51.1 476.0) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(71.8 468.0) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(48.0 472.8) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(64.8 493.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-13.6" y="-40.9" width="27.2" height="40.9" transform="rotate(-3.6)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-13.9" y="-48.1" width="27.9" height="48.1" transform="rotate(10.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.2" y="-46.9" width="26.5" height="46.9" transform="rotate(56.5)" opacity="0.6"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-11.9" y="-11.9" width="23.9" height="23.9" transform="translate(69.5 481.9) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(75.9 480.3) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(52.0 485.0) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(83.1 486.9) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.2" y="-46.7" width="22.5" height="46.7" transform="rotate(-56.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.2" y="-48.3" width="22.3" height="48.3" transform="rotate(7.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-54.4" width="26.8" height="54.4" transform="rotate(45.4)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-11.6" y="-44.6" width="23.3" height="44.6" transform="rotate(53.5)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(91.1 477.3) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(73.6 482.1) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(94.3 474.2) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(70.4 478.9) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(99.4 497.1) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.7" y="-42.9" width="25.4" height="42.9" transform="rotate(-51.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.0" y="-46.4" width="27.9" height="46.4" transform="rotate(-27.5)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-15.0" y="-52.6" width="29.9" height="52.6" transform="rotate(-14.4)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-40.4" width="26.9" height="40.4" transform="rotate(36.2)" opacity="1.0"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-11.9" y="-11.9" width="23.9" height="23.9" transform="translate(104.2 485.9) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(110.6 484.4) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(86.7 489.1) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(93.3 525.6) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.7" y="-52.3" width="25.4" height="52.3" transform="rotate(-63.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.3" y="-55.0" width="26.5" height="55.0" transform="rotate(-25.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.5" y="-40.4" width="25.0" height="40.4" transform="rotate(-15.5)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.6" y="-56.6" width="23.2" height="56.6" transform="rotate(19.2)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-14.8" y="-54.2" width="29.7" height="54.2" transform="rotate(56.7)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(101.3 516.1) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(83.8 520.9) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(104.5 512.9) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(80.6 517.7) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(111.7 519.5) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.0" y="-53.1" width="22.1" height="53.1" transform="rotate(-39.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.7" y="-40.9" width="27.4" height="40.9" transform="rotate(-10.3)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-15.4" y="-44.4" width="30.9" height="44.4" transform="rotate(13.1)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.5" y="-50.5" width="27.0" height="50.5" transform="rotate(41.0)" opacity="0.6"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-11.9" y="-11.9" width="23.9" height="23.9" transform="translate(116.5 508.4) rotate(44.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(122.8 506.8) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(99.0 511.6) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(128.0 529.7) scale(0.8)">
    <use href={`#${uid}-daun`} x="-13.6" y="-50.5" width="27.2" height="50.5" transform="rotate(-50.3)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.7" y="-50.3" width="25.3" height="50.3" transform="rotate(-27.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.1" y="-56.2" width="28.1" height="56.2" transform="rotate(41.8)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.8" y="-41.5" width="29.6" height="41.5" transform="rotate(65.8)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.5" y="-13.5" width="27.1" height="27.1" transform="translate(136.0 520.2) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-11.1" y="-11.1" width="22.3" height="22.3" transform="translate(118.5 524.9) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(139.1 517.0) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(115.3 521.8) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
  </g>
  <path d="M147 712 L243 712 L212 380 L178 380 Z" fill="#b9d69a" opacity=".55"/>
  <g opacity=".92">
   <path d="M147.0 712.0 L147.0 644.0 L147.0 638.0 L148.0 589.0 L150.0 584.0 L152.0 540.0 L154.0 535.0 L156.0 496.0 L158.0 491.0 L160.0 455.0 L162.0 450.0 L164.0 417.0 L166.0 412.0 L168.0 382.0 L170.0 377.0 L172.0 349.0 L174.0 343.0 L176.0 317.0 L178.0 311.0 L180.0 288.0 L185.0 274.0 L184.0 261.0 L178.0 247.0 L164.0 258.0 L152.0 276.0 L135.0 288.0 L135.0 311.0 L125.0 317.0 L125.0 343.0 L113.0 349.0 L113.0 377.0 L101.0 382.0 L101.0 412.0 L87.0 417.0 L87.0 450.0 L72.0 455.0 L72.0 491.0 L55.0 496.0 L55.0 535.0 L38.0 540.0 L38.0 584.0 L22.0 589.0 L22.0 638.0 L6.0 644.0 L4.0 712.0 Z" fill={`url(#${uid}-grad-batuL)`} stroke="#57523f" strokeWidth="2.2" strokeLinejoin="round"/>
   <path d="M147.0 712.0 L147.0 644.0 L147.0 638.0 L148.0 589.0 L150.0 584.0 L152.0 540.0 L154.0 535.0 L156.0 496.0 L158.0 491.0 L160.0 455.0 L162.0 450.0 L164.0 417.0 L166.0 412.0 L168.0 382.0 L170.0 377.0 L172.0 349.0 L174.0 343.0 L176.0 317.0 L178.0 311.0 L180.0 288.0 L185.0 274.0 L184.0 261.0 L178.0 247.0 L172.0 300.0 L168.0 318.0 L167.0 288.0 L165.0 311.0 L163.0 317.0 L161.0 343.0 L159.0 349.0 L157.0 377.0 L155.0 382.0 L153.0 412.0 L151.0 417.0 L149.0 450.0 L147.0 455.0 L145.0 491.0 L143.0 496.0 L141.0 535.0 L139.0 540.0 L137.0 584.0 L135.0 589.0 L134.0 638.0 Z" fill="#ddd3ba" opacity=".85"/>
   <path d="M134.0 638.0 L135.0 589.0 L137.0 584.0 L139.0 540.0 L141.0 535.0 L143.0 496.0 L145.0 491.0 L147.0 455.0 L149.0 450.0 L151.0 417.0 L153.0 412.0 L155.0 382.0 L157.0 377.0 L159.0 349.0 L161.0 343.0 L163.0 317.0 L165.0 311.0 L167.0 288.0" fill="none" stroke="#6f6a58" strokeWidth="1.4" opacity=".6"/>
   <path d="M6.0 644.0 L134.0 644.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M6.0 647.5 L134.0 647.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M22.0 589.0 L135.0 589.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M22.0 592.5 L135.0 592.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M38.0 540.0 L139.0 540.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M38.0 543.5 L139.0 543.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M55.0 496.0 L143.0 496.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M55.0 499.5 L143.0 499.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M72.0 455.0 L147.0 455.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M72.0 458.5 L147.0 458.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M87.0 417.0 L151.0 417.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M87.0 420.5 L151.0 420.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M101.0 382.0 L155.0 382.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M101.0 385.5 L155.0 385.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M113.0 349.0 L159.0 349.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M113.0 352.5 L159.0 352.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M125.0 317.0 L163.0 317.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M125.0 320.5 L163.0 320.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <rect x="34.0" y="645.0" width="98.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="38.0" y="649.0" width="90.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 83.0 672)">
    <g transform="translate(83.0 672.0) scale(0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="48.0" y="583.0" width="86.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="52.0" y="587.0" width="78.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 91.0 610)">
    <g transform="translate(91.0 610.0) scale(-0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="62.0" y="530.0" width="76.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="66.0" y="534.0" width="68.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 100.0 557)">
    <g transform="translate(100.0 557.0) scale(0.9 0.9)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="78.0" y="484.0" width="64.0" height="54.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="82.0" y="488.0" width="56.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 110.0 511)">
    <g transform="translate(110.0 511.0) scale(0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="94.0" y="451.0" width="52.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="98.0" y="455.0" width="44.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 120.0 469)">
    <g transform="translate(120.0 469.0) scale(-0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="106.0" y="413.0" width="44.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="110.0" y="417.0" width="36.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 128.0 431)">
    <g transform="translate(128.0 431.0) scale(0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="118.0" y="379.0" width="36.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="122.0" y="383.0" width="28.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 136.0 397)">
    <g transform="translate(136.0 397.0) scale(-0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="128.0" y="347.0" width="30.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="132.0" y="351.0" width="22.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 143.0 365)">
    <g transform="translate(143.0 365.0) scale(0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="140.0" y="319.0" width="22.0" height="36.0" rx="7" fill="#c9c2ae" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="144.0" y="323.0" width="14.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 151.0 337)">
    <g transform="translate(151.0 337.0) scale(0.4 0.4)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <path d="M13.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M26.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M39.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M52.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M65.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M78.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M91.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M104.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M117.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M29.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M42.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M55.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M68.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M81.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M94.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M107.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M120.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M45.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M58.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M71.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M84.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M97.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M110.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M123.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M62.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M75.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M88.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M101.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M114.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M127.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M79.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M92.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M105.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M118.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M131.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M94.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M107.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M120.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M133.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M108.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M121.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M134.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M147.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M120.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M133.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M146.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M159.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M132.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M145.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M158.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M171.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M139.0 301.6 h60.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M129.0 320.8 h66.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M129.0 333.8 h67.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M117.0 350.5 h63.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M117.0 364.7 h67.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M105.0 381.7 h58.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M105.0 397.9 h74.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M105.0 413.8 h49.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M91.0 429.5 h61.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M91.0 448.2 h67.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M76.0 461.7 h46.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M76.0 477.0 h70.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M59.0 495.1 h60.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M59.0 508.6 h57.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M59.0 527.2 h64.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M42.0 540.1 h51.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M42.0 559.2 h53.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M42.0 573.1 h64.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 591.2 h57.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 608.9 h54.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 620.3 h61.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M26.0 636.6 h69.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M10.0 654.5 h64.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M10.0 672.9 h60.4" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M8.0 684.5 h60.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M8.0 700.3 h64.6" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <circle cx="92.7" cy="527.2" r="0.9" fill="#6f6a58" opacity="0.3"/>
   <circle cx="87.3" cy="542.2" r="1.8" fill="#e6dec6" opacity="0.4"/>
   <circle cx="148.9" cy="286.5" r="0.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="146.9" cy="345.0" r="1.1" fill="#6f6a58" opacity="0.2"/>
   <circle cx="120.4" cy="459.1" r="2.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="55.0" cy="639.7" r="1.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="120.5" cy="679.6" r="1.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="102.7" cy="563.5" r="1.7" fill="#e6dec6" opacity="0.2"/>
   <circle cx="158.2" cy="308.7" r="2.5" fill="#6f6a58" opacity="0.3"/>
   <circle cx="131.8" cy="561.6" r="2.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="41.1" cy="681.7" r="1.1" fill="#e6dec6" opacity="0.3"/>
   <circle cx="154.0" cy="327.4" r="1.9" fill="#6f6a58" opacity="0.3"/>
   <circle cx="124.8" cy="631.2" r="1.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="132.2" cy="404.2" r="1.4" fill="#6f6a58" opacity="0.4"/>
   <circle cx="87.0" cy="605.0" r="1.5" fill="#6f6a58" opacity="0.3"/>
   <circle cx="54.8" cy="566.3" r="1.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="129.0" cy="360.1" r="2.3" fill="#6f6a58" opacity="0.4"/>
   <circle cx="129.0" cy="517.9" r="0.8" fill="#6f6a58" opacity="0.2"/>
   <circle cx="154.0" cy="332.7" r="2.5" fill="#6f6a58" opacity="0.3"/>
   <circle cx="108.1" cy="431.1" r="1.7" fill="#6f6a58" opacity="0.2"/>
   <circle cx="129.2" cy="430.1" r="2.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="154.3" cy="350.3" r="2.2" fill="#6f6a58" opacity="0.4"/>
   <circle cx="130.7" cy="402.4" r="1.8" fill="#e6dec6" opacity="0.4"/>
   <circle cx="101.3" cy="653.9" r="2.3" fill="#6f6a58" opacity="0.3"/>
   <circle cx="155.0" cy="333.2" r="2.0" fill="#e6dec6" opacity="0.4"/>
   <circle cx="115.9" cy="700.5" r="1.8" fill="#e6dec6" opacity="0.3"/>
   <circle cx="135.7" cy="349.7" r="1.1" fill="#e6dec6" opacity="0.4"/>
   <circle cx="149.7" cy="316.7" r="1.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="89.5" cy="459.3" r="1.3" fill="#6f6a58" opacity="0.2"/>
   <circle cx="119.1" cy="372.1" r="1.2" fill="#6f6a58" opacity="0.4"/>
   <circle cx="80.0" cy="571.4" r="2.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="103.6" cy="496.1" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="56.4" cy="604.3" r="2.3" fill="#6f6a58" opacity="0.5"/>
   <circle cx="136.7" cy="338.7" r="2.1" fill="#e6dec6" opacity="0.2"/>
   <circle cx="86.9" cy="461.9" r="1.8" fill="#6f6a58" opacity="0.2"/>
   <circle cx="66.7" cy="695.1" r="1.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="160.5" cy="309.3" r="2.3" fill="#e6dec6" opacity="0.4"/>
   <circle cx="127.7" cy="424.8" r="1.6" fill="#6f6a58" opacity="0.4"/>
   <circle cx="139.1" cy="346.6" r="2.0" fill="#e6dec6" opacity="0.3"/>
   <circle cx="129.1" cy="411.9" r="1.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="37.6" cy="649.4" r="1.1" fill="#e6dec6" opacity="0.3"/>
   <circle cx="134.2" cy="512.7" r="1.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="128.7" cy="522.5" r="1.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="119.6" cy="370.8" r="1.5" fill="#6f6a58" opacity="0.2"/>
   <circle cx="105.0" cy="424.5" r="2.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="154.5" cy="279.0" r="1.7" fill="#e6dec6" opacity="0.4"/>
   <circle cx="64.0" cy="559.0" r="2.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="139.6" cy="409.5" r="0.9" fill="#e6dec6" opacity="0.2"/>
   <circle cx="34.5" cy="696.4" r="1.8" fill="#6f6a58" opacity="0.3"/>
   <circle cx="153.7" cy="320.6" r="1.8" fill="#6f6a58" opacity="0.3"/>
   <circle cx="147.9" cy="315.3" r="2.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="108.8" cy="380.1" r="1.3" fill="#e6dec6" opacity="0.3"/>
   <circle cx="135.8" cy="331.9" r="2.1" fill="#6f6a58" opacity="0.2"/>
   <circle cx="52.5" cy="647.2" r="0.9" fill="#e6dec6" opacity="0.2"/>
   <circle cx="151.4" cy="270.5" r="1.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="65.2" cy="656.7" r="2.4" fill="#6f6a58" opacity="0.4"/>
   <circle cx="47.7" cy="541.7" r="1.3" fill="#6f6a58" opacity="0.3"/>
   <circle cx="100.3" cy="698.9" r="2.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="152.5" cy="288.6" r="1.2" fill="#6f6a58" opacity="0.4"/>
   <circle cx="32.5" cy="648.8" r="2.6" fill="#6f6a58" opacity="0.3"/>
   <circle cx="137.1" cy="351.3" r="1.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="103.1" cy="439.4" r="1.4" fill="#6f6a58" opacity="0.3"/>
   <circle cx="116.7" cy="510.7" r="1.8" fill="#e6dec6" opacity="0.4"/>
   <circle cx="38.7" cy="624.5" r="1.7" fill="#6f6a58" opacity="0.3"/>
   <circle cx="70.8" cy="635.5" r="2.1" fill="#e6dec6" opacity="0.2"/>
   <circle cx="44.5" cy="555.6" r="1.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="103.0" cy="464.4" r="2.5" fill="#e6dec6" opacity="0.2"/>
   <circle cx="90.3" cy="611.4" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="139.0" cy="357.8" r="1.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="131.1" cy="558.2" r="1.6" fill="#6f6a58" opacity="0.4"/>
   <circle cx="150.6" cy="336.3" r="2.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="162.1" cy="313.7" r="0.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="140.3" cy="415.8" r="1.6" fill="#6f6a58" opacity="0.2"/>
   <circle cx="127.6" cy="491.8" r="1.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="61.3" cy="546.0" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="46.1" cy="597.0" r="1.1" fill="#6f6a58" opacity="0.3"/>
   <circle cx="163.9" cy="300.5" r="1.2" fill="#e6dec6" opacity="0.3"/>
   <circle cx="155.1" cy="277.7" r="0.8" fill="#6f6a58" opacity="0.2"/>
   <circle cx="91.4" cy="638.2" r="1.5" fill="#e6dec6" opacity="0.4"/>
   <circle cx="100.2" cy="592.9" r="1.5" fill="#e6dec6" opacity="0.2"/>
   <circle cx="159.9" cy="284.0" r="2.3" fill="#e6dec6" opacity="0.2"/>
   <circle cx="152.4" cy="300.9" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="100.8" cy="437.0" r="2.1" fill="#6f6a58" opacity="0.3"/>
   <circle cx="105.5" cy="624.2" r="2.1" fill="#6f6a58" opacity="0.3"/>
   <circle cx="151.3" cy="295.2" r="1.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="36.9" cy="598.4" r="1.1" fill="#e6dec6" opacity="0.2"/>
   <circle cx="97.1" cy="670.4" r="2.2" fill="#e6dec6" opacity="0.2"/>
   <circle cx="91.1" cy="703.7" r="2.3" fill="#e6dec6" opacity="0.3"/>
   <circle cx="129.6" cy="614.2" r="1.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="159.8" cy="345.6" r="2.5" fill="#e6dec6" opacity="0.2"/>
   <path d="M20.0 640.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 650.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 660.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 670.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 680.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 690.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M20.0 700.0 l30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <circle cx="26.9" cy="702.3" r="4.0" fill="#5d7d43" opacity="0.6"/>
   <circle cx="37.0" cy="694.8" r="4.6" fill="#5d7d43" opacity="0.6"/>
   <circle cx="21.0" cy="705.9" r="2.8" fill="#5d7d43" opacity="0.6"/>
   <circle cx="30.3" cy="703.3" r="3.6" fill="#5d7d43" opacity="0.4"/>
   <circle cx="34.7" cy="698.7" r="2.0" fill="#5d7d43" opacity="0.6"/>
   <circle cx="41.1" cy="691.0" r="4.0" fill="#5d7d43" opacity="0.5"/>
   <circle cx="38.6" cy="700.0" r="1.8" fill="#5d7d43" opacity="0.3"/>
   <circle cx="41.5" cy="702.2" r="4.5" fill="#5d7d43" opacity="0.6"/>
   <circle cx="25.8" cy="703.8" r="4.7" fill="#5d7d43" opacity="0.4"/>
   <circle cx="37.3" cy="703.5" r="4.4" fill="#5d7d43" opacity="0.3"/>
   <circle cx="40.4" cy="696.9" r="4.6" fill="#5d7d43" opacity="0.4"/>
   <circle cx="43.3" cy="696.8" r="1.8" fill="#5d7d43" opacity="0.4"/>
   <circle cx="122.6" cy="707.5" r="2.0" fill="#5d7d43" opacity="0.4"/>
   <circle cx="121.9" cy="705.8" r="2.5" fill="#5d7d43" opacity="0.4"/>
   <circle cx="114.8" cy="710.6" r="3.3" fill="#5d7d43" opacity="0.4"/>
   <circle cx="125.9" cy="704.5" r="4.9" fill="#5d7d43" opacity="0.6"/>
   <circle cx="127.7" cy="701.8" r="4.9" fill="#5d7d43" opacity="0.5"/>
   <circle cx="113.5" cy="711.4" r="2.0" fill="#5d7d43" opacity="0.4"/>
   <circle cx="126.5" cy="705.5" r="3.5" fill="#5d7d43" opacity="0.5"/>
   <circle cx="128.1" cy="706.9" r="2.0" fill="#5d7d43" opacity="0.5"/>
   <circle cx="72.0" cy="577.1" r="3.9" fill="#5d7d43" opacity="0.3"/>
   <circle cx="64.5" cy="579.5" r="4.1" fill="#5d7d43" opacity="0.4"/>
   <circle cx="65.4" cy="575.1" r="4.6" fill="#5d7d43" opacity="0.6"/>
   <circle cx="72.9" cy="575.8" r="4.7" fill="#5d7d43" opacity="0.3"/>
   <circle cx="66.3" cy="579.8" r="4.8" fill="#5d7d43" opacity="0.4"/>
   <circle cx="69.9" cy="578.1" r="3.9" fill="#5d7d43" opacity="0.6"/>
   <path d="M6.0 712 h152.0 v16 h-152.0 Z" fill="#8f8974" stroke="#57523f" strokeWidth="1.8"/>
   <path d="M0.0 728 h160.0 v14 h-160.0 Z" fill="#7d7762" stroke="#57523f" strokeWidth="1.8"/>
   <path d="M243.0 712.0 L243.0 644.0 L243.0 638.0 L242.0 589.0 L240.0 584.0 L238.0 540.0 L236.0 535.0 L234.0 496.0 L232.0 491.0 L230.0 455.0 L228.0 450.0 L226.0 417.0 L224.0 412.0 L222.0 382.0 L220.0 377.0 L218.0 349.0 L216.0 343.0 L214.0 317.0 L212.0 311.0 L210.0 288.0 L205.0 274.0 L206.0 261.0 L212.0 247.0 L226.0 258.0 L238.0 276.0 L255.0 288.0 L255.0 311.0 L265.0 317.0 L265.0 343.0 L277.0 349.0 L277.0 377.0 L289.0 382.0 L289.0 412.0 L303.0 417.0 L303.0 450.0 L318.0 455.0 L318.0 491.0 L335.0 496.0 L335.0 535.0 L352.0 540.0 L352.0 584.0 L368.0 589.0 L368.0 638.0 L384.0 644.0 L386.0 712.0 Z" fill={`url(#${uid}-grad-batuR)`} stroke="#57523f" strokeWidth="2.2" strokeLinejoin="round"/>
   <path d="M243.0 712.0 L243.0 644.0 L243.0 638.0 L242.0 589.0 L240.0 584.0 L238.0 540.0 L236.0 535.0 L234.0 496.0 L232.0 491.0 L230.0 455.0 L228.0 450.0 L226.0 417.0 L224.0 412.0 L222.0 382.0 L220.0 377.0 L218.0 349.0 L216.0 343.0 L214.0 317.0 L212.0 311.0 L210.0 288.0 L205.0 274.0 L206.0 261.0 L212.0 247.0 L218.0 300.0 L222.0 318.0 L223.0 288.0 L225.0 311.0 L227.0 317.0 L229.0 343.0 L231.0 349.0 L233.0 377.0 L235.0 382.0 L237.0 412.0 L239.0 417.0 L241.0 450.0 L243.0 455.0 L245.0 491.0 L247.0 496.0 L249.0 535.0 L251.0 540.0 L253.0 584.0 L255.0 589.0 L256.0 638.0 Z" fill="#8d8772" opacity=".85"/>
   <path d="M256.0 638.0 L255.0 589.0 L253.0 584.0 L251.0 540.0 L249.0 535.0 L247.0 496.0 L245.0 491.0 L243.0 455.0 L241.0 450.0 L239.0 417.0 L237.0 412.0 L235.0 382.0 L233.0 377.0 L231.0 349.0 L229.0 343.0 L227.0 317.0 L225.0 311.0 L223.0 288.0" fill="none" stroke="#6f6a58" strokeWidth="1.4" opacity=".6"/>
   <path d="M384.0 644.0 L256.0 644.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M384.0 647.5 L256.0 647.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M368.0 589.0 L255.0 589.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M368.0 592.5 L255.0 592.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M352.0 540.0 L251.0 540.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M352.0 543.5 L251.0 543.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M335.0 496.0 L247.0 496.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M335.0 499.5 L247.0 499.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M318.0 455.0 L243.0 455.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M318.0 458.5 L243.0 458.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M303.0 417.0 L239.0 417.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M303.0 420.5 L239.0 420.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M289.0 382.0 L235.0 382.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M289.0 385.5 L235.0 385.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M277.0 349.0 L231.0 349.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M277.0 352.5 L231.0 352.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <path d="M265.0 317.0 L227.0 317.0" stroke="#57523f" strokeWidth="2" opacity=".55"/>
   <path d="M265.0 320.5 L227.0 320.5" stroke="#e8e0c8" strokeWidth="1.4" opacity=".7"/>
   <rect x="258.0" y="645.0" width="98.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="262.0" y="649.0" width="90.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 307.0 672)">
    <g transform="translate(307.0 672.0) scale(-0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="256.0" y="583.0" width="86.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="260.0" y="587.0" width="78.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 299.0 610)">
    <g transform="translate(299.0 610.0) scale(0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="252.0" y="530.0" width="76.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="256.0" y="534.0" width="68.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 290.0 557)">
    <g transform="translate(290.0 557.0) scale(-0.9 0.9)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="248.0" y="484.0" width="64.0" height="54.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="252.0" y="488.0" width="56.0" height="46.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 280.0 511)">
    <g transform="translate(280.0 511.0) scale(-0.8 0.8)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="244.0" y="451.0" width="52.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="248.0" y="455.0" width="44.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 270.0 469)">
    <g transform="translate(270.0 469.0) scale(0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="240.0" y="413.0" width="44.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="244.0" y="417.0" width="36.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 262.0 431)">
    <g transform="translate(262.0 431.0) scale(-0.6 0.6)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="236.0" y="379.0" width="36.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="240.0" y="383.0" width="28.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(-4 254.0 397)">
    <g transform="translate(254.0 397.0) scale(0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="232.0" y="347.0" width="30.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="236.0" y="351.0" width="22.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(0 247.0 365)">
    <g transform="translate(247.0 365.0) scale(-0.5 0.5)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <rect x="228.0" y="319.0" width="22.0" height="36.0" rx="7" fill="#98927c" opacity=".55" stroke="#6f6a58" strokeWidth="1.5"/>
   <rect x="232.0" y="323.0" width="14.0" height="28.0" rx="5" fill="none" stroke="#6f6a58" strokeWidth="1" opacity=".55"/>
   <g transform="rotate(4 239.0 337)">
    <g transform="translate(239.0 337.0) scale(-0.4 0.4)" fill="none" stroke="#57523f" strokeWidth="2.6" strokeLinecap="round">
     <path d="M-12 30 C -20 8, -14 -14, 2 -26 C 14 -34, 26 -26, 24 -14 C 22 -4, 12 -2, 8 -9 C 5 -14, 9 -20, 14 -18"/>
     <path d="M-12 30 C -2 16, 4 2, 3 -14 C 10 -4, 12 8, 8 20 C 4 30, -4 34, -12 30 Z" fill="#57523f" fillOpacity=".16"/>
     <path d="M-18 26 C -26 16, -28 2, -24 -12 C -18 -2, -16 10, -18 26 Z" fill="#57523f" fillOpacity=".12"/>
     <path d="M14 30 C 22 20, 26 8, 25 -4"/>
     <path d="M-12 30 q -6 6 -14 6 M-8 32 q 2 7 10 8"/>
     <circle cx="-25" cy="-16" r="2.8" fill="#57523f" stroke="none"/>
     <circle cx="26" cy="-8" r="2.3" fill="#57523f" stroke="none"/>
    </g>
   </g>
   <path d="M377.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M364.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M351.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M338.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M325.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M312.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M299.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M286.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M273.0 651.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M361.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M348.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M335.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M322.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M309.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M296.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M283.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M270.0 596.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M345.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M332.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M319.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M306.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M293.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M280.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M267.0 547.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M328.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M315.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M302.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M289.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M276.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M263.0 503.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M311.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M298.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M285.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M272.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M259.0 462.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M296.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M283.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M270.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M257.0 424.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M282.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M269.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M256.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M243.0 389.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M270.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M257.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M244.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M231.0 356.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M258.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M245.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M232.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M219.0 324.0 l5 6 l-5 6 l-5 -6 Z" fill="#57523f" opacity=".38"/>
   <path d="M251.0 301.3 h-62.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M261.0 316.1 h-67.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M261.0 335.5 h-75.6" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M273.0 348.6 h-51.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M273.0 367.1 h-72.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M285.0 382.5 h-60.2" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M285.0 396.4 h-70.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M285.0 412.6 h-50.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M299.0 428.2 h-73.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M299.0 449.0 h-49.7" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M314.0 462.3 h-49.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M314.0 477.8 h-71.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M314.0 493.3 h-71.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M331.0 512.0 h-65.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M331.0 527.1 h-75.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M348.0 541.6 h-59.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M348.0 558.0 h-50.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M348.0 574.1 h-70.0" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 592.2 h-69.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 608.1 h-74.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 623.6 h-55.5" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M364.0 638.9 h-57.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M380.0 652.0 h-50.3" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M380.0 670.5 h-65.9" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M382.0 687.9 h-60.1" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <path d="M382.0 704.4 h-52.8" stroke="#6f6a58" strokeWidth="1" opacity=".35"/>
   <circle cx="280.7" cy="523.4" r="2.5" fill="#6f6a58" opacity="0.2"/>
   <circle cx="300.3" cy="455.0" r="1.5" fill="#e6dec6" opacity="0.2"/>
   <circle cx="251.0" cy="328.1" r="2.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="236.5" cy="287.8" r="1.5" fill="#e6dec6" opacity="0.4"/>
   <circle cx="239.3" cy="363.5" r="1.7" fill="#e6dec6" opacity="0.4"/>
   <circle cx="250.4" cy="323.3" r="2.0" fill="#e6dec6" opacity="0.2"/>
   <circle cx="230.9" cy="294.1" r="1.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="285.2" cy="479.6" r="1.5" fill="#e6dec6" opacity="0.3"/>
   <circle cx="224.8" cy="264.5" r="1.8" fill="#6f6a58" opacity="0.3"/>
   <circle cx="271.9" cy="537.8" r="1.9" fill="#e6dec6" opacity="0.2"/>
   <circle cx="238.2" cy="351.1" r="1.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="260.0" cy="385.3" r="0.8" fill="#e6dec6" opacity="0.2"/>
   <circle cx="320.8" cy="621.8" r="1.5" fill="#6f6a58" opacity="0.3"/>
   <circle cx="267.7" cy="666.1" r="1.5" fill="#6f6a58" opacity="0.4"/>
   <circle cx="293.2" cy="560.2" r="2.2" fill="#e6dec6" opacity="0.3"/>
   <circle cx="287.6" cy="575.1" r="0.9" fill="#e6dec6" opacity="0.3"/>
   <circle cx="250.6" cy="435.6" r="2.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="247.3" cy="405.1" r="1.1" fill="#e6dec6" opacity="0.2"/>
   <circle cx="268.4" cy="417.5" r="1.8" fill="#e6dec6" opacity="0.3"/>
   <circle cx="240.9" cy="337.4" r="2.4" fill="#6f6a58" opacity="0.4"/>
   <circle cx="259.7" cy="643.7" r="1.4" fill="#6f6a58" opacity="0.3"/>
   <circle cx="227.2" cy="272.3" r="1.0" fill="#6f6a58" opacity="0.5"/>
   <circle cx="269.5" cy="372.7" r="0.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="239.7" cy="280.4" r="2.3" fill="#e6dec6" opacity="0.3"/>
   <circle cx="278.9" cy="404.6" r="1.3" fill="#6f6a58" opacity="0.4"/>
   <circle cx="241.8" cy="431.9" r="2.1" fill="#6f6a58" opacity="0.3"/>
   <circle cx="314.7" cy="599.6" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="285.4" cy="585.3" r="1.8" fill="#6f6a58" opacity="0.3"/>
   <circle cx="245.1" cy="307.0" r="2.0" fill="#e6dec6" opacity="0.3"/>
   <circle cx="260.0" cy="585.5" r="1.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="277.8" cy="406.3" r="0.9" fill="#6f6a58" opacity="0.2"/>
   <circle cx="269.4" cy="410.2" r="1.4" fill="#e6dec6" opacity="0.4"/>
   <circle cx="341.8" cy="579.1" r="1.0" fill="#e6dec6" opacity="0.3"/>
   <circle cx="260.8" cy="477.2" r="2.2" fill="#6f6a58" opacity="0.2"/>
   <circle cx="229.7" cy="302.3" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="296.0" cy="495.3" r="2.4" fill="#e6dec6" opacity="0.2"/>
   <circle cx="366.1" cy="693.7" r="2.5" fill="#e6dec6" opacity="0.4"/>
   <circle cx="296.9" cy="577.2" r="1.3" fill="#e6dec6" opacity="0.2"/>
   <circle cx="230.7" cy="325.6" r="1.3" fill="#e6dec6" opacity="0.4"/>
   <circle cx="240.1" cy="362.6" r="2.4" fill="#e6dec6" opacity="0.2"/>
   <circle cx="272.4" cy="399.8" r="1.5" fill="#6f6a58" opacity="0.5"/>
   <circle cx="248.8" cy="299.9" r="2.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="270.0" cy="346.5" r="1.3" fill="#e6dec6" opacity="0.4"/>
   <circle cx="278.3" cy="506.3" r="2.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="269.4" cy="362.5" r="2.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="238.9" cy="262.9" r="1.2" fill="#6f6a58" opacity="0.2"/>
   <circle cx="309.6" cy="637.4" r="1.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="309.3" cy="679.3" r="2.4" fill="#6f6a58" opacity="0.3"/>
   <circle cx="263.9" cy="448.2" r="1.6" fill="#e6dec6" opacity="0.2"/>
   <circle cx="251.1" cy="506.0" r="1.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="263.4" cy="445.2" r="1.9" fill="#6f6a58" opacity="0.3"/>
   <circle cx="260.6" cy="370.4" r="1.6" fill="#6f6a58" opacity="0.4"/>
   <circle cx="324.4" cy="654.0" r="1.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="252.5" cy="397.6" r="1.5" fill="#6f6a58" opacity="0.3"/>
   <circle cx="359.2" cy="667.1" r="1.8" fill="#6f6a58" opacity="0.4"/>
   <circle cx="338.5" cy="639.9" r="2.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="304.3" cy="469.0" r="1.5" fill="#e6dec6" opacity="0.4"/>
   <circle cx="270.7" cy="648.9" r="2.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="301.9" cy="684.1" r="2.0" fill="#6f6a58" opacity="0.3"/>
   <circle cx="234.0" cy="332.4" r="2.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="338.0" cy="656.9" r="1.9" fill="#e6dec6" opacity="0.4"/>
   <circle cx="308.3" cy="683.4" r="1.2" fill="#6f6a58" opacity="0.2"/>
   <circle cx="269.0" cy="379.6" r="2.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="236.5" cy="276.7" r="2.1" fill="#6f6a58" opacity="0.4"/>
   <circle cx="241.3" cy="347.5" r="1.6" fill="#e6dec6" opacity="0.4"/>
   <circle cx="328.3" cy="540.4" r="2.7" fill="#6f6a58" opacity="0.4"/>
   <circle cx="254.4" cy="367.5" r="0.8" fill="#e6dec6" opacity="0.2"/>
   <circle cx="336.9" cy="547.8" r="1.6" fill="#6f6a58" opacity="0.3"/>
   <circle cx="237.0" cy="373.4" r="1.0" fill="#6f6a58" opacity="0.4"/>
   <circle cx="296.1" cy="479.1" r="1.0" fill="#e6dec6" opacity="0.3"/>
   <circle cx="320.8" cy="627.1" r="1.7" fill="#6f6a58" opacity="0.2"/>
   <circle cx="337.6" cy="624.2" r="0.9" fill="#e6dec6" opacity="0.2"/>
   <circle cx="249.2" cy="314.3" r="1.7" fill="#e6dec6" opacity="0.3"/>
   <circle cx="242.0" cy="281.4" r="2.4" fill="#e6dec6" opacity="0.3"/>
   <circle cx="316.8" cy="512.1" r="1.5" fill="#e6dec6" opacity="0.2"/>
   <circle cx="318.9" cy="522.4" r="1.1" fill="#e6dec6" opacity="0.4"/>
   <circle cx="280.9" cy="381.9" r="1.9" fill="#6f6a58" opacity="0.4"/>
   <circle cx="280.5" cy="501.8" r="0.9" fill="#6f6a58" opacity="0.3"/>
   <circle cx="244.9" cy="333.2" r="1.0" fill="#e6dec6" opacity="0.3"/>
   <circle cx="242.3" cy="363.2" r="1.0" fill="#6f6a58" opacity="0.2"/>
   <circle cx="379.7" cy="700.2" r="2.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="256.0" cy="403.8" r="1.4" fill="#6f6a58" opacity="0.3"/>
   <circle cx="335.1" cy="645.6" r="1.6" fill="#6f6a58" opacity="0.3"/>
   <circle cx="287.4" cy="543.6" r="2.1" fill="#6f6a58" opacity="0.3"/>
   <circle cx="296.6" cy="636.3" r="1.6" fill="#e6dec6" opacity="0.3"/>
   <circle cx="305.6" cy="492.7" r="2.2" fill="#6f6a58" opacity="0.3"/>
   <circle cx="291.1" cy="500.6" r="0.8" fill="#6f6a58" opacity="0.2"/>
   <circle cx="272.9" cy="386.9" r="2.3" fill="#e6dec6" opacity="0.3"/>
   <circle cx="370.3" cy="673.1" r="1.4" fill="#6f6a58" opacity="0.2"/>
   <circle cx="258.0" cy="372.0" r="2.7" fill="#e6dec6" opacity="0.2"/>
   <path d="M252.0 640.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 650.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 660.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 670.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 680.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 690.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <path d="M252.0 700.0 l-30.0 6.0" stroke="#57523f" strokeWidth="1.1" opacity="0.2"/>
   <circle cx="350.6" cy="693.5" r="3.6" fill="#5d7d43" opacity="0.4"/>
   <circle cx="353.7" cy="699.8" r="4.1" fill="#5d7d43" opacity="0.6"/>
   <circle cx="358.4" cy="694.1" r="1.8" fill="#5d7d43" opacity="0.5"/>
   <circle cx="348.6" cy="699.2" r="4.0" fill="#5d7d43" opacity="0.4"/>
   <circle cx="351.0" cy="700.0" r="4.5" fill="#5d7d43" opacity="0.4"/>
   <circle cx="371.4" cy="696.5" r="2.5" fill="#5d7d43" opacity="0.3"/>
   <circle cx="358.3" cy="701.7" r="4.5" fill="#5d7d43" opacity="0.3"/>
   <circle cx="353.6" cy="696.5" r="4.0" fill="#5d7d43" opacity="0.5"/>
   <circle cx="351.0" cy="702.6" r="4.9" fill="#5d7d43" opacity="0.6"/>
   <circle cx="336.8" cy="700.5" r="1.6" fill="#5d7d43" opacity="0.4"/>
   <circle cx="354.5" cy="700.0" r="2.9" fill="#5d7d43" opacity="0.6"/>
   <circle cx="340.7" cy="703.3" r="3.1" fill="#5d7d43" opacity="0.5"/>
   <circle cx="272.5" cy="705.0" r="4.8" fill="#5d7d43" opacity="0.4"/>
   <circle cx="275.5" cy="704.8" r="3.0" fill="#5d7d43" opacity="0.3"/>
   <circle cx="271.8" cy="709.7" r="2.5" fill="#5d7d43" opacity="0.6"/>
   <circle cx="246.0" cy="706.1" r="3.0" fill="#5d7d43" opacity="0.6"/>
   <circle cx="267.1" cy="706.0" r="2.3" fill="#5d7d43" opacity="0.4"/>
   <circle cx="247.9" cy="707.6" r="2.2" fill="#5d7d43" opacity="0.3"/>
   <circle cx="256.9" cy="703.8" r="2.9" fill="#5d7d43" opacity="0.5"/>
   <circle cx="269.7" cy="711.0" r="3.3" fill="#5d7d43" opacity="0.3"/>
   <circle cx="313.7" cy="576.9" r="2.8" fill="#5d7d43" opacity="0.4"/>
   <circle cx="318.9" cy="580.5" r="2.6" fill="#5d7d43" opacity="0.6"/>
   <circle cx="323.2" cy="575.0" r="4.9" fill="#5d7d43" opacity="0.5"/>
   <circle cx="320.3" cy="577.9" r="4.8" fill="#5d7d43" opacity="0.6"/>
   <circle cx="311.6" cy="572.5" r="2.9" fill="#5d7d43" opacity="0.3"/>
   <circle cx="314.8" cy="579.2" r="3.8" fill="#5d7d43" opacity="0.6"/>
   <path d="M384.0 712 h-152.0 v16 h152.0 Z" fill="#8f8974" stroke="#57523f" strokeWidth="1.8"/>
   <path d="M390.0 728 h-160.0 v14 h160.0 Z" fill="#7d7762" stroke="#57523f" strokeWidth="1.8"/>
  </g>
  <g opacity=".55">
   <path d="M77.0 420.0 Q86.4 315.0 195.0 292.0" fill="none" stroke="#7d9b3f" strokeWidth="6.5" strokeLinecap="round"/>
   <path d="M77.0 420.0 Q86.4 315.0 195.0 292.0" fill="none" stroke="#b9cf7d" strokeWidth="2" strokeLinecap="round"/>
   <path d="M74.4 420.0 Q65.7 436.3 72.5 449.7 Q77.3 434.8 79.6 420.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M76.0 407.2 Q63.4 428.4 72.5 445.7 Q78.1 426.4 81.2 407.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M78.3 395.0 Q73.9 418.5 78.1 437.6 Q82.1 416.3 83.5 395.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M81.4 383.5 Q68.1 408.9 77.7 429.6 Q83.4 406.6 86.6 383.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M85.3 372.6 Q73.0 395.1 81.9 413.4 Q87.5 393.0 90.5 372.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M90.0 362.4 Q80.3 388.0 87.7 408.9 Q92.7 385.6 95.2 362.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M95.4 352.8 Q85.4 381.8 93.0 405.5 Q98.1 379.1 100.6 352.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M101.6 343.8 Q95.9 373.7 100.9 398.1 Q105.2 370.9 106.8 343.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M108.6 335.5 Q103.7 364.0 108.2 387.4 Q112.3 361.5 113.8 335.5 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M116.4 327.8 Q112.5 354.1 116.4 375.6 Q120.3 351.7 121.6 327.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M124.9 320.8 Q116.0 348.7 122.9 371.5 Q127.8 346.1 130.1 320.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M134.2 314.4 Q127.3 341.1 133.0 362.9 Q137.5 338.7 139.4 314.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M144.3 308.6 Q139.1 332.1 143.8 351.3 Q148.0 330.0 149.5 308.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M155.2 303.5 Q146.1 327.9 153.1 347.8 Q158.0 325.6 160.4 303.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M166.8 299.0 Q156.3 318.6 164.2 334.5 Q169.4 316.8 172.0 299.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M179.2 295.2 Q172.6 315.2 178.1 331.5 Q182.6 313.3 184.4 295.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M192.4 292.0 Q186.4 307.5 191.5 320.2 Q195.9 306.1 197.6 292.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M77.0 420.0 q-16.0 4.0 -14.0 18.0 q2.0 11.0 11.0 8.0" fill="none" stroke="#a9c46a" strokeWidth="3.4" strokeLinecap="round"/>
   <path d="M313.0 420.0 Q303.6 315.0 195.0 292.0" fill="none" stroke="#7d9b3f" strokeWidth="6.5" strokeLinecap="round"/>
   <path d="M313.0 420.0 Q303.6 315.0 195.0 292.0" fill="none" stroke="#b9cf7d" strokeWidth="2" strokeLinecap="round"/>
   <path d="M310.4 420.0 Q323.2 436.6 317.1 450.1 Q317.6 435.1 315.6 420.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M308.8 407.2 Q317.7 427.0 313.9 443.2 Q315.3 425.2 314.0 407.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M306.5 395.0 Q323.7 417.4 314.9 435.7 Q314.6 415.4 311.7 395.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M303.4 383.5 Q312.2 404.5 308.5 421.6 Q309.8 402.6 308.6 383.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M299.5 372.6 Q309.3 399.7 305.0 421.8 Q306.1 397.2 304.7 372.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M294.8 362.4 Q309.8 387.0 302.4 407.1 Q302.5 384.7 300.0 362.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M289.4 352.8 Q302.2 380.3 296.1 402.9 Q296.6 377.8 294.6 352.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M283.2 343.8 Q297.4 372.6 290.4 396.0 Q290.7 369.9 288.4 343.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M276.2 335.5 Q287.5 362.4 282.3 384.4 Q283.1 359.9 281.4 335.5 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M268.4 327.8 Q286.2 356.1 277.1 379.3 Q276.7 353.6 273.6 327.8 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M259.9 320.8 Q270.5 347.8 265.7 369.8 Q266.7 345.3 265.1 320.8 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M250.6 314.4 Q263.2 340.3 257.2 361.5 Q257.8 338.0 255.8 314.4 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M240.5 308.6 Q249.2 333.4 245.5 353.6 Q246.9 331.1 245.7 308.6 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M229.6 303.5 Q241.6 326.0 236.0 344.4 Q236.7 324.0 234.8 303.5 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M218.0 299.0 Q229.4 318.6 224.1 334.5 Q225.0 316.8 223.2 299.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M205.6 295.2 Q222.3 317.0 213.8 334.8 Q213.6 315.0 210.8 295.2 Z" fill="#b7cc72" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M192.4 292.0 Q205.1 310.1 199.0 324.9 Q199.6 308.5 197.6 292.0 Z" fill="#93b354" stroke="#7d9440" strokeWidth=".7"/>
   <path d="M313.0 420.0 q16.0 4.0 14.0 18.0 q-2.0 11.0 -11.0 8.0" fill="none" stroke="#a9c46a" strokeWidth="3.4" strokeLinecap="round"/>
   <rect x="184.0" y="285.0" width="22" height="15" rx="4" fill="#e6d194" stroke="#b39b5e" strokeWidth="1.4"/>
   <path d="M184.0 292.0 h22 M195.0 285.0 v15" stroke="#b39b5e" strokeWidth="1.2"/>
   <use href={`#${uid}-jepunPutih`} x="-15.0" y="-15.0" width="30.0" height="30.0" transform="translate(195.0 276.0) rotate(12.0) scale(1 1.0)" opacity="1.0"/>
  </g>
  <rect width="390" height="844" fill="#fdf8e6" opacity=".34"/>
  <rect width="390" height="844" fill={`url(#${uid}-grad-sampulTengah)`}/>
  <g>
   <path d="M-16.9 12.9 L51.3 40.0 L119.1 46.4 L168.7 32.9 L167.3 27.1 L116.9 37.6 L52.7 28.0 L-11.1 -0.9 Z" fill="#5d4632"/>
   <path d="M52.7 28.0 L116.9 37.6" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M50.4 39.8 Q52.0 36.0 53.6 28.2" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="51.4" cy="36.3" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M118.2 46.5 Q118.0 44.0 117.8 37.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="118.1" cy="43.8" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(168.0 30.0) scale(0.9)">
    <use href={`#${uid}-daun`} x="-12.6" y="-48.4" width="25.2" height="48.4" transform="rotate(-66.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.3" y="-51.8" width="22.6" height="51.8" transform="rotate(-40.0)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-15.4" y="-53.9" width="30.9" height="53.9" transform="rotate(-14.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.6" y="-55.6" width="23.1" height="55.6" transform="rotate(12.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-12.4" y="-54.6" width="24.8" height="54.6" transform="rotate(38.0)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-17.1" y="-17.1" width="34.2" height="34.2" transform="translate(173.4 24.6) rotate(20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunMerah`} x="-12.6" y="-12.6" width="25.2" height="25.2" transform="translate(155.4 35.4) rotate(-30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(180.6 15.6) rotate(28) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(153.6 21.0) rotate(-34) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(64.0 38.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.6" y="-44.3" width="23.2" height="44.3" transform="rotate(-74.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.8" y="-41.0" width="25.6" height="41.0" transform="rotate(-46.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.4" y="-47.1" width="22.8" height="47.1" transform="rotate(-18.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-14.8" y="-47.9" width="29.6" height="47.9" transform="rotate(10.0)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.6" y="-13.6" width="27.2" height="27.2" transform="translate(64.0 34.8) rotate(-14.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(75.2 25.2) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(51.2 30.0) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <path d="M401.0 -2.9 L339.3 26.0 L277.1 35.6 L228.7 25.1 L227.3 30.9 L274.9 44.4 L340.7 38.0 L407.0 10.9 Z" fill="#5d4632"/>
   <path d="M340.7 38.0 L274.9 44.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M338.4 26.2 Q340.0 34.0 341.6 37.8" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="339.4" cy="29.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M276.2 35.5 Q276.0 42.0 275.8 44.5" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="276.1" cy="38.2" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(228.0 28.0) scale(0.9)">
    <use href={`#${uid}-daun`} x="-11.6" y="-51.2" width="23.2" height="51.2" transform="rotate(-38.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-48.0" width="25.9" height="48.0" transform="rotate(-12.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-11.7" y="-56.9" width="23.4" height="56.9" transform="rotate(14.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-14.5" y="-43.5" width="29.0" height="43.5" transform="rotate(40.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.7" y="-54.2" width="25.4" height="54.2" transform="rotate(66.0)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-17.1" y="-17.1" width="34.2" height="34.2" transform="translate(222.6 22.6) rotate(-20.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-12.6" y="-12.6" width="25.2" height="25.2" transform="translate(240.6 33.4) rotate(30.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(240.6 13.6) rotate(28) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(213.6 19.0) rotate(-34) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(330.0 36.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-12.8" y="-49.0" width="25.5" height="49.0" transform="rotate(-10.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.2" y="-51.7" width="26.4" height="51.7" transform="rotate(18.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-15.3" y="-46.0" width="30.6" height="46.0" transform="rotate(46.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-14.7" y="-49.1" width="29.3" height="49.1" transform="rotate(74.0)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.6" y="-13.6" width="27.2" height="27.2" transform="translate(330.0 32.8) rotate(14.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(341.2 23.2) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(317.2 28.0) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
  </g>
  <g>
   <path d="M-11.8 856.8 L47.1 818.2 L111.0 804.6 L165.3 814.9 L166.7 809.1 L113.0 795.4 L44.9 805.8 L-20.2 843.2 Z" fill="#5d4632"/>
   <path d="M44.9 805.8 L113.0 795.4" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M48.3 817.9 Q46.0 814.0 43.7 806.1" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="46.9" cy="814.4" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M112.0 804.7 Q112.0 802.0 112.0 795.3" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="112.0" cy="801.9" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(166.0 812.0) scale(0.9)">
    <use href={`#${uid}-daun`} x="-14.9" y="-54.6" width="29.8" height="54.6" transform="rotate(-142.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.9" y="-48.0" width="23.7" height="48.0" transform="rotate(-116.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-11.8" y="-49.7" width="23.7" height="49.7" transform="rotate(-90.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.6" y="-46.7" width="25.2" height="46.7" transform="rotate(-64.0)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-12.4" y="-55.6" width="24.8" height="55.6" transform="rotate(-38.0)" opacity="0.9"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-17.5" y="-17.5" width="35.0" height="35.0" transform="translate(169.7 819.4) rotate(150.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-12.9" y="-12.9" width="25.8" height="25.8" transform="translate(153.1 808.3) rotate(196.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(178.9 797.3) rotate(28) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(151.3 802.8) rotate(-34) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(58.0 806.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-11.4" y="-54.2" width="22.8" height="54.2" transform="rotate(-156.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.0" y="-54.0" width="24.0" height="54.0" transform="rotate(-128.0)" opacity="0.6"/>
    <use href={`#${uid}-daun`} x="-11.5" y="-45.4" width="23.0" height="45.4" transform="rotate(-100.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-52.2" width="26.8" height="52.2" transform="rotate(-72.0)" opacity="0.7"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-13.9" y="-13.9" width="27.9" height="27.9" transform="translate(58.0 810.9) rotate(168.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(69.5 792.9) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(44.9 797.8) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <path d="M410.3 845.2 L347.2 807.8 L281.0 797.5 L229.3 811.1 L230.7 816.9 L283.0 806.5 L344.8 820.2 L401.7 858.8 Z" fill="#5d4632"/>
   <path d="M344.8 820.2 L283.0 806.5" fill="none" stroke="#8a6b4d" strokeWidth="2.2" opacity=".65" strokeLinecap="round"/>
   <path d="M348.4 808.1 Q346.0 816.0 343.6 819.9" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="346.9" cy="811.7" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <path d="M282.0 797.3 Q282.0 804.0 282.0 806.7" fill="none" stroke="#3f2d1f" strokeWidth="1.6" opacity=".55"/>
   <circle cx="282.0" cy="800.1" r="1.8" fill="#3f2d1f" opacity=".5"/>
   <g transform="translate(230.0 814.0) scale(0.9)">
    <use href={`#${uid}-daun`} x="-13.3" y="-46.4" width="26.5" height="46.4" transform="rotate(-142.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.5" y="-50.6" width="23.1" height="50.6" transform="rotate(-116.0)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-13.1" y="-56.2" width="26.3" height="56.2" transform="rotate(-90.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-12.9" y="-41.9" width="25.9" height="41.9" transform="rotate(-64.0)" opacity="0.7"/>
    <use href={`#${uid}-daun`} x="-11.7" y="-45.0" width="23.4" height="45.0" transform="rotate(-38.0)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-17.5" y="-17.5" width="35.0" height="35.0" transform="translate(226.3 821.4) rotate(-150.0) scale(1 1.0)" opacity="1.0"/>
   <use href={`#${uid}-jepunMerah`} x="-12.9" y="-12.9" width="25.8" height="25.8" transform="translate(242.9 810.3) rotate(-196.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(242.9 799.3) rotate(28) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(215.3 804.8) rotate(-34) scale(0.9)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(336.0 808.0) scale(0.8)">
    <use href={`#${uid}-daun`} x="-13.7" y="-46.6" width="27.4" height="46.6" transform="rotate(-108.0)" opacity="1.0"/>
    <use href={`#${uid}-daun`} x="-13.4" y="-42.2" width="26.9" height="42.2" transform="rotate(-80.0)" opacity="0.8"/>
    <use href={`#${uid}-daun`} x="-15.5" y="-54.4" width="30.9" height="54.4" transform="rotate(-52.0)" opacity="0.9"/>
    <use href={`#${uid}-daun`} x="-12.6" y="-40.6" width="25.1" height="40.6" transform="rotate(-24.0)" opacity="0.8"/>
   </g>
   <use href={`#${uid}-jepunMerah`} x="-13.9" y="-13.9" width="27.9" height="27.9" transform="translate(336.0 812.9) rotate(-168.0) scale(1 1.0)" opacity="1.0"/>
   <g transform="translate(347.5 794.9) rotate(28) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <g transform="translate(322.9 799.8) rotate(-34) scale(0.8)">
    <path d="M0 0 C 4 -6, 4 -14, 0 -20 C -4 -14, -4 -6, 0 0 Z" fill="#f3e3c2" stroke="#c99a5b" strokeWidth="1.1"/>
    <path d="M0 -2 C 1 -8, 1 -14, 0 -19" stroke="#d9b47c" fill="none" strokeWidth="1"/>
   </g>
   <use href={`#${uid}-jepunPutih`} x="-12.7" y="-12.7" width="25.4" height="25.4" transform="translate(108.7 831.0) rotate(297.5) scale(1 0.6)" opacity="0.9"/>
   <use href={`#${uid}-jepunPutih`} x="-10.3" y="-10.3" width="20.7" height="20.7" transform="translate(366.7 796.8) rotate(48.7) scale(1 0.6)" opacity="0.9"/>
   <use href={`#${uid}-jepunPutih`} x="-13.5" y="-13.5" width="27.0" height="27.0" transform="translate(37.5 831.1) rotate(168.3) scale(1 0.6)" opacity="0.8"/>
   <use href={`#${uid}-jepunMerah`} x="-14.5" y="-14.5" width="29.0" height="29.0" transform="translate(375.2 827.1) rotate(318.1) scale(1 0.6)" opacity="0.9"/>
   <use href={`#${uid}-jepunPutih`} x="-11.8" y="-11.8" width="23.6" height="23.6" transform="translate(165.8 813.8) rotate(244.4) scale(1 0.7)" opacity="0.9"/>
   <use href={`#${uid}-jepunPutih`} x="-10.5" y="-10.5" width="21.0" height="21.0" transform="translate(157.5 798.7) rotate(250.9) scale(1 0.5)" opacity="0.9"/>
   <use href={`#${uid}-jepunPutih`} x="-14.5" y="-14.5" width="29.1" height="29.1" transform="translate(93.0 831.2) rotate(280.3) scale(1 0.7)" opacity="0.8"/>
   <use href={`#${uid}-jepunPutih`} x="-14.6" y="-14.6" width="29.2" height="29.2" transform="translate(169.9 831.9) rotate(276.8) scale(1 0.6)" opacity="0.9"/>
   <use href={`#${uid}-jepunMerah`} x="-11.4" y="-11.4" width="22.9" height="22.9" transform="translate(259.9 809.7) rotate(65.9) scale(1 0.6)" opacity="1.0"/>
   <use href={`#${uid}-jepunPutih`} x="-12.7" y="-12.7" width="25.4" height="25.4" transform="translate(377.8 826.0) rotate(84.9) scale(1 0.6)" opacity="1.0"/>
   <use href={`#${uid}-jepunMerah`} x="-9.5" y="-9.5" width="19.0" height="19.0" transform="translate(28.4 804.0) rotate(174.2) scale(1 0.6)" opacity="0.8"/>
   <use href={`#${uid}-jepunPutih`} x="-10.4" y="-10.4" width="20.7" height="20.7" transform="translate(293.7 801.8) rotate(220.6) scale(1 0.6)" opacity="0.9"/>
  </g>
 </svg>
  );
}

export function KambojaStage(props: KambojaStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const sampulRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const bungaPuncakRef = useRef<HTMLDivElement>(null);
  const langitRef = useRef<SVGGElement>(null);
  const tamanRef = useRef<SVGGElement>(null);
  const depanRef = useRef<SVGGElement>(null);
  const kiriRef = useRef<SVGGElement>(null);
  const kananRef = useRef<SVGGElement>(null);
  const tanggaRef = useRef<SVGGElement>(null);
  const canangRef = useRef<SVGGElement>(null);
  const janurRef = useRef<SVGGElement>(null);
  const pohonGerbangRef = useRef<SVGGElement>(null);
  const rantingKiriRef = useRef<SVGGElement>(null);
  const rantingKananRef = useRef<SVGGElement>(null);
  const bingkaiRef = useRef<SVGGElement>(null);
  const kupuWrapRef = useRef<SVGGElement>(null);
  const kupuRef = useRef<SVGGElement>(null);
  const wingsRef = useRef<Array<SVGGElement | null>>([]);
  const kabutRefs = useRef<Array<SVGGElement | null>>([]);
  const bungaElsRef = useRef<Array<SVGUseElement | null>>([]);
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
  // Monogram props berformat "A & B": sampul menampilkan dua inisial
  // bertaut, panel "A · B" seperti prototipe.
  const [monoFirst = "", monoSecond = ""] = props.monogram.split("&").map((s) => s.trim());
  const mono = monoSecond ? `${monoFirst} · ${monoSecond}` : monoFirst;
  // Nama panjang dikecilkan bertahap agar tidak meluber (ukuran dasar
  // persis prototipe untuk nama pendek: sampul 47px, panel 36px pada
  // panggung 390px; nama tetap boleh membungkus seimbang).
  const nameLen = props.brideName.length + props.groomName.length + 3;
  const coverNameSize = `${Math.min(12.05, 148 / Math.max(nameLen, 1)).toFixed(2)}cqw`;
  const panelNameSize = `${Math.min(9.23, 112 / Math.max(nameLen, 1)).toFixed(2)}cqw`;
  const kabutRef: IndexedGRef = (index) => (el) => { kabutRefs.current[index] = el; };
  const wingRef: IndexedGRef = (index) => (el) => { wingsRef.current[index] = el; };

  useEffect(() => {
    const refs: StageRefs = {
      sampul: sampulRef.current, panel: panelRef.current,
      bungaPuncak: bungaPuncakRef.current, langit: langitRef.current,
      taman: tamanRef.current, depan: depanRef.current, kiri: kiriRef.current,
      kanan: kananRef.current, tangga: tanggaRef.current, canang: canangRef.current,
      janur: janurRef.current, pohonGerbang: pohonGerbangRef.current,
      rantingKiri: rantingKiriRef.current, rantingKanan: rantingKananRef.current,
      bingkai: bingkaiRef.current, kupuWrap: kupuWrapRef.current,
      kupu: kupuRef.current, wings: wingsRef.current, kabut: kabutRefs.current,
      bungaEls: bungaElsRef.current,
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
      className={`${styles.stage}${phase === "settled" || instantSettled ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
      {/* panggung prototipe: langit, taman, kupu-kupu, gerbang candi
          bentar, lapisan depan, ranting dekat, bunga gugur, bingkai tepi */}
      <svg className={styles.stageSvg} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <KambojaDefs uid={uid}/>
        <LapisanLangit uid={uid} langitRef={langitRef} kabutRef={kabutRef}/>
        <LapisanTaman uid={uid} tamanRef={tamanRef} kabutRef={kabutRef}/>
        <KupuKupu kupuWrapRef={kupuWrapRef} kupuRef={kupuRef} wingRef={wingRef}/>
        <LapisanGerbang uid={uid} pohonGerbangRef={pohonGerbangRef} kiriRef={kiriRef} kananRef={kananRef} tanggaRef={tanggaRef} canangRef={canangRef} janurRef={janurRef}/>
        <LapisanDepan uid={uid} depanRef={depanRef}/>
        <RantingKiri uid={uid} rantingKiriRef={rantingKiriRef}/>
        <RantingKanan uid={uid} rantingKananRef={rantingKananRef}/>
        {/* bunga jepun gugur: elemen use deklaratif dari array BUNGA
            prototipe, digerakkan apply(t) via refs */}
        <g>
          {BUNGA.map((b, i) => (
            <use
              key={i}
              ref={(el) => { bungaElsRef.current[i] = el; }}
              href={`#${uid}-${b.merah ? "jepunMerah" : "jepunPutih"}`}
              x={-b.ukuran / 2}
              y={-b.ukuran / 2}
              width={b.ukuran}
              height={b.ukuran}
              opacity="0"
            />
          ))}
        </g>
        <BingkaiTepi uid={uid} bingkaiRef={bingkaiRef}/>
      </svg>

      {/* panel oval berbingkai anyaman janur, mendarat terakhir lalu diam */}
      <section
        className={styles.panel}
        ref={panelRef}
        aria-label="Panel nama mempelai"
        aria-hidden={phase === "cover"}
        inert={phase !== "settled" && !instantSettled}
      >
        <PanelArt uid={uid}/>
        <div className={styles.bungaPuncak} ref={bungaPuncakRef} aria-hidden="true">
          <BungaPuncakArt uid={uid}/>
        </div>
        <div className={styles.panelIsi}>
          <div className={styles.panelMonogram} aria-hidden="true">{mono}</div>
          <div className={styles.panelUndangan}>Undangan<br/>Pernikahan</div>
          <h2 ref={headingRef} tabIndex={-1} className={styles.panelNama} style={{ fontSize: panelNameSize }} aria-label={`${props.brideName} dan ${props.groomName}`}><span aria-hidden="true">{props.brideName}</span> <span className={styles.dan} aria-hidden="true">&amp;</span> <span aria-hidden="true">{props.groomName}</span></h2>
          <div className={styles.panelGaris} aria-hidden="true"></div>
          <div className={styles.panelTanggal}>{props.day}<br/>{props.displayDate}</div>
          {props.city ? <div className={styles.panelTempat}>{props.city}</div> : null}
          {props.showQrButton ? (
            <button type="button" className={styles.qrBtn} onClick={(e) => { e.stopPropagation(); props.onShowQr(); }}>Tampilkan QR Check-in</button>
          ) : null}
        </div>
      </section>

      {/* sampul penuh layar: gerbang samar, monogram bertaut besar,
          nama mempelai, tanggal, sapaan, nama tamu, tombol pil */}
      <div className={styles.sampul} ref={sampulRef} inert={phase !== "cover"} aria-hidden={phase !== "cover"}>
        <SampulArt uid={uid}/>
        <div className={styles.sampulIsi}>
          <div className={styles.monogram} aria-hidden="true">{monoFirst}<i>{monoSecond}</i></div>
          <div className={styles.monogramRule} aria-hidden="true">✿</div>
          <p className={styles.theWedding}>{props.eyebrow}</p>
          <p className={styles.namaMempelai} style={{ "--coverNameSize": coverNameSize } as CSSProperties}>{props.brideName} <span className={styles.dan}>&amp;</span> {props.groomName}</p>
          <p className={styles.tanggalSampul}>{props.day} · {props.displayDate}</p>
          <div className={styles.sampulBawah}>
            <p className={styles.kepada}>Kepada Bapak/Ibu/Saudara/i</p>
            <p className={styles.namaTamu}>{props.guestName}</p>
            <button className={styles.openBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onOpen(); }}>Buka Undangan</button>
          </div>
        </div>
      </div>

      <p className={styles.scrollHint} aria-hidden="true">Gulir ke bawah</p>
      {phase === "playing" && !instantSettled ? (
        <button className={styles.skipBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onSkip(); }}>Lewati</button>
      ) : null}
    </section>
  );
}
