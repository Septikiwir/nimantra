"use client";

/**
 * Pucuk — porting prototipe final yang disetujui user
 * (pucuk-melayu.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Cover = keadaan awal prototipe, playing = .stage.playing (padanan
 * .main prototipe), settled = frame akhir timeline lalu diam.
 */

import { useId, useSyncExternalStore, type RefObject } from "react";
import styles from "./pucuk.module.css";

export type PucukPhase = "cover" | "playing" | "settled";

export interface PucukStageProps {
  phase: PucukPhase;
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

export function PucukStage(props: PucukStageProps) {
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
<stop offset="0" stopColor="#fdf6da" /><stop offset=".55" stopColor="#eef0d2" /><stop offset="1" stopColor="#d7e6c8" />
</linearGradient>
<linearGradient id={`${uid}-sungai`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#cfe4cf" /><stop offset=".5" stopColor="#a9cdb4" /><stop offset="1" stopColor="#7fb08f" />
</linearGradient>
<linearGradient id={`${uid}-atap`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#14503c" /><stop offset="1" stopColor="#093d2e" />
</linearGradient>
<linearGradient id={`${uid}-baldu`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#17705a" /><stop offset="1" stopColor="#093d2e" />
</linearGradient>
<radialGradient id={`${uid}-pijar`} cx=".5" cy=".5" r=".5">
<stop offset="0" stopColor="#ffeeb0" stopOpacity=".95" /><stop offset="1" stopColor="#ffeeb0" stopOpacity="0" />
</radialGradient>
<filter id={`${uid}-kabur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.3" /></filter>

<symbol id={`${uid}-pucukEmas`} viewBox="0 0 40 56">
<path d="M20 2 L37 52 L3 52 Z" fill="#b98a1e" />
<path d="M20 13 L30.5 52 L9.5 52 Z" fill="#e3c565" />
<path d="M20 25 L25 52 L15 52 Z" fill="#f7e7ae" />
<path d="M6 52 L11 38 L15 52 Z" fill="#8a6410" />
<path d="M34 52 L29 38 L25 52 Z" fill="#8a6410" />
<circle cx="20" cy="6" r="2.2" fill="#fdf3c8" />
</symbol>
<symbol id={`${uid}-pucukZamrud`} viewBox="0 0 40 56">
<path d="M20 2 L37 52 L3 52 Z" fill="#0e5c44" />
<path d="M20 13 L30.5 52 L9.5 52 Z" fill="#2e8a68" />
<path d="M20 25 L25 52 L15 52 Z" fill="#c9a227" />
<path d="M6 52 L11 38 L15 52 Z" fill="#093d2e" />
<path d="M34 52 L29 38 L25 52 Z" fill="#093d2e" />
<circle cx="20" cy="6" r="2.2" fill="#e3c565" />
</symbol>
<symbol id={`${uid}-daunSirih`} viewBox="0 0 60 76">
<path d="M30 73 C7 54 3 27 14 11 C21 1 30 5 30 15 C30 5 39 1 46 11 C57 27 53 54 30 73 Z" fill="#1d7a52" />
<path d="M30 70 C30 48 30 30 30 15" stroke="#bfe3c8" strokeWidth="2" fill="none" />
<path d="M30 56 C22 50 16 42 13 32 M30 56 C38 50 44 42 47 32 M30 40 C24 35 19 28 17 21 M30 40 C36 35 41 28 43 21" stroke="#8fc9a4" strokeWidth="1.4" fill="none" />
</symbol>
<symbol id={`${uid}-lebah`} viewBox="0 0 48 66">
<path d="M6 4 H42" stroke="#b98a1e" strokeWidth="3" strokeLinecap="round" />
<path d="M14 4 V20 M24 4 V16 M34 4 V20" stroke="#b98a1e" strokeWidth="1.6" />
<path d="M24 16 L36 32 L24 50 L12 32 Z" fill="#0e5c44" />
<path d="M24 23 L30 32 L24 42 L18 32 Z" fill="#e3c565" />
<path d="M12 28 C4 22 2 14 6 9 C11 15 13 21 14 27 Z" fill="#2e8a68" />
<path d="M36 28 C44 22 46 14 42 9 C37 15 35 21 34 27 Z" fill="#2e8a68" />
<path d="M17 50 V58 M24 52 V62 M31 50 V58" stroke="#b98a1e" strokeWidth="1.6" />
<circle cx="17" cy="60" r="2.4" fill="#c9a227" /><circle cx="24" cy="64" r="2.4" fill="#c9a227" /><circle cx="31" cy="60" r="2.4" fill="#c9a227" />
</symbol>
<symbol id={`${uid}-sulur`} viewBox="0 0 40 84">
<path d="M20 82 C20 58 8 52 9 38 C10 26 22 24 24 33 C26 41 18 44 15 38" fill="none" stroke="#17705a" strokeWidth="2.6" strokeLinecap="round" />
<path d="M20 62 C28 58 34 50 34 41 C26 44 21 51 20 62 Z" fill="#2e8a68" />
<path d="M17 46 C10 43 5 36 5 28 C12 31 16 38 17 46 Z" fill="#1d7a52" />
<circle cx="27" cy="18" r="3" fill="#c9a227" />
<path d="M23 26 C27 22 33 21 37 23 C33 28 27 29 23 26 Z" fill="#2e8a68" />
</symbol>
</defs>


<g className={`${styles.lapisanBg} ${styles.svgG}`} style={{transformOrigin:"195px 430px"}}>
<rect x="-40" y="-40" width="470" height="924" fill={`url(#${uid}-langit)`} />
<circle cx="195" cy="150" r="150" fill={`url(#${uid}-pijar)`} />
<path d="M-40 372 C40 322 90 348 140 326 C200 300 250 338 310 318 C360 302 400 330 430 318 L430 440 L-40 440 Z" fill="#9dbf9d" opacity=".55" />
<path d="M-40 402 C50 362 110 388 170 368 C240 346 300 382 360 364 C395 354 415 368 430 362 L430 470 L-40 470 Z" fill="#7fae8b" opacity=".6" />
<g opacity=".34" fill="#14503c">
<path d="M300 356 L338 322 L376 356 L366 356 L338 334 L310 356 Z" />
<rect x="314" y="356" width="48" height="30" />
<path d="M330 322 L338 302 L346 322 M332 310 L344 310" stroke="#14503c" strokeWidth="3" fill="none" />
<path d="M318 386 V404 M358 386 V404" stroke="#14503c" strokeWidth="4" />
</g>
<rect x="-40" y="428" width="470" height="230" fill={`url(#${uid}-sungai)`} />
<g stroke="#eef6df" strokeWidth="2.4" strokeLinecap="round" opacity=".65">
<path d="M6 472 H86 M118 492 H196 M252 470 H348 M30 528 H130 M286 522 H372 M66 576 H168 M240 580 H340 M10 616 H96 M300 614 H384" />
</g>
<g>
<path d="M26 492 C44 504 92 504 112 490 L102 478 H38 Z" fill="#5d4630" />
<path d="M48 478 C58 458 84 458 94 478 Z" fill="#e9dfba" />
<path d="M48 478 C58 458 84 458 94 478" fill="none" stroke="#b98a1e" strokeWidth="2.4" />
<path d="M112 490 L132 470" stroke="#5d4630" strokeWidth="3.4" strokeLinecap="round" />
<ellipse cx="70" cy="512" rx="46" ry="5" fill="#eef6df" opacity=".5" />
</g>
<ellipse cx="92" cy="438" rx="130" ry="17" fill="#ffffff" opacity=".38" />
<ellipse cx="310" cy="462" rx="140" ry="15" fill="#ffffff" opacity=".3" />
<ellipse cx="195" cy="640" rx="230" ry="20" fill="#ffffff" opacity=".22" />
<path d="M-40 700 C70 668 150 692 230 676 C320 658 390 686 430 672 L430 884 L-40 884 Z" fill="#14503c" />
<path d="M-40 724 C80 696 180 718 280 700 C350 688 400 706 430 698 L430 884 L-40 884 Z" fill="#0e4433" />
<g stroke="#2e8a68" strokeWidth="2.6" strokeLinecap="round">
<path d="M28 742 C26 726 20 716 12 708 M40 744 C40 728 36 718 30 710 M344 736 C346 720 352 710 360 704 M356 740 C356 724 352 714 346 706" />
</g>
</g>


<g className={`${styles.lapisanMid} ${styles.svgG}`} style={{transformOrigin:"195px 430px"}}>
<g fill="#0a3527">
<rect x="66" y="492" width="13" height="140" /><rect x="118" y="492" width="13" height="128" />
<rect x="259" y="492" width="13" height="128" /><rect x="311" y="492" width="13" height="140" />
</g>
<path d="M66 560 L131 620 M131 560 L66 620 M259 560 L324 620 M324 560 L259 620" stroke="#0a3527" strokeWidth="6" />
<ellipse cx="195" cy="640" rx="168" ry="14" fill="#093d2e" opacity=".35" />

<rect x="92" y="262" width="206" height="208" fill="#e9dfba" />
<g>
<path d="M112 470 V330 C112 306 150 306 150 330 V470 Z" fill={`url(#${uid}-sungai)`} />
<path d="M176 470 V322 C176 294 214 294 214 322 V470 Z" fill={`url(#${uid}-sungai)`} />
<path d="M240 470 V330 C240 306 278 306 278 330 V470 Z" fill={`url(#${uid}-sungai)`} />
<g stroke="#ffffff" strokeWidth="2" opacity=".6"><path d="M118 402 H144 M182 392 H208 M246 402 H272 M118 436 H144 M182 430 H208 M246 436 H272" /></g>
<path d="M112 470 V330 C112 306 150 306 150 330 V470 M176 470 V322 C176 294 214 294 214 322 V470 M240 470 V330 C240 306 278 306 278 330 V470" fill="none" stroke="#0e5c44" strokeWidth="5" />
</g>
<use href={`#${uid}-lebah`} x="152" y="330" width="34" height="47" />
<use href={`#${uid}-lebah`} x="204" y="330" width="34" height="47" transform="translate(442 0) scale(-1 1)" />
<use href={`#${uid}-pucukZamrud`} x="186" y="446" width="18" height="25" />

<path d="M52 470 L92 262 L92 470 Z" fill="#dccfa4" />
<path d="M338 470 L298 262 L298 470 Z" fill="#dccfa4" />
<use href={`#${uid}-lebah`} x="56" y="336" width="30" height="41" />
<use href={`#${uid}-lebah`} x="304" y="336" width="30" height="41" />
<rect x="84" y="262" width="15" height="208" fill="#0e5c44" />
<rect x="291" y="262" width="15" height="208" fill="#0e5c44" />
<rect x="80" y="262" width="23" height="12" fill="#c9a227" />
<rect x="287" y="262" width="23" height="12" fill="#c9a227" />

<path d="M66 266 L195 172 L324 266 Z" fill="#14503c" />
<path d="M88 262 L195 190 L302 262 Z" fill="#f1e7c6" />
<use href={`#${uid}-pucukEmas`} x="124.0" y="222.0" width="20" height="28" /><use href={`#${uid}-pucukEmas`} x="150.0" y="222.0" width="20" height="28" /><use href={`#${uid}-pucukEmas`} x="176.0" y="222.0" width="20" height="28" /><use href={`#${uid}-pucukEmas`} x="202.0" y="222.0" width="20" height="28" /><use href={`#${uid}-pucukEmas`} x="228.0" y="222.0" width="20" height="28" />
<circle cx="195" cy="252" r="9" fill="#c9a227" /><circle cx="195" cy="252" r="4.5" fill="#0e5c44" />

<path d="M24 272 L195 146 L366 272 L340 288 L195 180 L50 288 Z" fill={`url(#${uid}-atap)`} />
<path d="M50 288 L195 180 L340 288" fill="none" stroke="#c9a227" strokeWidth="3" />
<path d="M84 240 L195 162 L306 240 M118 212 L195 158 L272 212" fill="none" stroke="#2e8a68" strokeWidth="2.4" opacity=".7" />
<g stroke="#e3c565" strokeWidth="3.4" fill="none" strokeLinecap="round">
<path d="M195 150 C188 126 178 108 164 96 C176 92 188 100 193 114" />
<path d="M195 150 C202 126 212 108 226 96 C214 92 202 100 197 114" />
<path d="M195 152 V96" />
<path d="M176 122 C186 114 204 114 214 122" />
</g>
<circle cx="195" cy="90" r="5" fill="#c9a227" />
<g>
<path d="M64 288 V312 M326 288 V312" stroke="#b98a1e" strokeWidth="2.4" />
<path d="M54 312 H74 L70 336 H58 Z" fill="#e3c565" /><path d="M316 312 H336 L332 336 H320 Z" fill="#e3c565" />
<circle cx="64" cy="324" r="12" fill={`url(#${uid}-pijar)`} /><circle cx="326" cy="324" r="12" fill={`url(#${uid}-pijar)`} />
</g>

<rect x="40" y="466" width="310" height="28" fill="#14503c" />
<rect x="40" y="466" width="310" height="6" fill="#c9a227" />
<g stroke="#2e8a68" strokeWidth="2.4"><path d="M62 480 V490 M92 480 V490 M122 480 V490 M268 480 V490 M298 480 V490 M328 480 V490" /></g>
<g>
<path d="M158 494 H232 L238 522 H152 Z" fill="#1d6a4e" />
<path d="M150 522 H240 L247 552 H143 Z" fill="#17705a" />
<path d="M141 552 H249 L257 584 H133 Z" fill="#1d6a4e" />
<path d="M131 584 H259 L268 618 H122 Z" fill="#17705a" />
<path d="M120 618 H270 L280 654 H110 Z" fill="#1d6a4e" />
<g stroke="#e3c565" strokeWidth="2.2"><path d="M152 522 H238 M143 552 H247 M133 584 H257 M122 618 H268" /></g>
</g>
<rect className={`${styles.cahayaRuang}`} x="-40" y="240" width="470" height="604" fill={`url(#${uid}-pijar)`} />
</g>


<g className={`${styles.tepakGrup} ${styles.svgG}`} style={{transformOrigin:"195px 700px"}}>
<ellipse cx="195" cy="786" rx="104" ry="13" fill="#06231a" opacity=".45" />
<path d="M178 752 H212 L220 776 H170 Z" fill="#8a6410" />
<ellipse cx="195" cy="778" rx="58" ry="10" fill="#b98a1e" />
<ellipse cx="195" cy="750" rx="132" ry="21" fill="#c9a227" />
<ellipse cx="195" cy="746" rx="132" ry="21" fill="#e3c565" />
<ellipse cx="195" cy="746" rx="112" ry="16" fill="#b98a1e" />
<path d="M108 744 L122 664 H268 L282 744 Z" fill={`url(#${uid}-baldu)`} />
<path d="M108 744 L122 664 H268 L282 744" fill="none" stroke="#e3c565" strokeWidth="3" />
<use href={`#${uid}-pucukEmas`} x="128.0" y="700.0" width="16" height="22" /><use href={`#${uid}-pucukEmas`} x="149.0" y="700.0" width="16" height="22" /><use href={`#${uid}-pucukEmas`} x="170.0" y="700.0" width="16" height="22" /><use href={`#${uid}-pucukEmas`} x="191.0" y="700.0" width="16" height="22" /><use href={`#${uid}-pucukEmas`} x="212.0" y="700.0" width="16" height="22" /><use href={`#${uid}-pucukEmas`} x="233.0" y="700.0" width="16" height="22" />
<use href={`#${uid}-sulur`} x="112" y="664" width="26" height="55" />
<use href={`#${uid}-sulur`} x="252" y="664" width="26" height="55" transform="translate(530 0) scale(-1 1)" />
<path d="M195 716 L208 730 L195 744 L182 730 Z" fill="#e3c565" />
<g className={`${styles.isiTepak}`}>
<ellipse cx="195" cy="664" rx="76" ry="16" fill="#8a6410" />
<ellipse cx="195" cy="661" rx="76" ry="16" fill="#e3c565" />
<ellipse cx="195" cy="661" rx="64" ry="12" fill="#f7f1dc" />
<g>
<path d="M128 660 L132 640 H152 L156 660 Z" fill="#c9a227" /><ellipse cx="142" cy="640" rx="11" ry="4.4" fill="#e3c565" /><circle cx="142" cy="635" r="3.6" fill="#0e5c44" />
<path d="M158 662 L161 646 H177 L180 662 Z" fill="#f1e7c6" /><ellipse cx="169" cy="646" rx="9" ry="3.8" fill="#c9a227" /><circle cx="169" cy="642" r="3" fill="#b98a1e" />
<path d="M210 662 L213 646 H229 L232 662 Z" fill="#f1e7c6" /><ellipse cx="221" cy="646" rx="9" ry="3.8" fill="#c9a227" /><circle cx="221" cy="642" r="3" fill="#b98a1e" />
<path d="M234 660 L238 640 H258 L262 660 Z" fill="#c9a227" /><ellipse cx="248" cy="640" rx="11" ry="4.4" fill="#e3c565" /><circle cx="248" cy="635" r="3.6" fill="#0e5c44" />
</g>
<g>
<use href={`#${uid}-daunSirih`} x="-17" y="-58" width="34" height="43" transform="translate(172 664) rotate(-26)" />
<use href={`#${uid}-daunSirih`} x="-17" y="-58" width="34" height="43" transform="translate(218 664) rotate(26)" />
<use href={`#${uid}-daunSirih`} x="-19" y="-66" width="38" height="48" transform="translate(195 666)" />
<circle cx="182" cy="656" r="5" fill="#d9b64a" /><circle cx="208" cy="656" r="5" fill="#d9b64a" />
</g>
</g>
<g className={`${styles.tutupTepak}`}>
<path d="M116 666 L130 614 C150 596 240 596 260 614 L274 666 Z" fill={`url(#${uid}-baldu)`} />
<path d="M116 666 L130 614 C150 596 240 596 260 614 L274 666" fill="none" stroke="#e3c565" strokeWidth="3" />
<path d="M128 648 H262" stroke="#c9a227" strokeWidth="2.4" />
<use href={`#${uid}-pucukEmas`} x="181" y="604" width="28" height="39" />
<use href={`#${uid}-sulur`} x="136" y="606" width="22" height="46" />
<use href={`#${uid}-sulur`} x="232" y="606" width="22" height="46" transform="translate(486 0) scale(-1 1)" />
<circle cx="195" cy="596" r="7" fill="#c9a227" /><circle cx="195" cy="596" r="3.2" fill="#0e5c44" />
</g>
</g>


<g className={`${styles.pucukGrup} ${styles.svgG}`} style={{transformOrigin:"195px 672px"}}>
<circle className={`${styles.pucukCahaya}`} cx="195" cy="600" r="96" fill={`url(#${uid}-pijar)`} id={`${uid}-pucukCahaya`} />
<g className={`${styles.pucukTumbuh}`}>
<g className={`${styles.tunasKiri}`}><use href={`#${uid}-pucukEmas`} x="-15" y="-48" width="30" height="48" transform="translate(166 672) rotate(-30)" /></g>
<g className={`${styles.tunasKanan}`}><use href={`#${uid}-pucukEmas`} x="-15" y="-48" width="30" height="48" transform="translate(224 672) rotate(30)" /></g>
<g className={`${styles.lapis} ${styles.lapis1}`}><path d="M195 504 L247 672 H143 Z" fill="#b98a1e" stroke="#093d2e" strokeWidth="2.4" />
<path d="M162 612 H228 M154 642 H236" stroke="#8a6410" strokeWidth="3" /></g>
<g className={`${styles.lapis} ${styles.lapis2}`}><path d="M195 534 L238 672 H152 Z" fill="#d9b64a" stroke="#8a6410" strokeWidth="2.2" />
<path d="M170 614 H220 M162 644 H228" stroke="#b98a1e" strokeWidth="3" /></g>
<g className={`${styles.lapis} ${styles.lapis3}`}><path d="M195 564 L229 672 H161 Z" fill="#e9cf7d" stroke="#b98a1e" strokeWidth="2.2" />
<path d="M178 618 H212 M171 646 H219" stroke="#c9a227" strokeWidth="3" /></g>
<g className={`${styles.lapis} ${styles.lapis4}`}><path d="M195 592 L220 672 H170 Z" fill="#f4e2a0" stroke="#c9a227" strokeWidth="2" />
<path d="M186 630 H204 M181 650 H209" stroke="#d9b64a" strokeWidth="2.6" /></g>
<g className={`${styles.lapis} ${styles.lapis5}`}><path d="M195 618 L212 672 H178 Z" fill="#fdf3c8" stroke="#c9a227" strokeWidth="2" />
<circle cx="195" cy="624" r="4" fill="#c9a227" /></g>
</g>
</g>


<g fill="#ffeeb0">
<circle className={`${styles.kunang} ${styles.k1}`} cx="86" cy="560" r="3.4" /><circle className={`${styles.kunang} ${styles.k2}`} cx="300" cy="540" r="3" />
<circle className={`${styles.kunang} ${styles.k3}`} cx="118" cy="618" r="2.8" /><circle className={`${styles.kunang} ${styles.k4}`} cx="276" cy="612" r="3.2" />
<circle className={`${styles.kunang} ${styles.k5}`} cx="195" cy="586" r="2.6" />
</g>
<g className={`${styles.burung}`}>
<path d="M0 0 C8 -8 18 -8 24 0 C30 -8 40 -8 48 0 C40 2 32 6 24 12 C16 6 8 2 0 0 Z" fill="#14503c" />
<circle cx="24" cy="4" r="3.4" fill="#093d2e" />
</g>


<g className={`${styles.lapisanFg} ${styles.svgG}`} style={{transformOrigin:"195px 430px"}} filter={`url(#${uid}-kabur)`}>
<rect x="-14" y="-20" width="46" height="884" fill="#0a3527" />
<rect x="358" y="-20" width="46" height="884" fill="#0a3527" />
<rect x="-14" y="120" width="46" height="10" fill="#c9a227" />
<rect x="358" y="120" width="46" height="10" fill="#c9a227" />
<use href={`#${uid}-pucukEmas`} x="-6" y="140" width="30" height="42" />
<use href={`#${uid}-pucukEmas`} x="366" y="140" width="30" height="42" />
<use href={`#${uid}-daunSirih`} x="-30" y="-96" width="76" height="96" transform="translate(26 852) rotate(-24)" />
<use href={`#${uid}-daunSirih`} x="-46" y="-96" width="76" height="96" transform="translate(364 852) rotate(24)" />
</g>
</svg>


<svg className={`${styles.bingkai}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect x="13" y="13" width="364" height="818" rx="28" fill="none" stroke="#c9a227" strokeWidth="2.4" />
<rect x="21" y="21" width="348" height="802" rx="22" fill="none" stroke="#0e5c44" strokeWidth="1.6" />
<use href={`#${uid}-pucukZamrud`} x="46.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="66.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="86.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="106.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="126.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="146.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="166.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="186.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="206.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="226.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="246.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="266.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="286.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="306.0" y="14.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="326.0" y="14.0" width="15" height="21" />
<use href={`#${uid}-pucukZamrud`} x="46.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="66.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="86.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="106.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="126.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="146.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="166.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="186.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="206.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="226.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="246.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="266.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="286.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukEmas`} x="306.0" y="809.0" width="15" height="21" /><use href={`#${uid}-pucukZamrud`} x="326.0" y="809.0" width="15" height="21" />
<use href={`#${uid}-pucukZamrud`} x="14" y="14" width="24" height="34" transform="rotate(-38 26 31)" />
<use href={`#${uid}-pucukZamrud`} x="352" y="14" width="24" height="34" transform="rotate(38 364 31)" />
<use href={`#${uid}-pucukZamrud`} x="14" y="796" width="24" height="34" transform="rotate(218 26 813)" />
<use href={`#${uid}-pucukZamrud`} x="352" y="796" width="24" height="34" transform="rotate(142 364 813)" />
</svg>


<div className={`${styles.panel}`} aria-hidden="true">
<svg className={`${styles.panelSvg}`} viewBox="0 0 300 430" aria-hidden="true">
<ellipse cx="150" cy="215" rx="133" ry="198" fill="#fbf5df" stroke="#c9a227" strokeWidth="3" />
<ellipse cx="150" cy="215" rx="119" ry="184" fill="none" stroke="#0e5c44" strokeWidth="1.8" />
<ellipse cx="150" cy="215" rx="112" ry="177" fill="none" stroke="#e3c565" strokeWidth="1.2" />
<use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(178.7 16.4) rotate(12.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(206.1 29.6) rotate(24.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(231.1 50.8) rotate(36.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(252.6 79.2) rotate(48.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(269.5 113.5) rotate(60.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(281.2 152.3) rotate(72.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(287.2 193.8) rotate(84.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(287.2 236.2) rotate(96.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(281.2 277.7) rotate(108.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(269.5 316.5) rotate(120.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(252.6 350.8) rotate(132.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(231.1 379.2) rotate(144.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(206.1 400.4) rotate(156.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(178.7 413.6) rotate(168.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(150.0 418.0) rotate(180.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(121.3 413.6) rotate(192.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(93.9 400.4) rotate(204.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(68.9 379.2) rotate(216.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(47.4 350.8) rotate(228.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(30.5 316.5) rotate(240.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(18.8 277.7) rotate(252.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(12.8 236.2) rotate(264.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(12.8 193.8) rotate(276.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(18.8 152.3) rotate(288.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(30.5 113.5) rotate(300.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(47.4 79.2) rotate(312.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(68.9 50.8) rotate(324.0)" /><use href={`#${uid}-pucukEmas`} x="-8.5" y="-24" width="17" height="24" transform="translate(93.9 29.6) rotate(336.0)" /><use href={`#${uid}-pucukZamrud`} x="-8.5" y="-24" width="17" height="24" transform="translate(121.3 16.4) rotate(348.0)" />
<use href={`#${uid}-pucukEmas`} x="134" y="-14" width="32" height="45" />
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
<rect width="390" height="844" fill="#f6f0d8" />
<circle cx="195" cy="330" r="210" fill={`url(#${uid}-pijar)`} />
<g opacity=".12" fill="#0e5c44" transform="translate(0 58)">
<path d="M52 330 L195 208 L338 330 L314 344 L195 252 L76 344 Z" />
<path d="M96 344 H294 V520 H96 Z" /><g fill="#f6f0d8" opacity=".85"><path d="M122 520 V412 C122 392 158 392 158 412 V520 Z" /><path d="M177 520 V402 C177 380 213 380 213 402 V520 Z" /><path d="M232 520 V412 C232 392 268 392 268 412 V520 Z" /></g>
<path d="M70 520 H320 V546 H70 Z" />
<path d="M96 546 V640 M150 546 V628 M240 546 V628 M294 546 V640" stroke="#0e5c44" strokeWidth="11" />
<path d="M195 214 C186 188 172 168 154 156 C168 152 184 160 192 176 M195 214 C204 188 218 168 236 156 C222 152 206 160 198 176 M195 216 V158" fill="none" stroke="#0e5c44" strokeWidth="5" strokeLinecap="round" />
</g>
<g stroke="#7fb08f" strokeWidth="2.6" strokeLinecap="round" opacity=".4">
<path d="M30 612 H128 M262 612 H360 M52 640 H150 M240 640 H338" />
</g>
<use href={`#${uid}-sulur`} x="8" y="120" width="34" height="71" />
<use href={`#${uid}-sulur`} x="348" y="120" width="34" height="71" transform="translate(730 0) scale(-1 1)" />
<use href={`#${uid}-sulur`} x="8" y="470" width="34" height="71" />
<use href={`#${uid}-sulur`} x="348" y="470" width="34" height="71" transform="translate(730 0) scale(-1 1)" />
<use href={`#${uid}-pucukEmas`} x="112" y="62" width="24" height="34" /><use href={`#${uid}-pucukEmas`} x="254" y="62" width="24" height="34" />
<use href={`#${uid}-pucukEmas`} x="30.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="57.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="84.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="111.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="138.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="165.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="192.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="219.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="246.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="273.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="300.0" y="756.0" width="17" height="24" /><use href={`#${uid}-pucukEmas`} x="327.0" y="756.0" width="17" height="24" />
<use href={`#${uid}-pucukZamrud`} x="18.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukEmas`} x="49.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukZamrud`} x="80.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukEmas`} x="111.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukZamrud`} x="142.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukEmas`} x="173.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukZamrud`} x="204.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukEmas`} x="235.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukZamrud`} x="266.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukEmas`} x="297.0" y="792.0" width="26" height="37" /><use href={`#${uid}-pucukZamrud`} x="328.0" y="792.0" width="26" height="37" />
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
