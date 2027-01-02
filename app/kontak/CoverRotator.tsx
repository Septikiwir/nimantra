"use client";

/**
 * Trio cover hero /kontak yang berganti tiap 3 detik menelusuri semua
 * 27 cover tema katalog asli (public/orbit-covers/<tema>.webp).
 * Ringan: hanya trio tampil + trio berikutnya (prefetch tersembunyi)
 * yang dimuat, bukan 22 gambar sekaligus; crossfade opacity murni.
 * Berhenti saat tab tersembunyi, hero keluar layar, atau pengguna
 * meminta reduced-motion.
 */

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import kontak from "./kontak.module.css";

export type RotatorCover = { version: string; name: string };

const INTERVAL_MS = 3000;
const SLOT_TILTS = [kontak.coverLeft, kontak.coverCenter, kontak.coverRight];

export default function CoverRotator({ covers }: { covers: RotatorCover[] }) {
  const [step, setStep] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const total = covers.length;

  useEffect(() => {
    if (total <= 3) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    let onScreen = true;
    const sync = () => {
      const shouldRun = onScreen && !document.hidden;
      if (shouldRun && !timer) {
        timer = setInterval(() => setStep((s) => s + 1), INTERVAL_MS);
      } else if (!shouldRun && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { threshold: 0.1 }
    );
    if (rootRef.current) observer.observe(rootRef.current);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      if (timer) clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [total]);

  if (total === 0) return null;
  const at = (offset: number) =>
    covers[(((step * 3 + offset) % total) + total) % total];

  return (
    <div ref={rootRef} className={kontak.covers} aria-hidden="true">
      {SLOT_TILTS.map((tilt, slot) => {
        const current = at(slot);
        const previous = step > 0 ? at(slot - 3) : null;
        const next = at(slot + 3);
        return (
          <span key={slot} className={`${kontak.cover} ${tilt}`}>
            {previous && previous.version !== current.version && (
              <Image
                key={`prev-${previous.version}-${step}`}
                src={`/orbit-covers/${previous.version}.webp`}
                alt=""
                width={320}
                height={569}
                sizes="(max-width: 560px) 34vw, 180px"
                unoptimized
                className={kontak.coverLayer}
              />
            )}
            <Image
              key={`cur-${current.version}-${step}`}
              src={`/orbit-covers/${current.version}.webp`}
              alt=""
              width={320}
              height={569}
              sizes="(max-width: 560px) 34vw, 180px"
              unoptimized
              priority={step === 0 && slot === 1}
              className={`${kontak.coverLayer} ${step > 0 ? kontak.coverFadeIn : ""}`}
            />
            {/* Prefetch trio berikutnya saja, bertahap mengikuti rotasi. */}
            <Image
              key={`next-${next.version}`}
              src={`/orbit-covers/${next.version}.webp`}
              alt=""
              width={320}
              height={569}
              sizes="(max-width: 560px) 34vw, 180px"
              unoptimized
              loading="lazy"
              className={kontak.coverPrefetch}
            />
          </span>
        );
      })}
    </div>
  );
}
