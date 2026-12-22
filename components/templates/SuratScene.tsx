"use client";

/**
 * Surat — porting prototipe final yang disetujui user
 * (surat-sepia.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Cover = keadaan awal prototipe, playing = .stage.playing (padanan
 * .main prototipe), settled = frame akhir timeline lalu diam.
 */

import { useId, useSyncExternalStore, type RefObject } from "react";
import styles from "./surat.module.css";

export type SuratPhase = "cover" | "playing" | "settled";

export interface SuratStageProps {
  phase: SuratPhase;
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

export function SuratStage(props: SuratStageProps) {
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
<linearGradient id={`${uid}-kertas`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#f6e8c4" /><stop offset=".55" stopColor="#eed9ab" /><stop offset="1" stopColor="#e3c98f" />
</linearGradient>
<linearGradient id={`${uid}-langitSepia`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#f8ecc9" /><stop offset="1" stopColor="#e8cf9c" />
</linearGradient>
<linearGradient id={`${uid}-mejaKayu`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#8a5f36" /><stop offset="1" stopColor="#5d3a1a" />
</linearGradient>
<radialGradient id={`${uid}-pijarSepia`} cx=".5" cy=".5" r=".5">
<stop offset="0" stopColor="#fff3cf" stopOpacity=".95" /><stop offset="1" stopColor="#fff3cf" stopOpacity="0" />
</radialGradient>
<radialGradient id={`${uid}-kabutSepia`} cx=".5" cy=".38" r=".78">
<stop offset="0" stopColor="#fdf6e0" stopOpacity=".5" /><stop offset="1" stopColor="#fdf6e0" stopOpacity="0" />
</radialGradient>
<filter id={`${uid}-kaburSepia`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.5" /></filter>

<symbol id={`${uid}-bungaKering`} viewBox="0 0 60 90">
<path d="M30 90 Q28 58 30 34" fill="none" stroke="#8a6f3d" strokeWidth="2.6" strokeLinecap="round" />
<path d="M30 66 Q16 60 10 46 M30 74 Q44 68 50 54" fill="none" stroke="#8a6f3d" strokeWidth="2.2" strokeLinecap="round" />
<g fill="#c98a4b">
<ellipse cx="30" cy="14" rx="6" ry="13" /><ellipse cx="17" cy="22" rx="5.5" ry="11" transform="rotate(-38 17 22)" />
<ellipse cx="43" cy="22" rx="5.5" ry="11" transform="rotate(38 43 22)" />
<ellipse cx="22" cy="30" rx="5" ry="9" transform="rotate(-18 22 30)" />
<ellipse cx="38" cy="30" rx="5" ry="9" transform="rotate(18 38 30)" />
</g>
<g fill="#a96f35"><circle cx="10" cy="42" r="5" /><circle cx="50" cy="50" r="5" /></g>
<circle cx="30" cy="28" r="5" fill="#7a4a1e" />
</symbol>
<symbol id={`${uid}-perangko`} viewBox="0 0 64 76">
<rect x="3" y="3" width="58" height="70" rx="2" fill="#fdf6e0" />
<rect x="3" y="3" width="58" height="70" rx="2" fill="none" stroke="#a97c50" strokeWidth="5" strokeDasharray="0.1 7.2" strokeLinecap="round" />
<rect x="10" y="10" width="44" height="56" fill="#e8cf9c" stroke="#b98a3a" strokeWidth="1.6" />
<g fill="#c98a4b">
<ellipse cx="32" cy="26" rx="5" ry="10" /><ellipse cx="21" cy="33" rx="4.5" ry="9" transform="rotate(-40 21 33)" />
<ellipse cx="43" cy="33" rx="4.5" ry="9" transform="rotate(40 43 33)" />
</g><circle cx="32" cy="36" r="4.4" fill="#8e2323" />
<path d="M32 58 Q30 46 32 40 M32 52 Q24 48 20 42 M32 52 Q40 48 44 42" fill="none" stroke="#7a6a35" strokeWidth="2.2" strokeLinecap="round" />
</symbol>
<symbol id={`${uid}-segelKecil`} viewBox="0 0 56 56">
<path d="M28 4 Q40 2 47 11 Q55 19 52 30 Q54 42 45 49 Q37 56 27 53 Q15 55 8 46 Q1 38 4 27 Q2 15 12 9 Q19 3 28 4 Z" fill="#8e2323" />
<path d="M28 4 Q40 2 47 11 Q55 19 52 30 Q54 42 45 49 Q37 56 27 53 Q15 55 8 46 Q1 38 4 27 Q2 15 12 9 Q19 3 28 4 Z" fill="none" stroke="#6d1717" strokeWidth="2" />
<circle cx="28" cy="28" r="17" fill="#a52c2c" stroke="#e8b4a0" strokeWidth="1.6" />
<text x="28" y="35" textAnchor="middle" fontFamily="Playfair Display,serif" fontWeight="700" fontSize="16" fill="#f7e3c8">{monoFirst}{monoSecond}</text>
</symbol>
<symbol id={`${uid}-sulurTinta`} viewBox="0 0 80 60">
<path d="M4 52 Q30 50 38 30 Q44 14 60 16 Q74 18 70 32 Q67 42 56 38" fill="none" stroke="#7a5a34" strokeWidth="2.4" strokeLinecap="round" />
<path d="M20 50 Q16 38 6 34 M34 38 Q30 26 20 22" fill="none" stroke="#7a5a34" strokeWidth="2" strokeLinecap="round" />
<g fill="#b98a3a"><circle cx="6" cy="32" r="3.4" /><circle cx="19" cy="20" r="3" /><circle cx="56" cy="38" r="2.8" /></g>
</symbol>
</defs>


<g className={`${styles.lapisanBg}`}>
<rect width="390" height="844" fill={`url(#${uid}-langitSepia)`} />
<circle cx="298" cy="150" r="46" fill="#f3d98b" opacity=".85" />
<circle cx="298" cy="150" r="86" fill={`url(#${uid}-pijarSepia)`} />
<g fill="#fdf6e0" opacity=".75">
<ellipse cx="86" cy="150" rx="58" ry="17" /><ellipse cx="120" cy="136" rx="40" ry="14" />
<ellipse cx="250" cy="228" rx="66" ry="15" /><ellipse cx="60" cy="262" rx="48" ry="13" />
</g>
<g stroke="#a97c50" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".8">
<path d="M70 196 q8-8 16 0 q8-8 16 0" /><path d="M120 222 q7-7 14 0 q7-7 14 0" />
</g>
<path d="M0 470 Q90 380 190 440 Q290 496 390 420 V844 H0 Z" fill="#d9b878" />
<path d="M0 560 Q110 470 220 528 Q310 574 390 520 V844 H0 Z" fill="#c49a58" />
<rect width="390" height="620" fill={`url(#${uid}-kabutSepia)`} />

<g>
<rect x="252" y="408" width="76" height="58" fill="#f0dfba" stroke="#7a5a34" strokeWidth="2.4" />
<path d="M244 410 L290 374 L336 410 Z" fill="#8e4a2a" stroke="#6d3418" strokeWidth="2.2" />
<rect x="282" y="428" width="17" height="38" fill="#5d3a1a" />
<rect x="260" y="422" width="14" height="16" fill="#f3d98b" stroke="#7a5a34" strokeWidth="1.8" />
<rect x="306" y="422" width="14" height="16" fill="#f3d98b" stroke="#7a5a34" strokeWidth="1.8" />
<rect x="286" y="344" width="4" height="34" fill="#7a5a34" />
<path d="M290 344 h26 l-6 8 6 8 h-26 Z" fill="#8e2323" />
</g>

<g stroke="#6d4a22" strokeWidth="4" fill="none" strokeLinecap="round">
<path d="M66 560 Q62 500 70 462 M68 500 Q46 484 36 462 M68 492 Q90 478 98 456" />
<path d="M338 590 Q334 538 342 506 M340 540 Q322 526 314 508" />
</g>
<g fill="#a97c50" opacity=".9">
<circle cx="66" cy="436" r="34" /><circle cx="36" cy="458" r="22" /><circle cx="98" cy="452" r="24" />
<circle cx="340" cy="486" r="26" /><circle cx="314" cy="504" r="17" />
</g>
<g fill="#c49a58"><circle cx="54" cy="424" r="16" /><circle cx="88" cy="440" r="14" /><circle cx="332" cy="474" r="13" /></g>
</g>


<g className={`${styles.lapisanMid}`}>

<path d="M150 844 Q176 730 168 650 Q162 580 210 520 Q248 474 282 466 L300 466 Q262 500 238 548 Q210 606 222 680 Q232 760 262 844 Z" fill="#f0dfba" opacity=".92" />
<path d="M196 844 Q196 740 190 662 Q186 592 226 532" fill="none" stroke="#a97c50" strokeWidth="2.6" strokeDasharray="10 12" strokeLinecap="round" />
<g fill="#8a6f3d">
<ellipse cx="96" cy="700" rx="52" ry="26" /><ellipse cx="318" cy="716" rx="56" ry="28" />
<ellipse cx="70" cy="792" rx="62" ry="30" /><ellipse cx="336" cy="800" rx="60" ry="30" />
</g>
<g fill="#c98a4b">
<circle cx="80" cy="688" r="6" /><circle cx="112" cy="704" r="5" /><circle cx="306" cy="702" r="6" /><circle cx="334" cy="722" r="5" />
<circle cx="54" cy="780" r="6" /><circle cx="92" cy="800" r="5" /><circle cx="322" cy="788" r="6" />
</g>
<use href={`#${uid}-bungaKering`} x="252" y="560" width="60" height="90" />
<use href={`#${uid}-bungaKering`} x="66" y="600" width="48" height="72" opacity=".9" />


<g className={`${styles.mejaAwal}`}>
<rect x="0" y="560" width="390" height="284" fill={`url(#${uid}-mejaKayu)`} />
<g stroke="#4a2c14" strokeWidth="2" opacity=".45">
<path d="M0 626 H390 M0 700 H390 M0 776 H390" />
<path d="M40 660 q60-10 130 0 M210 742 q70-12 140 0" />
</g>
<rect x="0" y="0" width="390" height="560" fill="#e8d5ae" />
<circle cx="330" cy="120" r="150" fill={`url(#${uid}-pijarSepia)`} />
<g opacity=".55"><rect x="286" y="40" width="78" height="210" fill="#fdf6e0" stroke="#a97c50" strokeWidth="4" />
<path d="M325 40 V250 M286 145 H364" stroke="#a97c50" strokeWidth="4" /></g>
<ellipse cx="195" cy="640" rx="168" ry="26" fill="#000" opacity=".25" />

<g>
<rect x="38" y="318" width="314" height="300" rx="8" fill="#eed9ab" stroke="#a97c50" strokeWidth="3" />
<path d="M38 618 L168 470 M352 618 L222 470" stroke="#c49a58" strokeWidth="2.6" fill="none" />
<path d="M38 330 L195 470 L352 330" fill="none" stroke="#c49a58" strokeWidth="2.2" opacity=".7" />
<use href={`#${uid}-sulurTinta`} x="52" y="520" width="80" height="60" opacity=".8" />
</g>

<g className={`${styles.lidahAmplop}`}>
<path d="M38 318 H352 L195 486 Z" fill="#e3c98f" stroke="#a97c50" strokeWidth="3" />
<path d="M62 318 H328 L195 462 Z" fill="none" stroke="#c49a58" strokeWidth="2" />
</g>
<use href={`#${uid}-perangko`} x="272" y="336" width="64" height="76" />
<g fill="none" stroke="#5d4020" opacity=".5">
<circle cx="318" cy="356" r="30" strokeWidth="2.6" />
<circle cx="318" cy="356" r="21" strokeWidth="1.6" />
<path d="M244 372 q18-8 36 0 q18 8 36 0 M244 390 q18-8 36 0 q18 8 36 0" strokeWidth="2" />
</g>

<g className={`${styles.segelKiri}`}>
<path d="M195 404 Q176 400 162 412 Q146 424 150 444 Q142 464 156 478 Q168 494 195 492 L196 462 L186 448 L198 434 L188 420 Z" fill="#8e2323" stroke="#6d1717" strokeWidth="2.4" />
<path d="M195 416 Q180 414 170 424 Q160 436 164 450 Q160 466 172 476 Q182 484 195 482 L195 462 L186 448 L197 434 L189 421 Z" fill="#a52c2c" />
<text x="176" y="458" textAnchor="middle" fontFamily="Playfair Display,serif" fontWeight="700" fontSize="24" fill="#f7e3c8">S</text>
</g>
<g className={`${styles.segelKanan}`}>
<path d="M195 404 Q214 400 228 412 Q244 424 240 444 Q248 464 234 478 Q222 494 195 492 L196 462 L186 448 L198 434 L188 420 Z" fill="#8e2323" stroke="#6d1717" strokeWidth="2.4" />
<path d="M195 416 Q210 414 220 424 Q230 436 226 450 Q230 466 218 476 Q208 484 195 482 L195 462 L186 448 L197 434 L189 421 Z" fill="#a52c2c" />
<text x="216" y="458" textAnchor="middle" fontFamily="Playfair Display,serif" fontWeight="700" fontSize="24" fill="#f7e3c8">B</text>
</g>
<path className={`${styles.retakan}`} d="M195 404 L188 420 L198 434 L186 448 L196 462 L195 492" fill="none" stroke="#4a0f0f" strokeWidth="3.4" strokeLinecap="round" />
</g>


<g className={`${styles.lembarSurat}`}>
<rect x="18" y="60" width="354" height="724" rx="10" fill={`url(#${uid}-kertas)`} stroke="#a97c50" strokeWidth="3" />
<g opacity=".9">
<path d="M18 470 Q110 386 196 442 Q282 494 372 418 V784 H18 Z" fill="#d9b878" />
<path d="M18 566 Q120 480 222 534 Q306 578 372 526 V784 H18 Z" fill="#c49a58" />
<path d="M150 784 Q176 690 168 618 Q162 556 208 504 L246 504 Q210 560 220 640 Q228 712 256 784 Z" fill="#f0dfba" />
<rect x="252" y="412" width="66" height="50" fill="#f0dfba" stroke="#7a5a34" strokeWidth="2.2" />
<path d="M245 414 L285 382 L325 414 Z" fill="#8e4a2a" />
<circle cx="76" cy="448" r="30" fill="#a97c50" /><circle cx="330" cy="150" r="34" fill="#f3d98b" />
</g>
<use href={`#${uid}-bungaKering`} x="286" y="600" width="54" height="81" />
<g className={`${styles.lipatan}`} stroke="#a97c50" strokeWidth="3">
<path d="M18 302 H372 M18 544 H372" fill="none" />
<rect x="18" y="302" width="354" height="242" fill="#000" opacity=".07" />
</g>
</g>
</g>


<g className={`${styles.kupu}`}>
<g className={`${styles.sayap}`} style={{transformBox:"fill-box",transformOrigin:"center"}}>
<ellipse cx="-13" cy="-6" rx="15" ry="9" fill="#c98a4b" transform="rotate(-32 -13 -6)" />
<ellipse cx="13" cy="-6" rx="15" ry="9" fill="#b97a35" transform="rotate(32 13 -6)" />
<ellipse cx="-11" cy="8" rx="11" ry="7" fill="#a96f35" transform="rotate(28 -11 8)" />
<ellipse cx="11" cy="8" rx="11" ry="7" fill="#c98a4b" transform="rotate(-28 11 8)" />
<circle cx="-14" cy="-8" r="3" fill="#5d3a1a" /><circle cx="14" cy="-8" r="3" fill="#5d3a1a" />
</g>
<ellipse cx="0" cy="0" rx="3.4" ry="12" fill="#4a2c14" />
<path d="M-2 -11 Q-10 -20 -16 -21 M2 -11 Q10 -20 16 -21" fill="none" stroke="#4a2c14" strokeWidth="1.8" strokeLinecap="round" />
</g>


<g className={`${styles.lapisanFg}`} filter={`url(#${uid}-kaburSepia)`}>
<path d="M-20 844 L120 844 L40 660 L-20 700 Z" fill="#d9b878" />
<path d="M410 844 L272 844 L352 660 L410 700 Z" fill="#d9b878" />
<g fill="#8e2323"><path d="M52 812 l26-8 6 18-24 10 Z" /><path d="M312 806 l24 6-8 18-22-8 Z" /><circle cx="96" cy="828" r="7" /></g>
<g>
<rect x="18" y="700" width="54" height="66" rx="9" fill="#3a2410" />
<rect x="30" y="682" width="30" height="22" rx="5" fill="#241505" />
<ellipse cx="45" cy="716" rx="16" ry="7" fill="#120a02" />
<path d="M84 782 L168 668" stroke="#5d3a1a" strokeWidth="7" strokeLinecap="round" />
<path d="M168 668 l16-22 4 26-12 10 Z" fill="#b98a3a" />
</g>
<use href={`#${uid}-bungaKering`} x="306" y="676" width="72" height="108" />
<use href={`#${uid}-sulurTinta`} x="-8" y="96" width="96" height="72" opacity=".85" />
<use href={`#${uid}-sulurTinta`} x="302" y="96" width="96" height="72" opacity=".85" transform="scale(-1,1) translate(-700,0)" />
</g>
</svg>


<svg className={`${styles.bingkai}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect x="13" y="13" width="364" height="818" rx="24" fill="none" stroke="#fdf6e0" strokeWidth="7" strokeDasharray="0.1 13" strokeLinecap="round" />
<rect x="24" y="24" width="342" height="796" rx="18" fill="none" stroke="#a97c50" strokeWidth="1.8" />
<use href={`#${uid}-perangko`} x="316" y="16" width="52" height="62" />
<use href={`#${uid}-bungaKering`} x="14" y="742" width="44" height="66" />
<use href={`#${uid}-bungaKering`} x="332" y="742" width="44" height="66" />
</svg>


<div className={`${styles.panel}`}>
<svg className={`${styles.panelSvg}`} viewBox="0 0 300 430" aria-hidden="true">
<ellipse cx="150" cy="222" rx="140" ry="200" fill="#fdf6e0" />
<ellipse cx="150" cy="222" rx="140" ry="200" fill="none" stroke="#fdf6e0" strokeWidth="9" strokeDasharray="0.1 12" strokeLinecap="round" />
<ellipse cx="150" cy="222" rx="134" ry="194" fill="none" stroke="#a97c50" strokeWidth="2.6" />
<ellipse cx="150" cy="222" rx="122" ry="182" fill="none" stroke="#b98a3a" strokeWidth="1.4" strokeDasharray="3 6" />
<use href={`#${uid}-segelKecil`} x="122" y="0" width="56" height="56" />
<use href={`#${uid}-bungaKering`} x="76" y="26" width="34" height="51" />
<use href={`#${uid}-bungaKering`} x="190" y="26" width="34" height="51" />
<use href={`#${uid}-perangko`} x="126" y="368" width="48" height="57" />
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
<rect width="390" height="844" fill="#f0dfba" />
<circle cx="195" cy="330" r="230" fill={`url(#${uid}-pijarSepia)`} />
<g opacity=".18" fill="none" stroke="#7a5a34" strokeWidth="3">
<rect x="42" y="238" width="306" height="330" rx="8" />
<path d="M42 238 L195 398 L348 238 M42 568 L160 440 M348 568 L230 440" />
</g>
<use href={`#${uid}-perangko`} x="300" y="52" width="64" height="76" />
<g fill="none" stroke="#5d4020" opacity=".45">
<circle cx="342" cy="72" r="30" strokeWidth="2.6" /><circle cx="342" cy="72" r="21" strokeWidth="1.6" />
<path d="M268 92 q18-8 36 0 q18 8 36 0 M268 110 q18-8 36 0 q18 8 36 0" strokeWidth="2" />
</g>
<use href={`#${uid}-segelKecil`} x="173" y="56" width="44" height="44" />
<use href={`#${uid}-sulurTinta`} x="10" y="150" width="88" height="66" opacity=".85" />
<use href={`#${uid}-sulurTinta`} x="292" y="470" width="88" height="66" opacity=".85" transform="scale(-1,1) translate(-672,0)" />
<use href={`#${uid}-bungaKering`} x="16" y="500" width="52" height="78" />
<use href={`#${uid}-bungaKering`} x="322" y="180" width="44" height="66" opacity=".9" />
<g id={`${uid}-perforasiBawah`}><use href={`#${uid}-bungaKering`} x="18" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="58" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="98" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="138" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="178" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="218" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="258" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="298" y="752" width="36" height="54" opacity=".8" /><use href={`#${uid}-bungaKering`} x="338" y="752" width="36" height="54" opacity=".8" /></g>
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
