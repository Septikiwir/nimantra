"use client";

/**
 * Hong — porting prototipe final yang disetujui user
 * (hong-emas.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Cover = keadaan awal prototipe, playing = .stage.playing (padanan
 * .main prototipe), settled = frame akhir timeline lalu diam.
 */

import { useId, useSyncExternalStore, type RefObject } from "react";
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

export function HongStage(props: HongStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { phase, headingRef } = props;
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
  const settled = phase === "settled" || instantSettled;
  const [monoFirst = "", monoSecond = ""] = props.monogram.split("&").map((s) => s.trim());

  return (
    <section
      className={`${styles.stage}${phase === "playing" && !instantSettled ? ` ${styles.playing}` : ""}${settled ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >


<svg className={`${styles.panggung}`} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id={`${uid}-dindingRumah`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#f3d9b8" /><stop offset=".6" stopColor="#e8c491" /><stop offset="1" stopColor="#d9a86c" />
</linearGradient>
<linearGradient id={`${uid}-lantaiUbin`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#a9744a" /><stop offset="1" stopColor="#6e3d20" />
</linearGradient>
<linearGradient id={`${uid}-kainG`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#a3241c" /><stop offset="1" stopColor="#70120d" />
</linearGradient>
<linearGradient id={`${uid}-badanHong`} x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stopColor="#f2d67c" /><stop offset=".55" stopColor="#d9a92e" /><stop offset="1" stopColor="#a87414" />
</linearGradient>
<radialGradient id={`${uid}-pijar`} cx=".5" cy=".5" r=".5">
<stop offset="0" stopColor="#ffe9a8" stopOpacity=".95" /><stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
</radialGradient>
<radialGradient id={`${uid}-kabutHangat`} cx=".5" cy=".38" r=".78">
<stop offset="0" stopColor="#ffe9c4" stopOpacity=".4" /><stop offset="1" stopColor="#ffe9c4" stopOpacity="0" />
</radialGradient>
<filter id={`${uid}-kabur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.4" /></filter>

<symbol id={`${uid}-peony`} viewBox="0 0 48 48">
<g fill="#e58aa0">
<circle cx="24" cy="13" r="9" /><circle cx="13" cy="24" r="9" /><circle cx="35" cy="24" r="9" />
<circle cx="17" cy="34" r="8.5" /><circle cx="31" cy="34" r="8.5" />
</g>
<g fill="#f3b7c6"><circle cx="24" cy="20" r="7.5" /><circle cx="17" cy="27" r="6.5" /><circle cx="31" cy="27" r="6.5" /></g>
<circle cx="24" cy="25" r="4.6" fill="#f7e7ae" />
<g fill="#e3c565"><circle cx="21" cy="23" r="1.3" /><circle cx="27" cy="23" r="1.3" /><circle cx="24" cy="28" r="1.3" /></g>
</symbol>
<symbol id={`${uid}-sulur`} viewBox="0 0 60 60">
<path d="M6 54 Q34 50 40 30 Q44 14 30 12 Q18 10 19 21 Q20 30 28 28" fill="none" stroke="#e3c565" strokeWidth="2.6" strokeLinecap="round" />
<path d="M14 50 q-8-2-9-12 q10 0 13 8 Z M34 42 q2-9 12-10 q-1 10-9 12 Z" fill="#7fa653" />
<circle cx="48" cy="16" r="3" fill="#e3c565" />
</symbol>
<symbol id={`${uid}-lampion`} viewBox="0 0 56 96">
<path d="M28 0 V12" stroke="#5c3a1e" strokeWidth="2.6" />
<rect x="17" y="12" width="22" height="7" rx="2.5" fill="#8a6414" />
<ellipse cx="28" cy="42" rx="26" ry="24" fill="#c62f24" />
<path d="M28 18 V66 M14 22 Q8 42 14 62 M42 22 Q48 42 42 62" fill="none" stroke="#8e1a12" strokeWidth="2" />
<ellipse cx="28" cy="42" rx="26" ry="24" fill="none" stroke="#e3c565" strokeWidth="1.6" />
<text x="28" y="51" textAnchor="middle" fontSize="19" fill="#f7e7ae" fontFamily="serif" fontWeight="700">囍</text>
<rect x="17" y="65" width="22" height="7" rx="2.5" fill="#8a6414" />
<g stroke="#e3c565" strokeWidth="2.2" strokeLinecap="round">
<path d="M20 72 v16 M25 72 v20 M30 72 v20 M35 72 v16" />
</g>
</symbol>
<symbol id={`${uid}-hongbao`} viewBox="0 0 44 62">
<rect x="2" y="2" width="40" height="58" rx="5" fill="#c62f24" stroke="#e3c565" strokeWidth="2.2" />
<path d="M2 16 Q22 28 42 16" fill="none" stroke="#e3c565" strokeWidth="1.8" />
<circle cx="22" cy="38" r="12.5" fill="none" stroke="#e3c565" strokeWidth="1.8" />
<text x="22" y="45" textAnchor="middle" fontSize="17" fill="#f7e7ae" fontFamily="serif" fontWeight="700">囍</text>
</symbol>
<symbol id={`${uid}-ubin`} viewBox="0 0 40 40">
<rect x="2" y="2" width="36" height="36" fill="none" stroke="#f3d9b8" strokeWidth="1.6" opacity=".7" />
<path d="M20 8 L32 20 L20 32 L8 20 Z" fill="none" stroke="#e3c565" strokeWidth="1.6" opacity=".8" />
<circle cx="20" cy="20" r="3" fill="#e3c565" opacity=".8" />
</symbol>
</defs>


<g className={`${styles.lapisanBg}`}>
<rect width="390" height="844" fill={`url(#${uid}-dindingRumah)`} />
<path d="M-10 150 L195 58 L400 150 L400 196 L195 108 L-10 196 Z" fill="#7a3a20" />
<g stroke="#5c2a16" strokeWidth="2.4" opacity=".6">
<path d="M30 168 L195 92 L360 168 M66 182 L195 118 L324 182" />
</g>
<path d="M-10 196 L195 108 L400 196 Z" fill="#e8c491" />
<use href={`#${uid}-peony`} x="171" y="138" width="48" height="48" />
<rect x="0" y="196" width="390" height="330" fill="#eecfa4" />

<g>
<rect x="34" y="250" width="86" height="190" rx="6" fill="#5c3a1e" />
<rect x="44" y="260" width="66" height="170" fill="#8a5a30" />
<g stroke="#5c3a1e" strokeWidth="4"><path d="M66 260 V430 M88 260 V430 M44 316 H110 M44 374 H110" /></g>
<rect x="270" y="250" width="86" height="190" rx="6" fill="#5c3a1e" />
<rect x="280" y="260" width="66" height="170" fill="#8a5a30" />
<g stroke="#5c3a1e" strokeWidth="4"><path d="M302 260 V430 M324 260 V430 M280 316 H346 M280 374 H346" /></g>
</g>

<rect x="158" y="262" width="74" height="218" rx="6" fill="#6e100c" />
<rect x="166" y="272" width="58" height="198" fill="none" stroke="#e3c565" strokeWidth="2" />
<use href={`#${uid}-peony`} x="171" y="292" width="48" height="48" />
<circle cx="195" cy="392" r="7" fill="#e3c565" />

<path d="M0 526 H390 V844 H0 Z" fill={`url(#${uid}-lantaiUbin)`} />
<g opacity=".5">
<use href={`#${uid}-ubin`} x="20" y="560" width="40" height="40" /><use href={`#${uid}-ubin`} x="90" y="560" width="40" height="40" />
<use href={`#${uid}-ubin`} x="260" y="560" width="40" height="40" /><use href={`#${uid}-ubin`} x="330" y="560" width="40" height="40" />
<use href={`#${uid}-ubin`} x="55" y="640" width="52" height="52" /><use href={`#${uid}-ubin`} x="283" y="640" width="52" height="52" />
<use href={`#${uid}-ubin`} x="10" y="750" width="64" height="64" /><use href={`#${uid}-ubin`} x="316" y="750" width="64" height="64" />
</g>
<g stroke="#f3d9b8" strokeWidth="1.4" opacity=".25">
<path d="M195 526 L-40 844 M195 526 L110 844 M195 526 L280 844 M195 526 L430 844" />
</g>

<g>
<path d="M52 560 h64 l-8 58 h-48 Z" fill="#9c1f1a" stroke="#e3c565" strokeWidth="2" />
<use href={`#${uid}-peony`} x="46" y="486" width="52" height="52" />
<use href={`#${uid}-peony`} x="84" y="504" width="44" height="44" />
<path d="M66 540 q-16-8-20-26 M104 540 q16-8 20-26" fill="none" stroke="#4d7a3a" strokeWidth="5" strokeLinecap="round" />
</g>
<g>
<path d="M274 560 h64 l-8 58 h-48 Z" fill="#9c1f1a" stroke="#e3c565" strokeWidth="2" />
<use href={`#${uid}-peony`} x="292" y="486" width="52" height="52" />
<use href={`#${uid}-peony`} x="262" y="504" width="44" height="44" />
<path d="M288 540 q-16-8-20-26 M326 540 q16-8 20-26" fill="none" stroke="#4d7a3a" strokeWidth="5" strokeLinecap="round" />
</g>
<rect width="390" height="844" fill={`url(#${uid}-kabutHangat)`} />
</g>


<g className={`${styles.lapisanMid}`}>
<g className={`${styles.lampionAyun}`} style={{transformOrigin:"96px 196px"}}>
<circle cx="96" cy="262" r="56" fill={`url(#${uid}-pijar)`} />
<use href={`#${uid}-lampion`} x="68" y="196" width="56" height="96" />
</g>
<g className={`${styles.lampionAyun} ${styles.l2}`} style={{transformOrigin:"294px 196px"}}>
<circle cx="294" cy="262" r="56" fill={`url(#${uid}-pijar)`} />
<use href={`#${uid}-lampion`} x="266" y="196" width="56" height="96" />
</g>
<g className={`${styles.lampionAyun} ${styles.l3}`} style={{transformOrigin:"140px 210px"}}>
<use href={`#${uid}-lampion`} x="118" y="210" width="44" height="76" />
</g>
<g className={`${styles.lampionAyun} ${styles.l2}`} style={{transformOrigin:"250px 210px"}}>
<use href={`#${uid}-lampion`} x="228" y="210" width="44" height="76" />
</g>

<g>
<ellipse cx="292" cy="700" rx="76" ry="13" fill="#000" opacity=".25" />
<path d="M238 648 h108 l-10 44 h-88 Z" fill="#5c3a1e" />
<ellipse cx="292" cy="646" rx="62" ry="14" fill="#7a4a24" stroke="#e3c565" strokeWidth="2" />
<g fill="#fdf3dc" stroke="#c9a227" strokeWidth="1.6">
<path d="M252 628 h26 l-4 16 h-18 Z" /><path d="M286 624 h26 l-4 16 h-18 Z" />
</g>
<path d="M258 620 q4-8 0-14 M298 616 q4-8 0-14" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".75" />
<use href={`#${uid}-hongbao`} x="316" y="596" width="36" height="51" transform="rotate(9 334 621)" />
<use href={`#${uid}-hongbao`} x="296" y="604" width="32" height="45" transform="rotate(-7 312 626)" />
</g>

<g>
<ellipse cx="92" cy="706" rx="62" ry="11" fill="#000" opacity=".22" />
<path d="M48 656 h88 l-8 42 h-72 Z" fill="#5c3a1e" />
<ellipse cx="92" cy="654" rx="50" ry="12" fill="#7a4a24" stroke="#e3c565" strokeWidth="2" />
<path d="M78 654 h28 l-5 30 h-18 Z" fill="#9c1f1a" stroke="#e3c565" strokeWidth="1.8" />
<use href={`#${uid}-peony`} x="62" y="586" width="56" height="56" />
<use href={`#${uid}-peony`} x="98" y="604" width="42" height="42" />
</g>
</g>

<rect className={`${styles.cahayaSore}`} width="390" height="844" fill={`url(#${uid}-kabutHangat)`} />



<g className={`${styles.lapisanFg}`} filter={`url(#${uid}-kabur)`}>
<g fill="#4a2410">
<rect x="-8" y="120" width="40" height="724" /><rect x="358" y="120" width="40" height="724" />
<rect x="-14" y="96" width="52" height="30" rx="6" /><rect x="352" y="96" width="52" height="30" rx="6" />
</g>
<g className={`${styles.lampionAyun}`} style={{transformOrigin:"52px 60px"}}>
<circle cx="52" cy="150" r="72" fill={`url(#${uid}-pijar)`} />
<use href={`#${uid}-lampion`} x="14" y="60" width="76" height="130" />
</g>
<g className={`${styles.lampionAyun} ${styles.l2}`} style={{transformOrigin:"338px 60px"}}>
<circle cx="338" cy="150" r="72" fill={`url(#${uid}-pijar)`} />
<use href={`#${uid}-lampion`} x="300" y="60" width="76" height="130" />
</g>
<use href={`#${uid}-sulur`} x="2" y="760" width="60" height="60" />
<use href={`#${uid}-sulur`} x="328" y="760" width="60" height="60" transform="translate(716 0) scale(-1 1)" />
</g>


<g className={`${styles.kainLasem}`}>
<rect x="14" y="54" width="362" height="736" rx="18" fill={`url(#${uid}-kainG)`} />
<rect x="14" y="54" width="362" height="736" rx="18" fill="none" stroke="#e3c565" strokeWidth="3" />
<rect x="30" y="70" width="330" height="704" rx="12" fill="none" stroke="#e3c565" strokeWidth="1.6" opacity=".75" />
<g opacity=".85">
<use href={`#${uid}-sulur`} x="36" y="92" width="60" height="60" />
<use href={`#${uid}-sulur`} x="294" y="92" width="60" height="60" transform="translate(648 0) scale(-1 1)" />
<use href={`#${uid}-sulur`} x="36" y="690" width="60" height="60" />
<use href={`#${uid}-sulur`} x="294" y="690" width="60" height="60" transform="translate(648 0) scale(-1 1)" />
<use href={`#${uid}-peony`} x="52" y="196" width="52" height="52" />
<use href={`#${uid}-peony`} x="286" y="196" width="52" height="52" />
<use href={`#${uid}-peony`} x="52" y="560" width="52" height="52" />
<use href={`#${uid}-peony`} x="286" y="560" width="52" height="52" />
<use href={`#${uid}-peony`} x="171" y="96" width="48" height="48" />
<use href={`#${uid}-peony`} x="171" y="700" width="48" height="48" />
</g>
<g id={`${uid}-sulurKain`}><use href={`#${uid}-sulur`} x="120" y="150" width="48" height="48" opacity=".55" /><use href={`#${uid}-sulur`} x="224" y="150" width="48" height="48" opacity=".55" /><use href={`#${uid}-sulur`} x="120" y="640" width="48" height="48" opacity=".55" /><use href={`#${uid}-sulur`} x="224" y="640" width="48" height="48" opacity=".55" /><use href={`#${uid}-sulur`} x="36" y="380" width="48" height="48" opacity=".55" /><use href={`#${uid}-sulur`} x="306" y="380" width="48" height="48" opacity=".55" /></g>
</g>


<path className={`${styles.benangMerah}`} d="M330 612 C 300 520, 330 430, 300 340 C 276 268, 232 262, 195 288" fill="none" stroke="#d92b20" strokeWidth="3" strokeLinecap="round" />
<g className={`${styles.simpulBenang}`}>
<circle cx="195" cy="288" r="15" fill="none" stroke="#d92b20" strokeWidth="3" />
<circle cx="195" cy="273" r="5.5" fill="#d92b20" />
<path d="M195 273 q-14-12-26-8 M195 273 q14-12 26-8" fill="none" stroke="#d92b20" strokeWidth="2.6" strokeLinecap="round" />
</g>


<g className={`${styles.hongGrup}`}>

<g>
<path d="M-44 14 C-104 20-148 62-164 124 C-128 82-92 50-40 36 Z" fill="#c62f24" />
<path d="M-46 26 C-100 44-134 92-140 156 C-112 104-80 66-36 46 Z" fill="#a87414" />
<path d="M-40 36 C-84 66-106 116-102 178 C-82 122-56 82-26 54 Z" fill="#d9a92e" />
<path d="M-30 44 C-62 84-72 134-56 190 C-46 134-30 92-12 60 Z" fill="#f2d67c" />
<path d="M-18 50 C-38 96-36 146-16 194 C-12 142-4 98 6 64 Z" fill="#e58aa0" />
</g>
<g>
<circle cx="-164" cy="128" r="11" fill="#17705a" stroke="#e3c565" strokeWidth="2.4" />
<circle cx="-140" cy="160" r="10" fill="#9c1f1a" stroke="#e3c565" strokeWidth="2.4" />
<circle cx="-102" cy="182" r="10" fill="#17705a" stroke="#e3c565" strokeWidth="2.4" />
<circle cx="-56" cy="194" r="9" fill="#9c1f1a" stroke="#e3c565" strokeWidth="2.2" />
<circle cx="-16" cy="198" r="8" fill="#17705a" stroke="#e3c565" strokeWidth="2.2" />
</g>

<path d="M-58 30 C-64 -14-30-46 18-50 C58-53 86-32 84 2 C82 36 48 58 0 58 C-32 58-54 50-58 30 Z" fill={`url(#${uid}-badanHong)`} />
<path d="M30 56 C58 50 78 30 83 0 C68 28 46 44 22 50 Z" fill="#fdf3dc" opacity=".9" />
<g fill="none" stroke="#a87414" strokeWidth="2.2" opacity=".6">
<path d="M34 18 q12 10 26 2 M30 34 q14 10 30 2" />
</g>

<path d="M52-38 C62-62 78-78 98-84 C88-62 84-42 86-20 C74-10 56-20 52-38 Z" fill={`url(#${uid}-badanHong)`} />
<circle cx="104" cy="-86" r="18" fill={`url(#${uid}-badanHong)`} />
<circle cx="98" cy="-78" r="7" fill="#e58aa0" opacity=".8" />
<path d="M119-92 L148-82 L120-72 Q113-82 119-92 Z" fill="#9c1f1a" />
<circle cx="108" cy="-91" r="4" fill="#33150c" />
<circle cx="109.5" cy="-92.5" r="1.4" fill="#fff" />
<g fill="none" stroke="#c62f24" strokeWidth="4.2" strokeLinecap="round">
<path d="M96-100 C84-120 66-128 50-122" />
<path d="M104-102 C100-126 86-140 70-140" />
<path d="M112-98 C116-122 108-140 94-148" />
</g>
<g fill="#e3c565"><circle cx="48" cy="-122" r="6" /><circle cx="68" cy="-141" r="6" /><circle cx="93" cy="-149" r="6" /></g>

<g className={`${styles.sayapHong}`}>
<path d="M28-38 C-16-72-66-80-106-58 C-76-40-68-16-82 8 C-52-2-38 8-42 28 C-14 24 14 4 30-20 Z" fill="#c62f24" />
<path d="M26-28 C-8-54-46-60-76-44 C-52-30-46-12-56 4 C-34-4-24 4-26 18 C-4 14 16 0 28-16 Z" fill="#e58aa0" />
<path d="M24-16 C0-34-28-38-50-28 C-32-18-28-4-34 6 C-18 0-10 6-12 14 C4 10 18 0 26-8 Z" fill="#f2d67c" />
<g fill="none" stroke="#a87414" strokeWidth="2.2" opacity=".7">
<path d="M-88-48 Q-44-28 8-24 M-66 0 Q-32 8 2 2" />
</g>
</g>

<g stroke="#8a6414" strokeWidth="4" strokeLinecap="round" fill="none">
<path d="M16 56 q0 16-8 26 M38 52 q4 14-2 26" />
<path d="M8 82 h-12 M8 82 l-8 8 M36 78 h-12 M36 78 l-8 8" />
</g>
</g>


<g className={`${styles.burungKecil}`} fill="#5c2a16">
<path d="M0 10 Q14 -6 30 4 Q44 -8 60 2 Q44 6 34 14 Q30 22 24 14 Q12 8 0 10 Z" />
<path d="M26 14 l-8 12 l10-4 l4 6 l2-12 Z" />
</g>

</svg>


<svg className={`${styles.bingkai}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect x="14" y="14" width="362" height="816" rx="26" fill="none" stroke="#e3c565" strokeWidth="2" />
<rect x="24" y="24" width="342" height="796" rx="20" fill="none" stroke="#e3c565" strokeWidth="1" opacity=".6" />
<use href={`#${uid}-peony`} x="2" y="2" width="44" height="44" /><use href={`#${uid}-peony`} x="344" y="2" width="44" height="44" />
<use href={`#${uid}-peony`} x="2" y="798" width="44" height="44" /><use href={`#${uid}-peony`} x="344" y="798" width="44" height="44" />
<use href={`#${uid}-sulur`} x="165" y="0" width="60" height="60" /><use href={`#${uid}-sulur`} x="165" y="784" width="60" height="60" />
</svg>


<div className={`${styles.panel}`}>
<svg className={`${styles.panelSvg}`} viewBox="0 0 300 430" aria-hidden="true">
<ellipse cx="150" cy="222" rx="140" ry="200" fill="#fdf3dc" />
<ellipse cx="150" cy="222" rx="140" ry="200" fill="none" stroke="#b98a1e" strokeWidth="3" />
<ellipse cx="150" cy="222" rx="126" ry="186" fill="none" stroke="#9c1f1a" strokeWidth="1.8" />
<ellipse cx="150" cy="222" rx="116" ry="176" fill="none" stroke="#e3c565" strokeWidth="1.2" strokeDasharray="3 6" />
<circle cx="150" cy="34" r="21" fill="#c62f24" stroke="#e3c565" strokeWidth="2.4" />
<text x="150" y="43" textAnchor="middle" fontSize="24" fill="#f7e7ae" fontFamily="serif" fontWeight="700">囍</text>
<use href={`#${uid}-peony`} x="92" y="24" width="36" height="36" />
<use href={`#${uid}-peony`} x="172" y="24" width="36" height="36" />
<use href={`#${uid}-peony`} x="130" y="382" width="40" height="40" />
<use href={`#${uid}-sulur`} x="4" y="196" width="44" height="44" />
<use href={`#${uid}-sulur`} x="252" y="196" width="44" height="44" transform="translate(548 0) scale(-1 1)" />
</svg>
<div className={`${styles.panelIsi}`}>
<div className={`${styles.panelMonogram}`}>{monoFirst}<i>{monoSecond}</i></div>
<div className={`${styles.panelRule}`}>◆</div>
<p className={`${styles.panelThe}`}>The Wedding Of</p>
<h2 className={`${styles.panelNama}`} ref={headingRef} tabIndex={-1}>{props.brideName}<br /><span className={`${styles.dan}`}>&amp;</span> {props.groomName}</h2>
<p className={`${styles.panelTanggal}`}>{props.day} · {props.displayDate}</p>
<p className={`${styles.panelTempat}`}>{props.city}</p>
</div>
</div>


<div className={`${styles.sampul}`}>
<svg className={`${styles.sampulSvg}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect width="390" height="844" fill="#5c0d09" />
<circle cx="195" cy="330" r="220" fill={`url(#${uid}-pijar)`} opacity=".45" />
<use href={`#${uid}-peony`} x="135" y="392" width="120" height="120" opacity=".13" />
<g opacity=".2">
<use href={`#${uid}-peony`} x="30" y="180" width="64" height="64" />
<use href={`#${uid}-peony`} x="296" y="180" width="64" height="64" />
<use href={`#${uid}-peony`} x="44" y="470" width="52" height="52" />
<use href={`#${uid}-peony`} x="294" y="470" width="52" height="52" />
<use href={`#${uid}-sulur`} x="16" y="330" width="64" height="64" />
<use href={`#${uid}-sulur`} x="310" y="330" width="64" height="64" transform="translate(684 0) scale(-1 1)" />
</g>
<g opacity=".8">
<use href={`#${uid}-peony`} x="24" y="92" width="40" height="40" />
<use href={`#${uid}-peony`} x="326" y="92" width="40" height="40" />
<use href={`#${uid}-sulur`} x="16" y="556" width="56" height="56" />
<use href={`#${uid}-sulur`} x="318" y="556" width="56" height="56" transform="translate(692 0) scale(-1 1)" />
</g>

<path d="M352 844 C 344 790, 358 756, 340 716" fill="none" stroke="#d92b20" strokeWidth="3" strokeLinecap="round" />
<circle cx="340" cy="712" r="5" fill="#d92b20" />
<g id={`${uid}-peonyBawah`}><use href={`#${uid}-peony`} x="12" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="46" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="80" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="114" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="148" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="182" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="216" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="250" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="284" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="318" y="800" width="30" height="30" opacity=".9" /><use href={`#${uid}-peony`} x="352" y="800" width="30" height="30" opacity=".9" /></g>
</svg>
<div className={`${styles.sampulIsi}`}>
<div className={`${styles.monogram}`}>{monoFirst}<i>{monoSecond}</i></div>
<div className={`${styles.monogramRule}`}>◆</div>
<p className={`${styles.theWedding}`}>The Wedding Of</p>
<p className={`${styles.namaMempelai}`}>{props.brideName} <span className={`${styles.dan}`}>&amp;</span><br />{props.groomName}</p>
<p className={`${styles.tanggalSampul}`}>{props.day} · {props.displayDate}</p>
<div className={`${styles.sampulBawah}`}>
<p className={`${styles.kepada}`}>Kepada Bapak/Ibu/Saudara/i</p>
<p className={`${styles.namaTamu}`}>{props.guestName}</p>
<button className={`${styles.bukaBtn}`} type="button" onClick={(e) => { e.stopPropagation(); props.onOpen(); }}>Buka Undangan</button>
</div>
</div>
</div>

      {props.showQrButton && settled ? (
        <button type="button" className={styles.qrBtn} onClick={(e) => { e.stopPropagation(); props.onShowQr(); }}>Tampilkan QR Check-in</button>
      ) : null}
      <p className={styles.scrollHint} aria-hidden="true">Gulir ke bawah</p>
      {phase === "playing" && !instantSettled ? (
        <button className={styles.skipBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onSkip(); }}>Lewati</button>
      ) : null}
    </section>
  );
}
