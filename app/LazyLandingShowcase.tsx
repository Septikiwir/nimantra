"use client";

/**
 * Panggung fitur inti homepage lazy (Lighthouse Tahap 1).
 * Orbit hero kini statis server-render (HeroOrbitStatic), jadi yang
 * tersisa lazy hanya panggung fitur: chunk dimuat saat mendekati
 * viewport dengan placeholder berukuran sama persis (anti-CLS).
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DemoFeatureSnapshot } from "@/lib/demo-feature-snapshot";
import type { CoreFeatureKey } from "./CoreFeatureShowcase";
import styles from "./page.module.css";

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
