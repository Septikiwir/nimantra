"use client";

/**
 * Live-but-static catalog preview.
 *
 * Renders the real invitation template (V1–V4) inside a phone frame on
 * the landing catalog, using the same `preview` mechanism as the admin
 * realtime preview: dummy slug, no RSVP/wishes fetch, submit handlers
 * refuse in preview mode, music never starts, no body scroll-lock.
 * On top of that the whole stage is inert + pointer-events:none, so a
 * visitor cannot type, tap, or submit anything from the catalog —
 * it is a showcase, not a working invitation.
 *
 * Egress/perf: templates are dynamically imported and only mounted
 * when the card approaches the viewport (IntersectionObserver); all
 * imagery is inline SVG data URIs and music/video URLs are empty, so
 * the preview downloads no Supabase Storage media at all.
 */

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { InvitationData } from "@/components/TemplateV1";
import styles from "./page.module.css";

const TemplateV1 = dynamic(() => import("@/components/TemplateV1"), { ssr: false });
const TemplateV2 = dynamic(() => import("@/components/TemplateV2"), { ssr: false });
const TemplateV3 = dynamic(() => import("@/components/TemplateV3"), { ssr: false });
const TemplateV4 = dynamic(() => import("@/components/TemplateV4"), { ssr: false });

const STAGE_W = 390;
const STAGE_H = 640;

const photo = (label: string, from: string, to: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
      `<rect width="800" height="1000" fill="url(#g)"/>` +
      `<circle cx="400" cy="400" r="150" fill="rgba(255,255,255,0.28)"/>` +
      `<circle cx="400" cy="370" r="72" fill="rgba(255,255,255,0.5)"/>` +
      `<path d="M250 620c30-110 90-160 150-160s120 50 150 160z" fill="rgba(255,255,255,0.42)"/>` +
      `<text x="400" y="730" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="46" fill="rgba(255,255,255,0.95)">${label}</text>` +
      `</svg>`
  );

/** Dummy showcase data — no real couple, no network media. */
function dummyData(): InvitationData {
  const date = new Date(Date.now() + 90 * 864e5);
  const iso = date.toISOString().slice(0, 10);
  const day = date.toLocaleDateString("id-ID", { weekday: "long" });
  const displayDate = date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const couple = photo("Alya & Bima", "#2d6a4f", "#95b8a2");
  const bride = photo("Alya", "#40916c", "#b7d3c0");
  const groom = photo("Bima", "#1b4332", "#5b8a72");
  return {
    couple: {
      bride: {
        shortName: "Alya",
        fullName: "Alya Contoh, S.Pd.",
        label: "Putri dari",
        parents: { father: "Bapak Contoh", mother: "Ibu Contoh" },
        instagram: { username: "", url: "" },
        photo: bride,
      },
      groom: {
        shortName: "Bima",
        fullName: "Bima Contoh, S.T.",
        label: "Putra dari",
        parents: { father: "Bapak Contoh", mother: "Ibu Contoh" },
        instagram: { username: "", url: "" },
        photo: groom,
      },
    },
    event: {
      date: iso,
      displayDate,
      day,
      locationName: "Gedung Contoh",
      locationCity: "Kota Contoh",
      mapsUrl: "",
      akad: { time: "08.00 WIB - Selesai" },
      resepsi: { time: "11.00 - 13.00 WIB" },
      livestream: { time: "", url: "" },
    },
    media: {
      music: "",
      heroVideo: "",
      logo: "",
      openingPhoto: couple,
      galleryVideo: "",
      qrBannerPhoto: "",
      quote: {
        text: "Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya.",
        ref: "QS. Ar-Rum: 21",
        background: couple,
      },
      greetingText: "Assalamu'alaikum Warahmatullahi Wabarakatuh",
      introText:
        "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
      ogImage: "",
      story: [
        { src: couple, subtitle: "Pertemuan pertama kami." },
        { src: bride, subtitle: "Hari lamaran yang membahagiakan." },
      ],
      gallery: [
        { src: couple, isLandscape: false },
        { src: bride, isLandscape: true },
        { src: groom, isLandscape: false },
        { src: couple, isLandscape: false },
      ],
    },
    payment: [
      {
        id: "catalog-preview-payment",
        bank: "Bank Contoh",
        holderName: "Nama Penerima",
        accountNumber: "1234567890",
        isQris: false,
        isAddress: false,
        address: "",
        images: {},
      },
    ],
  };
}

export default function CatalogPreview({ version }: { version: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0.72);
  const [data] = useState(dummyData);

  // Mount the (heavy) template only when its card nears the viewport,
  // so the landing hero never pays for four invitation bundles.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Templates are designed for a ~390px phone column; render them at
  // that width and scale the stage to the card so typography keeps
  // phone proportions at every breakpoint.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setScale(el.clientWidth / STAGE_W);
    });
    ro.observe(el);
    setScale(el.clientWidth / STAGE_W);
    return () => ro.disconnect();
  }, []);

  const v = version.toLowerCase();
  return (
    <div className={styles.catalogPhone} ref={frameRef} aria-hidden="true">
      <div className={styles.catalogScreen}>
        {visible ? (
          <div
            className={styles.catalogStage}
            inert
            style={{
              width: STAGE_W,
              height: STAGE_H,
              transform: `scale(${scale})`,
            }}
          >
            {v === "v2" ? (
              <TemplateV2 data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "v3" ? (
              <TemplateV3 data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "v4" ? (
              <TemplateV4 data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : (
              <TemplateV1 data={data} slug="pratinjau-katalog" preview previewOpened />
            )}
          </div>
        ) : (
          <div className={styles.catalogSkeleton}>
            <span className={styles.catalogSkeletonNames}>Alya &amp; Bima</span>
            <span className={styles.catalogSkeletonHint}>Memuat pratinjau…</span>
          </div>
        )}
      </div>
    </div>
  );
}
