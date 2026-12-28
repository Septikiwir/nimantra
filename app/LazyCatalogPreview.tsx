"use client";

/**
 * Pratinjau katalog lazy (Lighthouse Tahap 1).
 *
 * Chunk CatalogPreview (registri 22 template + font template + data
 * dummy) tidak lagi ikut bundle awal homepage/katalog/halaman adat:
 * baru dimuat saat kartu mendekati viewport. Placeholder memakai
 * rangka ponsel yang sama persis (catalogPhone > catalogScreen
 * aspect-ratio 9/16 > catalogSkeleton) sehingga ukuran kartu identik
 * sebelum dan sesudah chunk tiba — anti-CLS. Template di dalamnya
 * tetap dimuat per tema oleh CatalogPreview seperti sebelumnya.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import styles from "./page.module.css";

const CatalogPreview = dynamic(() => import("./CatalogPreview"), {
  ssr: false,
});

export default function LazyCatalogPreview(props: {
  version: string;
  immediate?: boolean;
  frameless?: boolean;
  coverOnly?: boolean;
  fixedWidth?: number;
  noPhoto?: boolean;
}) {
  const placeholderRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    const load = () => {
      import("./CatalogPreview")
        .then(() => {
          if (!cancelled) setReady(true);
        })
        .catch(() => {});
    };
    if (props.immediate) {
      load();
      return () => {
        cancelled = true;
      };
    }
    const el = placeholderRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      load();
      return () => {
        cancelled = true;
      };
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          load();
        }
      },
      { rootMargin: "240px 0px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [ready, props.immediate]);

  if (ready) return <CatalogPreview {...props} />;

  if (props.frameless) {
    return (
      <div
        ref={placeholderRef}
        className={styles.catalogScreenWrap}
        aria-hidden="true"
      >
        <div className={styles.catalogScreen}>
          <div className={styles.catalogSkeleton} />
        </div>
      </div>
    );
  }

  return (
    <div ref={placeholderRef} className={styles.catalogPhone} aria-hidden="true">
      <div className={styles.catalogScreen}>
        <div className={styles.catalogSkeleton} />
      </div>
    </div>
  );
}
