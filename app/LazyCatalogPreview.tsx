"use client";

/**
 * Pratinjau katalog lazy (Lighthouse Tahap 1).
 *
 * Chunk CatalogPreview (registri 22 template + font template + data
 * dummy) tidak lagi ikut bundle awal homepage/katalog/halaman adat:
 * baru dimuat 240px sebelum kartu masuk viewport. Placeholder bukan
 * rangka kosong: plate cover tema (+ frame) tampil sejak awal sebagai
 * thumbnail next/image seukuran kartu, sehingga cover katalog langsung
 * terlihat sesuai rancangan dan ukuran kartu identik sebelum/sesudah
 * chunk tiba — anti-CLS. Template penuh menggantikannya begitu siap.
 */

import dynamic from "next/dynamic";
import Image from "next/image";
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

  const plate =
    props.version === "v1"
      ? "/fizah-hanif/opening.webp"
      : props.version === "v4"
        ? "https://assets.ulemika.id/raymond-lusi/media/openingPhoto_zz2xbo0rua.jpeg"
        : `/templates/${props.version}/landscape-v2.webp`;
  const frame =
    props.version === "v1" || props.version === "v4"
      ? null
      : `/templates/${props.version}/frame-v2.webp`;
  const cover = (
    <>
      <Image src={plate} alt="" fill sizes="(max-width: 767px) 45vw, 300px" quality={55} loading="lazy" className={styles.catalogCoverPlate} />
      {frame ? (
        <Image src={frame} alt="" fill sizes="(max-width: 767px) 45vw, 300px" quality={55} loading="lazy" className={`${styles.catalogCoverPlate} ${styles.catalogCoverFrame}`} />
      ) : null}
    </>
  );

  if (props.frameless) {
    return (
      <div
        ref={placeholderRef}
        className={styles.catalogScreenWrap}
        aria-hidden="true"
      >
        <div className={styles.catalogScreen}>
          {cover}
        </div>
      </div>
    );
  }

  return (
    <div ref={placeholderRef} className={styles.catalogPhone} aria-hidden="true">
      <div className={styles.catalogScreen}>
        {cover}
      </div>
    </div>
  );
}
