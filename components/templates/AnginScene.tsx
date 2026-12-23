"use client";

/**
 * Angin Samudra — Original Coastal Copperplate Engraving Scene.
 * Uses 2 bespoke 9:16 engraving plates under /public/templates/angin-samudra/:
 *   - landscape.webp (cotton-white sky, limestone cliffs, chapel, sailboats, terracotta lighthouse)
 *   - frame.webp (compass-rose arc, olive/sea-oats border, terracotta coral & shells)
 *
 * Unique coastal choreography (~7.8s, completely distinct from Sogan & VintageStage):
 * 1. Cover text lifts upward like sea fog while cover monogram dissolves softly.
 * 2. Twin diagonal sea-breeze mist veils sweep outward left/right across the bay.
 * 3. Smooth panoramic bay glide + gentle zoom; lighthouse beacon & sea glints awaken.
 * 4. Botanical & compass border frame blooms softly inward while 2 seagulls cross the sky.
 * 5. Notched architectural maritime cartouche draws itself (pathLength={100}, navy + terracotta)
 *    in the clean upper sky, leaving the lighthouse, sailboats, chapel & sea unobstructed below.
 */

import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type RefObject,
} from "react";
import Image from "next/image";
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

const TOTAL = 7.8;

const SEA_GLINTS = [
  { left: "12%", top: "18%", width: "26px", delay: "0s", dur: "4.6s" },
  { left: "46%", top: "32%", width: "34px", delay: "1.4s", dur: "5.2s" },
  { left: "72%", top: "24%", width: "22px", delay: "2.3s", dur: "4.4s" },
  { left: "26%", top: "58%", width: "36px", delay: "0.7s", dur: "5.6s" },
  { left: "62%", top: "64%", width: "28px", delay: "2.9s", dur: "4.2s" },
  { left: "38%", top: "78%", width: "42px", delay: "1.8s", dur: "5.0s" },
  { left: "8%", top: "84%", width: "24px", delay: "3.2s", dur: "4.8s" },
  { left: "78%", top: "80%", width: "30px", delay: "0.4s", dur: "5.4s" },
] as const;

const MIST_MOTES = [
  { left: "14%", top: "82%", size: 4, delay: "0s", dur: "8.2s" },
  { left: "28%", top: "88%", size: 3, delay: "1.5s", dur: "9.4s" },
  { left: "48%", top: "76%", size: 4.5, delay: "0.6s", dur: "7.8s" },
  { left: "66%", top: "86%", size: 3.5, delay: "2.2s", dur: "8.8s" },
  { left: "84%", top: "74%", size: 4, delay: "1.1s", dur: "7.6s" },
  { left: "20%", top: "52%", size: 3, delay: "2.9s", dur: "9.2s" },
  { left: "76%", top: "48%", size: 4, delay: "1.7s", dur: "8.4s" },
  { left: "58%", top: "62%", size: 3.5, delay: "3.4s", dur: "8.6s" },
] as const;

const CARTOUCHE_OUTER =
  "M 14 2 L 286 2 L 298 14 L 298 206 L 286 218 L 14 218 L 2 206 L 2 14 Z";
const CARTOUCHE_INNER =
  "M 18 8 L 282 8 L 292 18 L 292 202 L 282 212 L 18 212 L 8 202 L 8 18 Z";

