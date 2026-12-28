"use client";

import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LandingTemplate } from "@/lib/landing-content";
import CatalogPreview from "./CatalogPreview";
import styles from "./page.module.css";

const ORBIT_PRIORITY = [
  "sogan-keraton",
  "taman-kaca",
  "v1",
  "priangan-teduh",
  "songket-minang",
  "kamboja-bali",
  "editorial-gading",
  "monogram-sakinah",
  "angin-samudra",
  "kapel-putih",
];

const DESKTOP_SLOTS = 10;
const MOBILE_SLOTS = 6;
const DESKTOP_CARD_W = 140;
const MOBILE_CARD_W = 90;
/** Kecepatan sudut orbit (radian per detik): tenang (~42 detik per putaran penuh). */
const ORBIT_SPEED_RAD_PER_SEC = (Math.PI * 2) / 42;

type OrbitSlot = {
  currentIdx: number;
  incomingIdx: number | null;
};

function wrapAngle(rad: number): number {
  let a = (rad + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

function isCardReady(el: HTMLAnchorElement | null): boolean {
  if (!el) return false;
  if (!el.querySelector(".opening-screen, section, [data-nimantra-template]")) {
    return false;
  }
  const imgs = el.querySelectorAll("img");
  for (let i = 0; i < imgs.length; i++) {
    const img = imgs[i];
    if (img.loading === "lazy") img.loading = "eager";
    if (!img.complete) return false;
  }
  return true;
}

function setCardZ(el: HTMLAnchorElement, z: number) {
  const nextZ = String(z);
  if (el.style.zIndex !== nextZ) el.style.zIndex = nextZ;
}

const OrbitCard = memo(function OrbitCard({
  tpl,
  idx,
  cardWidth,
  registerRef,
}: {
  tpl: LandingTemplate;
  idx: number;
  cardWidth: number;
  registerRef: (idx: number, el: HTMLAnchorElement | null) => void;
}) {
  const href = tpl.demoUrl || `/demo/${tpl.version}`;
  return (
    <a
      ref={(el) => registerRef(idx, el)}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.heroOrbitCard}
      aria-label={`Lihat demo tema ${tpl.name}`}
      title={`${tpl.name} — buka demo`}
    >
      <CatalogPreview
        key={tpl.version}
        version={tpl.version}
        immediate
        frameless
        coverOnly
        fixedWidth={cardWidth}
      />
      <span className={styles.heroOrbitTooltip} aria-hidden="true">
        {tpl.name} ↗
      </span>
    </a>
  );
});

export default function HeroOrbitShowcase({
  templates,
}: {
  templates: LandingTemplate[];
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const pausedRef = useRef(false);
  const angleOffsetRef = useRef(0);
  const slotsRef = useRef<OrbitSlot[]>([]);
  const waitingQueueRef = useRef<number[]>([]);

  const registerCardRef = useCallback((idx: number, el: HTMLAnchorElement | null) => {
    cardRefs.current[idx] = el;
  }, []);

  const orderedTemplates = useMemo(() => {
    const prioritized = ORBIT_PRIORITY
      .map((id) => templates.find((t) => t.version === id))
      .filter((t): t is LandingTemplate => Boolean(t));
    const extras = templates.filter((t) => !ORBIT_PRIORITY.includes(t.version));
    return [...prioritized, ...extras];
  }, [templates]);

  const [isMobileView, setIsMobileView] = useState(false);
  const slotCount = Math.min(
    orderedTemplates.length || DESKTOP_SLOTS,
    isMobileView ? MOBILE_SLOTS : DESKTOP_SLOTS,
  );
  const cardWidth = isMobileView ? MOBILE_CARD_W : DESKTOP_CARD_W;
  const [warmCount, setWarmCount] = useState(DESKTOP_SLOTS);
  const visibleWarmCount = Math.min(
    orderedTemplates.length,
    Math.max(warmCount, slotCount),
  );
  const warmCountRef = useRef(visibleWarmCount);

  useEffect(() => {
    warmCountRef.current = visibleWarmCount;
  }, [visibleWarmCount]);

  // Kurangi jumlah slot di layar kecil agar tepi mobile tetap lega.
  useEffect(() => {
    const updateBreakpoint = () => {
      setIsMobileView(window.innerWidth < 768);
    };
    const raf = window.requestAnimationFrame(updateBreakpoint);
    window.addEventListener("resize", updateBreakpoint, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateBreakpoint);
    };
  }, []);

  // Lighthouse tahap 3: cover cadangan TIDAK dipanaskan agresif di
  // background. Awalnya hanya slot yang terlihat; sisa 22 tema baru
  // dimuat bertahap setelah aksi pertama pengguna (scroll/klik/sentuh/
  // keyboard), agar byte awal homepage tidak membengkak.
  const [userActed, setUserActed] = useState(false);
  useEffect(() => {
    if (userActed) return;
    const act = () => setUserActed(true);
    const opts = { passive: true, once: true } as const;
    window.addEventListener("scroll", act, opts);
    window.addEventListener("pointerdown", act, opts);
    window.addEventListener("touchstart", act, opts);
    window.addEventListener("keydown", act, { once: true });
    return () => {
      window.removeEventListener("scroll", act);
      window.removeEventListener("pointerdown", act);
      window.removeEventListener("touchstart", act);
      window.removeEventListener("keydown", act);
    };
  }, [userActed]);

  useEffect(() => {
    const total = orderedTemplates.length;
    if (!userActed || visibleWarmCount >= total) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let cancelled = false;
    let idleId = 0;
    let timerId = 0;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const enqueueNext = () => {
      if (cancelled) return;
      startTransition(() => {
        setWarmCount((c) => (c >= total ? c : c + 1));
      });
    };

    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(
        () => {
          timerId = window.setTimeout(enqueueNext, 90);
        },
        { timeout: 240 },
      );
    } else {
      timerId = window.setTimeout(enqueueNext, 140);
    }

    return () => {
      cancelled = true;
      if (idleId && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timerId) window.clearTimeout(timerId);
    };
  }, [userActed, visibleWarmCount, orderedTemplates.length]);

  useEffect(() => {
    const stage = stageRef.current;
    const total = orderedTemplates.length;
    if (!stage || total === 0 || slotCount === 0) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    slotsRef.current = Array.from({ length: slotCount }, (_, i) => ({
      currentIdx: i % total,
      incomingIdx: null,
    }));
    waitingQueueRef.current = Array.from(
      { length: Math.max(0, total - slotCount) },
      (_, i) => slotCount + i,
    );

    const stepStep = (Math.PI * 2) / slotCount;
    const halfBlendArc = Math.min(0.32, stepStep * 0.44);
    const wakeArc = halfBlendArc + 0.14;

    const positionCards = (advance: boolean) => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (width === 0 || height === 0) return;

      const isMobile = width < 768;
      const rx = isMobile ? width * 0.43 : Math.min(width * 0.455, 650);
      const ry = isMobile ? height * 0.44 : height * 0.455;
      const activeSet = new Set<number>();

      for (let i = 0; i < slotCount; i++) {
        const slot = slotsRef.current[i];
        if (!slot) continue;

        // alpha = 0 di puncak atas, +PI/2 kanan, +-PI bawah, -PI/2 kiri.
        const alpha = wrapAngle(i * stepStep + stepStep * 0.35 + angleOffsetRef.current);
        const theta = alpha - Math.PI / 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // Pergantian cover hanya dimulai di sisi masuk puncak atas, hanya
        // jika kandidat berikutnya sudah selesai termuat & siap di DOM pool.
        if (advance && total > slotCount) {
          if (
            slot.incomingIdx === null &&
            alpha >= -wakeArc &&
            alpha < -halfBlendArc * 0.35
          ) {
            const q = waitingQueueRef.current;
            for (let qi = 0; qi < q.length; qi++) {
              const candidate = q[qi];
              if (
                candidate < warmCountRef.current &&
                isCardReady(cardRefs.current[candidate])
              ) {
                q.splice(qi, 1);
                slot.incomingIdx = candidate;
                break;
              }
            }
          } else if (
            slot.incomingIdx !== null &&
            (alpha >= halfBlendArc || alpha < -wakeArc)
          ) {
            waitingQueueRef.current.push(slot.currentIdx);
            slot.currentIdx = slot.incomingIdx;
            slot.incomingIdx = null;
          }
        }

        // Kedalaman orbit:
        // sinT = -1 (atas)  -> depth = 0 -> paling kecil (scale 0.54)
        // sinT = +1 (bawah) -> depth = 1 -> paling besar (scale 1.16)
        const depth = (sinT + 1) * 0.5;
        const scale = isMobile ? 0.52 + depth * 0.44 : 0.54 + depth * 0.62;
        const baseOpacity = isMobile ? 0.46 + depth * 0.48 : 0.62 + depth * 0.38;
        const tiltDeg = cosT * (isMobile ? 4 : 5.5) * (0.45 + 0.55 * depth);
        const x = cosT * rx;
        const y = sinT * ry;
        const baseZ = Math.round(4 + depth * 12);
        const transformStr = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${tiltDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

        const currentEl = cardRefs.current[slot.currentIdx];
        const incomingEl =
          slot.incomingIdx !== null ? cardRefs.current[slot.incomingIdx] : null;
        activeSet.add(slot.currentIdx);
        if (slot.incomingIdx !== null) activeSet.add(slot.incomingIdx);

        if (incomingEl && alpha >= -halfBlendArc && alpha < halfBlendArc) {
          const p = Math.min(1, Math.max(0, (alpha + halfBlendArc) / (2 * halfBlendArc)));
          const s = p * p * (3 - 2 * p);
          const aWeight = Math.cos(s * Math.PI * 0.5);
          const bWeight = Math.sin(s * Math.PI * 0.5);
          const incomingDominant = p >= 0.5;

          if (currentEl) {
            currentEl.style.visibility = "visible";
            currentEl.removeAttribute("data-orbit-resting");
            currentEl.removeAttribute("data-orbit-overlay");
            currentEl.style.transform = transformStr;
            currentEl.style.opacity = (baseOpacity * aWeight).toFixed(3);
            setCardZ(currentEl, baseZ);
            currentEl.style.pointerEvents = incomingDominant ? "none" : "auto";
            currentEl.tabIndex = incomingDominant ? -1 : 0;
            currentEl.setAttribute("aria-hidden", incomingDominant ? "true" : "false");
          }

          incomingEl.style.visibility = "visible";
          incomingEl.removeAttribute("data-orbit-resting");
          if (p < 0.55) {
            incomingEl.setAttribute("data-orbit-overlay", "true");
          } else {
            incomingEl.removeAttribute("data-orbit-overlay");
          }
          incomingEl.style.transform = transformStr;
          incomingEl.style.opacity = (baseOpacity * bWeight).toFixed(3);
          setCardZ(incomingEl, baseZ + 1);
          incomingEl.style.pointerEvents = incomingDominant ? "auto" : "none";
          incomingEl.tabIndex = incomingDominant ? 0 : -1;
          incomingEl.setAttribute("aria-hidden", incomingDominant ? "false" : "true");
        } else {
          if (incomingEl) {
            // Pra-aktivasi diam-diam tepat sebelum masuk zona crossfade (opacity: 0).
            incomingEl.style.visibility = "visible";
            incomingEl.removeAttribute("data-orbit-resting");
            incomingEl.setAttribute("data-orbit-overlay", "true");
            incomingEl.style.transform = transformStr;
            incomingEl.style.opacity = "0";
            setCardZ(incomingEl, baseZ + 1);
            incomingEl.style.pointerEvents = "none";
            incomingEl.tabIndex = -1;
            incomingEl.setAttribute("aria-hidden", "true");
          }
          if (currentEl) {
            currentEl.style.visibility = "visible";
            currentEl.removeAttribute("data-orbit-resting");
            currentEl.removeAttribute("data-orbit-overlay");
            currentEl.style.transform = transformStr;
            currentEl.style.opacity = baseOpacity.toFixed(3);
            setCardZ(currentEl, baseZ);
            currentEl.style.pointerEvents = "auto";
            currentEl.tabIndex = 0;
            currentEl.setAttribute("aria-hidden", "false");
          }
        }
      }

      // Parkir semua kartu cadangan agar nol GPU overdraw saat tidak aktif.
      for (let idx = 0; idx < warmCountRef.current; idx++) {
        if (activeSet.has(idx)) continue;
        const el = cardRefs.current[idx];
        if (!el) continue;
        el.setAttribute("data-orbit-resting", "true");
        el.removeAttribute("data-orbit-overlay");
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        el.tabIndex = -1;
        el.setAttribute("aria-hidden", "true");
        setCardZ(el, 0);
        el.style.visibility = isCardReady(el) ? "hidden" : "visible";
      }
    };

    positionCards(false);
    if (reduceMotion) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (!pausedRef.current) {
        angleOffsetRef.current += dt * ORBIT_SPEED_RAD_PER_SEC;
        positionCards(true);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    const ro = new ResizeObserver(() => positionCards(false));
    ro.observe(stage);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [slotCount, orderedTemplates.length]);

  if (orderedTemplates.length === 0) return null;

  return (
    <div
      ref={stageRef}
      className={styles.heroOrbit}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocusCapture={() => {
        pausedRef.current = true;
      }}
      onBlurCapture={() => {
        pausedRef.current = false;
      }}
    >
      {orderedTemplates.slice(0, visibleWarmCount).map((tpl, idx) => (
        <OrbitCard
          key={tpl.version}
          tpl={tpl}
          idx={idx}
          cardWidth={cardWidth}
          registerRef={registerCardRef}
        />
      ))}
    </div>
  );
}
