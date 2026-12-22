"use client";

/**
 * Mihrab — porting prototipe final yang disetujui user
 * (mihrab-zamrud.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Cover = keadaan awal prototipe, playing = .stage.playing (padanan
 * .main prototipe), settled = frame akhir timeline lalu diam.
 */

import { useId, useSyncExternalStore, type RefObject } from "react";
import styles from "./mihrab.module.css";

export type MihrabPhase = "cover" | "playing" | "settled";

export interface MihrabStageProps {
  phase: MihrabPhase;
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

export function MihrabStage(props: MihrabStageProps) {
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
<linearGradient id={`${uid}-dinding`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#0d4a38" /><stop offset=".55" stopColor="#0a3d2f" /><stop offset="1" stopColor="#072c21" />
</linearGradient>
<linearGradient id={`${uid}-lantai`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#14584a" /><stop offset="1" stopColor="#06231a" />
</linearGradient>
<linearGradient id={`${uid}-karpetG`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#0f6b4e" /><stop offset="1" stopColor="#08402e" />
</linearGradient>
<radialGradient id={`${uid}-pijar`} cx=".5" cy=".5" r=".5">
<stop offset="0" stopColor="#ffeeb0" stopOpacity=".9" /><stop offset="1" stopColor="#ffeeb0" stopOpacity="0" />
</radialGradient>
<radialGradient id={`${uid}-kabut`} cx=".5" cy=".4" r=".75">
<stop offset="0" stopColor="#cfe3d2" stopOpacity=".28" /><stop offset="1" stopColor="#cfe3d2" stopOpacity="0" />
</radialGradient>
<filter id={`${uid}-kabur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.4" /></filter>

<symbol id={`${uid}-girih`} viewBox="0 0 40 40">
<g fill="none" stroke="#e3c565" strokeWidth="2.2">
<rect x="9" y="9" width="22" height="22" />
<rect x="9" y="9" width="22" height="22" transform="rotate(45 20 20)" />
</g><circle cx="20" cy="20" r="3.4" fill="#e3c565" />
</symbol>
<symbol id={`${uid}-melati`} viewBox="0 0 36 36">
<g fill="#fdf8e6">
<ellipse cx="18" cy="8" rx="4.6" ry="7.5" /><ellipse cx="18" cy="28" rx="4.6" ry="7.5" />
<ellipse cx="8" cy="18" rx="7.5" ry="4.6" /><ellipse cx="28" cy="18" rx="7.5" ry="4.6" />
<ellipse cx="11" cy="11" rx="4" ry="6.4" transform="rotate(-45 11 11)" />
<ellipse cx="25" cy="25" rx="4" ry="6.4" transform="rotate(-45 25 25)" />
<ellipse cx="25" cy="11" rx="4" ry="6.4" transform="rotate(45 25 11)" />
<ellipse cx="11" cy="25" rx="4" ry="6.4" transform="rotate(45 11 25)" />
</g><circle cx="18" cy="18" r="3.2" fill="#e3c565" />
</symbol>
<symbol id={`${uid}-qandil`} viewBox="0 0 44 92">
<path d="M22 0 V26" stroke="#c9a227" strokeWidth="2.4" />
<circle cx="22" cy="30" r="4" fill="none" stroke="#c9a227" strokeWidth="2.2" />
<path d="M22 34 L36 52 L31 74 Q22 82 13 74 L8 52 Z" fill="#8a6414" />
<path d="M22 40 L31 53 L27.5 70 Q22 75 16.5 70 L13 53 Z" fill="#ffe9a8" />
<path d="M22 82 l-3.5 8 h7 Z" fill="#c9a227" />
</symbol>
<symbol id={`${uid}-selMuqarnas`} viewBox="0 0 30 34">
<path d="M2 34 V16 Q2 4 15 2 Q28 4 28 16 V34 Z" fill="#0e5c44" stroke="#e3c565" strokeWidth="1.6" />
<path d="M8 34 V19 Q8 11 15 9.5 Q22 11 22 19 V34 Z" fill="#072c21" />
</symbol>
</defs>


<g className={`${styles.lapisanBg}`}>
<rect width="390" height="844" fill={`url(#${uid}-dinding)`} />
<rect width="390" height="560" fill={`url(#${uid}-kabut)`} />

<g opacity=".85">
<path d="M26 470 V250 Q26 196 58 182 Q90 196 90 250 V470 Z" fill="#0a3527" stroke="#c9a227" strokeWidth="2" />
<path d="M364 470 V250 Q364 196 332 182 Q300 196 300 250 V470 Z" fill="#0a3527" stroke="#c9a227" strokeWidth="2" />
<g fill="#ffe9a8" opacity=".5">
<use href={`#${uid}-girih`} x="38" y="226" width="40" height="40" /><use href={`#${uid}-girih`} x="38" y="292" width="40" height="40" /><use href={`#${uid}-girih`} x="38" y="358" width="40" height="40" />
<use href={`#${uid}-girih`} x="312" y="226" width="40" height="40" /><use href={`#${uid}-girih`} x="312" y="292" width="40" height="40" /><use href={`#${uid}-girih`} x="312" y="358" width="40" height="40" />
</g></g>

<g>
<path d="M132 512 V302 Q132 186 195 156 Q258 186 258 302 V512 Z" fill="#0e5c44" stroke="#e3c565" strokeWidth="3" />
<path d="M146 512 V306 Q146 202 195 174 Q244 202 244 306 V512 Z" fill="#06231a" />

<use href={`#${uid}-selMuqarnas`} x="180" y="182" width="30" height="34" />
<use href={`#${uid}-selMuqarnas`} x="162" y="206" width="30" height="34" /><use href={`#${uid}-selMuqarnas`} x="198" y="206" width="30" height="34" />
<use href={`#${uid}-selMuqarnas`} x="152" y="234" width="28" height="32" /><use href={`#${uid}-selMuqarnas`} x="181" y="234" width="28" height="32" /><use href={`#${uid}-selMuqarnas`} x="210" y="234" width="28" height="32" />
<path d="M146 292 H244" stroke="#c9a227" strokeWidth="2" />
<path d="M160 512 V316 Q160 226 195 200 Q230 226 230 316 V512" fill="none" stroke="#e3c565" strokeWidth="1.4" opacity=".45" />
<path d="M146 408 H244" stroke="#c9a227" strokeWidth="1.6" opacity=".7" />
<use href={`#${uid}-girih`} x="162" y="420" width="26" height="26" opacity=".75" /><use href={`#${uid}-girih`} x="182" y="420" width="26" height="26" opacity=".75" /><use href={`#${uid}-girih`} x="202" y="420" width="26" height="26" opacity=".75" />
<rect x="122" y="500" width="146" height="14" rx="4" fill="#0e5c44" stroke="#e3c565" strokeWidth="1.8" />
<rect x="112" y="514" width="166" height="12" rx="4" fill="#0a3d2f" stroke="#c9a227" strokeWidth="1.4" />
<g fill="#0e5c44" stroke="#e3c565" strokeWidth="1.6">
<rect x="118" y="300" width="12" height="200" /><rect x="260" y="300" width="12" height="200" />
<rect x="113" y="284" width="22" height="18" rx="4" /><rect x="255" y="284" width="22" height="18" rx="4" />
</g>
<circle cx="195" cy="350" r="86" fill={`url(#${uid}-pijar)`} opacity=".35" />
<path d="M146 512 V306 Q146 202 195 174 Q244 202 244 306 V512" fill="none" stroke="#e3c565" strokeWidth="1.6" opacity=".7" />
</g>

<g opacity=".75">
<use href={`#${uid}-girih`} x="96" y="120" width="30" height="30" /><use href={`#${uid}-girih`} x="180" y="104" width="30" height="30" /><use href={`#${uid}-girih`} x="264" y="120" width="30" height="30" />
</g>

<path d="M0 512 H390 V844 H0 Z" fill={`url(#${uid}-lantai)`} />
<g stroke="#cfe3d2" strokeWidth="1.4" opacity=".16">
<path d="M195 512 L-60 844 M195 512 L70 844 M195 512 L195 844 M195 512 L320 844 M195 512 L450 844" />
<path d="M0 560 H390 M0 624 H390 M0 712 H390" />
</g>
<ellipse cx="195" cy="520" rx="150" ry="16" fill="#000" opacity=".22" />
</g>


<g className={`${styles.lapisanMid}`}>
<g className={`${styles.karpet}`}>
<path d="M88 844 L302 844 L234 540 L156 540 Z" fill={`url(#${uid}-karpetG)`} />
<path d="M88 844 L302 844 L234 540 L156 540 Z" fill="none" stroke="#e3c565" strokeWidth="3" />
<path d="M104 844 L286 844 L226 556 L164 556 Z" fill="none" stroke="#e3c565" strokeWidth="1.8" opacity=".85" />
<path d="M120 844 L270 844 L218 574 L172 574 Z" fill="none" stroke="#cfe3d2" strokeWidth="1.2" opacity=".4" />
<use href={`#${uid}-girih`} x="168" y="596" width="54" height="54" opacity=".9" />
<use href={`#${uid}-girih`} x="158" y="686" width="74" height="74" opacity=".9" />
<use href={`#${uid}-girih`} x="146" y="792" width="98" height="98" opacity=".55" />
</g>

<g className={`${styles.gulungan}`}>
<ellipse cx="195" cy="812" rx="118" ry="14" fill="#000" opacity=".3" />
<rect x="82" y="762" width="226" height="58" rx="29" fill="#0f6b4e" />
<rect x="82" y="762" width="226" height="58" rx="29" fill="none" stroke="#e3c565" strokeWidth="2.6" />
<path d="M82 780 H308 M82 802 H308" stroke="#08402e" strokeWidth="4" opacity=".55" />
<ellipse cx="86" cy="791" rx="13" ry="27" fill="#08402e" stroke="#e3c565" strokeWidth="2.2" />
<ellipse cx="86" cy="791" rx="7" ry="16" fill="none" stroke="#e3c565" strokeWidth="1.8" />
<ellipse cx="304" cy="791" rx="13" ry="27" fill="#08402e" stroke="#e3c565" strokeWidth="2.2" />
<ellipse cx="304" cy="791" rx="7" ry="16" fill="none" stroke="#e3c565" strokeWidth="1.8" />
<use href={`#${uid}-girih`} x="175" y="771" width="40" height="40" />
</g>

<g className={`${styles.mejaAkad}`}>
<ellipse cx="195" cy="612" rx="104" ry="15" fill="#000" opacity=".28" />
<rect x="88" y="578" width="62" height="34" rx="13" fill="#17705a" stroke="#e3c565" strokeWidth="2" />
<rect x="240" y="578" width="62" height="34" rx="13" fill="#17705a" stroke="#e3c565" strokeWidth="2" />
<path d="M168 566 h54 l-6 40 h-42 Z" fill="#5d3d17" />
<ellipse cx="195" cy="564" rx="42" ry="11" fill="#7a5220" stroke="#e3c565" strokeWidth="2" />
<rect x="176" y="540" width="38" height="22" rx="4" fill="#f7f1dc" stroke="#c9a227" strokeWidth="1.8" />
<path d="M195 540 V562" stroke="#c9a227" strokeWidth="1.6" />
<g>
<path d="M150 578 q-3-22 6-34 M156 544 q10 6 8 18" fill="none" stroke="#2e7d5b" strokeWidth="3" strokeLinecap="round" />
<use href={`#${uid}-melati`} x="138" y="518" width="30" height="30" />
<use href={`#${uid}-melati`} x="158" y="532" width="24" height="24" />
<path d="M142 578 h26 l-4 26 h-18 Z" fill="#c9a227" />
</g>
<g>
<path d="M240 578 q3-22-6-34 M234 544 q-10 6-8 18" fill="none" stroke="#2e7d5b" strokeWidth="3" strokeLinecap="round" />
<use href={`#${uid}-melati`} x="222" y="518" width="30" height="30" />
<use href={`#${uid}-melati`} x="208" y="532" width="24" height="24" />
<path d="M222 578 h26 l-4 26 h-18 Z" fill="#c9a227" />
</g>
</g>

<g className={`${styles.qandilAyun}`} style={{transformOrigin:"104px 0px"}}>
<circle cx="104" cy="150" r="52" fill={`url(#${uid}-pijar)`} />
<use href={`#${uid}-qandil`} x="82" y="58" width="44" height="92" />
</g>
<g className={`${styles.qandilAyun}`} style={{transformOrigin:"286px 0px"}}>
<circle cx="286" cy="150" r="52" fill={`url(#${uid}-pijar)`} />
<use href={`#${uid}-qandil`} x="264" y="58" width="44" height="92" />
</g>
<g className={`${styles.qandilAyun}`} style={{transformOrigin:"195px 0px"}}>
<circle cx="195" cy="118" r="44" fill={`url(#${uid}-pijar)`} opacity=".8" />
<use href={`#${uid}-qandil`} x="177" y="34" width="36" height="76" />
</g>
</g>

<rect className={`${styles.cahayaPagi}`} width="390" height="844" fill={`url(#${uid}-kabut)`} />

<g className={`${styles.burungWalet}`} fill="#06231a">
<path d="M0 10 Q14 -6 30 4 Q44 -8 60 2 Q44 6 34 14 Q30 22 24 14 Q12 8 0 10 Z" />
<path d="M26 14 l-8 12 l10-4 l4 6 l2-12 Z" />
</g>


<g className={`${styles.lapisanFg}`} filter={`url(#${uid}-kabur)`}>
<g fill="#04241a">
<path d="M-14 844 V210 Q-14 92 66 58 L66 844 Z" />
<path d="M404 844 V210 Q404 92 324 58 L324 844 Z" />
</g>
<g fill="none" stroke="#e3c565" strokeWidth="3" opacity=".8">
<path d="M52 844 V222 Q52 116 118 78" />
<path d="M338 844 V222 Q338 116 272 78" />
</g>
<g fill="#0a3d2f">
<rect x="34" y="300" width="26" height="544" /><rect x="330" y="300" width="26" height="544" />
<rect x="28" y="282" width="38" height="22" rx="5" /><rect x="324" y="282" width="38" height="22" rx="5" />
</g>
<use href={`#${uid}-girih`} x="28" y="340" width="38" height="38" opacity=".85" />
<use href={`#${uid}-girih`} x="324" y="340" width="38" height="38" opacity=".85" />

<g stroke="#2e7d5b" strokeWidth="2.4" fill="none"><path d="M58 0 q6 44-4 84 M332 0 q-6 44 4 84" /></g>
<use href={`#${uid}-melati`} x="40" y="34" width="30" height="30" />
<use href={`#${uid}-melati`} x="34" y="76" width="24" height="24" />
<use href={`#${uid}-melati`} x="320" y="34" width="30" height="30" />
<use href={`#${uid}-melati`} x="332" y="76" width="24" height="24" />
</g>
</svg>


<svg className={`${styles.bingkai}`} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
<rect x="14" y="14" width="362" height="816" rx="26" fill="none" stroke="#e3c565" strokeWidth="2" />
<rect x="24" y="24" width="342" height="796" rx="20" fill="none" stroke="#e3c565" strokeWidth="1" opacity=".6" />
<use href={`#${uid}-girih`} x="4" y="4" width="40" height="40" /><use href={`#${uid}-girih`} x="346" y="4" width="40" height="40" />
<use href={`#${uid}-girih`} x="4" y="800" width="40" height="40" /><use href={`#${uid}-girih`} x="346" y="800" width="40" height="40" />
<use href={`#${uid}-girih`} x="175" y="2" width="40" height="40" /><use href={`#${uid}-girih`} x="175" y="802" width="40" height="40" />
</svg>


<div className={`${styles.panel}`}>
<svg className={`${styles.panelSvg}`} viewBox="0 0 300 430" aria-hidden="true">
<ellipse cx="150" cy="222" rx="140" ry="200" fill="#fdf8e6" />
<ellipse cx="150" cy="222" rx="140" ry="200" fill="none" stroke="#b98a1e" strokeWidth="3" />
<ellipse cx="150" cy="222" rx="126" ry="186" fill="none" stroke="#0e5c44" strokeWidth="1.8" />
<ellipse cx="150" cy="222" rx="116" ry="176" fill="none" stroke="#e3c565" strokeWidth="1.2" strokeDasharray="3 6" />
<use href={`#${uid}-girih`} x="132" y="2" width="36" height="36" />
<use href={`#${uid}-melati`} x="98" y="22" width="26" height="26" />
<use href={`#${uid}-melati`} x="176" y="22" width="26" height="26" />
<use href={`#${uid}-girih`} x="130" y="384" width="40" height="40" />
<use href={`#${uid}-girih`} x="8" y="202" width="34" height="34" />
<use href={`#${uid}-girih`} x="258" y="202" width="34" height="34" />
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
<rect width="390" height="844" fill="#062e22" />
<circle cx="195" cy="330" r="220" fill={`url(#${uid}-pijar)`} opacity=".5" />
<g opacity=".16" fill="none" stroke="#cfe3d2" strokeWidth="3">
<path d="M132 560 V320 Q132 200 195 168 Q258 200 258 320 V560" />
<path d="M52 560 V340 Q52 246 104 218 M338 560 V340 Q338 246 286 218" />
<path d="M-6 560 V360 Q-6 280 40 250 M396 560 V360 Q396 280 350 250" />
</g>
<g opacity=".5">
<use href={`#${uid}-girih`} x="26" y="96" width="36" height="36" /><use href={`#${uid}-girih`} x="328" y="96" width="36" height="36" />
<use href={`#${uid}-girih`} x="26" y="470" width="36" height="36" /><use href={`#${uid}-girih`} x="328" y="470" width="36" height="36" />
</g>
<use href={`#${uid}-melati`} x="18" y="150" width="30" height="30" opacity=".9" />
<use href={`#${uid}-melati`} x="342" y="150" width="30" height="30" opacity=".9" />
<use href={`#${uid}-melati`} x="24" y="540" width="26" height="26" opacity=".8" />
<use href={`#${uid}-melati`} x="340" y="540" width="26" height="26" opacity=".8" />
<g id={`${uid}-girihBawah`}><use href={`#${uid}-girih`} x="14" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="45" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="76" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="107" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="138" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="169" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="200" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="231" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="262" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="293" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="324" y="796" width="28" height="28" opacity=".85" /><use href={`#${uid}-girih`} x="355" y="796" width="28" height="28" opacity=".85" /></g>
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