interface StageRefs {
  root: HTMLElement;
  cover: HTMLDivElement | null;
  breezeL: HTMLDivElement | null;
  breezeR: HTMLDivElement | null;
  landscape: HTMLDivElement | null;
  frame: HTMLDivElement | null;
  gulls: Array<HTMLDivElement | null>;
  cartouche: HTMLDivElement | null;
  borderOuter: SVGPathElement | null;
  borderInner: SVGPathElement | null;
  crestTop: HTMLDivElement | null;
  crestBottom: HTMLDivElement | null;
  panelText: HTMLDivElement | null;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function seg(t: number, a: number, b: number) {
  return clamp01((t - a) / (b - a));
}
function easeInOut(p: number) {
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}
function easeOut(p: number) {
  return 1 - Math.pow(1 - p, 3);
}

function apply(t: number, r: StageRefs) {
  const W = r.root.clientWidth || 390;
  const H = r.root.clientHeight || 694;

  /* 1. Cover lifts smoothly upward like morning coastal mist */
  const cp = easeInOut(seg(t, 0, 1.0));
  if (r.cover) {
    r.cover.style.transform = `translate3d(0, ${(-cp * 5).toFixed(2)}%, 0) scale(${(1 + cp * 0.025).toFixed(3)})`;
    r.cover.style.opacity = String(1 - cp);
    r.cover.style.pointerEvents = cp > 0.25 ? "none" : "auto";
    r.cover.style.visibility = cp >= 1 ? "hidden" : "visible";
  }

  /* 2. Twin diagonal sea-breeze mist veils sweep outward */
  const bp = seg(t, 0.2, 2.7);
  const bOp = Math.sin(bp * Math.PI) * 0.9;
  const bShift = easeInOut(bp) * 112;
  if (r.breezeL) {
    r.breezeL.style.opacity = String(bOp.toFixed(3));
    r.breezeL.style.transform = `translate3d(${(-bShift).toFixed(2)}%, 0, 0)`;
  }
  if (r.breezeR) {
    r.breezeR.style.opacity = String(bOp.toFixed(3));
    r.breezeR.style.transform = `translate3d(${bShift.toFixed(2)}%, 0, 0)`;
  }

  /* 3. Smooth panoramic bay glide & zoom toward the terracotta lighthouse */
  const cam = easeInOut(seg(t, 0.7, 4.6));
  if (r.landscape) {
    r.landscape.style.transform = `scale(${(1.0 + cam * 0.085).toFixed(3)}) translate3d(${(-cam * 1.4).toFixed(2)}%, ${(-cam * 1.2).toFixed(2)}%, 0)`;
  }

  /* 4. Original botanical & nautical border blooms softly inward */
  const fp = easeOut(seg(t, 2.2, 4.8));
  if (r.frame) {
    r.frame.style.opacity = String(fp);
    r.frame.style.transform = `scale(${(1.08 - fp * 0.08).toFixed(3)})`;
  }

  /* 5. Two delicate engraved seagulls glide across the crisp sky */
  const gullSpecs = [
    { start: 1.9, end: 5.7, x0: 1.04, y0: 0.28, cx: 0.52, cy: 0.14, x1: -0.1, y1: 0.21, s: 1.0 },
    { start: 2.7, end: 6.4, x0: 1.08, y0: 0.4, cx: 0.62, cy: 0.24, x1: -0.02, y1: 0.11, s: 0.74 },
  ];
  r.gulls.forEach((el, i) => {
    if (!el) return;
    const spec = gullSpecs[i];
    const gp = seg(t, spec.start, spec.end);
    if (gp > 0 && gp < 1) {
      const q = 1 - gp;
      const x = (q * q * spec.x0 + 2 * q * gp * spec.cx + gp * gp * spec.x1) * W;
      const y = (q * q * spec.y0 + 2 * q * gp * spec.cy + gp * gp * spec.y1) * H;
      el.style.opacity = String(Math.min(1, gp * 5, (1 - gp) * 5) * 0.86);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${spec.s})`;
    } else {
      el.style.opacity = "0";
    }
  });

  /* 6. Chamfered maritime cartouche draws cleanly in upper cotton sky */
  const cardIn = easeOut(seg(t, 4.3, 5.5));
  const drawOuter = easeInOut(seg(t, 4.6, 6.5));
  const drawInner = easeInOut(seg(t, 4.85, 6.8));
  const crestIn = easeOut(seg(t, 6.2, 7.2));
  const textIn = easeOut(seg(t, 5.2, 6.8));

  if (r.cartouche) {
    r.cartouche.style.opacity = String(cardIn);
    r.cartouche.style.transform = `translate3d(0, ${((1 - cardIn) * 16).toFixed(1)}px, 0) scale(${(0.95 + cardIn * 0.05).toFixed(3)})`;
  }
  if (r.borderOuter) {
    r.borderOuter.style.strokeDashoffset = String((100 * (1 - drawOuter)).toFixed(2));
  }
  if (r.borderInner) {
    r.borderInner.style.strokeDashoffset = String((100 * (1 - drawInner)).toFixed(2));
  }
  if (r.crestTop) {
    r.crestTop.style.opacity = String(crestIn);
    r.crestTop.style.transform = `translate(-50%, -48%) scale(${(0.62 + crestIn * 0.38).toFixed(3)}) rotate(${((1 - crestIn) * -32).toFixed(1)}deg)`;
  }
  if (r.crestBottom) {
    r.crestBottom.style.opacity = String(crestIn);
    r.crestBottom.style.transform = `translate(-50%, 50%) scale(${(0.65 + crestIn * 0.35).toFixed(3)})`;
  }
  if (r.panelText) {
    r.panelText.style.opacity = String(textIn);
    r.panelText.style.transform = `translate3d(0, ${((1 - textIn) * 10).toFixed(1)}px, 0)`;
  }
}

export function AnginStage(props: AnginStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = useRef<HTMLElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const breezeLRef = useRef<HTMLDivElement>(null);
  const breezeRRef = useRef<HTMLDivElement>(null);
  const landscapeRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const gullsRef = useRef<Array<HTMLDivElement | null>>([]);
  const cartoucheRef = useRef<HTMLDivElement>(null);
  const borderOuterRef = useRef<SVGPathElement>(null);
  const borderInnerRef = useRef<SVGPathElement>(null);
  const crestTopRef = useRef<HTMLDivElement>(null);
  const crestBottomRef = useRef<HTMLDivElement>(null);
  const panelTextRef = useRef<HTMLDivElement>(null);

  const { phase, headingRef } = props;

  const reducedMotion = useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
  const instantSettled = phase === "playing" && reducedMotion;
  const isSettled = phase === "settled" || instantSettled;

  const [monoFirst = "", monoSecond = ""] = props.monogram
    .split("&")
    .map((s) => s.trim());
  const mono = monoSecond ? `${monoFirst} · ${monoSecond}` : monoFirst;
  const coverNameLen = props.brideName.length + props.groomName.length + 3;
  const coverNameSize = `${Math.min(9.4, 126 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;
  const panelNameSize = `${Math.min(9.0, 114 / Math.max(coverNameLen, 1)).toFixed(2)}cqw`;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const refs: StageRefs = {
      root,
      cover: coverRef.current,
      breezeL: breezeLRef.current,
      breezeR: breezeRRef.current,
      landscape: landscapeRef.current,
      frame: frameRef.current,
      gulls: gullsRef.current,
      cartouche: cartoucheRef.current,
      borderOuter: borderOuterRef.current,
      borderInner: borderInnerRef.current,
      crestTop: crestTopRef.current,
      crestBottom: crestBottomRef.current,
      panelText: panelTextRef.current,
    };

    if (phase === "cover") {
      apply(0, refs);
      return;
    }
    if (phase === "settled" || instantSettled) {
      apply(TOTAL, refs);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min(TOTAL, (now - start) / 1000);
      apply(elapsed, refs);
      if (elapsed < TOTAL) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, instantSettled]);

  return (
    <section
      ref={rootRef}
      className={`${styles.stage}${isSettled ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
      {/* Layer 1: Original coastal cliffside engraving + pinned beacon & water glints */}
      <div className={styles.landscapeLayer} ref={landscapeRef} aria-hidden="true">
        <div className={styles.landscapeLive}>
          <Image
            src="/templates/angin-samudra/landscape.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={styles.plateImg}
          />
          <div className={styles.lighthouseBeam} />
          <div className={styles.lighthouseGlow} />
          <div className={styles.seaGlints}>
            {SEA_GLINTS.map((g, i) => (
              <span
                key={i}
                className={styles.glint}
                style={
                  {
                    left: g.left,
                    top: g.top,
                    width: g.width,
                    animationDelay: g.delay,
                    animationDuration: g.dur,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        </div>
      </div>

      {/* Layer 2: Original coastal botanical & compass-rose border */}
      <div className={styles.frameLayer} ref={frameRef} aria-hidden="true">
        <div className={styles.frameLive}>
          <Image
            src="/templates/angin-samudra/frame.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.frameImg}`}
          />
        </div>
      </div>

      {/* Sunlit sea-salt mist motes */}
      <div className={styles.moteField} aria-hidden="true">
        {MIST_MOTES.map((m, i) => (
          <span
            key={i}
            className={styles.mote}
            style={
              {
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                animationDelay: m.delay,
                animationDuration: m.dur,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Layer 3: Twin horizontal sea-breeze mist veils */}
      <div className={styles.breezeWrap} aria-hidden="true">
        <div className={styles.breezeL} ref={breezeLRef} />
        <div className={styles.breezeR} ref={breezeRRef} />
      </div>

      {/* Layer 4: Engraved seagulls crossing during reveal */}
      {[0, 1].map((i) => (
        <div
          key={i}
          className={styles.seagull}
          ref={(el) => {
            gullsRef.current[i] = el;
          }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 64 26" fill="none">
            <path className={styles.gWingL} d="M32 15 Q20 4 4 12 Q18 11 32 17" stroke="#22364b" strokeWidth="1.6" strokeLinecap="round" fill="rgba(255,255,255,0.88)" />
            <path className={styles.gWingR} d="M32 15 Q44 4 60 12 Q46 11 32 17" stroke="#22364b" strokeWidth="1.6" strokeLinecap="round" fill="rgba(255,255,255,0.88)" />
          </svg>
        </div>
      ))}

      {/* Calm ambient gull gliding across settled postcard */}
      <div className={styles.ambientGull} aria-hidden="true">
        <svg viewBox="0 0 64 26" fill="none">
          <path className={styles.gWingL} d="M32 15 Q20 5 4 12 Q18 12 32 17" stroke="#2b435c" strokeWidth="1.5" strokeLinecap="round" fill="rgba(255,255,255,0.82)" />
          <path className={styles.gWingR} d="M32 15 Q44 5 60 12 Q46 12 32 17" stroke="#2b435c" strokeWidth="1.5" strokeLinecap="round" fill="rgba(255,255,255,0.82)" />
        </svg>
      </div>

      {/* Layer 5: Architectural maritime cartouche in upper sky */}
      <section
        className={styles.panelWrap}
        aria-label="Panel nama mempelai"
        aria-hidden={phase === "cover"}
        inert={phase !== "settled" && !instantSettled}
      >
        <div className={styles.cartouche} ref={cartoucheRef}>
          <div className={styles.cartoucheSheen} aria-hidden="true" />
          <svg
            className={styles.cartoucheFrameSvg}
            viewBox="0 0 300 220"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`${uid}-navyGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1f3347" />
                <stop offset="50%" stopColor="#35526d" />
                <stop offset="100%" stopColor="#1f3347" />
              </linearGradient>
              <linearGradient id={`${uid}-terraGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#b04d28" />
                <stop offset="50%" stopColor="#de8a66" />
                <stop offset="100%" stopColor="#b04d28" />
              </linearGradient>
            </defs>
            <path
              ref={borderOuterRef}
              d={CARTOUCHE_OUTER}
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-navyGrad)`}
              strokeWidth="2.3"
              strokeLinecap="square"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
            <path
              ref={borderInnerRef}
              d={CARTOUCHE_INNER}
              pathLength={100}
              fill="none"
              stroke={`url(#${uid}-terraGrad)`}
              strokeWidth="1.2"
              strokeLinecap="square"
              strokeDasharray="100"
              strokeDashoffset="100"
            />
          </svg>

          <div className={styles.crestTop} ref={crestTopRef} aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none">
              <circle cx="32" cy="32" r="24" stroke="#22364b" strokeWidth="1.2" opacity="0.5" />
              <path d="M32 5 L36 32 L32 28 L28 32 Z" fill="#c85a32" />
              <path d="M32 59 L28 32 L32 36 L36 32 Z" fill="#22364b" />
              <path d="M59 32 L32 28 L36 32 L32 36 Z" fill="#3a546b" />
              <path d="M5 32 L32 36 L28 32 L32 28 Z" fill="#3a546b" />
              <circle cx="32" cy="32" r="2.8" fill="#fbfbf7" stroke="#22364b" strokeWidth="1.2" />
            </svg>
          </div>
          <div className={styles.crestBottom} ref={crestBottomRef} aria-hidden="true">
            <svg viewBox="0 0 56 18" fill="none">
              <path d="M4 9 H21 M35 9 H52" stroke="#c85a32" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M28 3 L33 9 L28 15 L23 9 Z" fill="#22364b" stroke="#de8a66" strokeWidth="1.2" />
            </svg>
          </div>

          <div className={styles.panelText} ref={panelTextRef}>
            <p className={styles.pMono} aria-hidden="true">
              {mono}
            </p>
            <p className={styles.pKind}>{props.eyebrow}</p>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className={styles.pNames}
              style={{ fontSize: panelNameSize }}
              aria-label={`${props.brideName} dan ${props.groomName}`}
            >
              <span aria-hidden="true">{props.brideName}</span>{" "}
              <span className={styles.amp} aria-hidden="true">
                &amp;
              </span>{" "}
              <span aria-hidden="true">{props.groomName}</span>
            </h2>
            <div className={styles.pRuleWrap} aria-hidden="true">
              <span className={styles.pRuleLine} />
              <span className={styles.pRuleDot} />
              <span className={styles.pRuleLine} />
            </div>
            <p className={styles.pDate}>
              {props.day} · {props.displayDate}
            </p>
            {props.city ? <p className={styles.pPlace}>{props.city}</p> : null}
            {props.showQrButton ? (
              <button
                type="button"
                className={styles.qrBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  props.onShowQr();
                }}
              >
                Tampilkan QR Check-in
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Locked Cover Screen — full-bleed original coastal engraving + frame */}
      <div
        className={styles.coverScreen}
        ref={coverRef}
        inert={phase !== "cover"}
        aria-hidden={phase !== "cover"}
      >
        <div className={styles.coverArt} aria-hidden="true">
          <Image
            src="/templates/angin-samudra/landscape.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgLandscape}`}
          />
          <Image
            src="/templates/angin-samudra/frame.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 480px) 100vw, 430px"
            className={`${styles.plateImg} ${styles.coverBgFrame}`}
          />
        </div>
        <div className={styles.coverScrim} aria-hidden="true" />
        <div className={styles.coverText}>
          <div className={styles.coverTopBlock}>
            <p className={styles.coverMono} aria-hidden="true">
              <span className={styles.m1}>{monoFirst}</span>
              <span className={styles.m2}>{monoSecond}</span>
            </p>
            <p className={styles.coverKind}>{props.eyebrow}</p>
            <p
              className={styles.coverNames}
              style={{ "--coverNameSize": coverNameSize } as CSSProperties}
            >
              {props.brideName}{" "}
              <span className={styles.amp}>&amp;</span> {props.groomName}
            </p>
            <p className={styles.coverTo}>Kepada Bapak/Ibu/Saudara/i</p>
            <p className={styles.coverGuest}>{props.guestName}</p>
          </div>
          <button
            className={styles.openBtn}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              props.onOpen();
            }}
          >
            <span className={styles.openBtnSheen} aria-hidden="true" />
            <span className={styles.openBtnDot} aria-hidden="true" />
            Buka Undangan
          </button>
        </div>
      </div>

      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.scrollHint} aria-hidden="true">
        <span className={styles.scrollCapsule}>
          <span className={styles.scrollDot} />
        </span>
        <span className={styles.scrollLabel}>Gulir</span>
      </div>
      {phase === "playing" && !instantSettled ? (
        <button
          className={styles.skipBtn}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            props.onSkip();
          }}
        >
          Lewati
        </button>
      ) : null}
    </section>
  );
}
