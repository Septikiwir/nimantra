"use client";

/**
 * Kapel — porting prototipe final yang disetujui user
 * (kapel-putih.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Cover = keadaan awal prototipe, playing = .stage.playing (padanan
 * .main prototipe), settled = frame akhir timeline lalu diam.
 */

import { useId, useSyncExternalStore, type RefObject } from "react";
import styles from "./kapel.module.css";

export type KapelPhase = "cover" | "playing" | "settled";

export interface KapelStageProps {
  phase: KapelPhase;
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

export function KapelStage(props: KapelStageProps) {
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
<linearGradient id={`${uid}-dindingKapel`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#f7f2e2" /><stop offset=".6" stopColor="#efe7d2" /><stop offset="1" stopColor="#e2d7ba" />
</linearGradient>
<linearGradient id={`${uid}-lantaiKapel`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#d9cdb0" /><stop offset="1" stopColor="#b3a37f" />
</linearGradient>
<linearGradient id={`${uid}-langitPagi`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#cfe0f2" /><stop offset=".7" stopColor="#f2ead2" /><stop offset="1" stopColor="#f7ecd2" />
</linearGradient>
<radialGradient id={`${uid}-pijarKapel`} cx=".5" cy=".5" r=".5">
<stop offset="0" stopColor="#fff3cf" stopOpacity=".95" /><stop offset="1" stopColor="#fff3cf" stopOpacity="0" />
</radialGradient>
<radialGradient id={`${uid}-kabutCahaya`} cx=".5" cy=".36" r=".78">
<stop offset="0" stopColor="#fffdf4" stopOpacity=".55" /><stop offset="1" stopColor="#fffdf4" stopOpacity="0" />
</radialGradient>
<filter id={`${uid}-kaburKapel`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.5" /></filter>

<symbol id={`${uid}-mawarKaca`} viewBox="0 0 100 100">
<circle cx="50" cy="50" r="48" fill="#e8e2d2" stroke="#9aa3b5" strokeWidth="3" />
<g stroke="#2c3242" strokeWidth="2.4">
<path d="M50 50 L50 6 A44 44 0 0 1 81 19 Z" fill="#1d3f8f" />
<path d="M50 50 L81 19 A44 44 0 0 1 94 50 Z" fill="#d99a26" />
<path d="M50 50 L94 50 A44 44 0 0 1 81 81 Z" fill="#a31f3d" />
<path d="M50 50 L81 81 A44 44 0 0 1 50 94 Z" fill="#17705a" />
<path d="M50 50 L50 94 A44 44 0 0 1 19 81 Z" fill="#1d3f8f" />
<path d="M50 50 L19 81 A44 44 0 0 1 6 50 Z" fill="#d99a26" />
<path d="M50 50 L6 50 A44 44 0 0 1 19 19 Z" fill="#a31f3d" />
<path d="M50 50 L19 19 A44 44 0 0 1 50 6 Z" fill="#17705a" />
</g>
<g fill="#fbf8ef" stroke="#2c3242" strokeWidth="2.2">
<circle cx="50" cy="22" r="9" /><circle cx="78" cy="50" r="9" /><circle cx="50" cy="78" r="9" /><circle cx="22" cy="50" r="9" />
</g>
<circle cx="50" cy="50" r="15" fill="#f3d98b" stroke="#2c3242" strokeWidth="2.6" />
<circle cx="50" cy="50" r="7" fill="#a31f3d" stroke="#2c3242" strokeWidth="2" />
</symbol>
<symbol id={`${uid}-lancet`} viewBox="0 0 60 170">
<path d="M6 166 V58 Q6 18 30 4 Q54 18 54 58 V166 Z" fill="#e8e2d2" stroke="#9aa3b5" strokeWidth="3" />
<g stroke="#2c3242" strokeWidth="2.2">
<path d="M12 160 V60 Q12 26 30 14 V160 Z" fill="#1d3f8f" />
<path d="M48 160 V60 Q48 26 30 14 V160 Z" fill="#a31f3d" />
<path d="M12 96 H48 M12 128 H48" fill="none" />
<path d="M12 96 H30 V128 H12 Z" fill="#d99a26" />
<path d="M30 96 H48 V128 H30 Z" fill="#17705a" />
<path d="M12 128 H30 V160 H12 Z" fill="#17705a" />
<path d="M30 128 H48 V160 H30 Z" fill="#d99a26" />
</g>
<circle cx="30" cy="52" r="11" fill="#f3d98b" stroke="#2c3242" strokeWidth="2.2" />
<circle cx="30" cy="52" r="5" fill="#fbf8ef" stroke="#2c3242" strokeWidth="1.8" />
</symbol>
<symbol id={`${uid}-lili`} viewBox="0 0 60 90">
<path d="M30 90 Q28 60 30 38" fill="none" stroke="#4a7a52" strokeWidth="2.8" strokeLinecap="round" />
<path d="M30 72 Q14 66 8 52 M30 80 Q46 74 52 60" fill="none" stroke="#4a7a52" strokeWidth="2.4" strokeLinecap="round" />
<g fill="#ffffff" stroke="#cdd5e4" strokeWidth="1.6">
<path d="M30 6 Q38 20 34 36 Q30 42 26 36 Q22 20 30 6 Z" />
<path d="M12 16 Q24 22 27 36 Q22 40 16 34 Q10 26 12 16 Z" />
<path d="M48 16 Q36 22 33 36 Q38 40 44 34 Q50 26 48 16 Z" />
</g>
<g stroke="#d99a26" strokeWidth="2" strokeLinecap="round">
<path d="M30 36 V24 M24 36 L18 27 M36 36 L42 27" />
</g>
<g fill="#d99a26"><circle cx="30" cy="22" r="2.6" /><circle cx="17" cy="25" r="2.4" /><circle cx="43" cy="25" r="2.4" /></g>
</symbol>
<symbol id={`${uid}-zaitun`} viewBox="0 0 90 60">
<path d="M4 54 Q34 44 62 22 Q76 12 86 6" fill="none" stroke="#5a7a4a" strokeWidth="2.8" strokeLinecap="round" />
<g fill="#7a9a62">
<ellipse cx="24" cy="38" rx="12" ry="4.6" transform="rotate(-38 24 38)" />
<ellipse cx="36" cy="46" rx="12" ry="4.6" transform="rotate(18 36 46)" />
<ellipse cx="46" cy="28" rx="12" ry="4.6" transform="rotate(-42 46 28)" />
<ellipse cx="58" cy="36" rx="11" ry="4.4" transform="rotate(14 58 36)" />
<ellipse cx="66" cy="18" rx="11" ry="4.4" transform="rotate(-46 66 18)" />
<ellipse cx="78" cy="24" rx="10" ry="4.2" transform="rotate(10 78 24)" />
</g>
<g fill="#4a6a3a"><circle cx="40" cy="38" r="5" /><circle cx="62" cy="28" r="5" /><circle cx="80" cy="16" r="4.6" /></g>
</symbol>
</defs>


<g className={`${styles.lapisanBg}`}>
<rect width="390" height="844" fill={`url(#${uid}-dindingKapel)`} />
<g fill="none" stroke="#c9bfa4" strokeWidth="2.4" opacity=".8">
<path d="M0 210 Q195 60 390 210" /><path d="M0 130 Q195 -10 390 130" />
<path d="M70 844 V300 Q70 190 140 140 M320 844 V300 Q320 190 250 140" />
</g>
<circle cx="195" cy="238" r="104" fill={`url(#${uid}-pijarKapel)`} />
<use href={`#${uid}-mawarKaca`} x="133" y="176" width="124" height="124" />

<g>
<rect x="118" y="452" width="154" height="12" rx="3" fill="#c9bfa4" />
<rect x="132" y="464" width="126" height="10" rx="3" fill="#b3a37f" />
<rect x="148" y="404" width="94" height="50" fill="#ffffff" stroke="#c9bfa4" strokeWidth="2.2" />
<path d="M148 404 h94 l-8 16 h-78 Z" fill="#fbf8ef" stroke="#c9bfa4" strokeWidth="1.8" />
<path d="M195 318 V404 M176 344 H214" stroke="#8a6f3d" strokeWidth="6" strokeLinecap="round" />
<g>
<rect x="158" y="376" width="7" height="28" fill="#fbf8ef" stroke="#c9bfa4" strokeWidth="1.4" />
<rect x="225" y="376" width="7" height="28" fill="#fbf8ef" stroke="#c9bfa4" strokeWidth="1.4" />
<ellipse cx="161.5" cy="368" rx="4.6" ry="8" fill="#f3b93b" />
<ellipse cx="228.5" cy="368" rx="4.6" ry="8" fill="#f3b93b" />
<circle cx="161.5" cy="368" r="17" fill={`url(#${uid}-pijarKapel)`} />
<circle cx="228.5" cy="368" r="17" fill={`url(#${uid}-pijarKapel)`} />
</g>
<use href={`#${uid}-lili`} x="118" y="392" width="36" height="54" />
<use href={`#${uid}-lili`} x="236" y="392" width="36" height="54" />
</g>
<path d="M0 474 H390 V844 H0 Z" fill={`url(#${uid}-lantaiKapel)`} />
<g stroke="#8a7a58" strokeWidth="1.6" opacity=".4">
<path d="M195 474 L-70 844 M195 474 L66 844 M195 474 L195 844 M195 474 L324 844 M195 474 L460 844" />
<path d="M0 536 H390 M0 620 H390 M0 726 H390" />
</g>
<rect width="390" height="560" fill={`url(#${uid}-kabutCahaya)`} />
</g>


<g className={`${styles.lapisanMid}`}>

<path d="M158 474 L232 474 L300 844 L90 844 Z" fill="#e8e0c8" />
<path d="M158 474 L232 474 L300 844 L90 844 Z" fill="none" stroke="#b3a37f" strokeWidth="2.2" />

<g fill="#7a5230" stroke="#5d3a1a" strokeWidth="2">
<path d="M28 512 L146 512 L152 544 L14 544 Z" /><path d="M14 544 L152 544 L154 566 L8 566 Z" fill="#8a6238" />
<path d="M244 512 L362 512 L376 544 L238 544 Z" /><path d="M238 544 L376 544 L382 566 L236 566 Z" fill="#8a6238" />
<path d="M6 592 L150 592 L158 638 L-8 638 Z" /><path d="M-8 638 L158 638 L162 668 L-14 668 Z" fill="#8a6238" />
<path d="M240 592 L384 592 L398 638 L232 638 Z" /><path d="M232 638 L398 638 L404 668 L228 668 Z" fill="#8a6238" />
<path d="M-20 700 L154 700 L166 762 L-34 762 Z" /><path d="M-34 762 L166 762 L172 800 L-40 800 Z" fill="#8a6238" />
<path d="M236 700 L410 700 L424 762 L224 762 Z" /><path d="M224 762 L424 762 L430 800 L218 800 Z" fill="#8a6238" />
</g>
<g stroke="#5d3a1a" strokeWidth="2.4" opacity=".55">
<path d="M22 528 L148 528 M242 528 L368 528 M4 614 L152 614 M238 614 L386 614 M-14 730 L158 730 M232 730 L404 730" />
</g>
<g fill="#5d3a1a">
<rect x="140" y="500" width="13" height="66" rx="4" /><rect x="237" y="500" width="13" height="66" rx="4" />
<rect x="146" y="580" width="15" height="88" rx="4" /><rect x="229" y="580" width="15" height="88" rx="4" />
<rect x="152" y="686" width="17" height="114" rx="4" /><rect x="221" y="686" width="17" height="114" rx="4" />
</g>
<use href={`#${uid}-lili`} x="128" y="540" width="34" height="51" />
<use href={`#${uid}-lili`} x="228" y="540" width="34" height="51" />
<use href={`#${uid}-lili`} x="134" y="648" width="40" height="60" />
<use href={`#${uid}-lili`} x="216" y="648" width="40" height="60" />

<use href={`#${uid}-lancet`} x="18" y="196" width="60" height="170" />
<use href={`#${uid}-lancet`} x="312" y="196" width="60" height="170" />
<use href={`#${uid}-lancet`} x="-34" y="300" width="72" height="204" opacity=".92" />
<use href={`#${uid}-lancet`} x="352" y="300" width="72" height="204" opacity=".92" />

<g className={`${styles.berkas}`}>
<polygon points="60,330 150,470 268,844 150,844" fill="#1d3f8f" opacity=".20" />
<polygon points="86,318 168,452 316,844 238,844" fill="#a31f3d" opacity=".17" />
<polygon points="40,352 128,486 210,844 104,844" fill="#d99a26" opacity=".22" />
<polygon points="110,306 188,436 356,844 292,844" fill="#17705a" opacity=".13" />
<g fill="#fffdf4">
<circle cx="150" cy="520" r="2.6" /><circle cx="186" cy="580" r="2.2" /><circle cx="214" cy="650" r="2.8" />
<circle cx="172" cy="700" r="2.2" /><circle cx="238" cy="740" r="2.6" /><circle cx="132" cy="620" r="2" />
<circle cx="204" cy="500" r="2" /><circle cx="256" cy="800" r="2.4" />
</g>
</g>

<g opacity=".5">
<polygon points="168,560 224,560 244,640 156,640" fill="#1d3f8f" opacity=".35" />
<polygon points="156,652 246,652 268,756 138,756" fill="#a31f3d" opacity=".3" />
<polygon points="140,768 270,768 292,844 122,844" fill="#d99a26" opacity=".38" />
</g>


<g className={`${styles.fasad}`}>
<rect x="0" y="0" width="390" height="844" fill={`url(#${uid}-langitPagi)`} />
<circle cx="322" cy="110" r="40" fill="#f3d98b" opacity=".9" />
<circle cx="322" cy="110" r="84" fill={`url(#${uid}-pijarKapel)`} />
<g fill="#ffffff" opacity=".8"><ellipse cx="74" cy="130" rx="54" ry="15" /><ellipse cx="104" cy="118" rx="36" ry="12" /></g>
<path d="M0 660 H390 V844 H0 Z" fill="#a8b58a" />
<path d="M150 660 L240 660 L292 844 L98 844 Z" fill="#d9cdb0" />
<g stroke="#b3a37f" strokeWidth="2" opacity=".7"><path d="M132 724 H258 M114 786 H276" /></g>
<ellipse cx="195" cy="668" rx="150" ry="20" fill="#000" opacity=".16" />

<rect x="82" y="330" width="226" height="332" fill="#fdfbf4" stroke="#c9bfa4" strokeWidth="3" />
<path d="M66 336 L195 212 L324 336 Z" fill="#8a93a8" stroke="#6b7a99" strokeWidth="3" />
<path d="M88 330 L195 232 L302 330" fill="none" stroke="#c9bfa4" strokeWidth="2.4" />

<rect x="164" y="118" width="62" height="128" fill="#fdfbf4" stroke="#c9bfa4" strokeWidth="3" />
<path d="M154 122 L195 62 L236 122 Z" fill="#8a93a8" stroke="#6b7a99" strokeWidth="3" />
<path d="M195 40 V62 M184 50 H206" stroke="#8a6f3d" strokeWidth="4.4" strokeLinecap="round" />
<path d="M176 226 V150 Q176 128 195 122 Q214 128 214 150 V226 Z" fill="#3a4666" />
<g className={`${styles.lonceng}`}>
<path d="M195 118 V136" stroke="#5d3a1a" strokeWidth="4" />
<path d="M195 134 Q210 140 211 160 L216 182 H174 L179 160 Q180 140 195 134 Z" fill="#b98a3a" stroke="#8a6414" strokeWidth="2.4" />
<rect x="172" y="182" width="46" height="9" rx="4" fill="#8a6414" />
<circle cx="195" cy="198" r="6" fill="#8a6414" />
</g>
<circle className={`${styles.mawarPijar}`} cx="195" cy="392" r="86" fill={`url(#${uid}-pijarKapel)`} />
<use href={`#${uid}-mawarKaca`} x="145" y="342" width="100" height="100" />
<use href={`#${uid}-lancet`} x="100" y="470" width="42" height="119" />
<use href={`#${uid}-lancet`} x="248" y="470" width="42" height="119" />

<path d="M150 662 V500 Q150 462 195 454 Q240 462 240 500 V662 Z" fill="#2c3242" />
<path d="M168 662 L186 540 H204 L222 662 Z" fill="#e8e0c8" opacity=".85" />
<polygon points="172,560 204,540 226,662 190,662" fill="#1d3f8f" opacity=".4" />
<polygon points="182,590 210,576 228,662 204,662" fill="#d99a26" opacity=".45" />
<path d="M150 662 V500 Q150 462 195 454 Q240 462 240 500 V662" fill="none" stroke="#c9bfa4" strokeWidth="5" />

<g className={`${styles.pintuKiri}`}>
<path d="M150 662 V500 Q150 466 195 456 V662 Z" fill="#f4f0e2" stroke="#b3a37f" strokeWidth="3" />
<path d="M162 640 V512 Q162 486 186 478 V640 Z" fill="none" stroke="#c9bfa4" strokeWidth="2.4" />
<circle cx="186" cy="566" r="5" fill="#8a6f3d" />
</g>
<g className={`${styles.pintuKanan}`}>
<path d="M240 662 V500 Q240 466 195 456 V662 Z" fill="#f4f0e2" stroke="#b3a37f" strokeWidth="3" />
<path d="M228 640 V512 Q228 486 204 478 V640 Z" fill="none" stroke="#c9bfa4" strokeWidth="2.4" />
<circle cx="204" cy="566" r="5" fill="#8a6f3d" />
</g>
<rect x="132" y="656" width="126" height="14" rx="4" fill="#c9bfa4" />
<use href={`#${uid}-lili`} x="52" y="580" width="48" height="72" />
<use href={`#${uid}-lili`} x="290" y="580" width="48" height="72" />
<use href={`#${uid}-zaitun`} x="18" y="470" width="72" height="48" />
<use href={`#${uid}-zaitun`} x="300" y="470" width="72" height="48" transform="scale(-1,1) translate(-672,0)" />
</g>
</g>


<g className={`${styles.merpati}`} fill="#ffffff" stroke="#cdd5e4" strokeWidth="1.6">
<g className={`${styles.sayapMerpati}`} style={{transformBox:"fill-box",transformOrigin:"center"}}>
<path d="M0 6 Q-26 -22 -52 -18 Q-34 2 -12 12 Z" />
<path d="M6 4 Q22 -26 48 -26 Q38 -2 16 10 Z" />
</g>
<path d="M-24 14 Q0 2 30 8 Q44 11 52 6 L62 10 L50 16 Q34 26 4 24 Q-16 22 -24 14 Z" />
<circle cx="46" cy="8" r="7" />
<path d="M-22 16 L-44 26 L-26 28 L-38 36 L-14 26 Z" />
<circle cx="48" cy="7" r="1.8" fill="#2c3242" stroke="none" />
</g>


<g className={`${styles.lapisanFg}`} filter={`url(#${uid}-kaburKapel)`}>
<path d="M-30 844 L120 844 L96 720 L-30 720 Z" fill="#6b4526" />
<path d="M420 844 L270 844 L294 720 L420 720 Z" fill="#6b4526" />
<rect x="92" y="700" width="26" height="144" rx="6" fill="#54331a" />
<rect x="272" y="700" width="26" height="144" rx="6" fill="#54331a" />
<use href={`#${uid}-lili`} x="66" y="612" width="62" height="93" />
<use href={`#${uid}-lili`} x="262" y="612" width="62" height="93" />
<use href={`#${uid}-zaitun`} x="-10" y="84" width="108" height="72" opacity=".95" />
<use href={`#${uid}-zaitun`} x="292" y="84" width="108" height="72" opacity=".95" transform="scale(-1,1) translate(-692,0)" />
</g>
</svg>


<svg className={`${styles.bingkai}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect x="14" y="14" width="362" height="816" rx="26" fill="none" stroke="#9aa3b5" strokeWidth="2.4" />
<rect x="24" y="24" width="342" height="796" rx="20" fill="none" stroke="#1d3f8f" strokeWidth="1.4" opacity=".65" />
<use href={`#${uid}-mawarKaca`} x="4" y="4" width="46" height="46" />
<use href={`#${uid}-mawarKaca`} x="340" y="4" width="46" height="46" />
<use href={`#${uid}-mawarKaca`} x="4" y="794" width="46" height="46" />
<use href={`#${uid}-mawarKaca`} x="340" y="794" width="46" height="46" />
<use href={`#${uid}-lili`} x="16" y="716" width="40" height="60" />
<use href={`#${uid}-lili`} x="334" y="716" width="40" height="60" />
</svg>


<div className={`${styles.panel}`}>
<svg className={`${styles.panelSvg}`} viewBox="0 0 300 430" aria-hidden="true">
<ellipse cx="150" cy="222" rx="140" ry="200" fill="#fffdf4" />
<ellipse cx="150" cy="222" rx="140" ry="200" fill="none" stroke="#9aa3b5" strokeWidth="3" />
<ellipse cx="150" cy="222" rx="128" ry="188" fill="none" stroke="#2c3242" strokeWidth="2" />
<g stroke="#2c3242" strokeWidth="1.8">
<path d="M150 34 A128 188 0 0 1 212 66 L196 92 A104 164 0 0 0 150 58 Z" fill="#1d3f8f" opacity=".85" />
<path d="M212 66 A128 188 0 0 1 258 140 L234 150 A104 164 0 0 0 196 92 Z" fill="#d99a26" opacity=".85" />
<path d="M258 140 A128 188 0 0 1 274 222 L250 222 A104 164 0 0 0 234 150 Z" fill="#a31f3d" opacity=".85" />
<path d="M42 140 A128 188 0 0 1 88 66 L104 92 A104 164 0 0 0 66 150 Z" fill="#17705a" opacity=".85" />
<path d="M26 222 A128 188 0 0 1 42 140 L66 150 A104 164 0 0 0 50 222 Z" fill="#1d3f8f" opacity=".85" />
<path d="M88 66 A128 188 0 0 1 150 34 L150 58 A104 164 0 0 0 104 92 Z" fill="#a31f3d" opacity=".85" />
</g>
<ellipse cx="150" cy="222" rx="116" ry="176" fill="none" stroke="#d99a26" strokeWidth="1.2" strokeDasharray="3 6" />
<use href={`#${uid}-zaitun`} x="105" y="2" width="90" height="60" />
<use href={`#${uid}-mawarKaca`} x="128" y="384" width="44" height="44" />
<use href={`#${uid}-lili`} x="8" y="196" width="34" height="51" />
<use href={`#${uid}-lili`} x="258" y="196" width="34" height="51" />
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
<rect width="390" height="844" fill="#fbf8ef" />
<circle cx="195" cy="320" r="230" fill={`url(#${uid}-pijarKapel)`} />
<g opacity=".16">
<rect x="92" y="330" width="206" height="300" fill="none" stroke="#2c3f68" strokeWidth="3" />
<path d="M76 336 L195 222 L314 336" fill="none" stroke="#2c3f68" strokeWidth="3" />
<rect x="168" y="150" width="54" height="104" fill="none" stroke="#2c3f68" strokeWidth="3" />
<path d="M160 154 L195 104 L230 154" fill="none" stroke="#2c3f68" strokeWidth="3" />
<path d="M156 630 V510 Q156 476 195 468 Q234 476 234 510 V630" fill="none" stroke="#2c3f68" strokeWidth="3" />
</g>
<use href={`#${uid}-mawarKaca`} x="150" y="402" width="90" height="90" opacity=".3" />
<use href={`#${uid}-zaitun`} x="8" y="140" width="96" height="64" />
<use href={`#${uid}-zaitun`} x="286" y="140" width="96" height="64" transform="scale(-1,1) translate(-668,0)" />
<use href={`#${uid}-lili`} x="18" y="500" width="52" height="78" />
<use href={`#${uid}-lili`} x="320" y="500" width="52" height="78" />
<use href={`#${uid}-lancet`} x="26" y="300" width="40" height="113" opacity=".55" />
<use href={`#${uid}-lancet`} x="324" y="300" width="40" height="113" opacity=".55" />
<g id={`${uid}-liliBawah`}><use href={`#${uid}-lili`} x="20" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="60" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="100" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="140" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="180" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="220" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="260" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="300" y="752" width="36" height="54" opacity=".85" /><use href={`#${uid}-lili`} x="340" y="752" width="36" height="54" opacity=".85" /></g>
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
