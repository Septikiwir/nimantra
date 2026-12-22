"use client";

/**
 * Angin — porting prototipe final yang disetujui user
 * (angin-samudra.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Cover = keadaan awal prototipe, playing = .stage.playing (padanan
 * .main prototipe), settled = frame akhir timeline lalu diam.
 */

import { useId, useSyncExternalStore, type RefObject } from "react";
import styles from "./angin.module.css";

export type AnginPhase = "cover" | "playing" | "settled";

export interface AnginStageProps {
  phase: AnginPhase;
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

export function AnginStage(props: AnginStageProps) {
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
<linearGradient id={`${uid}-langit`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#dceef2" /><stop offset=".6" stopColor="#f2ecd8" /><stop offset="1" stopColor="#f7e8c8" />
</linearGradient>
<linearGradient id={`${uid}-laut`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#7fb8c9" /><stop offset=".18" stopColor="#3e8fb0" />
<stop offset=".55" stopColor="#1d5f83" /><stop offset="1" stopColor="#0d3a57" />
</linearGradient>
<linearGradient id={`${uid}-layarG`} x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stopColor="#e9dcbc" /><stop offset=".55" stopColor="#f8f1de" /><stop offset="1" stopColor="#e2d0a8" />
</linearGradient>
<linearGradient id={`${uid}-dindingOmbak`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#9fd4e2" stopOpacity=".88" /><stop offset=".45" stopColor="#2e7ba3" stopOpacity=".94" />
<stop offset="1" stopColor="#0d3a57" stopOpacity=".97" />
</linearGradient>
<radialGradient id={`${uid}-matahari`} cx=".5" cy=".5" r=".5">
<stop offset="0" stopColor="#fff3cf" stopOpacity=".95" /><stop offset="1" stopColor="#fff3cf" stopOpacity="0" />
</radialGradient>
<radialGradient id={`${uid}-kabutLaut`} cx=".5" cy=".5" r=".5">
<stop offset="0" stopColor="#ffffff" stopOpacity=".5" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
</radialGradient>
<filter id={`${uid}-kabur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>

<symbol id={`${uid}-mawarKompas`} viewBox="0 0 100 100" preserveAspectRatio="none">
<g>
<path d="M50 2 L56 50 L50 44 L44 50 Z" fill="#c19a4b" />
<path d="M50 98 L44 50 L50 56 L56 50 Z" fill="#14486b" />
<path d="M98 50 L50 44 L56 50 L50 56 Z" fill="#c19a4b" />
<path d="M2 50 L50 56 L44 50 L50 44 Z" fill="#14486b" />
<path d="M76 24 L53 47 L50 50 L47 53 Z" fill="#3e8fb0" />
<path d="M24 76 L47 53 L50 50 L53 47 Z" fill="#3e8fb0" />
<path d="M24 24 L47 47 L50 50 L53 53 Z" fill="#8fb9c9" />
<path d="M76 76 L53 53 L50 50 L47 47 Z" fill="#8fb9c9" />
<circle cx="50" cy="50" r="30" fill="none" stroke="#c19a4b" strokeWidth="1.6" />
<circle cx="50" cy="50" r="6" fill="#f4ebd8" stroke="#c19a4b" strokeWidth="1.6" />
</g>
</symbol>
<symbol id={`${uid}-liliUtara`} viewBox="0 0 40 48">
<g fill="#c19a4b">
<path d="M20 2 Q26 14 22 26 L18 26 Q14 14 20 2Z" />
<path d="M6 12 Q16 16 17 27 L13 29 Q6 22 6 12Z" />
<path d="M34 12 Q24 16 23 27 L27 29 Q34 22 34 12Z" />
<rect x="12" y="29" width="16" height="4.5" rx="2" />
<path d="M15 36 Q20 44 25 36 L23 46 L17 46 Z" />
</g>
</symbol>
<symbol id={`${uid}-simpulTali`} viewBox="0 0 64 44">
<g fill="none" stroke="#c19a4b" strokeWidth="4" strokeLinecap="round">
<path d="M4 22 H22" /><path d="M42 22 H60" />
<path d="M22 22 Q26 6 34 12 Q42 18 34 26 Q26 34 24 24 Q23 15 32 14" />
</g>
<g fill="none" stroke="#8a6a2a" strokeWidth="1.4" strokeDasharray="3 4">
<path d="M4 22 H22" /><path d="M42 22 H60" />
</g>
</symbol>
<symbol id={`${uid}-camarS`} viewBox="0 0 84 34">
<g>
<path d="M6 22 Q26 4 40 18 Q54 2 78 14 Q56 12 46 24 Q40 30 33 24 Q20 14 6 22Z" fill="#fdfaf2" />
<path d="M33 24 Q42 30 50 25 L58 30 L47 32 Q38 32 33 24Z" fill="#d9e4e8" />
<circle cx="45" cy="23" r="1.8" fill="#0b2f47" />
<path d="M47 24 L56 26 L47 28Z" fill="#c19a4b" />
</g>
</symbol>
</defs>


<g className={`${styles.lapisanBg}`}>
<rect width="390" height="452" fill={`url(#${uid}-langit)`} />
<circle cx="292" cy="150" r="120" fill={`url(#${uid}-matahari)`} />
<circle cx="292" cy="150" r="30" fill="#fdf3d2" opacity=".9" />
<g fill="#ffffff" opacity=".75" filter={`url(#${uid}-kabur)`}>
<ellipse cx="78" cy="128" rx="62" ry="15" /><ellipse cx="112" cy="112" rx="40" ry="12" />
<ellipse cx="322" cy="238" rx="56" ry="13" /><ellipse cx="52" cy="268" rx="48" ry="11" />
</g>
<path d="M-10 452 Q60 408 138 434 Q190 450 240 452 Z" fill="#7fa8b8" opacity=".65" />
<path d="M250 452 Q316 414 400 440 L400 452 Z" fill="#6d9db0" opacity=".55" />
<ellipse cx="195" cy="448" rx="230" ry="26" fill={`url(#${uid}-kabutLaut)`} />
<rect y="448" width="390" height="396" fill={`url(#${uid}-laut)`} />
<use href={`#${uid}-mawarKompas`} x="25" y="560" width="340" height="150" opacity=".16" />
<g className={`${styles.kilauAir}`} stroke="#eaf6f8" strokeWidth="2.4" strokeLinecap="round" fill="none">
<path d="M36 492 q16-6 32 0 M96 516 q18-6 36 0 M262 500 q16-6 32 0 M316 536 q18-6 36 0" />
<path d="M52 640 q20-7 40 0 M150 686 q22-7 44 0 M272 656 q20-7 40 0 M84 748 q22-7 44 0 M238 772 q22-7 44 0" />
<path d="M268 478 q26-5 52 0 M282 462 q18-4 36 0" stroke="#fdf3d2" />
</g>
</g>


<g className={`${styles.lapisanMid}`}>
<g className={`${styles.riakAngin}`} stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none">
<path d="M18 548 q26-10 52 0 M30 584 q30-11 60 0 M8 622 q26-10 52 0" />
<path d="M250 560 q26-10 52 0 M268 606 q30-11 60 0" opacity=".8" />
</g>
<g className={`${styles.perahu}`}>

<g stroke="#3d2c1e" strokeWidth="1.7" opacity=".85">
<path d="M170 214 L84 486 M170 214 L330 498 M255 252 L330 498 M255 252 L170 470" />
<path d="M170 214 L255 252 M96 470 L170 214" />
</g>

<g className={`${styles.layarKendur}`} fill="#e6d7b4" stroke="#b39b62" strokeWidth="1.8">
<path d="M170 222 Q186 340 178 470 L160 470 Q156 340 170 222Z" />
<path d="M255 260 Q269 360 262 470 L246 470 Q244 360 255 260Z" />
<path d="M170 240 Q146 350 150 470 L162 470 Q160 350 170 240Z" fill="#dcc79c" />
</g>

<g className={`${styles.layarPenuh}`} stroke="#b39b62" strokeWidth="2">
<path d="M170 240 Q104 348 98 472 L170 472 Z" fill="#ead9b2" />
<path d="M170 216 Q238 326 230 472 L170 472 Z" fill={`url(#${uid}-layarG)`} />
<path d="M255 256 Q314 356 308 472 L255 472 Z" fill={`url(#${uid}-layarG)`} />
<path d="M170 216 L208 292 L170 292 Z" fill="#f8f1de" />
<path d="M255 256 L288 322 L255 322 Z" fill="#f8f1de" />
<path d="M255 256 Q318 392 334 500 L306 472 Q300 356 255 256Z" fill="#efe2c2" />
<g fill="none" stroke="#cbb37e" strokeWidth="1.5">
<path d="M172 280 Q222 340 218 462 M172 350 Q208 396 204 464" />
<path d="M257 316 Q298 380 294 462 M168 300 Q126 376 122 464" />
</g>
</g>

<g stroke="#4a3120" strokeWidth="6" strokeLinecap="round">
<path d="M170 486 V210" /><path d="M255 486 V248" />
</g>
<g stroke="#4a3120" strokeWidth="4" strokeLinecap="round">
<path d="M132 252 H208 M222 288 H288 M306 486 L344 452" />
</g>
<circle cx="170" cy="206" r="5" fill="#c19a4b" /><circle cx="255" cy="244" r="5" fill="#c19a4b" />
<path d="M170 206 q26-8 40 2 q-20 8-40 4Z" fill="#c19a4b" />

<path d="M66 478 Q60 442 84 430 L96 472 L300 472 Q330 466 344 448 Q340 512 292 540 Q195 566 112 542 Q74 524 66 478Z" fill="#5a3a28" />
<path d="M84 486 Q195 508 322 482 L316 500 Q195 528 92 504Z" fill="#6f4a32" />
<path d="M96 472 L300 472 L306 484 L92 484Z" fill="#c19a4b" opacity=".85" />
<g fill="#f4ebd8" opacity=".9">
<circle cx="140" cy="512" r="5" /><circle cx="180" cy="518" r="5" />
<circle cx="220" cy="518" r="5" /><circle cx="258" cy="512" r="5" />
</g>

<circle cx="302" cy="506" r="15" fill="#f4ebd8" stroke="#c19a4b" strokeWidth="2.4" />
<g className={`${styles.jarum}`}>
<path d="M302 494 L306 506 L302 510 L298 506Z" fill="#14486b" />
<path d="M302 518 L298 506 L302 502 L306 506Z" fill="#c19a4b" />
</g>
<circle cx="302" cy="506" r="2.6" fill="#0b2f47" />
<ellipse cx="198" cy="556" rx="128" ry="13" fill="#ffffff" opacity=".28" />
<path d="M84 556 q30-10 60 0 M238 560 q30-10 60 0" stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".75" />
</g>
</g>


<use className={`${styles.camar}`} href={`#${uid}-camarS`} x="0" y="0" width="84" height="34" />


<g className={`${styles.gulunganOmbak}`}>
<path fillRule="evenodd" fill={`url(#${uid}-dindingOmbak)`} d="M-30 -30 H420 V874 H-30 Z
M195 160 Q336 160 344 420 Q348 628 195 684 Q42 628 46 420 Q54 160 195 160Z" />
<g fill="none" stroke="#bfe6f0" strokeWidth="3" opacity=".55">
<path d="M28 120 Q90 300 70 560 M362 120 Q300 300 320 560" />
<path d="M-6 700 Q120 640 195 700 Q270 640 396 700" />
</g>
<path d="M60 420 Q66 200 195 176 Q324 200 330 420" fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 17" opacity=".95" />
<path d="M52 470 Q60 660 195 688 Q330 660 338 470" fill="none" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" strokeDasharray="2 15" opacity=".8" />
<path d="M286 150 q62-34 84 16 q18 42-26 58 q-40 14-54-20 q-12-30 20-42 q26-10 34 12" fill="none" stroke="#eaf7fa" strokeWidth="13" strokeLinecap="round" opacity=".92" />
<path d="M286 150 q62-34 84 16 q18 42-26 58" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 14" opacity=".95" />
<path d="M96 168 q-58 60-52 190" fill="none" stroke="#dff3f8" strokeWidth="10" strokeLinecap="round" opacity=".5" />
<g fill="#ffffff" opacity=".9">
<circle cx="84" cy="238" r="5" /><circle cx="62" cy="330" r="4" /><circle cx="330" cy="330" r="5" />
<circle cx="96" cy="600" r="4" /><circle cx="302" cy="596" r="4" /><circle cx="195" cy="150" r="5" />
</g>
</g>
<g className={`${styles.taliDepan}`} opacity=".95">
<path d="M-14 844 Q70 760 128 792" fill="none" stroke="#c19a4b" strokeWidth="7" strokeLinecap="round" />
<path d="M404 844 Q322 764 264 796" fill="none" stroke="#c19a4b" strokeWidth="7" strokeLinecap="round" />
<use href={`#${uid}-simpulTali`} x="104" y="772" width="64" height="44" />
<use href={`#${uid}-simpulTali`} x="222" y="776" width="64" height="44" />
</g>
</svg>


<svg className={`${styles.bingkai}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect x="16" y="16" width="358" height="812" rx="30" fill="none" stroke="#c19a4b" strokeWidth="2.6" strokeDasharray="7 6" />
<rect x="27" y="27" width="336" height="790" rx="24" fill="none" stroke="#f4ebd8" strokeWidth="1.4" opacity=".75" />
<use href={`#${uid}-simpulTali`} x="8" y="2" width="64" height="44" />
<use href={`#${uid}-simpulTali`} x="318" y="2" width="64" height="44" />
<use href={`#${uid}-simpulTali`} x="8" y="798" width="64" height="44" />
<use href={`#${uid}-simpulTali`} x="318" y="798" width="64" height="44" />
</svg>


<div className={`${styles.panel}`}>
<svg className={`${styles.panelSvg}`} viewBox="0 0 300 430" aria-hidden="true">
<ellipse cx="150" cy="222" rx="140" ry="200" fill="#fdf8ea" />
<ellipse cx="150" cy="222" rx="140" ry="200" fill="none" stroke="#14486b" strokeWidth="3" />
<ellipse cx="150" cy="222" rx="127" ry="187" fill="none" stroke="#c19a4b" strokeWidth="1.8" />
<ellipse cx="150" cy="222" rx="117" ry="177" fill="none" stroke="#3e8fb0" strokeWidth="1.2" strokeDasharray="3 6" />
<use href={`#${uid}-mawarKompas`} x="112" y="18" width="76" height="76" opacity=".9" />
<use href={`#${uid}-liliUtara`} x="134" y="-14" width="32" height="38" />
<use href={`#${uid}-simpulTali`} x="118" y="392" width="64" height="44" />
<use href={`#${uid}-mawarKompas`} x="2" y="300" width="36" height="36" />
<use href={`#${uid}-mawarKompas`} x="262" y="300" width="36" height="36" />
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
<rect width="390" height="844" fill="#0b2f47" />
<circle cx="195" cy="320" r="225" fill={`url(#${uid}-matahari)`} opacity=".34" />
<use href={`#${uid}-mawarKompas`} x="55" y="150" width="280" height="280" opacity=".15" />
<g opacity=".2" fill="#bcd6e2">
<path d="M150 520 V330 L150 520 L96 520 Q104 420 150 330Z" />
<path d="M162 320 Q224 410 218 520 L162 520Z" />
<path d="M238 356 Q288 436 284 520 L238 520Z" />
<path d="M70 528 H322 Q300 560 238 566 H140 Q88 558 70 528Z" />
</g>
<g opacity=".55">
<use href={`#${uid}-simpulTali`} x="18" y="92" width="64" height="44" />
<use href={`#${uid}-simpulTali`} x="308" y="92" width="64" height="44" />
</g>
<use href={`#${uid}-camarS`} x="34" y="168" width="62" height="25" opacity=".85" />
<use href={`#${uid}-camarS`} x="298" y="150" width="54" height="22" opacity=".7" />

<path d="M0 716 Q64 682 130 712 Q196 742 262 712 Q328 682 390 714 V844 H0Z" fill="#14486b" />
<path d="M0 716 Q64 682 130 712 Q196 742 262 712 Q328 682 390 714" fill="none" stroke="#ffffff" strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round" opacity=".85" />
<path d="M0 762 Q72 730 146 758 Q220 786 294 758 Q344 740 390 760 V844 H0Z" fill="#1d5f83" />
<path d="M0 806 Q80 776 160 802 Q240 828 320 802 Q360 790 390 800 V844 H0Z" fill="#3e8fb0" opacity=".8" />

<g transform="rotate(-14 348 716)">
<rect x="316" y="702" width="70" height="28" rx="14" fill="#f4ebd8" />
<ellipse cx="318" cy="716" rx="8" ry="14" fill="#e2d0a8" />
<path d="M340 702 v28 M356 702 v28" stroke="#c19a4b" strokeWidth="4" />
</g>
<use href={`#${uid}-simpulTali`} x="300" y="722" width="58" height="40" />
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
