"use client";

/**
 * Editorial Gading — porting prototipe final yang disetujui user
 * (Space prototipe-animasi-editorial-gading): majalah edisi khusus
 * gatefold gading tersegel belly band di meja editor engraving,
 * belly band lepas lebih dulu, gatefold membuka, kamera masuk ke
 * atelier di dalam spread, kupu-kupu kertas melintas, panel oval
 * mendarat terakhir. Aset SVG/CSS dan timeline beat ±17 detik di
 * bawah adalah prototipe apa adanya; komponen ini hanya mengikatnya
 * ke data undangan (nama/tanggal/kota/tamu) dan fase engine
 * (cover/playing/settled). Panel oval prototipe yang sengaja kosong
 * diisi monogram, eyebrow, nama, tanggal, dan kota.
 */

import { useEffect, useId, useRef, type RefObject } from "react";
import styles from "./editorial.module.css";

export type EditorialPhase = "cover" | "playing" | "settled";

export interface EditorialStageProps {
  phase: EditorialPhase;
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

/** Kelas beat prototipe (kumulatif, persis BEATS di prototipe). */
const BEATS: Record<string, string[]> = {
  cover: [],
  band: [styles.sBand],
  gate: [styles.sBand, styles.sGate],
  camera: [styles.sBand, styles.sGate, styles.sCam],
  butterfly: [styles.sBand, styles.sGate, styles.sCam, styles.sFly],
  panel: [styles.sBand, styles.sGate, styles.sCam, styles.sFly, styles.sPanel],
  settled: [styles.sBand, styles.sGate, styles.sCam, styles.sFly, styles.sPanel, styles.sSettled],
};
const ALL_BEAT_CLASSES = [styles.sAnti, styles.sBand, styles.sGate, styles.sCam, styles.sFly, styles.sPanel, styles.sSettled];

function setBeat(root: HTMLElement, name: string, playing: boolean) {
  root.classList.toggle(styles.sPlaying, playing);
  ALL_BEAT_CLASSES.forEach((c) => root.classList.remove(c));
  // Restart penerbangan kupu-kupu seperti prototipe.
  void root.offsetWidth;
  BEATS[name].forEach((c) => root.classList.add(c));
}

export function EditorialStage(props: EditorialStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = useRef<HTMLElement>(null);
  const { phase, headingRef } = props;
  const mono = props.monogram.replace(/\s*&\s*/, "·");
  const coverYear = props.displayDate.match(/\d{4}/)?.[0] ?? "2027";
  const coverDateLine = [props.day, props.displayDate, props.city].filter(Boolean).join(" · ");
  // Nama/baris tanggal panjang dikecilkan agar cover tetap seimbang
  // seperti prototipe (ukuran dasar persis prototipe untuk nama pendek).
  const coverNameLen = props.brideName.length + props.groomName.length + 3;
  const coverNameSize = `${Math.min(7.2, 92 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;
  const coverDateSize = `${Math.min(2.05, 58 / Math.max(coverDateLine.length, 1)).toFixed(2)}cqw`;
  const panelNameLen = Math.max(props.brideName.length, props.groomName.length, 1);
  const panelNameSize = `${Math.min(12.5, 62 / panelNameLen).toFixed(2)}cqw`;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (phase === "cover") { setBeat(root, "cover", false); return; }
    if (phase === "settled") { setBeat(root, "settled", false); return; }
    // playing: timeline prototipe ±17 detik apa adanya.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setBeat(root, "settled", false);
      return;
    }
    setBeat(root, "cover", true);
    const timers: number[] = [];
    timers.push(window.setTimeout(() => root.classList.add(styles.sAnti), 700));
    const schedule: Array<[string, number]> = [
      ["band", 1400],
      ["gate", 3900],
      ["camera", 7600],
      ["butterfly", 11200],
      ["panel", 14900],
      ["settled", 16800],
    ];
    schedule.forEach(([beat, at]) => {
      timers.push(window.setTimeout(() => setBeat(root, beat, true), at));
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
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


          {/* ======== OUTER WORLD: editor's desk, engraved ======== */}
          <svg className={styles.outer} viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}-wallG`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f8f0dc"/><stop offset=".6" stopColor="#f1e4c6"/><stop offset="1" stopColor="#e7d6ae"/>
              </linearGradient>
              <linearGradient id={`${uid}-glassG`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff8e2"/><stop offset=".55" stopColor="#f3e5bd"/><stop offset="1" stopColor="#e2cd97"/>
              </linearGradient>
              <linearGradient id={`${uid}-deskG`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#e9d9b4"/><stop offset=".14" stopColor="#dfca9c"/><stop offset="1" stopColor="#c8ab72"/>
              </linearGradient>
              <pattern id={`${uid}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" fill="none"/><line x1="0" y1="0" x2="0" y2="7" stroke="#8c6a35" strokeWidth="1.1" opacity=".55"/>
              </pattern>
              <pattern id={`${uid}-cross`} width="8" height="8" patternUnits="userSpaceOnUse">
                <path d="M0 8L8 0M0 0L8 8" stroke="#8c6a35" strokeWidth=".9" opacity=".5"/>
              </pattern>
              <pattern id={`${uid}-dots`} width="9" height="9" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.3" fill="#8c6a35" opacity=".5"/>
              </pattern>
              {/* one engraved leaf, reused everywhere */}
              <g id={`${uid}-leaf`}>
                <path d="M0 0 C16 -20 40 -26 62 -18 C50 4 26 12 0 0Z" fill="#e9d9b4" stroke="#6f4f24" strokeWidth="2.2"/>
                <path d="M3 -1 C22 -8 42 -13 59 -17" fill="none" stroke="#6f4f24" strokeWidth="1.6"/>
                <path d="M16 -5 l-3 -9M30 -9 l-2 -10M44 -13 l-1 -9M18 -3 l6 6M34 -7 l6 5" stroke="#8c6a35" strokeWidth="1.2" fill="none"/>
              </g>
              {/* one paper flower, reused everywhere */}
              <g id={`${uid}-flower`}>
                <g fill="#fbf3de" stroke="#6f4f24" strokeWidth="2">
                  <ellipse cx="0" cy="-17" rx="9" ry="17"/>
                  <ellipse cx="0" cy="-17" rx="9" ry="17" transform="rotate(60)"/>
                  <ellipse cx="0" cy="-17" rx="9" ry="17" transform="rotate(120)"/>
                  <ellipse cx="0" cy="-17" rx="9" ry="17" transform="rotate(180)"/>
                  <ellipse cx="0" cy="-17" rx="9" ry="17" transform="rotate(240)"/>
                  <ellipse cx="0" cy="-17" rx="9" ry="17" transform="rotate(300)"/>
                </g>
                <circle r="8.5" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="2"/>
                <circle r="3" fill="#8c6a35"/>
              </g>
            </defs>

            <rect width="400" height="800" fill={`url(#${uid}-wallG)`}/>
            <rect width="400" height="560" fill={`url(#${uid}-hatch)`} opacity=".16"/>

            {/* arched window, morning light */}
            <g>
              <path d="M34 452 V150 a56 56 0 0 1 112 0 V452Z" fill={`url(#${uid}-glassG)`} stroke="#6f4f24" strokeWidth="5"/>
              <path d="M46 452 V156 a44 44 0 0 1 88 0 V452" fill="none" stroke="#8c6a35" strokeWidth="2"/>
              <path d="M90 96 V452M34 220h112M34 318h112M34 398h112" stroke="#6f4f24" strokeWidth="3.4"/>
              <circle cx="116" cy="168" r="21" fill="#fff3cf" stroke="#8c6a35" strokeWidth="2"/>
              <g stroke="#8c6a35" strokeWidth="2" opacity=".8">
                <path d="M116 132v-14M142 142l10-10M90 142l-10-10M152 168h14M80 168H66"/>
              </g>
              <path d="M34 452 L60 396 L92 424 L118 388 L146 420 V452Z" fill={`url(#${uid}-hatch)`} opacity=".7"/>
              <path d="M52 470 q10 -9 20 0 q10 -9 20 0" fill="none" stroke="#6f4f24" strokeWidth="2.2" transform="translate(18,-238)"/>
              <path d="M28 452h124l8 16H20Z" fill="#e2cd97" stroke="#6f4f24" strokeWidth="3"/>
              <path d="M40 468 L210 800 H60 L34 560Z" fill="#fff3cf" opacity=".3"/>
              <path d="M120 468 L330 800 H225 L104 512Z" fill="#fff3cf" opacity=".2"/>
            </g>

            {/* shelf of back issues, right */}
            <g stroke="#6f4f24">
              <rect x="250" y="158" width="136" height="8" fill="#a97f42"/>
              <g strokeWidth="2">
                <rect x="256" y="106" width="14" height="52" fill="#8c6a35"/><rect x="272" y="98" width="12" height="60" fill="#e9d9b4"/>
                <rect x="286" y="110" width="15" height="48" fill={`url(#${uid}-hatch)`}/><rect x="303" y="100" width="11" height="58" fill="#6f4f24"/>
                <rect x="316" y="108" width="14" height="50" fill="#f3e5bd"/><rect x="332" y="99" width="12" height="59" fill={`url(#${uid}-cross)`}/>
                <rect x="346" y="109" width="15" height="49" fill="#c8ab72"/><rect x="363" y="102" width="11" height="56" fill="#e9d9b4"/>
              </g>
              <path d="M256 122h14M272 116h12M303 118h11M332 117h12M363 120h11" strokeWidth="2"/>
              <rect x="250" y="262" width="136" height="8" fill="#a97f42"/>
              <g strokeWidth="2">
                <rect x="260" y="216" width="13" height="46" fill="#f3e5bd"/><rect x="275" y="208" width="12" height="54" fill="#8c6a35"/>
                <rect x="289" y="218" width="14" height="44" fill={`url(#${uid}-dots)`}/><rect x="305" y="210" width="11" height="52" fill="#e9d9b4"/>
                <rect x="318" y="217" width="13" height="45" fill="#6f4f24"/><rect x="333" y="209" width="12" height="53" fill={`url(#${uid}-hatch)`}/>
              </g>
              {/* small potted plant on shelf */}
              <g transform="translate(362,262)">
                <path d="M-13 0 h26 l-4 22 h-18Z" fill="#c8ab72" strokeWidth="2.4"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(-4,-6) rotate(-128) scale(.62)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(4,-6) rotate(-52) scale(.62)"/>
                <use href={`#${uid}-flower`} width="34" height="34" transform="translate(0,-34) scale(.55)"/>
              </g>
            </g>

            {/* hanging proof sheets on a string */}
            <g>
              <path d="M186 66 C250 52 330 52 396 64" fill="none" stroke="#8c6a35" strokeWidth="2.4"/>
              <g transform="rotate(-2 222 132)">
                <rect x="196" y="66" width="52" height="124" fill="#fffaf0" stroke="#8c6a35" strokeWidth="2"/>
                <rect x="204" y="76" width="36" height="32" fill={`url(#${uid}-hatch)`}/>
                <path d="M204 118h36M204 128h36M204 138h27M204 152h36M204 162h36M204 172h22" stroke="#b39b6b" strokeWidth="3.2"/>
              </g>
              <g transform="rotate(1.6 344 360)">
                <rect x="318" y="300" width="50" height="118" fill="#fffaf0" stroke="#8c6a35" strokeWidth="2"/>
                <path d="M326 312h34M326 322h34M326 332h24" stroke="#b39b6b" strokeWidth="3.2"/>
                <rect x="326" y="342" width="34" height="28" fill={`url(#${uid}-dots)`}/>
                <path d="M326 380h34M326 390h34M326 400h20" stroke="#b39b6b" strokeWidth="3.2"/>
              </g>
              <circle cx="222" cy="63" r="4" fill="#6f4f24"/><circle cx="344" cy="58" r="4" fill="#6f4f24"/>
            </g>

            {/* desk surface */}
            <rect x="0" y="566" width="400" height="234" fill={`url(#${uid}-deskG)`}/>
            <rect x="0" y="566" width="400" height="6" fill="#8c6a35"/>
            <rect x="0" y="572" width="400" height="228" fill={`url(#${uid}-hatch)`} opacity=".14"/>
            <path d="M-10 636 C90 618 180 660 290 642 S390 624 420 636M-10 714 C110 694 220 736 340 714M-10 772 C120 754 260 788 420 766" stroke="#a97f42" strokeWidth="2.2" fill="none" opacity=".7"/>
            <path d="M24 598 C130 590 260 604 388 594" stroke="#f8f0dc" strokeWidth="3" fill="none" opacity=".85"/>

            {/* stacked back issues, left of magazine */}
            <g transform="translate(8,640)" stroke="#6f4f24" strokeWidth="2.4">
              <g transform="rotate(-4 52 60)"><rect x="0" y="52" width="104" height="17" fill="#e9d9b4"/><path d="M6 60h92" stroke="#8c6a35"/></g>
              <g transform="rotate(2.5 52 44)"><rect x="4" y="36" width="98" height="16" fill="#fbf3de"/><path d="M10 44h86" stroke="#8c6a35"/></g>
              <g transform="rotate(-1.5 52 26)"><rect x="8" y="18" width="92" height="17" fill={`url(#${uid}-hatch)`}/><path d="M14 26h80" stroke="#8c6a35"/></g>
            </g>
            {/* ink bottle + quill, right of magazine */}
            <g transform="translate(318,648)" stroke="#6f4f24" strokeWidth="2.4">
              <path d="M6 44 h44 l-5 34 H11Z" fill="#fbf3de"/>
              <rect x="16" y="32" width="24" height="13" fill="#8c6a35"/>
              <ellipse cx="28" cy="32" rx="12" ry="3.6" fill="#3d2a12"/>
              <path d="M30 30 C44 -14 66 -38 84 -48 C80 -18 62 12 36 30Z" fill="#fffaf0"/>
              <path d="M32 28 C48 2 66 -24 82 -45" fill="none" stroke="#8c6a35" strokeWidth="1.8"/>
              <path d="M44 8 l14 -3M54 -8 l13 -4M64 -24 l11 -5" stroke="#8c6a35" strokeWidth="1.4" fill="none"/>
            </g>
            {/* loose proof sheet bottom right */}
            <g transform="rotate(6 356 764)">
              <rect x="300" y="716" width="112" height="96" fill="#fffaf0" stroke="#8c6a35" strokeWidth="2"/>
              <path d="M312 734h88M312 748h88M312 762h64M312 780h88M312 794h52" stroke="#c9b98f" strokeWidth="3.4"/>
            </g>
          </svg>
          <div className={styles.lightShaft} aria-hidden="true"></div>
          <span className={styles.dust} style={{left:"22%", top:"30%"}}></span>
          <span className={styles.dust} style={{left:"64%", top:"22%", animationDelay:"2.2s"}}></span>
          <span className={styles.dust} style={{left:"78%", top:"44%", animationDelay:"4s"}}></span>
          <span className={styles.dust} style={{left:"36%", top:"58%", animationDelay:"1.2s"}}></span>

          {/* ======== MAGAZINE ======== */}
          <div className={styles.scene}>
            <div className={styles.magWrap} id={`${uid}-magWrap`}>
              <div className={styles.magShadow} aria-hidden="true"></div>
              <div className={styles.magazine}>
                <div className={styles.pageBlock} aria-hidden="true"></div>
                <div className={styles.spine} aria-hidden="true"></div>

                {/* inner world: the atelier inside the spread */}
                <div className={styles.innerWorld} aria-hidden="true">
                  <svg viewBox="0 0 400 588" preserveAspectRatio="xMidYMid slice">
                    <rect width="400" height="588" fill={`url(#${uid}-wallG)`}/>
                    <rect width="400" height="470" fill={`url(#${uid}-hatch)`} opacity=".15"/>
                    {/* grand arched window */}
                    <g>
                      <path d="M118 402 V150 a82 82 0 0 1 164 0 V402Z" fill={`url(#${uid}-glassG)`} stroke="#6f4f24" strokeWidth="6"/>
                      <path d="M132 402 V156 a68 68 0 0 1 136 0 V402" fill="none" stroke="#8c6a35" strokeWidth="2.2"/>
                      <path d="M200 70 V402M118 196h164M118 286h164M118 356h164" stroke="#6f4f24" strokeWidth="3.6"/>
                      <circle cx="238" cy="150" r="27" fill="#fff3cf" stroke="#8c6a35" strokeWidth="2.2"/>
                      <g stroke="#8c6a35" strokeWidth="2.2" opacity=".85">
                        <path d="M238 106v-16M270 118l12-12M206 118l-12-12M282 150h16M194 150h-16"/>
                      </g>
                      <path d="M118 402 L152 332 L188 368 L222 322 L256 362 L282 336 V402Z" fill={`url(#${uid}-hatch)`} opacity=".75"/>
                      <path d="M140 402 L168 352 L196 380 L228 344 L262 378 L282 358 V402Z" fill={`url(#${uid}-cross)`} opacity=".5"/>
                      <path d="M150 210 q9 -8 18 0 q9 -8 18 0M196 238 q8 -7 16 0 q8 -7 16 0" fill="none" stroke="#6f4f24" strokeWidth="2.2"/>
                      <path d="M108 402h184l10 18H98Z" fill="#e2cd97" stroke="#6f4f24" strokeWidth="3"/>
                      <path d="M132 420 L240 588 H120 L118 470Z" fill="#fff3cf" opacity=".32"/>
                      <path d="M232 420 L360 588 H262 L206 462Z" fill="#fff3cf" opacity=".2"/>
                    </g>
                    {/* tall bookshelves both sides */}
                    <g stroke="#6f4f24" strokeWidth="2">
                      <rect x="14" y="60" width="86" height="360" fill="#f3e5bd"/>
                      <path d="M14 150h86M14 240h86M14 330h86" strokeWidth="4"/>
                      <g>
                        <rect x="20" y="96" width="12" height="54" fill="#8c6a35"/><rect x="34" y="88" width="11" height="62" fill="#e9d9b4"/>
                        <rect x="47" y="100" width="13" height="50" fill={`url(#${uid}-hatch)`}/><rect x="62" y="90" width="11" height="60" fill="#6f4f24"/>
                        <rect x="75" y="98" width="12" height="52" fill="#fbf3de"/>
                        <rect x="20" y="186" width="12" height="54" fill={`url(#${uid}-cross)`}/><rect x="34" y="178" width="11" height="62" fill="#c8ab72"/>
                        <rect x="47" y="190" width="13" height="50" fill="#e9d9b4"/><rect x="62" y="180" width="11" height="60" fill={`url(#${uid}-dots)`}/>
                        <rect x="75" y="188" width="12" height="52" fill="#8c6a35"/>
                        <rect x="20" y="276" width="12" height="54" fill="#fbf3de"/><rect x="34" y="268" width="11" height="62" fill={`url(#${uid}-hatch)`}/>
                        <rect x="47" y="280" width="13" height="50" fill="#6f4f24"/><rect x="62" y="270" width="11" height="60" fill="#e9d9b4"/>
                        <rect x="75" y="278" width="12" height="52" fill={`url(#${uid}-cross)`}/>
                        <rect x="20" y="366" width="12" height="54" fill="#c8ab72"/><rect x="34" y="358" width="11" height="62" fill="#fbf3de"/>
                        <rect x="47" y="370" width="13" height="50" fill={`url(#${uid}-dots)`}/><rect x="62" y="360" width="11" height="60" fill="#8c6a35"/>
                        <rect x="75" y="368" width="12" height="52" fill="#e9d9b4"/>
                      </g>
                      <rect x="300" y="60" width="86" height="360" fill="#f3e5bd"/>
                      <path d="M300 150h86M300 240h86M300 330h86" strokeWidth="4"/>
                      <g>
                        <rect x="306" y="98" width="12" height="52" fill="#e9d9b4"/><rect x="320" y="90" width="11" height="60" fill={`url(#${uid}-hatch)`}/>
                        <rect x="333" y="100" width="13" height="50" fill="#8c6a35"/><rect x="348" y="88" width="11" height="62" fill="#fbf3de"/>
                        <rect x="361" y="96" width="12" height="54" fill="#6f4f24"/>
                        <rect x="306" y="188" width="12" height="52" fill="#8c6a35"/><rect x="320" y="180" width="11" height="60" fill={`url(#${uid}-dots)`}/>
                        <rect x="333" y="190" width="13" height="50" fill="#fbf3de"/><rect x="348" y="178" width="11" height="62" fill={`url(#${uid}-cross)`}/>
                        <rect x="361" y="186" width="12" height="54" fill="#c8ab72"/>
                        <rect x="306" y="278" width="12" height="52" fill={`url(#${uid}-hatch)`}/><rect x="320" y="270" width="11" height="60" fill="#e9d9b4"/>
                        <rect x="333" y="280" width="13" height="50" fill="#c8ab72"/><rect x="348" y="268" width="11" height="62" fill="#8c6a35"/>
                        <rect x="361" y="276" width="12" height="54" fill="#fbf3de"/>
                        <rect x="306" y="368" width="12" height="52" fill="#fbf3de"/><rect x="320" y="360" width="11" height="60" fill="#6f4f24"/>
                        <rect x="333" y="370" width="13" height="50" fill={`url(#${uid}-hatch)`}/><rect x="348" y="358" width="11" height="62" fill="#e9d9b4"/>
                        <rect x="361" y="366" width="12" height="54" fill={`url(#${uid}-dots)`}/>
                      </g>
                      {/* ladder leaning on right shelf */}
                      <g strokeWidth="3.4" fill="none">
                        <path d="M292 452 L330 120M316 452 L354 120"/>
                        <path d="M300 396h24M306 338h24M312 280h24M318 222h24M324 166h24" strokeWidth="2.6"/>
                      </g>
                    </g>
                    {/* hanging lamp */}
                    <g stroke="#6f4f24">
                      <path d="M200 0v64" strokeWidth="3"/>
                      <path d="M164 104 a36 30 0 0 1 72 0Z" fill="#c8ab72" strokeWidth="2.6"/>
                      <path d="M164 104h72" strokeWidth="3"/>
                      <circle cx="200" cy="114" r="9" fill="#fff3cf" strokeWidth="2"/>
                      <g stroke="#8c6a35" strokeWidth="2" opacity=".8">
                        <path d="M176 126 l-12 18M200 130v22M224 126 l12 18"/>
                      </g>
                    </g>
                    {/* floorboards + rug */}
                    <rect x="0" y="452" width="400" height="136" fill={`url(#${uid}-deskG)`}/>
                    <path d="M0 452h400" stroke="#8c6a35" strokeWidth="5"/>
                    <path d="M200 452 L-60 588M200 452 L70 588M200 452 L200 588M200 452 L330 588M200 452 L460 588" stroke="#a97f42" strokeWidth="2" opacity=".7"/>
                    <ellipse cx="200" cy="540" rx="128" ry="34" fill={`url(#${uid}-dots)`} stroke="#8c6a35" strokeWidth="2.4"/>
                    <ellipse cx="200" cy="540" rx="102" ry="25" fill="none" stroke="#8c6a35" strokeWidth="1.6"/>
                    {/* editor's desk inside, open book */}
                    <g stroke="#6f4f24" strokeWidth="2.6">
                      <path d="M96 492 h208 l14 20 H82Z" fill="#e2cd97"/>
                      <path d="M104 512 v52M296 512 v52" strokeWidth="5"/>
                      <path d="M140 492 C166 478 188 478 200 490 C212 478 234 478 260 492 V466 C234 454 212 454 200 464 C188 454 166 454 140 466Z" fill="#fffaf0"/>
                      <path d="M200 464v26" strokeWidth="2"/>
                      <path d="M150 470 C168 462 184 462 194 468M150 480 C168 472 184 472 194 478M206 468 C216 462 232 462 250 470M206 478 C216 472 232 472 250 480" fill="none" stroke="#b39b6b" strokeWidth="2.4"/>
                      {/* desk lamp */}
                      <path d="M116 492 v-34 q0 -14 16 -16" fill="none" strokeWidth="3.4"/>
                      <path d="M124 428 l26 10 -8 18 -24 -8Z" fill="#c8ab72"/>
                      {/* stacked magazines on desk */}
                      <rect x="266" y="476" width="42" height="9" fill="#e9d9b4"/>
                      <rect x="270" y="467" width="36" height="9" fill={`url(#${uid}-hatch)`}/>
                    </g>
                    {/* potted paper plants flanking the desk */}
                    <g transform="translate(52,520)">
                      <path d="M-24 0 h48 l-7 44 h-34Z" fill="#c8ab72" stroke="#6f4f24" strokeWidth="2.6"/>
                      <path d="M-24 10h48" stroke="#6f4f24" strokeWidth="2"/>
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(-6,-4) rotate(-140) scale(1.05)"/>
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(0,-8) rotate(-96) scale(1.15)"/>
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(6,-4) rotate(-42) scale(1.05)"/>
                      <use href={`#${uid}-flower`} width="40" height="40" transform="translate(-20,-62) scale(.8)"/>
                      <use href={`#${uid}-flower`} width="34" height="34" transform="translate(22,-52) scale(.65)"/>
                    </g>
                    <g transform="translate(348,520)">
                      <path d="M-24 0 h48 l-7 44 h-34Z" fill="#c8ab72" stroke="#6f4f24" strokeWidth="2.6"/>
                      <path d="M-24 10h48" stroke="#6f4f24" strokeWidth="2"/>
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(-6,-4) rotate(-138) scale(1.05)"/>
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(0,-8) rotate(-84) scale(1.15)"/>
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(6,-4) rotate(-40) scale(1.05)"/>
                      <use href={`#${uid}-flower`} width="40" height="40" transform="translate(20,-62) scale(.8)"/>
                      <use href={`#${uid}-flower`} width="34" height="34" transform="translate(-22,-52) scale(.65)"/>
                    </g>
                  </svg>
                </div>

                {/* gatefold flaps */}
                <div className={`${styles.flap} ${styles.flapL}`} aria-hidden="true">
                  <div className={`${styles.face} ${styles.front}`}><div className={styles.coverHalf}>
  <div className={styles.cover}>
    <i className={styles.coverFrame}></i><i className={styles.coverFrame2}></i>
    <span className={`${styles.coverSide} ${styles.sideL}`}>Satu edisi saja</span>
    <span className={`${styles.coverSide} ${styles.sideR}`}>Gading · Perunggu</span>
    <div className={styles.coverTop}><span>No. 001</span><span className={styles.coverKicker}>Edisi Khusus</span><span>{coverYear}</span></div>
    <p className={styles.masthead}>{props.eyebrow}</p>
    <i className={styles.coverRule}></i>
    <svg className={styles.emblem} viewBox="0 0 240 162" aria-hidden="true">
      {/* arched window with morning sun, columns, paper foliage, open magazine */}
      <path d="M52 132 V68 a68 68 0 0 1 136 0 V132" fill={`url(#${uid}-glassG)`} stroke="#6f4f24" strokeWidth="2.6"/>
      <path d="M62 132 V72 a58 58 0 0 1 116 0 V132" fill="none" stroke="#8c6a35" strokeWidth="1.6"/>
      <path d="M120 8v124M52 84h136" stroke="#8c6a35" strokeWidth="1.4" opacity=".65"/>
      <g stroke="#8c6a35" strokeWidth="2" opacity=".85">
        <path d="M120 30v-11M143 38l8-8M97 38l-8-8M152 60h11M88 60H77"/>
      </g>
      <circle cx="120" cy="60" r="19" fill="#fff3cf" stroke="#8c6a35" strokeWidth="2"/>
      <circle cx="120" cy="60" r="13.5" fill="none" stroke="#c2ab7d" strokeWidth="1.3"/>
      <path d="M76 92 q6 -5.5 12 0 q6 -5.5 12 0M146 100 q5 -4.5 10 0 q5 -4.5 10 0" fill="none" stroke="#6f4f24" strokeWidth="2"/>
      <path d="M52 132 L84 100 L108 122 L130 102 L156 124 L188 106 V132Z" fill={`url(#${uid}-hatch)`} opacity=".65"/>
      <path d="M72 132 L96 112 L116 128 L138 110 L164 128 L188 116 V132Z" fill={`url(#${uid}-cross)`} opacity=".45"/>
      {/* columns flanking the arch */}
      <g stroke="#6f4f24" strokeWidth="2.2">
        <path d="M38 132V58M46 132V52M32 58h20M32 132h20" fill="none"/>
        <path d="M194 132V52M202 132V58M188 58h20M188 132h20" fill="none"/>
        <circle cx="42" cy="46" r="4.5" fill="#fbf3de"/>
        <circle cx="198" cy="46" r="4.5" fill="#fbf3de"/>
      </g>
      {/* paper foliage tucked into the arch corners */}
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(56,44) rotate(150) scale(.58)"/>
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(184,44) rotate(30) scale(.58)"/>
      <use href={`#${uid}-flower`} width="34" height="34" transform="translate(40,104) scale(.62)"/>
      <use href={`#${uid}-flower`} width="34" height="34" transform="translate(200,104) scale(.62)"/>
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(44,128) rotate(-168) scale(.55)"/>
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(196,128) rotate(-12) scale(.55)"/>
      {/* open magazine at the foot of the arch */}
      <g stroke="#6f4f24" strokeWidth="2.6">
        <path d="M28 152 C60 138 94 138 120 152 C146 138 180 138 212 152 V118 C180 106 146 106 120 118 C94 106 60 106 28 118Z" fill="#fffaf0"/>
        <path d="M120 118v34" strokeWidth="1.8"/>
        <path d="M44 125 C66 116 92 115 108 123M44 138 C66 129 92 128 108 136M132 123 C148 115 174 116 196 125M132 136 C148 128 174 129 196 138" fill="none" stroke="#c2ab7d" strokeWidth="2.2"/>
      </g>
      <circle cx="120" cy="133" r="3.2" fill="#8c6a35"/>
    </svg>
    <p className={styles.coverNames} style={{ fontSize: coverNameSize }}>{props.brideName} <span className={styles.amp}>&amp;</span> {props.groomName}</p>
    <p className={styles.coverDate} style={{ fontSize: coverDateSize }}>{coverDateLine}</p>
    <div className={styles.coverlines}>
      <div className={styles.clL}><b>Akad Pagi</b><span>Di dalam · Hal. 08</span></div>
      <i className={styles.clDia}></i>
      <div className={styles.clR}><b>Resepsi Siang</b><span>Di dalam · Hal. 10</span></div>
    </div>
    <div className={styles.coverFolio}>
      <svg className={styles.barcode} viewBox="0 0 88 34" aria-hidden="true">
        <g fill="#4a3820">
          <rect x="0" y="0" width="3" height="26"/><rect x="6" y="0" width="1.6" height="26"/>
          <rect x="11" y="0" width="4.4" height="26"/><rect x="19" y="0" width="1.6" height="26"/>
          <rect x="24" y="0" width="2.6" height="26"/><rect x="30" y="0" width="5.2" height="26"/>
          <rect x="39" y="0" width="1.6" height="26"/><rect x="44" y="0" width="3.4" height="26"/>
          <rect x="51" y="0" width="1.6" height="26"/><rect x="56" y="0" width="4.6" height="26"/>
          <rect x="64" y="0" width="2.4" height="26"/><rect x="70" y="0" width="1.6" height="26"/>
          <rect x="75" y="0" width="3.8" height="26"/><rect x="82" y="0" width="2.6" height="26"/>
        </g>
        <text x="44" y="33.5" textAnchor="middle" fontSize="7.5" letterSpacing="2.5" fill="#6b5636">001 · {coverYear}</text>
      </svg>
      <span>Vol. I</span>
      <span className={styles.printed}>Dicetak sekali saja</span>
    </div>
  </div>
</div></div>
                  <div className={`${styles.face} ${styles.back}`}><div className={styles.inside}>
                    <p className={styles.kick}>Gatefold · Lipatan kiri</p>
                    <h3>Di Dalam<br/>Edisi Ini</h3>
                    <ul className={styles.toc}>
                      <li>Pembuka <i></i><b>02</b></li>
                      <li>Satu Tenggat <i></i><b>04</b></li>
                      <li>Akad Pagi <i></i><b>08</b></li>
                      <li>Resepsi Siang <i></i><b>10</b></li>
                      <li>Dari Proof Pertama <i></i><b>12</b></li>
                      <li>Penutup <i></i><b>16</b></li>
                    </ul>
                    <p className={styles.foot}>Satu edisi, satu hari,<br/>untuk orang-orang terdekat.</p>
                  </div></div>
                </div>
                <div className={`${styles.flap} ${styles.flapR}`} aria-hidden="true">
                  <div className={`${styles.face} ${styles.front}`}><div className={styles.coverHalf}>
  <div className={styles.cover}>
    <i className={styles.coverFrame}></i><i className={styles.coverFrame2}></i>
    <span className={`${styles.coverSide} ${styles.sideL}`}>Satu edisi saja</span>
    <span className={`${styles.coverSide} ${styles.sideR}`}>Gading · Perunggu</span>
    <div className={styles.coverTop}><span>No. 001</span><span className={styles.coverKicker}>Edisi Khusus</span><span>{coverYear}</span></div>
    <p className={styles.masthead}>{props.eyebrow}</p>
    <i className={styles.coverRule}></i>
    <svg className={styles.emblem} viewBox="0 0 240 162" aria-hidden="true">
      {/* arched window with morning sun, columns, paper foliage, open magazine */}
      <path d="M52 132 V68 a68 68 0 0 1 136 0 V132" fill={`url(#${uid}-glassG)`} stroke="#6f4f24" strokeWidth="2.6"/>
      <path d="M62 132 V72 a58 58 0 0 1 116 0 V132" fill="none" stroke="#8c6a35" strokeWidth="1.6"/>
      <path d="M120 8v124M52 84h136" stroke="#8c6a35" strokeWidth="1.4" opacity=".65"/>
      <g stroke="#8c6a35" strokeWidth="2" opacity=".85">
        <path d="M120 30v-11M143 38l8-8M97 38l-8-8M152 60h11M88 60H77"/>
      </g>
      <circle cx="120" cy="60" r="19" fill="#fff3cf" stroke="#8c6a35" strokeWidth="2"/>
      <circle cx="120" cy="60" r="13.5" fill="none" stroke="#c2ab7d" strokeWidth="1.3"/>
      <path d="M76 92 q6 -5.5 12 0 q6 -5.5 12 0M146 100 q5 -4.5 10 0 q5 -4.5 10 0" fill="none" stroke="#6f4f24" strokeWidth="2"/>
      <path d="M52 132 L84 100 L108 122 L130 102 L156 124 L188 106 V132Z" fill={`url(#${uid}-hatch)`} opacity=".65"/>
      <path d="M72 132 L96 112 L116 128 L138 110 L164 128 L188 116 V132Z" fill={`url(#${uid}-cross)`} opacity=".45"/>
      {/* columns flanking the arch */}
      <g stroke="#6f4f24" strokeWidth="2.2">
        <path d="M38 132V58M46 132V52M32 58h20M32 132h20" fill="none"/>
        <path d="M194 132V52M202 132V58M188 58h20M188 132h20" fill="none"/>
        <circle cx="42" cy="46" r="4.5" fill="#fbf3de"/>
        <circle cx="198" cy="46" r="4.5" fill="#fbf3de"/>
      </g>
      {/* paper foliage tucked into the arch corners */}
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(56,44) rotate(150) scale(.58)"/>
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(184,44) rotate(30) scale(.58)"/>
      <use href={`#${uid}-flower`} width="34" height="34" transform="translate(40,104) scale(.62)"/>
      <use href={`#${uid}-flower`} width="34" height="34" transform="translate(200,104) scale(.62)"/>
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(44,128) rotate(-168) scale(.55)"/>
      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(196,128) rotate(-12) scale(.55)"/>
      {/* open magazine at the foot of the arch */}
      <g stroke="#6f4f24" strokeWidth="2.6">
        <path d="M28 152 C60 138 94 138 120 152 C146 138 180 138 212 152 V118 C180 106 146 106 120 118 C94 106 60 106 28 118Z" fill="#fffaf0"/>
        <path d="M120 118v34" strokeWidth="1.8"/>
        <path d="M44 125 C66 116 92 115 108 123M44 138 C66 129 92 128 108 136M132 123 C148 115 174 116 196 125M132 136 C148 128 174 129 196 138" fill="none" stroke="#c2ab7d" strokeWidth="2.2"/>
      </g>
      <circle cx="120" cy="133" r="3.2" fill="#8c6a35"/>
    </svg>
    <p className={styles.coverNames} style={{ fontSize: coverNameSize }}>{props.brideName} <span className={styles.amp}>&amp;</span> {props.groomName}</p>
    <p className={styles.coverDate} style={{ fontSize: coverDateSize }}>{coverDateLine}</p>
    <div className={styles.coverlines}>
      <div className={styles.clL}><b>Akad Pagi</b><span>Di dalam · Hal. 08</span></div>
      <i className={styles.clDia}></i>
      <div className={styles.clR}><b>Resepsi Siang</b><span>Di dalam · Hal. 10</span></div>
    </div>
    <div className={styles.coverFolio}>
      <svg className={styles.barcode} viewBox="0 0 88 34" aria-hidden="true">
        <g fill="#4a3820">
          <rect x="0" y="0" width="3" height="26"/><rect x="6" y="0" width="1.6" height="26"/>
          <rect x="11" y="0" width="4.4" height="26"/><rect x="19" y="0" width="1.6" height="26"/>
          <rect x="24" y="0" width="2.6" height="26"/><rect x="30" y="0" width="5.2" height="26"/>
          <rect x="39" y="0" width="1.6" height="26"/><rect x="44" y="0" width="3.4" height="26"/>
          <rect x="51" y="0" width="1.6" height="26"/><rect x="56" y="0" width="4.6" height="26"/>
          <rect x="64" y="0" width="2.4" height="26"/><rect x="70" y="0" width="1.6" height="26"/>
          <rect x="75" y="0" width="3.8" height="26"/><rect x="82" y="0" width="2.6" height="26"/>
        </g>
        <text x="44" y="33.5" textAnchor="middle" fontSize="7.5" letterSpacing="2.5" fill="#6b5636">001 · {coverYear}</text>
      </svg>
      <span>Vol. I</span>
      <span className={styles.printed}>Dicetak sekali saja</span>
    </div>
  </div>
</div></div>
                  <div className={`${styles.face} ${styles.back}`}><div className={styles.inside}>
                    <p className={styles.kick}>Gatefold · Lipatan kanan</p>
                    <svg className={styles.orn} viewBox="0 0 100 60" aria-hidden="true">
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(48,44) rotate(180) scale(.72)"/>
                      <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(52,44) scale(.72)"/>
                      <use href={`#${uid}-flower`} width="40" height="40" transform="translate(50,26) scale(.72)"/>
                    </svg>
                    <p className={styles.colophon}><b>Kolofon</b><br/>Dicetak di atas kertas gading,<br/>diikat belly band,<br/>dibuka pertama kali oleh Anda.</p>
                    <p className={styles.foot} style={{textAlign:"center"}}>Edisi Khusus</p>
                  </div></div>
                </div>

              </div>
            </div>
          </div>

          {/* belly band: guest name + Buka Undangan, bottom-anchored like the other templates */}
          <div className={styles.band} inert={phase !== "cover"} aria-hidden={phase !== "cover"}>
            <p className={styles.bandTo}>Kepada Yth. Bapak / Ibu / Saudara/i</p>
            <p className={styles.guest}>{props.guestName}</p>
            <button className={styles.openBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onOpen(); }}>Buka Undangan</button>
          </div>

          {/* ======== FOREGROUND paper foliage ======== */}
          <div className={styles.foliage} aria-hidden="true">
            <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice">
              <g className={styles.swayL}>
                <path d="M-6 806 C26 720 30 640 12 556" fill="none" stroke="#6f4f24" strokeWidth="4"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(16,760) rotate(-24) scale(1.7)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(24,700) rotate(-58) scale(1.55)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(22,640) rotate(-96) scale(1.4)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(14,586) rotate(-128) scale(1.2)"/>
                <use href={`#${uid}-flower`} width="64" height="64" transform="translate(66,712) scale(1.2)"/>
                <use href={`#${uid}-flower`} width="48" height="48" transform="translate(44,608) scale(.9)"/>
                <circle cx="84" cy="664" r="7" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="2"/>
                <circle cx="52" cy="782" r="6" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="2"/>
              </g>
              <g className={styles.swayR}>
                <path d="M406 806 C374 720 370 640 388 556" fill="none" stroke="#6f4f24" strokeWidth="4"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(384,760) rotate(204) scale(1.7)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(376,700) rotate(238) scale(1.55)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(378,640) rotate(276) scale(1.4)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(386,586) rotate(308) scale(1.2)"/>
                <use href={`#${uid}-flower`} width="64" height="64" transform="translate(334,712) scale(1.2)"/>
                <use href={`#${uid}-flower`} width="48" height="48" transform="translate(356,608) scale(.9)"/>
                <circle cx="316" cy="664" r="7" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="2"/>
                <circle cx="348" cy="782" r="6" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="2"/>
              </g>
              {/* small top-corner sprigs */}
              <g opacity=".9">
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(6,26) rotate(38) scale(1.05)"/>
                <use href={`#${uid}-flower`} width="40" height="40" transform="translate(44,20) scale(.7)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(394,26) rotate(142) scale(1.05)"/>
                <use href={`#${uid}-flower`} width="40" height="40" transform="translate(356,20) scale(.7)"/>
              </g>
            </svg>
          </div>

          {/* ======== EMPTY OVAL PANEL ======== */}
          <section className={styles.panelWrap} aria-label="Panel nama mempelai" aria-hidden={phase === "cover"}>
            <div className={styles.oval}>
              <svg className={styles.crest} viewBox="0 0 120 52">
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(56,40) rotate(168) scale(.8)"/>
                <use href={`#${uid}-leaf`} width="62" height="30" transform="translate(64,40) rotate(12) scale(.8)"/>
                <use href={`#${uid}-flower`} width="44" height="44" transform="translate(60,24) scale(.85)"/>
              </svg>
              <svg className={styles.footOrn} viewBox="0 0 80 34">
                <path d="M4 17h24M52 17h24" stroke="#6f4f24" strokeWidth="2"/>
                <rect x="33" y="10" width="14" height="14" transform="rotate(45 40 17)" fill="#fbf3de" stroke="#6f4f24" strokeWidth="2"/>
                <circle cx="40" cy="17" r="2.6" fill="#8c6a35"/>
              </svg>
              <div className={styles.panelContent}>
                <p className={styles.panelMono} aria-hidden="true">{mono}</p>
                <p className={styles.panelEyebrow}>{props.eyebrow}</p>
                <h2 ref={headingRef} tabIndex={-1} className={styles.panelNames} style={{ fontSize: panelNameSize }} aria-label={`${props.brideName} dan ${props.groomName}`}>
                  <span aria-hidden="true">{props.brideName}</span>
                  <span className={styles.amp} aria-hidden="true">&amp;</span>
                  <span aria-hidden="true">{props.groomName}</span>
                </h2>
                <i className={styles.panelRule} aria-hidden="true"></i>
                <p className={styles.panelDate}>{props.day} · {props.displayDate}</p>
                {props.city ? <p className={styles.panelCity}>{props.city}</p> : null}
                {props.showQrButton ? (
                  <button type="button" className={styles.qrBtn} onClick={(e) => { e.stopPropagation(); props.onShowQr(); }}>Tampilkan QR Check-in</button>
                ) : null}
              </div>
            </div>
          </section>

          {/* ======== PAPER BUTTERFLY ======== */}
          <div className={styles.butterfly} aria-hidden="true">
            <svg viewBox="0 0 120 96">
              <g className={styles.wingL}>
                <path d="M58 44 C34 8 8 2 6 22 C4 40 30 50 56 50Z" fill="#f3e5bd" stroke="#6f4f24" strokeWidth="2.6"/>
                <path d="M56 52 C32 52 12 62 18 78 C23 92 46 84 57 62Z" fill="#e9d9b4" stroke="#6f4f24" strokeWidth="2.6"/>
                <path d="M54 46 C38 30 24 22 12 22M54 50 C38 46 24 44 12 40M54 56 C40 62 30 70 24 80" fill="none" stroke="#8c6a35" strokeWidth="1.7"/>
                <circle cx="26" cy="30" r="7" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="2"/>
                <circle cx="34" cy="70" r="5" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="1.8"/>
              </g>
              <g className={styles.wingR}>
                <path d="M62 44 C86 8 112 2 114 22 C116 40 90 50 64 50Z" fill="#f3e5bd" stroke="#6f4f24" strokeWidth="2.6"/>
                <path d="M64 52 C88 52 108 62 102 78 C97 92 74 84 63 62Z" fill="#e9d9b4" stroke="#6f4f24" strokeWidth="2.6"/>
                <path d="M66 46 C82 30 96 22 108 22M66 50 C82 46 96 44 108 40M66 56 C80 62 90 70 96 80" fill="none" stroke="#8c6a35" strokeWidth="1.7"/>
                <circle cx="94" cy="30" r="7" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="2"/>
                <circle cx="86" cy="70" r="5" fill={`url(#${uid}-dots)`} stroke="#6f4f24" strokeWidth="1.8"/>
              </g>
              <ellipse cx="60" cy="54" rx="5" ry="24" fill="#6f4f24"/>
              <circle cx="60" cy="28" r="6" fill="#6f4f24"/>
              <path d="M57 23 C48 10 40 6 32 6M63 23 C72 10 80 6 88 6" fill="none" stroke="#6f4f24" strokeWidth="2.2"/>
              <circle cx="31" cy="6" r="3" fill="#8c6a35"/><circle cx="89" cy="6" r="3" fill="#8c6a35"/>
            </svg>
          </div>

          <div className={styles.grain} aria-hidden="true"></div>
          <p className={styles.scrollHint} aria-hidden="true">Gulir ke bawah</p>
          <button className={styles.skipBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onSkip(); }}>Lewati</button>
    </section>
  );
}
