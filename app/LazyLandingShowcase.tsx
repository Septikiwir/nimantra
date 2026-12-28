"use client";

/**
 * Showcase interaktif homepage lazy (Lighthouse Tahap 1).
 *
 * Orbit hero dan panggung fitur inti adalah ornamen interaktif, bukan
 * konten SEO (teks hero/kartu tetap HTML server di LandingClient),
 * jadi chunk-nya dimuat terpisah saat mendekati viewport dengan
 * placeholder berukuran sama persis:
 * - orbit: div.heroOrbit (absolute inset-0 di dalam hero) — kartu
 *   cover di dalamnya memang ssr:false sejak sebelumnya;
 * - fitur inti: div.featureStage (min-height sama dengan panggung
 *   aslinya) di dalam kartu yang teksnya tetap tampil.
 * Placeholder tetap tampil sampai chunk tiba, lalu swap tanpa
 * perubahan layout (anti-CLS) dan tampilan settled identik.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LandingTemplate } from "@/lib/landing-content";
import type { DemoFeatureSnapshot } from "@/lib/demo-feature-snapshot";
import type { CoreFeatureKey } from "./CoreFeatureShowcase";
import styles from "./page.module.css";

const HeroOrbitShowcase = dynamic(() => import("./HeroOrbitShowcase"), {
  ssr: false,
});

const CoreFeatureStage = dynamic(
  () => import("./CoreFeatureShowcase").then((m) => m.CoreFeatureStage),
  { ssr: false },
);

function useNearViewport<T extends HTMLElement>(rootMargin: string) {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near, rootMargin]);
  return { ref, near };
}

function useChunkReady(load: () => Promise<unknown>, enabled: boolean) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!enabled || ready) return;
    let cancelled = false;
    load()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // load adalah import() stabil per komponen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ready]);
  return ready;
}

export function LazyHeroOrbitShowcase({
  templates,
}: {
  templates: LandingTemplate[];
}) {
  const { ref, near } = useNearViewport<HTMLDivElement>("0px");
  const ready = useChunkReady(() => import("./HeroOrbitShowcase"), near);
  if (ready) return <HeroOrbitShowcase templates={templates} />;
  return <div ref={ref} className={styles.heroOrbit} aria-hidden="true" />;
}

export function LazyCoreFeatureStage({
  kind,
  snapshot,
}: {
  kind: CoreFeatureKey;
  snapshot: DemoFeatureSnapshot;
}) {
  const { ref, near } = useNearViewport<HTMLDivElement>("600px 0px");
  const ready = useChunkReady(() => import("./CoreFeatureShowcase"), near);
  const placeholder: ReactNode = (
    <div ref={ref} className={styles.featureStage} aria-hidden="true" />
  );
  if (!ready) return placeholder;
  return <CoreFeatureStage kind={kind} snapshot={snapshot} />;
}
