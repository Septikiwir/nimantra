"use client";

/**
 * Ilustrasi — porting prototipe final yang disetujui user
 * (ilustrasi-berdua.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Cover = keadaan awal prototipe, playing = .stage.playing (padanan
 * .main prototipe), settled = frame akhir timeline lalu diam.
 */

import { useId, useSyncExternalStore, type RefObject } from "react";
import styles from "./ilustrasi.module.css";

export type IlustrasiPhase = "cover" | "playing" | "settled";

export interface IlustrasiStageProps {
  phase: IlustrasiPhase;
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

export function IlustrasiStage(props: IlustrasiStageProps) {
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
<linearGradient id={`${uid}-langitTaman`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#cfe7ef" /><stop offset=".65" stopColor="#fbf3e2" /><stop offset="1" stopColor="#f7ead0" />
</linearGradient>
<pattern id={`${uid}-titikHalftone`} width="15" height="15" patternUnits="userSpaceOnUse">
<circle cx="4" cy="4" r="2.3" fill="#8fc1d4" />
</pattern>
<pattern id={`${uid}-titikSamar`} width="17" height="17" patternUnits="userSpaceOnUse">
<circle cx="4" cy="4" r="1.8" fill="#d9c9a3" />
</pattern>

<symbol id={`${uid}-stikerCincin`} viewBox="0 0 60 64">
<g stroke="#ffffff" strokeWidth="7" paintOrder="stroke" strokeLinejoin="round">
<circle cx="30" cy="40" r="17" fill="none" stroke="#e9b44c" strokeWidth="7" />
<path d="M30 4 L42 18 L30 30 L18 18 Z" fill="#bfe0ec" stroke="#2b2622" strokeWidth="2.6" />
<path d="M18 18 H42 M30 4 L24 18 L30 30 L36 18" fill="none" stroke="#2b2622" strokeWidth="1.8" />
</g>
</symbol>
<symbol id={`${uid}-stikerHati`} viewBox="0 0 56 52">
<path d="M28 46 Q4 28 6 14 Q8 3 19 4 Q26 5 28 12 Q30 5 37 4 Q48 3 50 14 Q52 28 28 46Z" fill="#d96c57" stroke="#ffffff" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round" />
<path d="M16 13 q-4 4-2 9" fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" opacity=".8" />
</symbol>
<symbol id={`${uid}-stikerBintang`} viewBox="0 0 56 56">
<path d="M28 4 L35 20 L52 21 L39 32 L43 49 L28 40 L13 49 L17 32 L4 21 L21 20Z" fill="#e9b44c" stroke="#ffffff" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round" />
</symbol>
<symbol id={`${uid}-stikerBuket`} viewBox="0 0 60 68">
<g stroke="#ffffff" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round">
<path d="M18 34 L30 64 L42 34 Q30 42 18 34Z" fill="#f2d8a7" stroke="#2b2622" strokeWidth="2.4" />
<circle cx="18" cy="24" r="10" fill="#d96c57" /><circle cx="42" cy="24" r="10" fill="#e9b44c" />
<circle cx="30" cy="15" r="11" fill="#e88a76" />
<path d="M12 34 q-8-6-4-14 q10 0 12 8Z" fill="#7fa36b" />
<path d="M48 34 q8-6 4-14 q-10 0-12 8Z" fill="#7fa36b" />
</g>
<circle cx="30" cy="15" r="3.4" fill="#fbf3e2" /><circle cx="18" cy="24" r="3" fill="#fbf3e2" />
<circle cx="42" cy="24" r="3" fill="#fbf3e2" />
</symbol>
<symbol id={`${uid}-stikerKucing`} viewBox="0 0 76 62">
<g stroke="#ffffff" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round">
<path d="M58 44 q16-2 14-18" fill="none" stroke="#e9a13c" strokeWidth="8" strokeLinecap="round" />
<ellipse cx="36" cy="42" rx="24" ry="16" fill="#e9a13c" />
<circle cx="20" cy="26" r="15" fill="#f0ac4a" />
<path d="M9 16 L7 4 L18 10Z" fill="#f0ac4a" /><path d="M27 13 L32 3 L36 14Z" fill="#f0ac4a" />
</g>
<path d="M28 32 q8 4 16 1 M30 44 q8 3 15 0" fill="none" stroke="#c47a24" strokeWidth="3" strokeLinecap="round" />
<circle cx="15" cy="25" r="2.2" fill="#2b2622" /><circle cx="26" cy="25" r="2.2" fill="#2b2622" />
<path d="M19 30 q2 2 4 0" fill="none" stroke="#2b2622" strokeWidth="2" strokeLinecap="round" />
<path d="M22 56 h14 M44 56 h12" stroke="#c47a24" strokeWidth="4" strokeLinecap="round" />
</symbol>


<symbol id={`${uid}-pasangan`} viewBox="0 0 170 230">
<g stroke="#2b2622" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">

<path d="M52 92 L30 196 Q52 206 76 196 L62 92Z" fill="#d96c57" />
<path d="M42 196 v20 M64 196 v20" fill="none" stroke="#f2c49b" strokeWidth="7" /><path d="M34 220 h16 M56 220 h16" fill="none" strokeWidth="5" />
<path d="M58 104 Q78 122 88 118" fill="none" />
<circle cx="56" cy="62" r="24" fill="#f2c49b" />
<path d="M32 60 Q34 34 56 34 Q80 34 80 62 Q72 46 56 46 Q40 46 32 60Z" fill="#3a2c22" />
<circle cx="80" cy="40" r="9" fill="#3a2c22" />

<path d="M104 92 h36 l4 58 h-44Z" fill="#8fc1d4" />
<rect x="103" y="150" width="15" height="66" fill="#4a4238" /><rect x="127" y="150" width="15" height="66" fill="#4a4238" /><path d="M100 220 h20 M124 220 h20" fill="none" strokeWidth="5" />
<path d="M106 104 Q94 122 88 118" fill="none" />
<circle cx="122" cy="62" r="24" fill="#e0aa7e" />
<path d="M98 58 Q100 36 122 36 Q146 36 146 60 Q134 46 120 47 Q106 48 98 58Z" fill="#2b2622" />
</g>
<circle cx="48" cy="64" r="2.4" fill="#2b2622" /><circle cx="64" cy="64" r="2.4" fill="#2b2622" />
<path d="M50 74 q6 5 12 0" fill="none" stroke="#2b2622" strokeWidth="2.4" strokeLinecap="round" />
<circle cx="114" cy="64" r="2.4" fill="#2b2622" /><circle cx="130" cy="64" r="2.4" fill="#2b2622" />
<path d="M116 74 q6 5 12 0" fill="none" stroke="#2b2622" strokeWidth="2.4" strokeLinecap="round" />
<circle cx="88" cy="118" r="6" fill="#f2c49b" stroke="#2b2622" strokeWidth="2.6" />
</symbol>
</defs>


<g className={`${styles.tamanBesar}`}>
<rect width="390" height="844" fill={`url(#${uid}-langitTaman)`} />
<rect width="390" height="430" fill={`url(#${uid}-titikHalftone)`} opacity=".5" />
<circle cx="322" cy="104" r="34" fill="#e9b44c" stroke="#ffffff" strokeWidth="7" />
<g fill="#ffffff" stroke="#2b2622" strokeWidth="2.6">
<ellipse cx="82" cy="112" rx="46" ry="17" /><ellipse cx="112" cy="98" rx="30" ry="14" />
<ellipse cx="252" cy="168" rx="38" ry="14" />
</g>

<g stroke="#2b2622" strokeWidth="3" strokeLinejoin="round">
<path d="M52 470 q6-90-4-150 M52 470 q-4-70 14-120" fill="none" stroke="#6b4a2f" strokeWidth="13" />
<circle cx="52" cy="272" r="66" fill="#7fa36b" />
<circle cx="104" cy="306" r="44" fill="#93b47e" />
<circle cx="6" cy="312" r="42" fill="#6d9459" />
<path d="M344 470 q-6-84 4-142 M344 470 q4-64-12-112" fill="none" stroke="#6b4a2f" strokeWidth="13" />
<circle cx="344" cy="282" r="60" fill="#7fa36b" />
<circle cx="300" cy="314" r="40" fill="#93b47e" />
<circle cx="388" cy="320" r="40" fill="#6d9459" />
</g>
<g fill="#d96c57"><circle cx="40" cy="250" r="6" /><circle cx="84" cy="292" r="6" />
<circle cx="330" cy="258" r="6" /><circle cx="366" cy="300" r="6" /></g>
<rect y="452" width="390" height="392" fill="#a8c48d" />
<path d="M0 452 Q195 428 390 452 V500 Q195 478 0 500Z" fill="#93b47e" />

<g stroke="#2b2622" strokeWidth="3" strokeLinejoin="round">
<path d="M28 540 h92 M28 562 h92" stroke="#8a5a34" strokeWidth="10" />
<path d="M36 540 v44 M112 540 v44 M36 562 v22 M112 562 v22" fill="none" />
</g>

<path d="M150 844 L182 520 H214 L252 844Z" fill="#f2d8a7" stroke="#2b2622" strokeWidth="3" strokeLinejoin="round" />
<g fill="#e3c48d"><ellipse cx="198" cy="580" rx="17" ry="7" /><ellipse cx="200" cy="656" rx="22" ry="9" />
<ellipse cx="204" cy="748" rx="28" ry="11" /></g>
<g>
<circle cx="66" cy="640" r="7" fill="#d96c57" /><circle cx="96" cy="700" r="7" fill="#e9b44c" />
<circle cx="48" cy="756" r="7" fill="#e88a76" /><circle cx="322" cy="648" r="7" fill="#e9b44c" />
<circle cx="300" cy="716" r="7" fill="#d96c57" /><circle cx="340" cy="770" r="7" fill="#e88a76" />
<path d="M66 647 v16 M96 707 v16 M322 655 v16 M300 723 v16" stroke="#5d7f4c" strokeWidth="3.4" />
</g>
<ellipse cx="198" cy="756" rx="86" ry="14" fill="#7fa36b" opacity=".55" />
<use href={`#${uid}-pasangan`} x="130" y="468" width="132" height="179" />
<use href={`#${uid}-stikerHati`} x="176" y="424" width="40" height="37" />
<use href={`#${uid}-stikerBintang`} x="30" y="392" width="42" height="42" />
<use href={`#${uid}-stikerBuket`} x="320" y="398" width="44" height="50" />
</g>


<use className={`${styles.kucing}`} href={`#${uid}-stikerKucing`} x="0" y="0" width="76" height="62" />


<g className={`${styles.halamanKomik}`}>
<rect className={`${styles.kertasHalaman}`} width="390" height="844" fill="#fbf3e2" />
<rect className={`${styles.kertasHalaman}`} width="390" height="844" fill={`url(#${uid}-titikSamar)`} opacity=".55" />

<g className={`${styles.panelKecil} ${styles.panel1}`}>
<rect x="28" y="84" width="160" height="200" fill="#eaf3f6" stroke="#2b2622" strokeWidth="4" />
<rect x="28" y="84" width="160" height="110" fill={`url(#${uid}-titikHalftone)`} opacity=".6" />
<circle cx="66" cy="140" r="34" fill="#7fa36b" stroke="#2b2622" strokeWidth="3" />
<path d="M66 220 v-52" stroke="#6b4a2f" strokeWidth="9" />
<rect x="28" y="226" width="160" height="58" fill="#a8c48d" />
<g stroke="#2b2622" strokeWidth="3" strokeLinejoin="round">
<path d="M52 238 h112" stroke="#8a5a34" strokeWidth="9" />
<path d="M60 238 v30 M156 238 v30" fill="none" />
<circle cx="88" cy="196" r="15" fill="#f2c49b" />
<path d="M74 194 Q76 178 88 178 Q102 178 102 196 Q94 186 88 186 Q80 186 74 194Z" fill="#3a2c22" />
<path d="M76 212 h24 l6 28 h-36Z" fill="#d96c57" />
<circle cx="130" cy="196" r="15" fill="#e0aa7e" />
<path d="M116 194 Q118 178 130 178 Q144 178 144 196 Q136 186 130 186 Q122 186 116 194Z" fill="#2b2622" />
<path d="M118 212 h24 v28 h-24Z" fill="#8fc1d4" />
</g>
<use href={`#${uid}-stikerHati`} x="96" y="116" width="30" height="28" />
</g>

<g className={`${styles.panelKecil} ${styles.panel2}`}>
<rect x="202" y="84" width="160" height="200" fill="#dcebf1" stroke="#2b2622" strokeWidth="4" />
<g stroke="#8fc1d4" strokeWidth="3.4" strokeLinecap="round">
<path d="M226 104 l-8 22 M262 98 l-8 22 M330 102 l-8 22 M346 146 l-8 22 M220 160 l-8 22" />
</g>
<rect x="202" y="240" width="160" height="44" fill="#b9cdb4" />
<g stroke="#2b2622" strokeWidth="3" strokeLinejoin="round">
<path d="M224 168 Q282 104 340 168 Q322 154 306 168 Q290 154 282 168 Q268 154 252 168 Q238 154 224 168Z" fill="#d96c57" />
<path d="M282 132 v74 q0 12-14 10" fill="none" />
<circle cx="262" cy="196" r="15" fill="#f2c49b" />
<path d="M248 194 Q250 178 262 178 Q276 178 276 196 Q268 186 262 186 Q254 186 248 194Z" fill="#3a2c22" />
<path d="M250 212 h24 l6 36 h-36Z" fill="#e9b44c" />
<circle cx="302" cy="196" r="15" fill="#e0aa7e" />
<path d="M288 194 Q290 178 302 178 Q316 178 316 196 Q308 186 302 186 Q294 186 288 194Z" fill="#2b2622" />
<path d="M290 212 h24 v36 h-24Z" fill="#7fa36b" />
</g>
</g>

<g className={`${styles.panelKecil} ${styles.panel3}`}>
<rect x="28" y="302" width="160" height="200" fill="#fdf6e3" stroke="#2b2622" strokeWidth="4" />
<rect x="28" y="302" width="160" height="200" fill={`url(#${uid}-titikSamar)`} opacity=".7" />
<g stroke="#2b2622" strokeWidth="3" strokeLinejoin="round">
<path d="M28 402 L78 386 L92 412 L28 438Z" fill="#d96c57" />
<ellipse cx="96" cy="404" rx="17" ry="12" fill="#f2c49b" transform="rotate(-18 96 404)" />
<path d="M188 402 L138 386 L124 412 L188 438Z" fill="#8fc1d4" />
<ellipse cx="120" cy="404" rx="17" ry="12" fill="#e0aa7e" transform="rotate(18 120 404)" />
</g>
<use href={`#${uid}-stikerCincin`} x="82" y="326" width="52" height="55" />
<g stroke="#e9b44c" strokeWidth="3.4" strokeLinecap="round">
<path d="M62 336 v16 M54 344 h16 M154 336 v16 M146 344 h16" />
</g>
<use href={`#${uid}-stikerHati`} x="94" y="446" width="30" height="28" />
</g>

<g className={`${styles.panelKecil} ${styles.kotakKeterangan}`}>
<rect x="202" y="302" width="160" height="200" fill="#ffffff" stroke="#2b2622" strokeWidth="4" />
<g stroke="#cbbfa4" strokeWidth="6" strokeLinecap="round">
<path d="M226 344 h112 M226 376 h112 M226 408 h76" />
</g>
<use href={`#${uid}-stikerBintang`} x="258" y="434" width="44" height="44" />
</g>

<g className={`${styles.panelKecil} ${styles.panel4}`}>
<rect x="28" y="520" width="334" height="252" fill="#eaf3f6" stroke="#2b2622" strokeWidth="4" />
<rect x="28" y="520" width="334" height="130" fill={`url(#${uid}-titikHalftone)`} opacity=".55" />
<circle cx="70" cy="616" r="38" fill="#7fa36b" stroke="#2b2622" strokeWidth="3" />
<circle cx="326" cy="616" r="38" fill="#7fa36b" stroke="#2b2622" strokeWidth="3" />
<rect x="28" y="692" width="334" height="80" fill="#a8c48d" />
<path d="M168 772 L186 692 h24 L232 772Z" fill="#f2d8a7" stroke="#2b2622" strokeWidth="2.6" />
<use href={`#${uid}-pasangan`} x="140" y="628" width="112" height="152" />
</g>


<g className={`${styles.balonKata}`}>
<path className={`${styles.balonIsi}`} d="M188 624 L195 656 L214 626Z" fill="#ffffff" stroke="#2b2622" strokeWidth="4" strokeLinejoin="round" />
<ellipse className={`${styles.balonIsi}`} cx="195" cy="592" rx="66" ry="42" fill="#ffffff" stroke="#2b2622" strokeWidth="4" />
</g>
</g>
</svg>


<svg className={`${styles.bingkai}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect x="14" y="14" width="362" height="816" rx="26" fill="none" stroke="#2b2622" strokeWidth="4" />
<rect x="26" y="26" width="338" height="792" rx="20" fill="none" stroke="#8fc1d4" strokeWidth="5" strokeDasharray="0.1 13" strokeLinecap="round" />
<use href={`#${uid}-stikerBintang`} x="2" y="2" width="46" height="46" />
<use href={`#${uid}-stikerHati`} x="344" y="4" width="44" height="41" />
<use href={`#${uid}-stikerBuket`} x="4" y="786" width="46" height="52" />
<use href={`#${uid}-stikerCincin`} x="342" y="782" width="46" height="49" />
</svg>


<div className={`${styles.panel}`}>
<svg className={`${styles.panelSvg}`} viewBox="0 0 300 430" aria-hidden="true">
<ellipse cx="150" cy="222" rx="144" ry="204" fill="#ffffff" />
<ellipse cx="150" cy="222" rx="136" ry="196" fill="#fffaf0" stroke="#2b2622" strokeWidth="3.4" />
<ellipse cx="150" cy="222" rx="124" ry="184" fill="none" stroke="#8fc1d4" strokeWidth="5" strokeDasharray="0.1 12" strokeLinecap="round" />
<ellipse cx="150" cy="222" rx="113" ry="173" fill="none" stroke="#e9b44c" strokeWidth="1.8" />
<use href={`#${uid}-stikerCincin`} x="122" y="-16" width="56" height="60" />
<use href={`#${uid}-stikerHati`} x="66" y="34" width="34" height="32" />
<use href={`#${uid}-stikerBintang`} x="200" y="34" width="34" height="34" />
<use href={`#${uid}-stikerBuket`} x="128" y="388" width="44" height="50" />
<use href={`#${uid}-stikerHati`} x="2" y="300" width="34" height="32" />
<use href={`#${uid}-stikerBintang`} x="264" y="300" width="34" height="34" />
</svg>
<div className={`${styles.panelIsi}`}>
<div className={`${styles.panelMonogram}`}>{monoFirst}<i>{monoSecond}</i></div>
<div className={`${styles.panelRule}`}>♥</div>
<p className={`${styles.panelThe}`}>The Wedding Of</p>
<h2 className={`${styles.panelNama}`} ref={headingRef} tabIndex={-1}>{props.brideName}<br /><span className={`${styles.dan}`}>&amp;</span> {props.groomName}</h2>
<p className={`${styles.panelTanggal}`}>{props.day} · {props.displayDate}</p>
<p className={`${styles.panelTempat}`}>{props.city}</p>
</div>
</div>


<div className={`${styles.sampul}`}>
<svg className={`${styles.sampulSvg}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect width="390" height="844" fill="#fbf3e2" />
<rect width="390" height="844" fill={`url(#${uid}-titikSamar)`} opacity=".8" />
<rect x="18" y="18" width="354" height="808" rx="24" fill="none" stroke="#2b2622" strokeWidth="3.4" />
<g opacity=".16">
<use href={`#${uid}-pasangan`} x="95" y="330" width="200" height="271" />
</g>
<use href={`#${uid}-stikerCincin`} x="30" y="84" width="54" height="58" />
<use href={`#${uid}-stikerBuket`} x="308" y="84" width="52" height="59" />
<use href={`#${uid}-stikerBintang`} x="36" y="470" width="46" height="46" />
<use href={`#${uid}-stikerHati`} x="310" y="470" width="46" height="43" />
<use href={`#${uid}-stikerKucing`} x="34" y="716" width="72" height="59" />

<g transform="rotate(-10 338 742)">
<use href={`#${uid}-stikerHati`} x="308" y="712" width="60" height="56" />
<path d="M368 742 L340 768 L368 768Z" fill="#e8dcc0" stroke="#2b2622" strokeWidth="2.2" strokeLinejoin="round" />
</g>
<g fill="#8fc1d4" opacity=".8">
<circle cx="70" cy="300" r="4" /><circle cx="322" cy="300" r="4" />
<circle cx="52" cy="620" r="4" /><circle cx="340" cy="620" r="4" />
</g>
</svg>
<div className={`${styles.sampulIsi}`}>
<div className={`${styles.monogram}`}>{monoFirst}<i>{monoSecond}</i></div>
<div className={`${styles.monogramRule}`}>♥</div>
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
