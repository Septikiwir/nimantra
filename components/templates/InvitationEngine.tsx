"use client";

/**
 * Shared invitation engine for registry templates (foundation pilots:
 * Editorial Gading + Monogram Sakinah).
 *
 * Legacy V1–V4 each copy the same guest behaviour (cover, music, countdown,
 * RSVP/wishes fetch+submit, gift cards, QR modal, toast). New templates must
 * not copy it a fifth time: behaviour lives here once, and each template is
 * a visual variant (tokens + composition) on top. CSS is a scoped module —
 * nothing is added to the unscoped globals.css, and every fixed layer is
 * contained by the admin-preview / catalog rules for [data-nimantra-template].
 *
 * Contract with the three render surfaces:
 * - Guest (/{slug}/{template-id}): full behaviour, real slug.
 * - Admin preview: preview + previewOpened controlled outside, dummy slug,
 *   no fetch/submit, music never starts, no body scroll-lock.
 * - Catalog: preview + previewOpened, whole stage inert in CatalogPreview.
 */

import Image from "next/image";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toJpeg } from "html-to-image";
import {
  fetchGuestWishes,
  submitGuestRsvp,
  submitGuestWish,
} from "@/lib/guest-client";
import { googleCalendarUrl, parseWeddingDate, withInvitationDefaults } from "@/lib/event-date";
import type { InvitationData, InvitationPayment, TemplateProps } from "@/lib/invitation-data";
import { getTemplateMeta, type TemplateOpening, type TemplateSectionTitles } from "@/lib/templates";
import styles from "./pilots.module.css";
import { useDialog, prefersReducedMotion } from "@/lib/use-dialog";

export type AdatVariant =
  | "sogan-keraton"
  | "priangan-teduh"
  | "songket-minang"
  | "kamboja-bali"
  | "ulos-danau"
  | "pucuk-melayu";

/** Scene-composition variants beyond the adat batch (same engine). */
export type BatchVariant =
  | "mihrab-zamrud"
  | "hong-emas"
  | "surat-sepia"
  | "kapel-putih"
  | "angin-samudra"
  | "ilustrasi-berdua";

/** Final modern/luxury/floral batch (same engine). */
export type FinalVariant =
  | "taman-sage"
  | "noir-sinematik"
  | "beludru-burgundy"
  | "pastel-seoul"
  | "taman-kaca"
  | "terakota-rustic";

/** Every variant rendered with the layered-scene cover composition. */
export type SceneVariant = AdatVariant | BatchVariant | FinalVariant;

export type EngineVariant = "editorial-gading" | "monogram-sakinah" | SceneVariant;

interface SceneTheme {
  /** CSS-module token class for this variant. */
  className: string;
  /** Cover eyebrow naming the ceremony in its own tradition. */
  coverEyebrow: string;
  /** Event card titles [first ceremony, reception]. */
  eventTitles: [string, string];
  /** Fallbacks only — operator-filled greeting/quote data always wins. */
  greeting?: string;
  intro?: string;
  quote?: string;
  quoteRef?: string;
}

const SCENE_THEMES: Record<SceneVariant, SceneTheme> = {
  "sogan-keraton": {
    className: "sogan",
    coverEyebrow: "Pawiwahan",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "priangan-teduh": {
    className: "priangan",
    coverEyebrow: "Pernikahan",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "songket-minang": {
    className: "songket",
    coverEyebrow: "Baralek Gadang",
    eventTitles: ["Akad Nikah", "Baralek / Resepsi"],
  },
  "kamboja-bali": {
    className: "kamboja",
    coverEyebrow: "Pawiwahan",
    eventTitles: ["Pawiwahan", "Resepsi"],
    greeting: "Om Swastyastu",
    intro:
      "Atas asung kertha wara nugraha Ida Sang Hyang Widhi Wasa, kami bermaksud menyelenggarakan upacara pawiwahan putra-putri kami.",
    quote:
      "Dua hati yang dipertemukan dalam kasih, semoga langgeng dan berbahagia dalam menjalani kehidupan berumah tangga.",
    quoteRef: "Doa untuk kedua mempelai",
  },
  "ulos-danau": {
    className: "ulos",
    coverEyebrow: "Pesta Pernikahan",
    eventTitles: ["Akad / Pemberkatan", "Resepsi Adat"],
    greeting: "Horas, Mejuah-juah, Njuah-njuah",
    intro:
      "Dengan penuh syukur dan sukacita, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
  },
  "pucuk-melayu": {
    className: "pucuk",
    coverEyebrow: "Majelis Pernikahan",
    eventTitles: ["Akad Nikah", "Bersanding / Resepsi"],
  },
  "mihrab-zamrud": {
    className: "mihrab",
    coverEyebrow: "Walimatul 'Urs",
    eventTitles: ["Akad Nikah", "Walimah / Resepsi"],
  },
  "hong-emas": {
    className: "hong",
    coverEyebrow: "Perayaan Pernikahan",
    eventTitles: ["Pemberkatan / Akad", "Resepsi"],
    greeting: "Salam Sejahtera",
    intro:
      "Dengan penuh sukacita dan rasa syukur, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
  },
  "surat-sepia": {
    className: "sepia",
    coverEyebrow: "Surat Undangan",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "kapel-putih": {
    className: "kapel",
    coverEyebrow: "Pemberkatan Pernikahan",
    eventTitles: ["Pemberkatan", "Resepsi"],
    greeting: "Salam Sejahtera",
    intro:
      "Atas kasih dan penyertaan Tuhan, kami bermaksud menyelenggarakan pemberkatan pernikahan putra-putri kami.",
    quote:
      "Kasih itu sabar, kasih itu murah hati; ia tidak cemburu, tidak memegahkan diri, dan tidak sombong.",
    quoteRef: "1 Korintus 13:4",
  },
  "angin-samudra": {
    className: "samudra",
    coverEyebrow: "Pernikahan di Tepi Laut",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "taman-sage": {
    className: "tamanSage",
    coverEyebrow: "Pernikahan di Taman",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "noir-sinematik": {
    className: "noir",
    coverEyebrow: "Premiere Pernikahan",
    eventTitles: ["Akad / Pemberkatan", "Resepsi"],
    greeting: "Salam Sejahtera",
    intro:
      "Dengan penuh sukacita, kami bermaksud menyelenggarakan pernikahan putra-putri kami dan mengundang Bapak/Ibu/Saudara/i untuk menyaksikannya.",
  },
  "beludru-burgundy": {
    className: "beludru",
    coverEyebrow: "Resepsi Agung",
    eventTitles: ["Akad / Pemberkatan", "Resepsi"],
    greeting: "Salam Sejahtera",
    intro:
      "Dengan penuh sukacita dan rasa syukur, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
  },
  "pastel-seoul": {
    className: "seoul",
    coverEyebrow: "Undangan Kami",
    eventTitles: ["Akad Nikah", "Resepsi"],
    greeting: "Halo, Keluarga dan Sahabat!",
    intro:
      "Kabar bahagia dari kami: dua hati ini akan menikah, dan kami ingin merayakannya bersama orang-orang tersayang.",
  },
  "taman-kaca": {
    className: "tamanKaca",
    coverEyebrow: "Pernikahan di Taman Kaca",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "terakota-rustic": {
    className: "terakota",
    coverEyebrow: "Pernikahan Rustic",
    eventTitles: ["Akad Nikah", "Resepsi"],
  },
  "ilustrasi-berdua": {
    className: "ilustrasi",
    coverEyebrow: "Undangan Kami",
    eventTitles: ["Akad Nikah", "Resepsi"],
    greeting: "Halo, Keluarga dan Sahabat!",
    intro:
      "Kami punya kabar bahagia: dua tokoh utama cerita ini akan menikah, dan kamu diundang merayakannya bersama kami.",
  },
};

function isScene(variant: EngineVariant): variant is SceneVariant {
  return variant in SCENE_THEMES;
}

/**
 * Original SVG ornament band per adat variant. Generic geometric motifs
 * drawn for Nimantra — no sacred symbols, no copied artwork.
 */
function TemplateOrnament({ variant }: { variant: SceneVariant }) {
  const common = {
    className: styles.ornamentBand,
    viewBox: "0 0 360 44",
    fill: "none",
    "aria-hidden": true,
  } as const;
  switch (variant) {
    case "sogan-keraton":
      // Kawung-inspired overlapping circles, redrawn as plain geometry.
      return (
        <svg {...common}>
          {[30, 90, 150, 210, 270, 330].map((cx) => (
            <g key={cx} stroke="currentColor" strokeWidth="1.4">
              <circle cx={cx - 13} cy="22" r="13" />
              <circle cx={cx + 13} cy="22" r="13" />
              <circle cx={cx} cy="9" r="13" />
              <circle cx={cx} cy="35" r="13" />
            </g>
          ))}
        </svg>
      );
    case "priangan-teduh":
      // Layered Priangan hills over a woven diamond strip.
      return (
        <svg {...common}>
          <path d="M0 34 C50 12 90 26 130 16 C175 5 215 24 260 14 C300 6 335 18 360 12 L360 44 L0 44 Z" fill="currentColor" opacity="0.28" />
          <path d="M0 40 C60 24 120 34 180 26 C240 18 300 30 360 24 L360 44 L0 44 Z" fill="currentColor" opacity="0.5" />
          {[24, 72, 120, 168, 216, 264, 312].map((cx) => (
            <path key={cx} d={`M${cx} 6 l7 8 -7 8 -7 -8 Z`} stroke="currentColor" strokeWidth="1.3" />
          ))}
        </svg>
      );
    case "songket-minang":
      // Gonjong roofline silhouette above a songket diamond band.
      return (
        <svg {...common}>
          <path
            d="M20 30 C60 30 78 8 96 4 C112 14 124 22 150 22 L210 22 C236 22 248 14 264 4 C282 8 300 30 340 30"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {[45, 95, 145, 195, 245, 295].map((cx) => (
            <path key={cx} d={`M${cx} 32 l8 6 -8 6 -8 -6 Z`} fill="currentColor" opacity="0.85" />
          ))}
        </svg>
      );
    case "kamboja-bali":
      // Frangipani blossoms on a stem line — floral, not sacred iconography.
      return (
        <svg {...common}>
          <path d="M0 30 C90 18 270 18 360 30" stroke="currentColor" strokeWidth="1.4" opacity="0.6" />
          {[60, 130, 180, 230, 300].map((cx, i) => (
            <g key={cx} transform={`translate(${cx} ${i % 2 ? 16 : 24})`} fill="currentColor" opacity="0.9">
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse key={deg} cx="0" cy="-8" rx="4.6" ry="9" transform={`rotate(${deg})`} />
              ))}
              <circle r="3" fill="var(--gold)" />
            </g>
          ))}
        </svg>
      );
    case "ulos-danau":
      // Ulos weave stripes with a lake-wave line through the middle.
      return (
        <svg {...common}>
          <rect x="0" y="4" width="360" height="5" fill="currentColor" />
          <rect x="0" y="13" width="360" height="2.5" fill="var(--gold)" />
          <path d="M0 24 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" stroke="currentColor" strokeWidth="2" />
          <rect x="0" y="32" width="360" height="2.5" fill="var(--gold)" />
          <rect x="0" y="38" width="360" height="5" fill="currentColor" />
        </svg>
      );
    case "pucuk-melayu":
      // Pucuk rebung shoot triangles in a row.
      return (
        <svg {...common}>
          {[30, 75, 120, 165, 210, 255, 300, 345].map((cx) => (
            <g key={cx} stroke="currentColor" strokeWidth="1.5">
              <path d={`M${cx - 17} 40 L${cx} 6 L${cx + 17} 40`} />
              <path d={`M${cx - 9} 40 L${cx} 18 L${cx + 9} 40`} opacity="0.6" />
            </g>
          ))}
          <path d="M0 42 H360" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "mihrab-zamrud":
      // Eight-point stars between mihrab arch outlines.
      return (
        <svg {...common}>
          {[45, 135, 225, 315].map((cx) => (
            <g key={cx} stroke="currentColor" strokeWidth="1.5">
              <path d={`M${cx - 20} 42 V22 C${cx - 20} 10 ${cx - 8} 4 ${cx} 2 C${cx + 8} 4 ${cx + 20} 10 ${cx + 20} 22 V42`} />
              <path d={`M${cx} 14 l3.4 6.6 6.6 3.4 -6.6 3.4 -3.4 6.6 -3.4 -6.6 -6.6 -3.4 6.6 -3.4 Z`} fill="var(--gold)" stroke="none" />
            </g>
          ))}
          <path d="M0 43 H360" stroke="var(--gold)" strokeWidth="1.6" />
        </svg>
      );
    case "hong-emas":
      // Stylised cloud swirls (awan) over a gold rule.
      return (
        <svg {...common}>
          {[40, 110, 180, 250, 320].map((cx, i) => (
            <g key={cx} stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d={`M${cx - 26} 30 h34 a9 9 0 1 0 -9 -9 a7 7 0 1 0 7 7`} transform={i % 2 ? `translate(0 -8)` : undefined} />
              <path d={`M${cx - 14} 38 h26`} stroke="var(--gold)" />
            </g>
          ))}
        </svg>
      );
    case "surat-sepia":
      // Postage-stamp perforations with a postmark ring.
      return (
        <svg {...common}>
          <rect x="8" y="8" width="344" height="28" stroke="currentColor" strokeWidth="1.6" strokeDasharray="5 5" />
          {[70, 150, 230].map((cx) => (
            <path key={cx} d={`M${cx} 30 C${cx + 14} 16 ${cx + 34} 16 ${cx + 48} 30`} stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
          ))}
          <circle cx="316" cy="22" r="15" stroke="var(--gold)" strokeWidth="2" />
          <circle cx="316" cy="22" r="9" stroke="var(--gold)" strokeWidth="1.2" opacity="0.7" />
        </svg>
      );
    case "kapel-putih":
      // Chapel window arches with a small cross of light in each.
      return (
        <svg {...common}>
          {[45, 115, 180, 245, 315].map((cx) => (
            <g key={cx} stroke="currentColor" strokeWidth="1.6">
              <path d={`M${cx - 17} 42 V20 C${cx - 17} 9 ${cx - 7} 3 ${cx} 2 C${cx + 7} 3 ${cx + 17} 9 ${cx + 17} 20 V42`} />
              <path d={`M${cx} 12 V34 M${cx - 7} 20 H${cx + 7}`} stroke="var(--gold)" strokeWidth="1.8" />
            </g>
          ))}
        </svg>
      );
    case "angin-samudra":
      // Layered wave lines with a rising sun dot.
      return (
        <svg {...common}>
          <circle cx="180" cy="13" r="8" fill="var(--gold)" />
          {[24, 33, 42].map((y, i) => (
            <path key={y} d={`M-6 ${y} q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0`} stroke="currentColor" strokeWidth="2" opacity={0.95 - i * 0.28} />
          ))}
        </svg>
      );
    case "taman-sage":
      // Leaf sprigs along a garden path line.
      return (
        <svg {...common}>
          <path d="M0 34 C90 24 270 24 360 34" stroke="currentColor" strokeWidth="1.6" opacity="0.6" />
          {[48, 118, 180, 242, 312].map((cx, i) => (
            <g key={cx} transform={`translate(${cx} ${i % 2 ? 18 : 26})`} fill="currentColor" opacity="0.9">
              <ellipse cx="-8" cy="-6" rx="11" ry="5" transform="rotate(-38)" />
              <ellipse cx="8" cy="-6" rx="11" ry="5" transform="rotate(38)" />
              <circle cy="2" r="3.4" fill="var(--gold)" />
            </g>
          ))}
        </svg>
      );
    case "noir-sinematik":
      // Film strip perforations with a champagne rule.
      return (
        <svg {...common}>
          <rect x="4" y="8" width="352" height="28" stroke="currentColor" strokeWidth="1.8" />
          {[28, 76, 124, 172, 220, 268, 316].map((x) => (
            <rect key={x} x={x} y="14" width="26" height="16" fill="currentColor" opacity="0.85" />
          ))}
          <path d="M0 42 H360" stroke="var(--gold)" strokeWidth="2" />
        </svg>
      );
    case "beludru-burgundy":
      // Curtain swags with tassel drops.
      return (
        <svg {...common}>
          {[0, 90, 180, 270].map((x) => (
            <path key={x} d={`M${x} 4 C${x + 22} 30 ${x + 68} 30 ${x + 90} 4 L${x + 90} 14 C${x + 66} 36 ${x + 24} 36 ${x} 14 Z`} fill="currentColor" opacity="0.9" />
          ))}
          {[45, 135, 225, 315].map((cx) => (
            <g key={cx} stroke="var(--gold)" strokeWidth="2.2" strokeLinecap="round">
              <path d={`M${cx} 26 v8`} />
              <path d={`M${cx - 5} 42 l5 -8 5 8`} fill="var(--gold)" stroke="none" />
            </g>
          ))}
        </svg>
      );
    case "pastel-seoul":
      // Cherry-blossom stickers and dots.
      return (
        <svg {...common}>
          {[52, 130, 180, 230, 308].map((cx, i) => (
            <g key={cx} transform={`translate(${cx} ${i % 2 ? 15 : 25})`} fill="currentColor" opacity="0.92">
              {[0, 72, 144, 216, 288].map((deg) => (
                <circle key={deg} cx="0" cy="-8" r="6.4" transform={`rotate(${deg})`} />
              ))}
              <circle r="3.6" fill="var(--gold)" />
            </g>
          ))}
          {[92, 268].map((cx) => (
            <circle key={cx} cx={cx} cy="22" r="4" fill="var(--gold)" />
          ))}
        </svg>
      );
    case "taman-kaca":
      // Glasshouse pane arches with falling petals.
      return (
        <svg {...common}>
          {[60, 140, 220, 300].map((cx) => (
            <path key={cx} d={`M${cx - 34} 42 V24 C${cx - 34} 10 ${cx - 16} 3 ${cx} 2 C${cx + 16} 3 ${cx + 34} 10 ${cx + 34} 24 V42`} stroke="currentColor" strokeWidth="1.7" />
          ))}
          {[100, 180, 260].map((cx, i) => (
            <ellipse key={cx} cx={cx} cy={16 + i * 8} rx="7" ry="4" fill="var(--gold)" opacity="0.9" transform={`rotate(-30 ${cx} ${16 + i * 8})`} />
          ))}
          <path d="M0 43 H360" stroke="var(--gold)" strokeWidth="1.6" />
        </svg>
      );
    case "terakota-rustic":
      // Clay sun arcs over a hand-drawn rule.
      return (
        <svg {...common}>
          {[60, 140, 220, 300].map((cx) => (
            <g key={cx} stroke="currentColor" strokeWidth="2.2" fill="none">
              <path d={`M${cx - 26} 40 A26 26 0 0 1 ${cx + 26} 40`} />
              <path d={`M${cx - 15} 40 A15 15 0 0 1 ${cx + 15} 40`} stroke="var(--gold)" />
            </g>
          ))}
          <path d="M0 42 C90 38 270 46 360 42" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case "ilustrasi-berdua":
      // Sticker stars, hearts, and dots in a playful row.
      return (
        <svg {...common}>
          {[36, 108, 180, 252, 324].map((cx, i) =>
            i % 2 ? (
              <path key={cx} d={`M${cx} 34 C${cx - 16} 20 ${cx - 12} 4 ${cx} 12 C${cx + 12} 4 ${cx + 16} 20 ${cx} 34 Z`} fill="var(--gold)" />
            ) : (
              <path key={cx} d={`M${cx} 6 l4.4 9.6 10.6 1.2 -7.8 7.2 2.1 10.4 -9.3 -5.3 -9.3 5.3 2.1 -10.4 -7.8 -7.2 10.6 -1.2 Z`} fill="currentColor" opacity="0.9" />
            )
          )}
          {[72, 144, 216, 288].map((cx) => (
            <circle key={cx} cx={cx} cy="22" r="4" fill="var(--gold)" />
          ))}
        </svg>
      );
  }
}

/**
 * Tahap A visual layer: one scene, one iconic object, one material per
 * template. All artwork below is original SVG geometry drawn for Nimantra
 * (layered landscapes, medallions, seals) — no reference assets or text.
 * Motion is CSS-only, disabled in preview/catalog and under
 * prefers-reduced-motion (see pilots.module.css).
 */

/** Binding object repeated on cover, section dividers, and gift cards. */
function IconicObject({
  variant,
  initialsText,
  size = "md",
}: {
  variant: EngineVariant;
  initialsText?: string;
  size?: "sm" | "md" | "lg";
}) {
  const cls = `${styles.iconic} ${size === "sm" ? styles.iconicSm : size === "lg" ? styles.iconicLg : ""}`;
  const center = initialsText ? (
    <text x="50" y="56" textAnchor="middle" className={styles.iconicText}>
      {initialsText}
    </text>
  ) : null;
  switch (variant) {
    case "editorial-gading":
      // Paper seal: scalloped disc with a ribbon tail.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M38 72 L30 96 L44 88 L50 98 L56 88 L70 96 L62 72" fill="var(--gold)" opacity="0.85" />
          <circle cx="50" cy="46" r="34" fill="var(--accent)" />
          <circle cx="50" cy="46" r="34" stroke="var(--gold)" strokeWidth="2" strokeDasharray="3 5" />
          <circle cx="50" cy="46" r="26" stroke="var(--paper)" strokeWidth="1" opacity="0.7" />
          {center ? (
            <text x="50" y="52" textAnchor="middle" className={`${styles.iconicText} ${styles.iconicTextLight}`}>
              {initialsText}
            </text>
          ) : (
            <path d="M50 30 l4 12 12 0 -10 8 4 12 -10 -7 -10 7 4 -12 -10 -8 12 0 Z" fill="var(--paper)" />
          )}
        </svg>
      );
    case "monogram-sakinah":
      // Geometric medallion: eight-point star inside concentric rings.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="46" stroke="var(--gold)" strokeWidth="1.6" />
          <circle cx="50" cy="50" r="39" stroke="currentColor" strokeWidth="1" opacity="0.55" />
          {[0, 45].map((deg) => (
            <rect key={deg} x="24" y="24" width="52" height="52" stroke="currentColor" strokeWidth="1.2" opacity="0.8" transform={`rotate(${deg} 50 50)`} />
          ))}
          <circle cx="50" cy="50" r="21" fill="var(--card)" stroke="var(--gold)" strokeWidth="1.2" />
          {center}
        </svg>
      );
    case "sogan-keraton":
      // Kawung medallion: four overlapping petals around a seed dot.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="46" stroke="var(--gold)" strokeWidth="1.4" />
          <g stroke="currentColor" strokeWidth="2">
            <circle cx="36" cy="50" r="17" />
            <circle cx="64" cy="50" r="17" />
            <circle cx="50" cy="36" r="17" />
            <circle cx="50" cy="64" r="17" />
          </g>
          <circle cx="50" cy="50" r="5" fill="var(--gold)" />
        </svg>
      );
    case "priangan-teduh":
      // Woven leaf knot: two crossing leaves over a diamond weave.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M50 12 C66 30 66 52 50 74 C34 52 34 30 50 12 Z" stroke="currentColor" strokeWidth="2" />
          <path d="M20 34 C38 36 52 48 58 68 C40 66 26 54 20 34 Z" stroke="currentColor" strokeWidth="1.6" opacity="0.65" />
          <path d="M80 34 C62 36 48 48 42 68 C60 66 74 54 80 34 Z" stroke="currentColor" strokeWidth="1.6" opacity="0.65" />
          <path d="M50 74 V92 M38 84 h24" stroke="var(--gold)" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="50" cy="46" r="4" fill="var(--gold)" />
        </svg>
      );
    case "songket-minang":
      // Songket brooch: gold diamond lattice with a marun heart stone.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M50 6 L88 50 L50 94 L12 50 Z" stroke="var(--gold)" strokeWidth="2.4" />
          <path d="M50 20 L74 50 L50 80 L26 50 Z" stroke="currentColor" strokeWidth="1.4" opacity="0.75" />
          <path d="M50 34 L62 50 L50 66 L38 50 Z" fill="var(--accent)" />
          <circle cx="50" cy="50" r="4.5" fill="var(--gold)" />
          {[50, 12, 88].map((cx, i) => (
            <circle key={cx} cx={cx} cy={i === 0 ? 6 : 50} r="3" fill="var(--gold)" />
          ))}
          <circle cx="50" cy="94" r="3" fill="var(--gold)" />
        </svg>
      );
    case "kamboja-bali":
      // Frangipani blossom, five petals around a gold heart.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <g transform="translate(50 50)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <path
                key={deg}
                d="M0 -6 C14 -16 15 -34 4 -44 C-8 -36 -9 -16 0 -6 Z"
                fill="#fdeeda"
                stroke="currentColor"
                strokeWidth="1.8"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle r="7" fill="var(--gold)" />
          </g>
        </svg>
      );
    case "ulos-danau":
      // Weave knot: interlaced stripes tied over a lake wave.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <rect x="14" y="18" width="72" height="9" fill="currentColor" />
          <rect x="14" y="31" width="72" height="4" fill="var(--gold)" />
          <path d="M14 52 q9 -9 18 0 t18 0 t18 0 t18 0" stroke="var(--gold)" strokeWidth="3" fill="none" />
          <rect x="14" y="65" width="72" height="4" fill="var(--gold)" />
          <rect x="14" y="73" width="72" height="9" fill="currentColor" />
          <path d="M50 12 v76" stroke="var(--paper)" strokeWidth="3" opacity="0.55" />
        </svg>
      );
    case "pucuk-melayu":
      // Pucuk rebung medallion: nested shoots inside a ring.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="46" stroke="var(--gold)" strokeWidth="1.4" />
          <g stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
            <path d="M24 78 L50 22 L76 78" />
            <path d="M36 78 L50 42 L64 78" opacity="0.65" />
            <path d="M45 78 L50 60 L55 78" opacity="0.45" />
          </g>
          <path d="M20 82 H80" stroke="var(--gold)" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "mihrab-zamrud":
      // Hanging lantern inside a mihrab arch.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M18 94 V44 C18 24 34 12 50 6 C66 12 82 24 82 44 V94" stroke="currentColor" strokeWidth="2.2" />
          <path d="M50 10 V26" stroke="var(--gold)" strokeWidth="2.4" />
          <path d="M38 34 h24 l5 10 -5 26 h-24 l-5 -26 Z" fill="var(--accent)" />
          <path d="M38 34 h24 M36 56 h28" stroke="var(--gold)" strokeWidth="2" />
          <circle cx="50" cy="52" r="7" fill="var(--gold)" />
          <path d="M50 70 v10 M44 86 h12" stroke="var(--gold)" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "hong-emas":
      // Double-ring medallion with a cloud swirl heart.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="45" stroke="var(--gold)" strokeWidth="2.6" />
          <circle cx="50" cy="50" r="36" stroke="currentColor" strokeWidth="1.6" />
          <path d="M26 62 h34 a11 11 0 1 0 -11 -11 a8.5 8.5 0 1 0 8.5 8.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <path d="M34 74 h32" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />
          {[50, 14, 86].map((cx, i) => (
            <circle key={cx} cx={cx} cy={i === 0 ? 5 : 50} r="3.4" fill="var(--gold)" />
          ))}
          <circle cx="50" cy="95" r="3.4" fill="var(--gold)" />
        </svg>
      );
    case "surat-sepia":
      // Wax seal: scalloped burgundy disc over a ribbon.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M36 70 L28 95 L43 86 L50 97 L57 86 L72 95 L64 70" fill="var(--gold)" opacity="0.8" />
          <path d="M50 8 a42 42 0 1 1 -0.01 0" fill="var(--accent)" stroke="var(--accent)" strokeWidth="7" strokeDasharray="6 7" strokeLinecap="round" />
          <circle cx="50" cy="50" r="30" fill="var(--accent)" />
          <circle cx="50" cy="50" r="23" stroke="var(--paper)" strokeWidth="1.2" opacity="0.75" />
          {center ? (
            <text x="50" y="56" textAnchor="middle" className={`${styles.iconicText} ${styles.iconicTextLight}`}>
              {initialsText}
            </text>
          ) : (
            <path d="M50 66 C34 52 38 34 50 42 C62 34 66 52 50 66 Z" fill="var(--paper)" />
          )}
        </svg>
      );
    case "kapel-putih":
      // Chapel window with stained-glass panes and a dove of light.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M24 94 V42 C24 22 38 10 50 5 C62 10 76 22 76 42 V94 Z" fill="var(--card)" stroke="currentColor" strokeWidth="2.4" />
          <path d="M50 8 V94 M25 44 H75 M32 70 H68" stroke="var(--gold)" strokeWidth="1.8" />
          <circle cx="50" cy="30" r="9" fill="var(--gold)" opacity="0.85" />
          <path d="M38 82 C44 72 56 72 62 82 C55 78 45 78 38 82 Z" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case "angin-samudra":
      // Compass rose over a wave.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="44" r="34" stroke="currentColor" strokeWidth="2.2" />
          <path d="M50 14 L57 44 L50 74 L43 44 Z" fill="var(--accent)" />
          <path d="M20 44 L50 37 L80 44 L50 51 Z" fill="var(--gold)" />
          <circle cx="50" cy="44" r="5" fill="var(--card)" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 90 q9.5 -8 19 0 t19 0 t19 0 t19 0" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "taman-sage":
      // Sage leaf medallion: two sprigs tied in a ring.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="45" stroke="var(--gold)" strokeWidth="1.6" />
          <path d="M50 84 C50 62 50 40 50 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          {[30, 46, 62].map((y, i) => (
            <g key={y} fill="currentColor" opacity={0.95 - i * 0.14}>
              <ellipse cx={38 - i * 2} cy={y} rx="14" ry="6" transform={`rotate(-36 ${38 - i * 2} ${y})`} />
              <ellipse cx={62 + i * 2} cy={y} rx="14" ry="6" transform={`rotate(36 ${62 + i * 2} ${y})`} />
            </g>
          ))}
          <circle cx="50" cy="14" r="5" fill="var(--gold)" />
          <path d="M42 86 h16" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "noir-sinematik":
      // Champagne film reel.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="3" />
          <circle cx="50" cy="50" r="35" stroke="var(--gold)" strokeWidth="1.6" opacity="0.8" />
          {[0, 72, 144, 216, 288].map((deg) => {
            const a = (deg * Math.PI) / 180;
            return <circle key={deg} cx={50 + Math.cos(a) * 22} cy={50 + Math.sin(a) * 22} r="8.5" fill="var(--accent)" />;
          })}
          <circle cx="50" cy="50" r="7" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case "beludru-burgundy":
      // Oval cameo brooch with a rose relief.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <ellipse cx="50" cy="50" rx="34" ry="45" fill="var(--accent)" />
          <ellipse cx="50" cy="50" rx="34" ry="45" stroke="var(--gold)" strokeWidth="3" strokeDasharray="2.5 5" strokeLinecap="round" />
          <ellipse cx="50" cy="50" rx="25" ry="36" stroke="var(--paper)" strokeWidth="1.2" opacity="0.8" />
          <path d="M50 70 C34 56 38 34 50 43 C62 34 66 56 50 70 Z" fill="var(--paper)" />
          <path d="M50 76 C46 82 42 84 36 84 M50 76 C54 82 58 84 64 84" stroke="var(--gold)" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="50" cy="8" r="4" fill="var(--gold)" />
        </svg>
      );
    case "pastel-seoul":
      // Photo card with a cherry blossom sticker.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <g transform="rotate(-5 50 52)">
            <rect x="22" y="12" width="56" height="72" rx="7" fill="var(--card)" stroke="currentColor" strokeWidth="2.4" />
            <rect x="30" y="20" width="40" height="42" rx="4" fill="var(--gold)" opacity="0.55" />
            <path d="M30 62 C42 44 52 52 60 40 L70 62 Z" fill="currentColor" opacity="0.75" />
            <path d="M34 74 h32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          </g>
          <g transform="translate(76 22)" fill="var(--accent)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <circle key={deg} cx="0" cy="-8" r="6.6" transform={`rotate(${deg})`} />
            ))}
            <circle r="3.8" fill="var(--card)" />
          </g>
        </svg>
      );
    case "taman-kaca":
      // Glass dome terrarium with a blooming flower.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M20 86 V52 C20 28 34 14 50 12 C66 14 80 28 80 52 V86" stroke="currentColor" strokeWidth="2.6" />
          <path d="M50 13 V86 M24 48 H76" stroke="var(--gold)" strokeWidth="1.5" opacity="0.75" />
          <path d="M50 86 C50 70 50 58 50 48" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="39" cy="68" rx="11" ry="5" fill="currentColor" opacity="0.85" transform="rotate(-34 39 68)" />
          <ellipse cx="61" cy="62" rx="11" ry="5" fill="currentColor" opacity="0.7" transform="rotate(34 61 62)" />
          <g transform="translate(50 40)" fill="var(--gold)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse key={deg} cx="0" cy="-9" rx="5.4" ry="9.5" transform={`rotate(${deg})`} />
            ))}
            <circle r="4.4" fill="var(--accent)" />
          </g>
          <path d="M14 90 h72" stroke="var(--gold)" strokeWidth="4" strokeLinecap="round" />
          <circle cx="50" cy="8" r="4" fill="var(--gold)" />
        </svg>
      );
    case "terakota-rustic":
      // Clay vase with dried pampas.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          {[34, 50, 66].map((x, i) => (
            <g key={x} stroke="var(--gold)" strokeWidth="2.4" strokeLinecap="round">
              <path d={`M50 52 C${x} 38 ${x - 4} 24 ${x + (i - 1) * 6} 10`} />
              <ellipse cx={x + (i - 1) * 6} cy="12" rx="5" ry="11" fill="var(--gold)" stroke="none" opacity="0.9" transform={`rotate(${(i - 1) * 18} ${x + (i - 1) * 6} 12)`} />
            </g>
          ))}
          <path d="M38 48 h24 c2 8 10 12 10 24 c0 14 -9 22 -22 22 c-13 0 -22 -8 -22 -22 c0 -12 8 -16 10 -24 Z" fill="var(--accent)" />
          <path d="M34 66 C44 72 56 72 66 66 M36 80 C45 85 55 85 64 80" stroke="var(--paper)" strokeWidth="2.2" opacity="0.8" />
          <path d="M36 48 h28" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
        </svg>
      );
    case "ilustrasi-berdua":
      // Two heart balloons tied together.
      return (
        <svg className={cls} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M36 52 C16 36 22 12 36 22 C50 12 56 36 36 52 Z" fill="var(--accent)" />
          <path d="M66 48 C49 33 54 11 66 20 C78 11 83 33 66 48 Z" fill="var(--gold)" />
          <path d="M36 52 C40 68 46 76 50 92 M66 48 C62 66 56 78 50 92" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="50" cy="93" r="3.4" fill="currentColor" />
          <circle cx="28" cy="30" r="4" fill="var(--paper)" opacity="0.8" />
          <circle cx="59" cy="27" r="3.4" fill="var(--paper)" opacity="0.85" />
        </svg>
      );
  }
}

/** Line — iconic object — line divider used between sections. */
function SectionDivider({ variant, initialsText }: { variant: EngineVariant; initialsText?: string }) {
  return (
    <div className={styles.divider} aria-hidden="true">
      <span className={styles.dividerLine} />
      <IconicObject variant={variant} initialsText={initialsText} size="sm" />
      <span className={styles.dividerLine} />
    </div>
  );
}

/**
 * Layered original landscape per adat variant (back / middle / front).
 * Layers drift very slowly on the live guest surface only; preview and
 * catalog stay still, and prefers-reduced-motion disables the drift.
 */
function TemplateScene({ variant, compact = false }: { variant: SceneVariant; compact?: boolean }) {
  const cls = `${styles.scene} ${compact ? styles.sceneCompact : ""}`;
  const back = styles.sceneBack;
  const mid = styles.sceneMid;
  const front = styles.sceneFront;
  switch (variant) {
    case "sogan-keraton":
      // Gunungan silhouette behind terraced sawah.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="58" r="30" fill="var(--gold)" opacity="0.75" />
            <path d="M180 18 C196 58 214 96 238 150 L122 150 C146 96 164 58 180 18 Z" fill="currentColor" opacity="0.34" />
            <path d="M180 44 C190 74 202 104 216 142 L144 142 C158 104 170 74 180 44 Z" fill="currentColor" opacity="0.3" />
          </g>
          <g className={mid}>
            <path d="M0 138 C60 118 120 132 180 124 C240 116 300 130 360 120 L360 210 L0 210 Z" fill="currentColor" opacity="0.42" />
            {[36, 324].map((x) => (
              <g key={x} stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.75">
                <path d={`M${x} 150 C${x + 2} 118 ${x - 2} 100 ${x - 6} 84`} />
                <path d={`M${x - 6} 84 C${x - 24} 70 ${x - 34} 72 ${x - 42} 80 M${x - 6} 84 C${x - 2} 64 ${x + 8} 58 ${x + 18} 62 M${x - 6} 84 C${x + 12} 72 ${x + 24} 76 ${x + 30} 86`} fill="none" />
              </g>
            ))}
          </g>
          <g className={front}>
            <path d="M0 168 C70 152 140 166 210 158 C270 151 320 162 360 156 L360 210 L0 210 Z" fill="currentColor" opacity="0.66" />
            {[176, 190, 204].map((y, i) => (
              <path key={y} d={`M${-10 + i * 18} ${y} C80 ${y - 12} 170 ${y + 2} 260 ${y - 6} C310 ${y - 11} 340 ${y - 4} 370 ${y - 8}`} stroke="var(--paper)" strokeWidth="2" opacity="0.55" fill="none" />
            ))}
          </g>
        </svg>
      );
    case "priangan-teduh":
      // Misty Priangan ridges over tea-hill terraces and pines.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="288" cy="44" r="24" fill="var(--gold)" opacity="0.8" />
            <path d="M0 118 L72 52 L128 96 L196 38 L262 92 L318 56 L360 88 L360 210 L0 210 Z" fill="currentColor" opacity="0.3" />
            <path d="M0 104 C80 92 160 106 240 96 C300 89 340 98 360 94 L360 116 C280 128 90 128 0 118 Z" fill="var(--paper)" opacity="0.55" />
          </g>
          <g className={mid}>
            <path d="M0 146 C64 116 128 134 192 122 C256 110 312 128 360 118 L360 210 L0 210 Z" fill="currentColor" opacity="0.48" />
            {[52, 92, 272, 312].map((x) => (
              <g key={x} fill="currentColor" opacity="0.85">
                <path d={`M${x} 96 l13 26 h-8 l11 20 h-32 l11 -20 h-8 Z`} />
                <rect x={x - 2} y="140" width="4" height="14" />
              </g>
            ))}
          </g>
          <g className={front}>
            <path d="M0 176 C80 156 170 172 250 162 C300 156 336 164 360 160 L360 210 L0 210 Z" fill="currentColor" opacity="0.72" />
            {[184, 196].map((y) => (
              <path key={y} d={`M0 ${y} C90 ${y - 10} 190 ${y + 2} 280 ${y - 6} C320 ${y - 9} 345 ${y - 4} 360 ${y - 6}`} stroke="var(--paper)" strokeWidth="2" opacity="0.5" fill="none" />
            ))}
          </g>
        </svg>
      );
    case "songket-minang":
      // Rumah gadang: stacked gonjong roofs, raised body, front stairs.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="40" r="22" fill="var(--gold)" opacity="0.85" />
            <path d="M0 150 C70 124 140 140 210 130 C280 120 330 134 360 128 L360 210 L0 210 Z" fill="currentColor" opacity="0.3" />
          </g>
          <g className={mid}>
            <path d="M28 96 C58 92 70 58 84 34 C96 56 106 78 132 84 L228 84 C254 78 264 56 276 34 C290 58 302 92 332 96 C300 104 262 104 228 100 L132 100 C98 104 60 104 28 96 Z" fill="currentColor" opacity="0.9" />
            <path d="M104 84 C122 80 130 56 140 40 C150 58 158 72 176 76 L184 76 C202 72 210 58 220 40 C230 56 238 80 256 84 C228 90 132 90 104 84 Z" fill="var(--gold)" opacity="0.9" />
            <rect x="66" y="100" width="228" height="52" fill="currentColor" opacity="0.72" />
            {[92, 132, 172, 212, 252].map((x) => (
              <rect key={x} x={x} y="112" width="18" height="26" fill="var(--paper)" opacity="0.85" />
            ))}
            {[78, 118, 158, 198, 238, 278].map((x) => (
              <rect key={x} x={x} y="152" width="6" height="30" fill="currentColor" opacity="0.8" />
            ))}
          </g>
          <g className={front}>
            <path d="M158 182 h44 l10 28 h-64 Z" fill="currentColor" opacity="0.85" />
            {[45, 95, 145, 215, 265, 315].map((cx) => (
              <path key={cx} d={`M${cx} 188 l9 8 -9 8 -9 -8 Z`} fill="var(--gold)" opacity="0.9" />
            ))}
            <rect x="0" y="204" width="360" height="6" fill="currentColor" opacity="0.6" />
          </g>
        </svg>
      );
    case "kamboja-bali":
      // Split gate with a sunlit path and frangipani branches.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="86" r="34" fill="var(--gold)" opacity="0.65" />
            <path d="M0 158 C70 138 130 150 180 144 C230 138 300 150 360 140 L360 210 L0 210 Z" fill="currentColor" opacity="0.32" />
          </g>
          <g className={mid} fill="currentColor">
            <path d="M96 196 V150 h14 v-18 h12 v-18 h12 v-18 h14 v-30 l18 14 v116 Z" opacity="0.88" />
            <path d="M264 196 V150 h-14 v-18 h-12 v-18 h-12 v-18 h-14 v-30 l-18 14 v116 Z" opacity="0.88" />
            <path d="M158 210 L172 156 h16 L202 210 Z" fill="var(--paper)" opacity="0.8" />
          </g>
          <g className={front}>
            {[30, 330].map((x, side) => (
              <g key={x}>
                <path d={`M${x} 210 C${x + (side ? -8 : 8)} 160 ${x + (side ? -20 : 20)} 120 ${x + (side ? -34 : 34)} 92`} stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.8" />
                {[[0, 0], [26, -22], [-16, -34]].map(([dx, dy], i) => (
                  <g key={i} transform={`translate(${x + (side ? -34 - dx : 34 + dx)} ${92 + dy})`} fill="var(--card)" stroke="currentColor" strokeWidth="1.4">
                    {[0, 72, 144, 216, 288].map((deg) => (
                      <ellipse key={deg} cx="0" cy="-8" rx="4.6" ry="9" transform={`rotate(${deg})`} />
                    ))}
                    <circle r="3" fill="var(--gold)" stroke="none" />
                  </g>
                ))}
              </g>
            ))}
            <path d="M0 198 C90 188 270 188 360 198 L360 210 L0 210 Z" fill="currentColor" opacity="0.55" />
          </g>
        </svg>
      );
    case "ulos-danau":
      // Lake waves, island hill, and a small boat under weave stripes.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="70" cy="42" r="22" fill="var(--gold)" opacity="0.75" />
            <path d="M0 116 L84 58 L150 104 L228 48 L300 100 L360 66 L360 210 L0 210 Z" fill="currentColor" opacity="0.3" />
            <path d="M118 132 C150 100 212 100 244 132 Z" fill="currentColor" opacity="0.45" />
          </g>
          <g className={mid}>
            <path d="M0 138 C60 126 120 140 180 132 C240 124 300 138 360 130 L360 210 L0 210 Z" fill="var(--gold)" opacity="0.55" />
            <g transform="translate(238 140)">
              <path d="M-34 14 C-18 24 22 24 38 12 L28 26 L-22 26 Z" fill="currentColor" />
              <path d="M2 12 V-22 L24 10 Z" fill="var(--card)" stroke="currentColor" strokeWidth="1.6" />
              <path d="M-2 12 V-14 L-18 10 Z" fill="currentColor" opacity="0.7" />
            </g>
          </g>
          <g className={front}>
            {[158, 174, 190].map((y, i) => (
              <path key={y} d={`M${-16 + i * 12} ${y} q18 -11 36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0`} stroke="currentColor" strokeWidth="3" fill="none" opacity={0.75 - i * 0.16} />
            ))}
            <rect x="0" y="200" width="360" height="5" fill="currentColor" opacity="0.85" />
            <rect x="0" y="207" width="360" height="3" fill="var(--gold)" />
          </g>
        </svg>
      );
    case "pucuk-melayu":
      // River bend, stilt house, and pucuk rebung clusters.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="306" cy="40" r="22" fill="var(--gold)" opacity="0.8" />
            <path d="M0 128 C70 104 140 120 210 110 C280 100 330 114 360 108 L360 210 L0 210 Z" fill="currentColor" opacity="0.3" />
          </g>
          <g className={mid}>
            <g transform="translate(196 62)">
              <path d="M-52 34 C-30 26 -18 6 -8 -8 C0 6 10 20 30 26 L74 26 C92 20 100 6 108 -8 C118 8 128 24 146 32 C112 42 -18 44 -52 34 Z" fill="currentColor" opacity="0.9" />
              <rect x="-30" y="38" width="150" height="40" fill="currentColor" opacity="0.7" />
              {[ -12, 28, 68 ].map((x) => (
                <rect key={x} x={x} y="48" width="20" height="20" fill="var(--paper)" opacity="0.9" />
              ))}
              {[-22, 18, 58, 98].map((x) => (
                <rect key={x} x={x} y="78" width="6" height="30" fill="currentColor" opacity="0.85" />
              ))}
            </g>
            {[44, 84].map((cx) => (
              <g key={cx} stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" fill="none" opacity="0.9">
                <path d={`M${cx - 26} 168 L${cx} 96 L${cx + 26} 168`} />
                <path d={`M${cx - 15} 168 L${cx} 120 L${cx + 15} 168`} opacity="0.65" />
              </g>
            ))}
          </g>
          <g className={front}>
            <path d="M0 182 C70 164 120 196 190 186 C260 176 310 192 360 184 L360 210 L0 210 Z" fill="var(--gold)" opacity="0.5" />
            <path d="M-8 196 C70 182 140 204 220 194 C290 186 330 198 368 192" stroke="currentColor" strokeWidth="3" fill="none" opacity="0.7" />
            {[316, 344].map((cx) => (
              <g key={cx} stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" fill="none">
                <path d={`M${cx - 18} 196 L${cx} 142 L${cx + 18} 196`} />
                <path d={`M${cx - 9} 196 L${cx} 162 L${cx + 9} 196`} opacity="0.6" />
              </g>
            ))}
          </g>
        </svg>
      );
    case "mihrab-zamrud":
      // Layered mihrab arches, dome skyline, hanging lanterns.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="52" r="27" fill="var(--gold)" opacity="0.8" />
            <path d="M180 22 C204 44 218 66 220 96 L140 96 C142 66 156 44 180 22 Z" fill="currentColor" opacity="0.4" />
            <rect x="176" y="8" width="8" height="20" fill="var(--gold)" />
            {[52, 308].map((x) => (
              <g key={x} fill="currentColor" opacity="0.45">
                <rect x={x - 7} y="62" width="14" height="104" />
                <path d={`M${x - 13} 64 C${x - 6} 46 ${x + 6} 46 ${x + 13} 64 Z`} />
                <rect x={x - 12} y="92" width="24" height="7" fill="var(--gold)" />
              </g>
            ))}
          </g>
          <g className={mid}>
            <path d="M86 210 V118 C86 76 128 50 180 38 C232 50 274 76 274 118 V210" stroke="currentColor" strokeWidth="7" opacity="0.75" />
            <path d="M112 210 V126 C112 92 142 70 180 60 C218 70 248 92 248 126 V210" stroke="var(--gold)" strokeWidth="3" opacity="0.9" />
            {[128, 180, 232].map((x, i) => (
              <g key={x}>
                <path d={`M${x} ${i === 1 ? 62 : 82} v16`} stroke="var(--gold)" strokeWidth="2.4" />
                <path d={`M${x - 10} ${i === 1 ? 84 : 104} h20 l4 9 -4 22 h-20 l-4 -22 Z`} fill="currentColor" opacity="0.92" />
                <circle cx={x} cy={i === 1 ? 99 : 119} r="5" fill="var(--gold)" />
              </g>
            ))}
          </g>
          <g className={front}>
            <path d="M0 188 C80 174 150 186 220 178 C280 172 330 180 360 176 L360 210 L0 210 Z" fill="currentColor" opacity="0.68" />
            {[58, 118, 180, 242, 302].map((cx) => (
              <path key={cx} d={`M${cx} 190 l3 6.4 6.4 3 -6.4 3 -3 6.4 -3 -6.4 -6.4 -3 6.4 -3 Z`} fill="var(--gold)" />
            ))}
          </g>
        </svg>
      );
    case "hong-emas":
      // Lanterns and cloud swirls over tiled roof curves.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="58" r="40" fill="none" stroke="var(--gold)" strokeWidth="3" opacity="0.85" />
            <circle cx="180" cy="58" r="30" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.7" />
            {[56, 120, 240, 304].map((cx, i) => (
              <path key={cx} d={`M${cx - 30} ${52 + (i % 2) * 26} h38 a10 10 0 1 0 -10 -10 a8 8 0 1 0 8 8`} stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
            ))}
          </g>
          <g className={mid}>
            {[84, 180, 276].map((x, i) => (
              <g key={x}>
                <path d={`M${x} 0 v${34 + (i % 2) * 14}`} stroke="var(--gold)" strokeWidth="2.4" />
                <ellipse cx={x} cy={64 + (i % 2) * 14} rx="27" ry="31" fill="currentColor" opacity="0.94" />
                <path d={`M${x - 27} ${64 + (i % 2) * 14} h54 M${x} ${33 + (i % 2) * 14} v62`} stroke="var(--gold)" strokeWidth="2" opacity="0.9" />
                <path d={`M${x - 12} ${95 + (i % 2) * 14} h24 M${x} ${95 + (i % 2) * 14} v18`} stroke="var(--gold)" strokeWidth="2.6" strokeLinecap="round" />
              </g>
            ))}
          </g>
          <g className={front}>
            <path d="M-10 176 C70 150 120 128 180 128 C240 128 290 150 370 176 C300 190 240 184 180 184 C120 184 60 190 -10 176 Z" fill="currentColor" opacity="0.88" />
            {[0, 1, 2].map((i) => (
              <path key={i} d={`M${18 + i * 10} ${188 + i * 8} C110 ${172 + i * 8} 250 ${172 + i * 8} ${342 - i * 10} ${188 + i * 8}`} stroke="var(--gold)" strokeWidth="2.4" opacity={0.9 - i * 0.25} fill="none" />
            ))}
            <rect x="0" y="204" width="360" height="6" fill="currentColor" opacity="0.7" />
          </g>
        </svg>
      );
    case "surat-sepia":
      // Open envelope, letter sheet, stamps, and a wax seal.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="306" cy="44" r="30" stroke="currentColor" strokeWidth="2.4" opacity="0.55" />
            <circle cx="306" cy="44" r="20" stroke="currentColor" strokeWidth="1.6" opacity="0.45" />
            {[0, 1, 2].map((i) => (
              <path key={i} d={`M18 ${36 + i * 18} C70 ${22 + i * 18} 120 ${46 + i * 18} 176 ${32 + i * 18}`} stroke="currentColor" strokeWidth="2" opacity="0.4" />
            ))}
          </g>
          <g className={mid}>
            <rect x="104" y="26" width="152" height="128" rx="4" fill="var(--card)" stroke="currentColor" strokeWidth="2.4" transform="rotate(-3 180 90)" />
            {[58, 80, 102, 124].map((y, i) => (
              <path key={y} d={`M128 ${y} h${i % 2 ? 72 : 104}`} stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.55" transform="rotate(-3 180 90)" />
            ))}
            <g transform="rotate(-3 180 90)">
              <rect x="216" y="38" width="30" height="38" fill="var(--gold)" opacity="0.85" />
              <path d="M221 68 C228 54 236 54 241 68 Z" fill="var(--card)" />
            </g>
          </g>
          <g className={front}>
            <path d="M28 116 L180 178 L332 116 L332 210 L28 210 Z" fill="currentColor" opacity="0.82" />
            <path d="M28 116 L180 178 L332 116" stroke="var(--gold)" strokeWidth="3.4" fill="none" />
            <path d="M28 210 L132 150 M332 210 L228 150" stroke="var(--paper)" strokeWidth="2.4" opacity="0.65" />
            <circle cx="180" cy="168" r="24" fill="var(--gold)" />
            <circle cx="180" cy="168" r="24" stroke="var(--gold)" strokeWidth="6" strokeDasharray="5 6" strokeLinecap="round" />
            <path d="M180 180 C166 168 170 154 180 161 C190 154 194 168 180 180 Z" fill="var(--card)" />
          </g>
        </svg>
      );
    case "kapel-putih":
      // Chapel facade: tall window, side arches, white flowers.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="66" r="46" fill="var(--gold)" opacity="0.4" />
            {[44, 316].map((x) => (
              <path key={x} d={`M${x - 26} 210 V118 C${x - 26} 92 ${x - 10} 78 ${x} 72 C${x + 10} 78 ${x + 26} 92 ${x + 26} 118 V210 Z`} fill="currentColor" opacity="0.3" />
            ))}
          </g>
          <g className={mid}>
            <path d="M116 210 V104 C116 58 146 30 180 18 C214 30 244 58 244 104 V210 Z" fill="var(--card)" stroke="currentColor" strokeWidth="3.4" />
            <path d="M180 20 V210 M118 104 H242 M134 152 H226" stroke="var(--gold)" strokeWidth="2.4" />
            <circle cx="180" cy="66" r="19" fill="var(--gold)" opacity="0.9" />
            <path d="M180 34 V98 M164 52 H196" stroke="var(--card)" strokeWidth="4" />
            <path d="M150 196 C162 176 198 176 210 196 C194 186 166 186 150 196 Z" fill="currentColor" opacity="0.75" />
          </g>
          <g className={front}>
            <path d="M0 196 C90 184 270 184 360 196 L360 210 L0 210 Z" fill="currentColor" opacity="0.55" />
            {[52, 96, 264, 308].map((cx, i) => (
              <g key={cx} transform={`translate(${cx} ${188 - (i % 2) * 10})`}>
                {[0, 72, 144, 216, 288].map((deg) => (
                  <ellipse key={deg} cx="0" cy="-8" rx="4.6" ry="9" fill="var(--card)" stroke="currentColor" strokeWidth="1.2" transform={`rotate(${deg})`} />
                ))}
                <circle r="3.2" fill="var(--gold)" />
              </g>
            ))}
          </g>
        </svg>
      );
    case "angin-samudra":
      // Sun over layered waves with a sailboat and gulls.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="74" r="42" fill="var(--gold)" opacity="0.9" />
            <circle cx="180" cy="74" r="58" fill="none" stroke="var(--gold)" strokeWidth="2.4" opacity="0.55" />
            {[70, 282].map((cx, i) => (
              <path key={cx} d={`M${cx - 22} ${46 + i * 18} q11 -10 22 0 q11 -10 22 0`} stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" opacity="0.75" />
            ))}
          </g>
          <g className={mid}>
            <path d="M0 132 C60 112 120 132 180 120 C240 108 300 128 360 116 L360 210 L0 210 Z" fill="currentColor" opacity="0.42" />
            <g transform="translate(248 108)">
              <path d="M-38 30 C-18 42 24 42 42 28 L30 46 L-26 46 Z" fill="currentColor" />
              <path d="M2 28 V-34 L34 24 Z" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
              <path d="M-3 28 V-20 L-26 24 Z" fill="var(--gold)" />
            </g>
          </g>
          <g className={front}>
            {[150, 168, 186].map((y, i) => (
              <path key={y} d={`M-14 ${y} q18 -12 36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0`} stroke="currentColor" strokeWidth="3.4" fill="none" opacity={0.9 - i * 0.22} />
            ))}
            <path d="M0 202 C90 190 270 190 360 202 L360 210 L0 210 Z" fill="var(--gold)" opacity="0.65" />
          </g>
        </svg>
      );
    case "taman-sage":
      // Garden trellis arch, layered hedges, stepping-stone path.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="292" cy="40" r="23" fill="var(--gold)" opacity="0.85" />
            <path d="M0 140 C70 116 140 132 210 122 C280 112 330 126 360 120 L360 210 L0 210 Z" fill="currentColor" opacity="0.3" />
            {[36, 324].map((x) => (
              <g key={x} fill="currentColor" opacity="0.55">
                <circle cx={x} cy="96" r="30" />
                <circle cx={x + (x < 180 ? 26 : -26)} cy="112" r="22" />
              </g>
            ))}
          </g>
          <g className={mid}>
            <path d="M104 210 V118 C104 66 140 38 180 34 C220 38 256 66 256 118 V210" stroke="currentColor" strokeWidth="7" />
            <path d="M124 210 V124 C124 82 150 58 180 54 C210 58 236 82 236 124 V210" stroke="var(--gold)" strokeWidth="3" opacity="0.9" />
            {[118, 150, 210, 242].map((x, i) => (
              <g key={x} transform={`translate(${x} ${62 + (i % 2) * 34})`} fill="var(--gold)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <ellipse key={deg} cx="0" cy="-7" rx="4.2" ry="8" transform={`rotate(${deg})`} />
                ))}
                <circle r="3" fill="var(--card)" />
              </g>
            ))}
            <path d="M180 40 C196 26 214 24 228 32 M180 40 C164 26 146 24 132 32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </g>
          <g className={front}>
            <path d="M0 182 C80 164 150 178 220 170 C280 163 330 172 360 168 L360 210 L0 210 Z" fill="currentColor" opacity="0.62" />
            <path d="M156 210 L172 178 h16 L204 210 Z" fill="var(--card)" opacity="0.9" />
            {[52, 96, 264, 308].map((cx, i) => (
              <g key={cx} transform={`translate(${cx} ${188 - (i % 2) * 12})`} fill="var(--card)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <ellipse key={deg} cx="0" cy="-6" rx="3.8" ry="7" transform={`rotate(${deg})`} />
                ))}
                <circle r="2.8" fill="var(--gold)" />
              </g>
            ))}
          </g>
        </svg>
      );
    case "noir-sinematik":
      // Cinema marquee, spotlight cones, city skyline.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            {[44, 96, 268, 318].map((cx, i) => (
              <path key={cx} d={`M${cx} ${26 + (i % 2) * 22} l2.6 5.6 6 .8 -4.4 4.2 1.1 6 -5.3 -3 -5.3 3 1.1 -6 -4.4 -4.2 6 -.8 Z`} fill="var(--gold)" opacity="0.9" />
            ))}
            <path d="M52 210 L150 66 L186 66 L128 210 Z" fill="var(--gold)" opacity="0.16" />
            <path d="M308 210 L210 66 L174 66 L232 210 Z" fill="var(--gold)" opacity="0.16" />
          </g>
          <g className={mid}>
            <rect x="104" y="30" width="152" height="58" rx="8" fill="var(--card)" stroke="var(--gold)" strokeWidth="3" />
            {[118, 146, 174, 202, 230].map((x) => (
              <circle key={x} cx={x} cy="40" r="4" fill="var(--gold)" />
            ))}
            {[118, 146, 174, 202, 230].map((x) => (
              <circle key={x} cx={x} cy="78" r="4" fill="var(--gold)" opacity="0.75" />
            ))}
            <path d="M132 59 h96" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            <path d="M150 70 h60" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
            {[126, 234].map((x) => (
              <path key={x} d={`M${x} 88 v44 M${x - 10} 132 h20`} stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            ))}
          </g>
          <g className={front}>
            <path d="M0 210 V168 h34 v-26 h30 v26 h26 v-40 h34 v40 h28 v-22 h30 v22 h26 v-34 h34 v34 h30 v-24 h30 v24 h28 V210 Z" fill="currentColor" opacity="0.92" />
            {[20, 52, 108, 140, 196, 252, 300, 332].map((x, i) => (
              <rect key={x} x={x} y={176 + (i % 2) * 14} width="9" height="11" fill="var(--gold)" opacity="0.95" />
            ))}
            <rect x="0" y="204" width="360" height="6" fill="var(--gold)" opacity="0.8" />
          </g>
        </svg>
      );
    case "beludru-burgundy":
      // Velvet theatre curtains, chandelier, tassel swag.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="86" r="52" fill="var(--gold)" opacity="0.32" />
            <path d="M180 0 v26" stroke="var(--gold)" strokeWidth="3" />
            <path d="M128 52 C150 72 210 72 232 52 M142 40 C160 56 200 56 218 40" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />
            {[128, 154, 180, 206, 232].map((x, i) => (
              <g key={x}>
                <circle cx={x} cy={i === 2 ? 66 : 56} r="6" fill="var(--gold)" />
                <path d={`M${x} ${i === 2 ? 72 : 62} v10`} stroke="var(--gold)" strokeWidth="2.4" />
              </g>
            ))}
          </g>
          <g className={mid} fill="currentColor">
            <path d="M0 0 h118 C92 44 84 104 96 210 L0 210 Z" opacity="0.96" />
            <path d="M360 0 H242 C268 44 276 104 264 210 L360 210 Z" opacity="0.96" />
            {[26, 52, 78].map((x) => (
              <path key={x} d={`M${x} 0 C${x + 14} 70 ${x + 10} 140 ${x + 16} 210`} stroke="var(--gold)" strokeWidth="2.4" opacity="0.5" fill="none" />
            ))}
            {[334, 308, 282].map((x) => (
              <path key={x} d={`M${x} 0 C${x - 14} 70 ${x - 10} 140 ${x - 16} 210`} stroke="var(--gold)" strokeWidth="2.4" opacity="0.5" fill="none" />
            ))}
            <path d="M0 0 h360 l-26 30 C280 12 240 34 180 34 C120 34 80 12 26 30 Z" opacity="0.98" />
          </g>
          <g className={front}>
            {[96, 264].map((x) => (
              <g key={x} stroke="var(--gold)" strokeWidth="3" strokeLinecap="round">
                <path d={`M${x} 118 v22`} />
                <path d={`M${x - 8} 156 l8 -16 8 16 Z`} fill="var(--gold)" stroke="none" />
              </g>
            ))}
            <path d="M96 196 C150 184 210 184 264 196 L264 210 L96 210 Z" fill="currentColor" opacity="0.85" />
            <path d="M110 202 h140" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "pastel-seoul":
      // Pastel cafe awning, cherry branch, floating photo cards.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="66" cy="42" r="24" fill="var(--gold)" opacity="0.75" />
            {[258, 312].map((cx, i) => (
              <path key={cx} d={`M${cx - 34} ${52 + i * 26} a20 15 0 0 1 18 -15 a24 17 0 0 1 30 -6 a18 14 0 0 1 16 21 Z`} fill="var(--card)" opacity="0.95" />
            ))}
            <path d="M360 18 C300 30 262 54 238 92" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            {[322, 292, 264].map((cx, i) => (
              <g key={cx} transform={`translate(${cx} ${34 + i * 24})`} fill="var(--accent)" opacity="0.9">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <circle key={deg} cx="0" cy="-9" r="7.4" transform={`rotate(${deg})`} />
                ))}
                <circle r="4" fill="var(--card)" />
              </g>
            ))}
          </g>
          <g className={mid}>
            <path d="M84 210 V118 h192 V210" stroke="currentColor" strokeWidth="6" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path key={i} d={`M${72 + i * 36} 92 h36 l-7 28 a18 12 0 0 1 -22 0 Z`} fill={i % 2 ? "var(--card)" : "currentColor"} stroke="currentColor" strokeWidth="2" />
            ))}
            <rect x="118" y="140" width="52" height="70" rx="6" fill="var(--card)" stroke="currentColor" strokeWidth="3" transform="rotate(-5 144 175)" />
            <rect x="192" y="140" width="52" height="70" rx="6" fill="var(--card)" stroke="currentColor" strokeWidth="3" transform="rotate(5 218 175)" />
            <path d="M144 182 C130 168 136 152 144 160 C152 152 158 168 144 182 Z" fill="var(--accent)" />
            <circle cx="218" cy="166" r="13" fill="var(--gold)" opacity="0.85" />
            <path d="M202 196 C212 184 224 184 234 196 Z" fill="currentColor" opacity="0.8" />
          </g>
          <g className={front}>
            <path d="M0 196 C90 184 270 184 360 196 L360 210 L0 210 Z" fill="currentColor" opacity="0.5" />
            {[56, 120, 240, 304].map((cx, i) => (
              <ellipse key={cx} cx={cx} cy={186 - (i % 2) * 14} rx="8" ry="4.6" fill="var(--accent)" opacity="0.85" transform={`rotate(-28 ${cx} ${186 - (i % 2) * 14})`} />
            ))}
          </g>
        </svg>
      );
    case "taman-kaca":
      // Glasshouse dome, hanging plants, butterflies.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="72" r="44" fill="var(--gold)" opacity="0.45" />
            {[64, 296].map((cx, i) => (
              <g key={cx} transform={`translate(${cx} ${52 + i * 30})`} fill="currentColor" opacity="0.8">
                <ellipse cx="-11" cy="-4" rx="13" ry="7" transform="rotate(-32)" />
                <ellipse cx="11" cy="-4" rx="13" ry="7" transform="rotate(32)" />
                <rect x="-2" y="-10" width="4" height="20" rx="2" />
              </g>
            ))}
          </g>
          <g className={mid}>
            <path d="M62 210 V126 C62 62 116 24 180 20 C244 24 298 62 298 126 V210" stroke="currentColor" strokeWidth="5" />
            <path d="M104 210 V132 C104 82 140 48 180 44 C220 48 256 82 256 132 V210" stroke="var(--gold)" strokeWidth="2.6" opacity="0.9" />
            <path d="M180 21 V210 M66 118 H294 M84 70 C140 92 220 92 276 70" stroke="currentColor" strokeWidth="2.2" opacity="0.55" />
            {[116, 180, 244].map((x, i) => (
              <g key={x}>
                <path d={`M${x} ${i === 1 ? 44 : 66} v24`} stroke="currentColor" strokeWidth="2.4" />
                <path d={`M${x - 16} ${i === 1 ? 68 : 90} h32 l-6 18 h-20 Z`} fill="currentColor" opacity="0.9" />
                <circle cx={x} cy={i === 1 ? 62 : 84} r="10" fill="var(--gold)" opacity="0.9" />
              </g>
            ))}
          </g>
          <g className={front}>
            <path d="M0 188 C80 170 150 184 220 176 C280 169 330 178 360 174 L360 210 L0 210 Z" fill="currentColor" opacity="0.6" />
            {[58, 118, 242, 302].map((cx, i) => (
              <g key={cx} transform={`translate(${cx} ${190 - (i % 2) * 12})`} fill="var(--card)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <ellipse key={deg} cx="0" cy="-7" rx="4.4" ry="8.4" transform={`rotate(${deg})`} />
                ))}
                <circle r="3.2" fill="var(--gold)" />
              </g>
            ))}
            <path d="M150 210 L168 184 h24 L210 210 Z" fill="var(--card)" opacity="0.85" />
          </g>
        </svg>
      );
    case "terakota-rustic":
      // Layered clay arches, sun, pampas, gerabah pots.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="180" cy="66" r="36" fill="var(--gold)" opacity="0.95" />
            <circle cx="180" cy="66" r="50" fill="none" stroke="var(--gold)" strokeWidth="2.4" opacity="0.6" />
            <path d="M0 150 C70 128 140 142 210 134 C280 126 330 138 360 132 L360 210 L0 210 Z" fill="currentColor" opacity="0.3" />
          </g>
          <g className={mid}>
            <path d="M78 210 V128 C78 76 124 44 180 42 C236 44 282 76 282 128 V210" stroke="currentColor" strokeWidth="16" opacity="0.55" />
            <path d="M108 210 V134 C108 94 140 68 180 66 C220 68 252 94 252 134 V210" stroke="currentColor" strokeWidth="10" opacity="0.8" />
            <path d="M134 210 V140 C134 112 154 92 180 90 C206 92 226 112 226 140 V210" stroke="var(--gold)" strokeWidth="5" opacity="0.95" />
          </g>
          <g className={front}>
            <path d="M0 190 C90 176 270 176 360 190 L360 210 L0 210 Z" fill="currentColor" opacity="0.72" />
            {[64, 296].map((x) => (
              <g key={x}>
                {[0, 1, 2].map((i) => (
                  <g key={i} stroke="var(--gold)" strokeWidth="2.6" strokeLinecap="round">
                    <path d={`M${x} 178 C${x + (i - 1) * 12} 152 ${x + (i - 1) * 18} 132 ${x + (i - 1) * 22} 116`} />
                    <ellipse cx={x + (i - 1) * 22} cy="114" rx="5.4" ry="13" fill="var(--gold)" stroke="none" opacity="0.95" transform={`rotate(${(i - 1) * 20} ${x + (i - 1) * 22} 114)`} />
                  </g>
                ))}
                <path d={`M${x - 17} 176 h34 c2 10 8 14 8 24 h-50 c0 -10 6 -14 8 -24 Z`} fill="currentColor" />
                <path d={`M${x - 20} 190 h40`} stroke="var(--card)" strokeWidth="2.4" opacity="0.8" />
              </g>
            ))}
            {[140, 180, 220].map((cx) => (
              <circle key={cx} cx={cx} cy="198" r="4" fill="var(--gold)" />
            ))}
          </g>
        </svg>
      );
    case "ilustrasi-berdua":
      // Original flat illustration: couple holding hands, balloons, stickers.
      return (
        <svg className={cls} viewBox="0 0 360 210" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
          <g className={back}>
            <circle cx="66" cy="42" r="24" fill="var(--gold)" opacity="0.9" />
            {[292, 326].map((cx, i) => (
              <path key={cx} d={`M${cx} ${34 + i * 30} l4 9 10 1 -7.4 6.8 2 9.8 -8.6 -5 -8.6 5 2 -9.8 -7.4 -6.8 10 -1 Z`} fill="currentColor" opacity="0.75" />
            ))}
            <path d="M0 168 C70 140 140 160 210 148 C280 136 330 152 360 144 L360 210 L0 210 Z" fill="currentColor" opacity="0.34" />
          </g>
          <g className={mid}>
            <path d="M132 78 C112 60 120 34 132 44 C144 34 152 60 132 78 Z" fill="var(--gold)" />
            <path d="M228 70 C210 54 217 30 228 39 C239 30 246 54 228 70 Z" fill="currentColor" />
            <path d="M132 78 C140 104 152 118 164 132 M228 70 C220 100 206 118 196 132" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            {/* bride figure */}
            <circle cx="158" cy="122" r="13" fill="var(--gold)" />
            <path d="M146 138 C138 162 134 182 132 202 L186 202 C182 180 176 158 168 138 C160 132 152 132 146 138 Z" fill="currentColor" />
            {/* groom figure */}
            <circle cx="204" cy="120" r="13" fill="var(--gold)" />
            <path d="M190 136 h28 l5 66 h-15 l-4 -42 l-4 42 h-15 Z" fill="var(--gold)" opacity="0.92" />
            <path d="M168 150 C180 160 190 160 198 148" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          </g>
          <g className={front}>
            <path d="M0 198 C90 186 270 186 360 198 L360 210 L0 210 Z" fill="currentColor" opacity="0.6" />
            {[44, 96, 264, 316].map((cx, i) => (
              <circle key={cx} cx={cx} cy={186 - (i % 2) * 12} r="6" fill="var(--gold)" />
            ))}
          </g>
        </svg>
      );
  }
}

/** Dense geometric pattern field for the Sakinah cover (original tiling). */
function SakinahPattern() {
  const stars: ReactNode[] = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      const cx = 36 + col * 72 + (row % 2 ? 36 : 0);
      const cy = 36 + row * 72;
      stars.push(
        <g key={`${row}-${col}`} transform={`translate(${cx} ${cy})`} opacity="0.5">
          <rect x="-17" y="-17" width="34" height="34" />
          <rect x="-17" y="-17" width="34" height="34" transform="rotate(45)" />
          <circle r="3.4" fill="currentColor" stroke="none" />
        </g>
      );
    }
  }
  return (
    <svg className={styles.sakinahPattern} viewBox="0 0 360 520" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {stars}
    </svg>
  );
}

const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** Parse "YYYY-MM-DD" without timezone drift; null when unusable. */

/* ── Tembus Ambang opening primitive (revamp batch 1A) ─────────────
 * Opt-in via visual.opening in the registry. One stage holds cover +
 * hero: background (pale, fogged, +6%) → midground (sharp, +16%) →
 * threshold gate (opens fully first, then passes the camera at +190%
 * through the exact centre of the opening) → foreground (dark, DOF
 * blur, exits frame first) → ornate oval panel + kinetic type.
 * Beat map (Kaca ±4.6s, Sage ±4.8s): cover lifts fast, gate opens
 * fully as its own readable beat and holds, camera enters only then
 * through the centre, near foreground exits first while the framing
 * foreground returns around the panel, panel+names land over a clear
 * stage. Demo plays the same beats; catalog/admin preview is static.
 * Preview/reduced-motion render the settled composition statically.
 */
export type TaPhase = "cover" | "playing" | "settled";

function TaKineticName({ name, delay }: { name: string; delay: number }) {
  const units = name.trim().length > 12 ? name.trim().split(/\s+/) : Array.from(name.trim());
  return (
    <span className={styles.taName} aria-hidden="true">
      {units.map((unit, i) => (
        <span
          key={i}
          className={styles.taLtr}
          style={{ animationDelay: `${delay + i * 55}ms` }}
        >
          {unit}
          {units.length > 1 && name.trim().length > 12 && i < units.length - 1 ? "\u00a0" : ""}
        </span>
      ))}
    </span>
  );
}

function TaButterfly({ className }: { className: string }) {
  return (
    <div className={`${styles.taBfly} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 64 52" fill="none">
        <g className={styles.taWingL}>
          <path d="M30 24 C14 4 2 8 5 20 C7 29 20 30 30 28 C16 30 8 36 13 44 C17 50 27 40 31 32 Z" fill="#e8a7b8" stroke="#8a4a5e" strokeWidth="1.4" />
          <path d="M30 26 C20 18 12 15 7 17 M30 29 C21 30 15 34 14 40" stroke="#8a4a5e" strokeWidth="1" opacity="0.7" />
          <circle cx="15" cy="20" r="3.2" fill="#7d6530" />
          <circle cx="15" cy="20" r="1.4" fill="#f7f2e4" />
        </g>
        <g className={styles.taWingR}>
          <path d="M34 24 C50 4 62 8 59 20 C57 29 44 30 34 28 C48 30 56 36 51 44 C47 50 37 40 33 32 Z" fill="#e8a7b8" stroke="#8a4a5e" strokeWidth="1.4" />
          <path d="M34 26 C44 18 52 15 57 17 M34 29 C43 30 49 34 50 40" stroke="#8a4a5e" strokeWidth="1" opacity="0.7" />
          <circle cx="49" cy="20" r="3.2" fill="#7d6530" />
          <circle cx="49" cy="20" r="1.4" fill="#f7f2e4" />
        </g>
        <ellipse cx="32" cy="29" rx="2.6" ry="11" fill="#4a3428" />
        <path d="M31 19 C27 12 22 9 18 9 M33 19 C37 12 42 9 46 9" stroke="#4a3428" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="18" cy="9" r="1.8" fill="#4a3428" />
        <circle cx="46" cy="9" r="1.8" fill="#4a3428" />
      </svg>
    </div>
  );
}

function TaDoor({ side, uid }: { side: "l" | "r"; uid: string }) {
  const dew = Array.from({ length: 22 }, (_, i) => ({
    cx: 12 + ((i * 37) % 86),
    cy: 18 + ((i * 53) % 290),
    r: 1 + (i % 3) * 0.7,
  }));
  return (
    <div className={`${styles.taDoor} ${side === "l" ? styles.taDoorL : styles.taDoorR}`} aria-hidden="true">
      <svg viewBox="0 0 110 330" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`${uid}-pane${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#dff0e2" stopOpacity="0.72" />
            <stop offset="0.45" stopColor="#a9cbb2" stopOpacity="0.38" />
            <stop offset="1" stopColor="#6f9a7d" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="106" height="326" fill={`url(#${uid}-pane${side})`} />
        {[82, 164, 246].map((y) => (
          <rect key={y} x="2" y={y} width="106" height="7" fill="#2c4a36" />
        ))}
        <rect x="52" y="2" width="6" height="326" fill="#2c4a36" opacity="0.85" />
        {/* wrought-iron scrollwork, centre pane */}
        <g stroke="#24452f" strokeWidth="2.6" fill="none" strokeLinecap="round">
          <path d="M18 150 C18 118 44 112 44 134 C44 150 28 150 30 138 M92 150 C92 118 66 112 66 134 C66 150 82 150 80 138" />
          <path d="M18 196 C18 228 44 234 44 212 C44 196 28 196 30 208 M92 196 C92 228 66 234 66 212 C66 196 82 196 80 208" />
          <path d="M55 104 C44 122 44 140 55 154 C66 140 66 122 55 104 M55 242 C44 224 44 206 55 192 C66 206 66 224 55 242" />
          <circle cx="55" cy="173" r="13" />
          <circle cx="55" cy="173" r="6" stroke="#b98a3e" />
        </g>
        <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(55 173) scale(0.85)" color="#c98a96" />
        {/* carved lower panel */}
        <rect x="12" y="258" width="86" height="58" fill="#33583f" stroke="#b98a3e" strokeWidth="1.6" />
        <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(34 310) rotate(-24) scale(0.9)" color="#7fae94" />
        <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(76 310) rotate(24) scale(-0.9 0.9)" color="#7fae94" />
        <use href={`#${uid}-medallion`} x={-34} y={-34} width={68} height={68} transform="translate(55 287) scale(0.55)" color="#d9b878" />
        {/* frame + rivets + hinges */}
        <rect x="2" y="2" width="106" height="326" fill="none" stroke="#1d3a2a" strokeWidth="5" />
        <rect x="9" y="9" width="92" height="312" fill="none" stroke="#b98a3e" strokeWidth="1.4" opacity="0.8" />
        {[24, 96, 168, 240, 306].map((y) => (
          <g key={y} fill="#d9b878">
            <circle cx="7" cy={y} r="2.6" />
            <circle cx="103" cy={y} r="2.6" />
          </g>
        ))}
        {[58, 172, 286].map((y) => (
          <g key={y}>
            <rect x={side === "l" ? 0 : 96} y={y} width="14" height="22" rx="3" fill="#8a6a2a" stroke="#5d4718" />
            <circle cx={side === "l" ? 7 : 103} cy={y + 11} r="3" fill="#3a2c10" />
          </g>
        ))}
        {/* ring handle on the meeting stile */}
        <g className={styles.taRing}>
          <circle cx={side === "l" ? 96 : 14} cy="158" r="7" fill="#8a6a2a" stroke="#5d4718" strokeWidth="1.6" />
          <circle cx={side === "l" ? 96 : 14} cy="178" r="15" fill="none" stroke="#b98a3e" strokeWidth="4.4" />
          <circle cx={side === "l" ? 96 : 14} cy="178" r="15" fill="none" stroke="#e8cf9a" strokeWidth="1.4" strokeDasharray="8 14" />
        </g>
        {dew.map((d, i) => (
          <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill="#ffffff" opacity="0.55" />
        ))}
        <polygon className={styles.taDoorSheen} points="-24,330 44,-10 76,-10 8,330" fill="#ffffff" opacity="0.3" />
        <polygon className={styles.taDoorSheen} points="34,330 88,20 100,20 46,330" fill="#fff6d8" opacity="0.2" />
      </svg>
    </div>
  );
}

/* ── Taman Sage world (batch 1B): vine gate, petals, leaf-arch panel ──
 * Same Tembus Ambang beats, different world from Taman Kaca: morning
 * sage garden, intertwined vine trellis doors (no glass), a garden
 * bench + leaf medallion in the midground, petals as the main particle,
 * and a leaf-arch panel. No butterflies — that is Taman Kaca's signature. */
function TaSageSky({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${uid}-sageSky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f3df" />
          <stop offset="0.5" stopColor="#e4ecd4" />
          <stop offset="1" stopColor="#bfd2ae" />
        </linearGradient>
      </defs>
      <rect width="360" height="640" fill={`url(#${uid}-sageSky)`} />
      <circle cx="74" cy="118" r="58" fill="#fff3cf" opacity="0.8" />
      <circle cx="74" cy="118" r="30" fill="#ffe9ad" opacity="0.95" />
      <g fill="#ffffff" opacity="0.55">
        <ellipse cx="238" cy="104" rx="62" ry="17" />
        <ellipse cx="272" cy="92" rx="40" ry="14" />
        <ellipse cx="118" cy="176" rx="52" ry="13" opacity="0.7" />
      </g>
      {/* distant tree line, fogged and low-detail */}
      <g fill="#9db98f" opacity="0.72">
        <ellipse cx="26" cy="438" rx="66" ry="104" />
        <ellipse cx="338" cy="430" rx="70" ry="112" />
        <ellipse cx="104" cy="474" rx="72" ry="66" />
        <ellipse cx="262" cy="474" rx="72" ry="66" />
        <path d="M0 640 V520 C80 486 150 506 210 492 C272 478 322 494 360 482 V640 Z" opacity="0.8" />
      </g>
      <g stroke="#7d9a72" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.85">
        <path d="M196 138 q7 -7 14 0 q7 -7 14 0 M252 178 q5 -5 10 0 q5 -5 10 0 M150 96 q5 -5 10 0 q5 -5 10 0" />
      </g>
    </svg>
  );
}

function TaSageMid({ uid }: { uid: string }) {
  const stones = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return { cy: 478 + t * 158, w: 30 + t * 92, h: 8 + t * 13, o: 0.55 + t * 0.42, dx: Math.sin(i * 1.15) * 14 };
  });
  const bedFlowers = Array.from({ length: 34 }, (_, i) => ({
    x: (i % 2 === 0 ? 22 : 296) + ((i * 23) % 46),
    y: 506 + ((i * 37) % 116),
    s: 0.5 + (i % 4) * 0.24,
    c: ["#e8c8c4", "#f4ead2", "#c9d6ae", "#d9a7a0"][i % 4],
    d: (i % 6) * 0.5,
  }));
  const hedgeDots = Array.from({ length: 72 }, (_, i) => ({
    cx: (i % 2 === 0 ? 16 : 298) + ((i * 29) % 48),
    cy: 424 + ((i * 41) % 124),
    r: 3 + (i % 4),
    o: 0.35 + (i % 5) * 0.12,
  }));
  return (
    <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
      <ellipse cx="180" cy="614" rx="192" ry="52" fill="#2c4630" opacity="0.34" />
      {/* distant trellis arch + leaf medallion above the bench */}
      <g fill="none" stroke="#5c7a52" strokeWidth="4" strokeLinecap="round">
        <path d="M104 452 V300 C104 224 136 182 180 172 C224 182 256 224 256 300 V452" />
        <path d="M122 452 V306 C122 240 146 204 180 196 C214 204 238 240 238 306 V452" strokeWidth="2.4" opacity="0.75" />
        <path d="M104 268 C140 250 220 250 256 268 M104 344 C140 328 220 328 256 344" strokeWidth="2.2" opacity="0.65" />
      </g>
      <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(108 250) rotate(-24) scale(0.95)" color="#5c7a52" />
      <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(252 250) rotate(24) scale(-0.95 0.95)" color="#4c6a44" />
      <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(126 206) scale(0.8)" color="#d9a7a0" />
      <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(234 206) scale(0.8)" color="#e8c8c4" />
      <g>
        <circle cx="180" cy="168" r="27" fill="#fbf7ec" stroke="#a98a4b" strokeWidth="2" />
        <circle cx="180" cy="168" r="21" fill="none" stroke="#a98a4b" strokeWidth="3" strokeDasharray="0.1 5.6" strokeLinecap="round" />
        <path d="M180 186 C180 172 180 158 180 148" stroke="#4c6a44" strokeWidth="2.4" strokeLinecap="round" />
        {[-14, -4, 6].map((dy, i) => (
          <g key={dy} fill="#6d8a5e" opacity={0.95 - i * 0.14}>
            <ellipse cx={168 - i} cy={168 + dy} rx="11" ry="4.6" transform={`rotate(-36 ${168 - i} ${168 + dy})`} />
            <ellipse cx={192 + i} cy={168 + dy} rx="11" ry="4.6" transform={`rotate(36 ${192 + i} ${168 + dy})`} />
          </g>
        ))}
      </g>
      {/* garden bench — the midground focus */}
      <g>
        <ellipse cx="180" cy="466" rx="86" ry="14" fill="#22391f" opacity="0.3" />
        {[352, 372, 392].map((y) => (
          <rect key={y} x="112" y={y} width="136" height="11" rx="5" fill="#7a5c3e" stroke="#5d452c" strokeWidth="1.4" />
        ))}
        {[120, 180, 240].map((x) => (
          <rect key={x} x={x - 5} y="340" width="10" height="76" rx="4" fill="#5d452c" />
        ))}
        <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(180 372) scale(0.72)" color="#e8c8c4" />
        <rect x="104" y="414" width="152" height="13" rx="6" fill="#8a6a48" stroke="#5d452c" strokeWidth="1.6" />
        <path d="M112 420 H248" stroke="#c9a86a" strokeWidth="2" strokeDasharray="7 6" />
        {[118, 242].map((x) => (
          <g key={x} stroke="#3f3428" strokeWidth="6" strokeLinecap="round">
            <path d={`M${x} 427 V458 M${x} 440 C${x + (x < 180 ? -12 : 12)} 446 ${x + (x < 180 ? -14 : 14)} 452 ${x + (x < 180 ? -16 : 16)} 458`} fill="none" />
          </g>
        ))}
        <path d="M104 404 C92 398 88 388 94 380 M256 404 C268 398 272 388 266 380" stroke="#3f3428" strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
      {/* hedges + topiary */}
      <path d="M0 640 V446 C34 422 66 430 84 466 C96 518 92 590 104 640 Z" fill="#405c3a" />
      <path d="M360 640 V446 C326 422 294 430 276 466 C264 518 268 590 256 640 Z" fill="#405c3a" />
      {hedgeDots.map((d, i) => (
        <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill="#93ad7e" opacity={d.o} />
      ))}
      {[62, 298].map((x) => (
        <g key={x}>
          <path d={`M${x - 23} 552 H${x + 23} L${x + 15} 594 H${x - 15} Z`} fill="#a9714b" stroke="#c9a86a" strokeWidth="1.8" />
          <circle cx={x} cy="500" r="34" fill="#4c6a44" />
          <circle cx={x} cy="462" r="24" fill="#5c7a52" />
          <circle cx={x} cy="500" r="34" fill="none" stroke="#93ad7e" strokeWidth="4" strokeDasharray="3 10" opacity="0.8" />
        </g>
      ))}
      {/* curving stepping-stone path */}
      {stones.map((s, i) => (
        <g key={i} opacity={s.o}>
          {/* trapezoid slabs widening toward the camera, not stacked ellipses */}
          <polygon
            points={`${180 + s.dx - s.w * 0.72},${s.cy - s.h} ${180 + s.dx + s.w * 0.72},${s.cy - s.h} ${180 + s.dx + s.w},${s.cy + s.h} ${180 + s.dx - s.w},${s.cy + s.h}`}
            fill="#e9dfc6" stroke="#a08c62" strokeWidth="1.6" strokeLinejoin="round"
          />
          <path d={`M${180 + s.dx - s.w * 0.5} ${s.cy} H${180 + s.dx + s.w * 0.42}`} stroke="#bfae86" strokeWidth="1.4" />
          <circle cx={180 + s.dx + s.w * 0.55} cy={s.cy + 2} r="2.4" fill="#93ad7e" opacity="0.8" />
        </g>
      ))}
      {bedFlowers.map((f, i) => (
        <g key={i} className={styles.taSway} style={{ animationDelay: `${f.d}s` }}>
          <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform={`translate(${f.x} ${f.y}) scale(${f.s})`} color={f.c} />
        </g>
      ))}
      <path d="M0 640 C90 598 270 598 360 640 Z" fill="#22391f" opacity="0.5" />
    </svg>
  );
}

function TaVineDoor({ side, uid }: { side: "l" | "r"; uid: string }) {
  const leaves: Array<[number, number, number, number, string]> = [
    [22, 44, -30, 0.85, "#5c7a52"], [58, 30, 18, 0.7, "#6d8a5e"], [88, 58, 34, 0.8, "#4c6a44"],
    [18, 118, -42, 0.95, "#4c6a44"], [52, 104, -8, 0.75, "#7d9a6a"], [90, 128, 40, 0.9, "#5c7a52"],
    [26, 196, -26, 0.9, "#6d8a5e"], [62, 182, 14, 0.8, "#4c6a44"], [92, 210, 44, 0.85, "#7d9a6a"],
    [20, 272, -38, 0.95, "#5c7a52"], [56, 262, 6, 0.78, "#93ad7e"], [88, 288, 36, 0.9, "#4c6a44"],
  ];
  const roses: Array<[number, number, number, string]> = [
    [36, 76, 0.72, "#d9a7a0"], [78, 160, 0.85, "#e8c8c4"], [34, 232, 0.8, "#e3b7b0"], [72, 306, 0.7, "#f0d9c8"],
  ];
  return (
    <div className={`${styles.taDoor} ${styles.taVineDoor} ${side === "l" ? styles.taDoorL : styles.taDoorR}`} aria-hidden="true">
      <svg viewBox="0 0 110 330" preserveAspectRatio="none">
        {/* intertwined vine stems — open trellis, garden shows through */}
        <g fill="none" strokeLinecap="round">
          <path d="M14 330 C8 240 22 150 12 60 C8 30 14 10 22 0" stroke="#4a3a28" strokeWidth="7" />
          <path d="M96 330 C102 240 88 150 98 60 C102 30 96 10 88 0" stroke="#4a3a28" strokeWidth="7" />
          <path d="M14 330 C40 260 70 200 96 130 M96 330 C70 260 40 200 14 130 M14 200 C44 150 66 100 96 40 M96 200 C66 150 44 100 14 40" stroke="#6b543a" strokeWidth="4.4" />
          <path d="M55 330 C48 240 62 140 52 40 C50 18 54 6 58 0" stroke="#5c7a52" strokeWidth="4" />
          <path d="M8 96 C36 82 74 82 102 96 M8 238 C36 224 74 224 102 238" stroke="#5c7a52" strokeWidth="3.6" />
          <path d="M30 150 C22 132 34 118 44 128 C52 136 44 148 36 143 M80 150 C88 132 76 118 66 128 C58 136 66 148 74 143" stroke="#7d9a6a" strokeWidth="2.6" />
          <path d="M30 282 C22 264 34 250 44 260 C52 268 44 280 36 275 M80 282 C88 264 76 250 66 260 C58 268 66 280 74 275" stroke="#7d9a6a" strokeWidth="2.6" />
        </g>
        {leaves.map(([x, y, r, s, c], i) => (
          <use key={i} href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} color={c} />
        ))}
        {roses.map(([x, y, s, c], i) => (
          <use key={i} href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform={`translate(${x} ${y}) scale(${s})`} color={c} />
        ))}
        <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(55 330) scale(0.9)" color="#405c3a" />
        {/* wooden meeting stile + brass ring handle */}
        <rect x={side === "l" ? 100 : 2} y="0" width="8" height="330" rx="3" fill="#5d452c" />
        <g className={styles.taRing}>
          <circle cx={side === "l" ? 96 : 14} cy="152" r="7" fill="#8a6a2a" stroke="#5d4718" strokeWidth="1.6" />
          <circle cx={side === "l" ? 96 : 14} cy="172" r="14" fill="none" stroke="#a98a4b" strokeWidth="4.2" />
          <circle cx={side === "l" ? 96 : 14} cy="172" r="14" fill="none" stroke="#e8cf9a" strokeWidth="1.3" strokeDasharray="8 14" />
        </g>
        {[52, 166, 280].map((y) => (
          <g key={y}>
            <rect x={side === "l" ? 0 : 96} y={y} width="14" height="22" rx="3" fill="#8a6a2a" stroke="#5d4718" />
            <circle cx={side === "l" ? 7 : 103} cy={y + 11} r="3" fill="#3a2c10" />
          </g>
        ))}
      </svg>
    </div>
  );
}

function TaSageGate({ uid }: { uid: string }) {
  const archLeaves: Array<[number, number, number, number, string]> = [
    [70, 168, -52, 1.05, "#4c6a44"], [92, 104, -38, 1.1, "#5c7a52"], [128, 56, -20, 1.05, "#6d8a5e"],
    [180, 34, 0, 1.15, "#5c7a52"], [232, 56, 20, 1.05, "#6d8a5e"], [268, 104, 38, 1.1, "#5c7a52"],
    [290, 168, 52, 1.05, "#4c6a44"], [104, 76, -30, 0.8, "#93ad7e"], [256, 76, 30, 0.8, "#93ad7e"],
  ];
  return (
    <>
      <svg className={styles.taFacade} viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
        {/* wooden posts + stone bases */}
        {[58, 290].map((x) => (
          <g key={x}>
            <rect x={x} y="150" width="14" height="490" rx="5" fill="#5d452c" />
            <path d={`M${x + 4} 160 V630 M${x + 10} 160 V630`} stroke="#7a5c3e" strokeWidth="2" />
            <path d={`M${x - 12} 640 L${x - 6} 586 H${x + 20} L${x + 26} 640 Z`} fill="#cfc4a8" stroke="#a08c62" strokeWidth="1.8" />
            <path d={`M${x - 6} 606 H${x + 20} M${x - 9} 624 H${x + 23}`} stroke="#a08c62" strokeWidth="1.6" />
          </g>
        ))}
        {/* vine arch — passes over the frame, never hit */}
        <g className={styles.taFanlight}>
          <g fill="none" strokeLinecap="round">
            <path d="M62 220 C62 96 112 30 180 20 C248 30 298 96 298 220" stroke="#4a3a28" strokeWidth="9" />
            <path d="M76 220 C76 108 120 48 180 38 C240 48 284 108 284 220" stroke="#5c7a52" strokeWidth="5" />
            <path d="M62 220 C96 120 140 66 180 58 C220 66 264 120 298 220" stroke="#7d9a6a" strokeWidth="3.4" />
            <path d="M96 96 C118 74 148 60 180 58 C212 60 242 74 264 96" stroke="#93ad7e" strokeWidth="2.6" />
          </g>
          {archLeaves.map(([x, y, r, s, c], i) => (
            <use key={i} href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} color={c} />
          ))}
          <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(112 82) scale(0.95)" color="#d9a7a0" />
          <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(248 82) scale(0.95)" color="#e8c8c4" />
          <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(180 52) scale(1.05)" color="#f0d9c8" />
          {/* hanging blossom strands */}
          {[86, 118, 242, 274].map((x, i) => (
            <g key={x} className={styles.taSwaySlow} style={{ animationDelay: `${i * 0.7}s` }}>
              <path d={`M${x} ${i % 2 ? 96 : 128} C${x - 6} ${i % 2 ? 150 : 182} ${x + 6} ${i % 2 ? 196 : 228} ${x} ${i % 2 ? 238 : 270}`} stroke="#7d9a6a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              {[0, 1, 2, 3].map((j) => (
                <circle key={j} cx={x + (j % 2 ? 7 : -7)} cy={(i % 2 ? 122 : 154) + j * 34} r={6.5 - j} fill={j % 2 ? "#e8c8c4" : "#d9a7a0"} opacity="0.92" />
              ))}
            </g>
          ))}
          {/* leaf medallion at the arch crown */}
          <g>
            <circle cx="180" cy="104" r="24" fill="#fbf7ec" stroke="#a98a4b" strokeWidth="2" />
            <circle cx="180" cy="104" r="18" fill="none" stroke="#a98a4b" strokeWidth="3" strokeDasharray="0.1 5.2" strokeLinecap="round" />
            <path d="M180 120 C180 108 180 96 180 88" stroke="#4c6a44" strokeWidth="2.2" strokeLinecap="round" />
            {[-10, 0, 8].map((dy, i) => (
              <g key={dy} fill="#6d8a5e" opacity={0.95 - i * 0.14}>
                <ellipse cx={170 - i} cy={104 + dy} rx="9" ry="4" transform={`rotate(-36 ${170 - i} ${104 + dy})`} />
                <ellipse cx={190 + i} cy={104 + dy} rx="9" ry="4" transform={`rotate(36 ${190 + i} ${104 + dy})`} />
              </g>
            ))}
          </g>
        </g>
        <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(30 548) scale(0.95)" color="#5c7a52" />
        <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(330 548) scale(-0.95 0.95)" color="#5c7a52" />
      </svg>
      <TaVineDoor side="l" uid={uid} />
      <TaVineDoor side="r" uid={uid} />
    </>
  );
}

function TaSageFore({ uid, near }: { uid: string; near?: boolean }) {
  if (near) {
    return (
      <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
        <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(-40 676) rotate(-36) scale(3.4)" color="#2c4630" />
        <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(4 682) rotate(-18) scale(3.7)" color="#334f36" />
        <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(400 676) rotate(36) scale(-3.4 3.4)" color="#2c4630" />
        <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(356 682) rotate(18) scale(-3.7 3.7)" color="#334f36" />
        <path d="M-10 120 C40 160 30 230 66 268 M370 120 C320 160 330 230 294 268" stroke="#2c4630" strokeWidth="10" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
      <g className={styles.taSwaySlow}>
        <path d="M6 -6 C44 60 34 140 72 196 C92 226 84 262 58 282" stroke="#405c3a" strokeWidth="7" fill="none" strokeLinecap="round" />
        <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(38 74) rotate(-42) scale(1.5)" color="#405c3a" />
        <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(58 168) rotate(-24) scale(1.35)" color="#4c6a44" />
        <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(66 238) scale(0.9)" color="#d9a7a0" />
      </g>
      <g className={`${styles.taSwaySlow} ${styles.taSwayDelay}`}>
        <path d="M354 -6 C316 60 326 140 288 196 C268 226 276 262 302 282" stroke="#405c3a" strokeWidth="7" fill="none" strokeLinecap="round" />
        <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(322 74) rotate(42) scale(-1.5 1.5)" color="#405c3a" />
        <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(302 168) rotate(24) scale(-1.35 1.35)" color="#4c6a44" />
        <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(294 238) scale(0.9)" color="#e8c8c4" />
      </g>
      <g className={styles.taSway}>
        <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(12 650) rotate(-28) scale(2)" color="#334f36" />
        <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(58 654) rotate(-13) scale(1.55)" color="#405c3a" />
        <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(106 656) rotate(7) scale(1.35)" color="#5c7a52" />
      </g>
      <g className={`${styles.taSway} ${styles.taSwayDelay}`}>
        <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(348 650) rotate(28) scale(-2 2)" color="#334f36" />
        <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(302 654) rotate(13) scale(-1.55 1.55)" color="#405c3a" />
        <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(254 656) rotate(-7) scale(-1.35 1.35)" color="#5c7a52" />
      </g>
    </svg>
  );
}

interface TaStageProps {
  phase: TaPhase;
  opening?: TemplateOpening;
  eyebrow: string;
  brideName: string;
  groomName: string;
  monogram: string;
  day: string;
  displayDate: string;
  city: string;
  guestName: string;
  preview: boolean;
  showQrButton: boolean;
  onOpen: () => void;
  onSkip: () => void;
  onShowQr: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

function TembusAmbangStage(props: TaStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { phase } = props;
  const sage = props.opening?.threshold === "vine-gate";
  const hedgeDots = Array.from({ length: 72 }, (_, i) => ({
    cx: (i % 2 === 0 ? 18 : 296) + ((i * 29) % 46),
    cy: 430 + ((i * 41) % 120),
    r: 3 + (i % 4),
    o: 0.35 + (i % 5) * 0.12,
  }));
  const stones = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return { cy: 470 + t * 165, w: 34 + t * 96, h: 9 + t * 13, o: 0.55 + t * 0.4 };
  });
  const bedFlowers = Array.from({ length: 28 }, (_, i) => ({
    x: (i % 2 === 0 ? 26 : 292) + ((i * 23) % 44),
    y: 520 + ((i * 37) % 104),
    s: 0.55 + (i % 4) * 0.22,
    c: ["#c98a96", "#e3b7c2", "#d9b878", "#a9cbb2"][i % 4],
    d: (i % 6) * 0.45,
  }));
  const petals = Array.from({ length: sage ? 12 : 10 }, (_, i) => ({
    left: `${8 + ((i * 83) % 84)}%`,
    delay: `${(sage ? 2.1 : 1.9) + (i % 5) * 0.45}s`,
    dur: `${(sage ? 4.2 : 3.4) + (i % 4) * 0.8}s`,
    size: 9 + (i % 3) * 4,
  }));
  const dust = Array.from({ length: sage ? 6 : 10 }, (_, i) => ({
    left: `${12 + ((i * 67) % 76)}%`,
    top: `${18 + ((i * 43) % 58)}%`,
    delay: `${1.7 + (i % 6) * 0.32}s`,
  }));

  return (
    <section
      className={`${styles.taStage} ${sage ? styles.taSage : ""} ${phase === "playing" ? styles.taPlaying : ""} ${phase === "settled" ? styles.taSettled : styles.taCoverPhase}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
      {/* carved ornament symbols, reused with variation */}
      <svg className={styles.taDefs} aria-hidden="true">
        <defs>
          <symbol id={`${uid}-acanthus`} viewBox="-30 -64 60 68">
            <path d="M0 0 C-16 -8 -24 -26 -18 -44 C-10 -34 -4 -34 -6 -48 C2 -38 4 -30 2 -20 C10 -30 12 -40 8 -52 C18 -38 16 -16 6 -4 C4 -1 2 0 0 0 Z" fill="currentColor" />
            <path d="M0 -2 C-2 -20 -2 -38 2 -54 M-2 -16 C-10 -22 -14 -30 -15 -40 M1 -24 C8 -30 10 -38 9 -48" stroke="rgba(20,40,26,.45)" strokeWidth="1.6" fill="none" />
            <path d="M2 -54 C8 -60 16 -58 17 -51 C18 -45 11 -43 8 -47" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </symbol>
          <symbol id={`${uid}-fern`} viewBox="-34 -70 68 74">
            <path d="M0 0 C-3 -24 -2 -48 4 -68" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            {[-58, -46, -34, -22, -11].map((y, i) => (
              <g key={y} fill="currentColor" opacity={0.95 - i * 0.08}>
                <ellipse cx={-13 + i * 1.6} cy={y} rx={15 - i * 1.7} ry="4.4" transform={`rotate(-32 ${-13 + i * 1.6} ${y})`} />
                <ellipse cx={14 - i * 1.4} cy={y - 3} rx={14 - i * 1.6} ry="4.2" transform={`rotate(30 ${14 - i * 1.4} ${y - 3})`} />
              </g>
            ))}
          </symbol>
          <symbol id={`${uid}-broadLeaf`} viewBox="-42 -76 84 80">
            <path d="M0 0 C-30 -6 -42 -34 -34 -58 C-22 -50 -18 -56 -20 -70 C-6 -60 2 -64 4 -76 C12 -62 22 -64 30 -72 C34 -52 28 -44 36 -50 C38 -26 22 -6 0 0 Z" fill="currentColor" />
            <path d="M0 -2 C0 -26 1 -50 3 -72 M0 -22 C-14 -30 -24 -42 -29 -54 M1 -34 C14 -42 24 -52 29 -64 M0 -12 C-10 -16 -20 -24 -26 -34" stroke="rgba(16,36,22,.5)" strokeWidth="1.8" fill="none" />
          </symbol>
          <symbol id={`${uid}-flower`} viewBox="-22 -22 44 44">
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <path key={deg} d="M0 0 C-6 -8 -6 -16 0 -21 C6 -16 6 -8 0 0 Z" fill="currentColor" opacity="0.92" transform={`rotate(${deg})`} />
            ))}
            {[30, 90, 150, 210, 270, 330].map((deg) => (
              <path key={deg} d="M0 0 C-4 -6 -4 -11 0 -15 C4 -11 4 -6 0 0 Z" fill="#f7e8ee" opacity="0.9" transform={`rotate(${deg})`} />
            ))}
            {[0, 72, 144, 216, 288].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <path d="M0 0 V-8" stroke="#b98a3e" strokeWidth="1.3" />
                <circle cy="-9" r="1.9" fill="#b98a3e" />
              </g>
            ))}
            <circle r="3" fill="#8a6a2a" />
          </symbol>
          <symbol id={`${uid}-flourish`} viewBox="0 0 92 92">
            <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 86 C6 44 22 22 52 14 C74 8 86 18 84 32 C82 44 68 44 66 34 C64 26 72 22 76 27" />
              <path d="M86 6 C44 6 22 22 14 52 C8 74 18 86 32 84 C44 82 44 68 34 66 C26 64 22 72 27 76" opacity="0.75" />
            </g>
            <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(24 66) rotate(-38) scale(0.62)" color="currentColor" />
            <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(58 30) scale(0.62)" color="currentColor" />
            {[18, 34, 50].map((v) => (
              <circle key={v} cx={v} cy={88 - v * 0.55} r="2.2" fill="currentColor" />
            ))}
          </symbol>
          <symbol id={`${uid}-medallion`} viewBox="-34 -34 68 68">
            <circle r="31" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle r="25" fill="none" stroke="currentColor" strokeWidth="3.4" strokeDasharray="0.1 6.4" strokeLinecap="round" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <path key={deg} d="M0 -13 C-4 -19 -4 -24 0 -28 C4 -24 4 -19 0 -13 Z" fill="currentColor" opacity="0.85" transform={`rotate(${deg})`} />
            ))}
            <path d="M0 -9 L3.4 0 L0 9 L-3.4 0 Z" fill="currentColor" />
            <circle r="2.4" fill="currentColor" />
          </symbol>
          <symbol id={`${uid}-hanging`} viewBox="-30 0 60 118">
            <path d="M0 0 V34 M-16 8 L0 34 L16 8" stroke="#8a6a2a" strokeWidth="2" fill="none" />
            {[6, 14, 22].map((y) => (
              <circle key={y} cy={y} r="3" fill="none" stroke="#b98a3e" strokeWidth="1.6" />
            ))}
            <path d="M-24 40 C-20 62 -10 72 0 72 C10 72 20 62 24 40 Z" fill="#33583f" stroke="#b98a3e" strokeWidth="1.8" />
            <path d="M-24 40 H24 M-19 54 C-8 60 8 60 19 54" stroke="#d9b878" strokeWidth="1.6" fill="none" />
            <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(-12 44) rotate(-24) scale(0.62)" color="#416f50" />
            <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(12 44) rotate(24) scale(-0.62 0.62)" color="#33583f" />
            <path d="M-14 68 C-18 86 -12 98 -18 112 M14 68 C18 86 12 98 18 112 M0 72 C-3 90 3 102 0 116" stroke="#416f50" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(-17 104) scale(0.5)" color="#c98a96" />
            <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(17 104) scale(0.5)" color="#e3b7c2" />
          </symbol>
        </defs>
      </svg>

      <div className={styles.taWorld} aria-hidden="true">
        {/* BACKGROUND — pale, fogged, slowest */}
        <div className={`${styles.taLayer} ${styles.taSky}`}>
          {sage ? <TaSageSky uid={uid} /> : (
          <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#eef6e9" />
                <stop offset="0.55" stopColor="#d9ead6" />
                <stop offset="1" stopColor="#bcd6bd" />
              </linearGradient>
            </defs>
            <rect width="360" height="640" fill={`url(#${uid}-sky)`} />
            <circle cx="180" cy="150" r="86" fill="#fff6d8" opacity="0.75" />
            <circle cx="180" cy="150" r="44" fill="#ffedb8" opacity="0.9" />
            <g stroke="#9dbfa6" strokeWidth="3" fill="none" opacity="0.8">
              <path d="M28 470 V300 C28 170 96 84 180 62 C264 84 332 170 332 300 V470" />
              <path d="M62 470 V312 C62 200 116 122 180 104 C244 122 298 200 298 312 V470" opacity="0.65" />
              <path d="M180 62 V470 M96 96 C120 220 124 350 118 470 M264 96 C240 220 236 350 242 470" opacity="0.55" />
            </g>
            <g fill="#a9c8ae" opacity="0.75">
              <ellipse cx="42" cy="452" rx="58" ry="86" />
              <ellipse cx="322" cy="446" rx="62" ry="94" />
              <ellipse cx="104" cy="486" rx="66" ry="62" />
              <ellipse cx="262" cy="486" rx="66" ry="62" />
            </g>
            <g stroke="#7d9a86" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8">
              <path d="M84 132 q7 -7 14 0 q7 -7 14 0 M238 104 q6 -6 12 0 q6 -6 12 0 M196 168 q5 -5 10 0 q5 -5 10 0" />
            </g>
          </svg>
          )}
        </div>

        <div className={`${styles.taLayer} ${styles.taRays}`}>
          <i /><i /><i /><i /><i />
        </div>

        {/* MIDGROUND — sharp focus, garden + gazebo */}
        <div className={`${styles.taLayer} ${styles.taMid}`}>
          {/* No operator video/photo backdrop here: the approved prototype
              scene is pure layered SVG. Hero video renders framed in the
              countdown section below the stage instead. */}
          {sage ? <TaSageMid uid={uid} /> : (
          <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
            <ellipse cx="180" cy="612" rx="190" ry="52" fill="#24452f" opacity="0.34" />
            {/* gazebo */}
            <g>
              <path d="M104 300 C112 226 142 186 180 176 C218 186 248 226 256 300 Z" fill="#cfe4d2" opacity="0.72" stroke="#416f50" strokeWidth="3" />
              <path d="M180 176 V300 M132 202 C142 238 144 270 142 300 M228 202 C218 238 216 270 218 300 M104 252 C140 236 220 236 256 252" stroke="#416f50" strokeWidth="2" fill="none" opacity="0.75" />
              <use href={`#${uid}-medallion`} x={-34} y={-34} width={68} height={68} transform="translate(180 164) scale(0.62)" color="#b98a3e" />
              <path d="M180 132 V148" stroke="#8a6a2a" strokeWidth="3" strokeLinecap="round" />
              <rect x="96" y="298" width="168" height="14" rx="4" fill="#33583f" />
              <path d="M104 305 H256" stroke="#d9b878" strokeWidth="2" strokeDasharray="7 6" />
              {[112, 148, 212, 248].map((x) => (
                <g key={x}>
                  <rect x={x - 6} y="312" width="12" height="118" fill="#f3ecd9" stroke="#9a8a68" strokeWidth="1.4" />
                  <path d={`M${x - 2} 318 V424 M${x + 2} 318 V424`} stroke="#c9b992" strokeWidth="1.4" />
                  <rect x={x - 9} y="308" width="18" height="9" rx="2" fill="#b98a3e" />
                  <rect x={x - 9} y="424" width="18" height="10" rx="2" fill="#b98a3e" />
                </g>
              ))}
              <g className={styles.taSwaySlow}>
                <path d="M180 312 V344" stroke="#8a6a2a" strokeWidth="2.4" />
                <circle cx="180" cy="366" r="30" fill="#ffedb8" opacity="0.42" className={styles.taLanternGlow} />
                <path d="M164 350 H196 L190 384 H170 Z" fill="#24452f" stroke="#b98a3e" strokeWidth="2" />
                <rect x="172" y="356" width="16" height="22" rx="3" fill="#ffe9a8" />
                <path d="M180 384 v10" stroke="#b98a3e" strokeWidth="2.4" strokeLinecap="round" />
              </g>
              {[124, 140, 156, 204, 220, 236].map((x) => (
                <path key={x} d={`M${x} 434 v-26`} stroke="#416f50" strokeWidth="4" strokeLinecap="round" />
              ))}
              <rect x="102" y="404" width="156" height="7" rx="3" fill="#33583f" />
              <path d="M126 434 H234 L246 452 H114 Z M112 452 H248 L262 472 H98 Z" fill="#d8cdb2" stroke="#9a8a68" strokeWidth="1.6" />
            </g>
            {/* hedges + topiary */}
            <path d="M0 640 V452 C34 428 66 436 84 470 C96 520 92 590 104 640 Z" fill="#33583f" />
            <path d="M360 640 V452 C326 428 294 436 276 470 C264 520 268 590 256 640 Z" fill="#33583f" />
            {hedgeDots.map((d, i) => (
              <circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill="#7fae94" opacity={d.o} />
            ))}
            {[64, 296].map((x) => (
              <g key={x}>
                <path d={`M${x - 22} 548 H${x + 22} L${x + 15} 590 H${x - 15} Z`} fill="#8a5a3c" stroke="#b98a3e" strokeWidth="1.8" />
                <path d={`M${x} 548 C${x - 26} 520 ${x + 24} 500 ${x} 478 C${x - 22} 458 ${x + 20} 442 ${x} 424`} stroke="#416f50" strokeWidth="17" fill="none" strokeLinecap="round" />
                <path d={`M${x} 548 C${x - 26} 520 ${x + 24} 500 ${x} 478 C${x - 22} 458 ${x + 20} 442 ${x} 424`} stroke="#7fae94" strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray="3 11" />
              </g>
            ))}
            {/* stone path */}
            {stones.map((s, i) => (
              <g key={i} opacity={s.o}>
                {/* trapezoid slabs widening toward the camera, not stacked ellipses */}
                <polygon
                  points={`${180 + (i % 2 ? 7 : -7) - s.w * 0.72},${s.cy - s.h} ${180 + (i % 2 ? 7 : -7) + s.w * 0.72},${s.cy - s.h} ${180 + (i % 2 ? 7 : -7) + s.w},${s.cy + s.h} ${180 + (i % 2 ? 7 : -7) - s.w},${s.cy + s.h}`}
                  fill="#e6dcc2" stroke="#9a8a68" strokeWidth="1.6" strokeLinejoin="round"
                />
                <path d={`M${180 - s.w * 0.5} ${s.cy} H${180 + s.w * 0.42}`} stroke="#b7a67f" strokeWidth="1.4" />
              </g>
            ))}
            {bedFlowers.map((f, i) => (
              <g key={i} className={styles.taSway} style={{ animationDelay: `${f.d}s` }}>
                <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform={`translate(${f.x} ${f.y}) scale(${f.s})`} color={f.c} />
              </g>
            ))}
            <path d="M0 640 C90 596 270 596 360 640 Z" fill="#173524" opacity="0.5" />
          </svg>
          )}
        </div>

        <div className={`${styles.taLayer} ${styles.taFog}`}><i /><i /><i /></div>
        <div className={`${styles.taLayer} ${styles.taMidHaze}`}><i /><i /></div>

        {/* THRESHOLD — glass gate, doors open fully before camera moves */}
        <div className={`${styles.taLayer} ${styles.taGate}`}>
          {sage ? <TaSageGate uid={uid} /> : (<>
          <svg className={styles.taFacade} viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
            <g fill="#a9cbb2" opacity="0.34" stroke="#2c4a36" strokeWidth="3">
              <path d="M0 640 V150 C0 84 34 40 70 24 V640 Z" />
              <path d="M360 640 V150 C360 84 326 40 290 24 V640 Z" />
            </g>
            <g stroke="#2c4a36" strokeWidth="2.2" opacity="0.8">
              <path d="M24 640 V120 M48 640 V70 M312 640 V70 M336 640 V120" />
              <path d="M0 240 H70 M0 390 H70 M290 240 H360 M290 390 H360" />
            </g>
            {/* fanlight above the doors — passes over the frame, never hit */}
            <g className={styles.taFanlight}>
              <path d="M70 196 V150 C70 78 118 34 180 26 C242 34 290 78 290 150 V196 Z" fill="#dff0e2" opacity="0.62" stroke="#1d3a2a" strokeWidth="5" />
              <g stroke="#2c4a36" strokeWidth="2.4">
                <path d="M180 196 V28 M180 196 L104 58 M180 196 L256 58 M180 196 L76 122 M180 196 L284 122" />
                <path d="M96 196 C96 118 132 66 180 58 C228 66 264 118 264 196 M124 196 C124 140 148 100 180 94 C212 100 236 140 236 196" fill="none" />
              </g>
              <use href={`#${uid}-medallion`} x={-34} y={-34} width={68} height={68} transform="translate(180 128) scale(0.9)" color="#b98a3e" />
              <rect x="64" y="192" width="232" height="14" rx="4" fill="#1d3a2a" />
              <path d="M72 199 H288" stroke="#d9b878" strokeWidth="2" strokeDasharray="8 7" />
            </g>
            <path d="M62 640 V168 C62 76 112 22 180 14 C248 22 298 76 298 168 V640" fill="none" stroke="#1d3a2a" strokeWidth="7" />
            <path d="M74 640 V172 C74 88 118 38 180 30 C242 38 286 88 286 172 V640" fill="none" stroke="#b98a3e" strokeWidth="2" opacity="0.85" />
            <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(38 560) scale(0.9)" color="#416f50" />
            <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(322 560) scale(-0.9 0.9)" color="#416f50" />
            <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(180 44) scale(0.8)" color="#b98a3e" />
          </svg>
          <TaDoor side="l" uid={uid} />
          <TaDoor side="r" uid={uid} />
          </>)}
        </div>

        <div className={`${styles.taLayer} ${styles.taBloom}`}><i /><i className={styles.taBloomCore} /></div>
      </div>

      {/* particles + butterflies (budget: 10 petals, 10 dust, 2 butterflies) */}
      <div className={styles.taParticles} aria-hidden="true">
        {petals.map((p, i) => (
          <span
            key={`p${i}`}
            className={styles.taPetal}
            style={{ left: p.left, width: p.size, height: p.size * 0.72, animationDelay: p.delay, animationDuration: p.dur }}
          />
        ))}
        {dust.map((d, i) => (
          <span key={`d${i}`} className={styles.taDust} style={{ left: d.left, top: d.top, animationDelay: d.delay }} />
        ))}
        {sage ? petals.slice(0, 6).map((p, i) => (
          <span
            key={`l${i}`}
            className={styles.taLeafFall}
            style={{ left: p.left, animationDelay: `${2.5 + i * 0.5}s`, animationDuration: `${5 + (i % 3)}s` }}
          />
        )) : null}
      </div>
      {!sage ? (<>
        <TaButterfly className={styles.taBflyMain} />
        <TaButterfly className={styles.taBflyFar} />
      </>) : null}

      {/* HERO PANEL — ornate oval, kinetic type */}
      <div className={styles.taPanel} aria-hidden={phase === "cover"}>
        <div className={styles.taPanelShadow} aria-hidden="true" />
        <div className={`${styles.taPanelFace} ${sage ? styles.taLeafPanelFace : ""}`}><span className={styles.taGoldSheen} aria-hidden="true" /></div>
        <svg className={styles.taPanelRings} viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
          {sage ? (<>
            <path className={styles.taRingDraw} pathLength={1065} d="M150 6 C196 34 262 92 276 176 C288 252 248 344 184 382 C164 394 136 394 116 382 C52 344 12 252 24 176 C38 92 104 34 150 6 Z" fill="none" stroke="#7d9a6a" strokeWidth="2.4" />
            <path d="M150 20 C190 46 248 98 261 176 C272 244 236 328 179 362 C161 373 139 373 121 362 C64 328 28 244 39 176 C52 98 110 46 150 20 Z" fill="none" stroke="#a98a4b" strokeWidth="3.2" strokeDasharray="0.1 6.4" strokeLinecap="round" />
            <path d="M150 34 C182 58 234 106 246 176 C256 238 224 312 174 344 C159 354 141 354 126 344 C76 312 44 238 54 176 C66 106 118 58 150 34 Z" fill="none" stroke="#93ad7e" strokeWidth="1.8" strokeDasharray="5 4" opacity="0.9" />
            <g transform="translate(150 6)">
              <path d="M0 14 C-14 2 -16 -16 -6 -30 C-2 -20 2 -20 6 -30 C16 -16 14 2 0 14 Z" fill="#5c7a52" stroke="#a98a4b" strokeWidth="1.6" />
              <path d="M0 12 V-24" stroke="#334f36" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(38 70) rotate(-38) scale(0.58)" color="#7d9a6a" />
            <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(262 70) rotate(38) scale(-0.58 0.58)" color="#7d9a6a" />
            <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(44 340) rotate(28) scale(0.58 -0.58)" color="#a98a4b" />
            <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(256 340) rotate(-28) scale(-0.58 -0.58)" color="#a98a4b" />
            <use href={`#${uid}-flower`} x={-22} y={-22} width={44} height={44} transform="translate(150 392) scale(0.72)" color="#d9a7a0" />
          </>) : (<>
          <ellipse className={styles.taRingDraw} cx="150" cy="200" rx="143" ry="193" fill="none" stroke="#b98a3e" strokeWidth="2.2" />
          <ellipse cx="150" cy="200" rx="136" ry="186" fill="none" stroke="#b98a3e" strokeWidth="3.4" strokeDasharray="0.1 6.4" strokeLinecap="round" />
          <ellipse cx="150" cy="200" rx="126" ry="176" fill="none" stroke="#d9b878" strokeWidth="1.8" strokeDasharray="5 4" opacity="0.85" />
          {[[150, 7], [150, 393], [7, 200], [293, 200]].map(([cx, cy], i) => (
            <g key={i} transform={`translate(${cx} ${cy})`}>
              <path d="M0 -9 L6 0 L0 9 L-6 0 Z" fill="#d9b878" stroke="#b98a3e" strokeWidth="1.4" />
              <circle r="2" fill="#fbf7ec" />
            </g>
          ))}
          <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(40 34) rotate(-30) scale(0.6)" color="#b98a3e" />
          <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(260 34) rotate(30) scale(-0.6 0.6)" color="#b98a3e" />
          <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(40 366) rotate(30) scale(0.6 -0.6)" color="#b98a3e" />
          <use href={`#${uid}-flourish`} x={0} y={0} width={92} height={92} transform="translate(260 366) rotate(-30) scale(-0.6 -0.6)" color="#b98a3e" />
          </>)}
        </svg>
        <div className={styles.taPanelContent}>
          <div className={styles.taMono} aria-hidden="true">
            <svg viewBox="-34 -34 68 68"><use href={`#${uid}-medallion`} x={-34} y={-34} width={68} height={68} color="#b98a3e" /></svg>
            <b>{props.monogram}</b>
          </div>
          <p className={styles.taSave}><span>Save The Date</span></p>
          <div className={styles.taOrn} aria-hidden="true">
            <span className={styles.taOrnLine} /><span className={styles.taOrnDia} /><span className={`${styles.taOrnLine} ${styles.taOrnLineR}`} />
          </div>
          <h2
            ref={props.headingRef}
            tabIndex={-1}
            className={styles.taHeroNames}
            aria-label={`${props.brideName} dan ${props.groomName}`}
          >
            <TaKineticName name={props.brideName} delay={sage ? 3560 : 3280} />
            <span className={styles.taAmp} aria-hidden="true">&amp;</span>
            <TaKineticName name={props.groomName} delay={sage ? 3920 : 3620} />
          </h2>
          <div className={styles.taDateRow}>
            <span className={styles.taDateLine} aria-hidden="true" />
            <p className={styles.taDate}><span>{props.day} · {props.displayDate}</span></p>
            <span className={`${styles.taDateLine} ${styles.taDateLineR}`} aria-hidden="true" />
          </div>
          {props.city ? <p className={styles.taPlace}><span>{props.city}</span></p> : null}
        </div>
      </div>

      {/* FOREGROUND — dark, DOF blur, fastest, exits first */}
      <div className={`${styles.taLayer} ${styles.taFore}`} aria-hidden="true">
        {sage ? <TaSageFore uid={uid} /> : (
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
          <g className={styles.taSwaySlow}><use href={`#${uid}-hanging`} x={-30} y={0} width={60} height={118} transform="translate(42 -6) scale(1.05)" /></g>
          <g className={`${styles.taSwaySlow} ${styles.taSwayDelay}`}><use href={`#${uid}-hanging`} x={-30} y={0} width={60} height={118} transform="translate(318 -6) scale(-1.05 1.05)" /></g>
          <g className={styles.taSway}>
            <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(14 648) rotate(-28) scale(1.9)" color="#24452f" />
            <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(56 652) rotate(-13) scale(1.45)" color="#2f5c40" />
            <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(102 654) rotate(7) scale(1.3)" color="#416f50" />
          </g>
          <g className={`${styles.taSway} ${styles.taSwayDelay}`}>
            <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(346 648) rotate(28) scale(-1.9 1.9)" color="#24452f" />
            <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(304 652) rotate(13) scale(-1.45 1.45)" color="#2f5c40" />
            <use href={`#${uid}-acanthus`} x={-30} y={-64} width={60} height={68} transform="translate(258 654) rotate(-7) scale(-1.3 1.3)" color="#416f50" />
          </g>
        </svg>
        )}
      </div>
      <div className={`${styles.taLayer} ${styles.taForeNear}`} aria-hidden="true">
        {sage ? <TaSageFore uid={uid} near /> : (
        <svg viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice">
          <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(-34 668) rotate(-34) scale(3.1)" color="#173524" />
          <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(8 674) rotate(-17) scale(3.4)" color="#1d3a2a" />
          <use href={`#${uid}-broadLeaf`} x={-42} y={-76} width={84} height={80} transform="translate(394 668) rotate(34) scale(-3.1 3.1)" color="#173524" />
          <use href={`#${uid}-fern`} x={-34} y={-70} width={68} height={74} transform="translate(352 674) rotate(17) scale(-3.4 3.4)" color="#1d3a2a" />
        </svg>
        )}
      </div>
      <div className={styles.taVignette} aria-hidden="true" />

      {/* COVER POSTER — locked until Buka Undangan */}
      <div className={styles.taCover} inert={phase !== "cover"} aria-hidden={phase !== "cover"}>
        <p className={styles.taCoverEyebrow}>{props.eyebrow}</p>
        <div className={styles.taCoverSeal} aria-hidden="true">
          <svg viewBox="-34 -34 68 68"><use href={`#${uid}-medallion`} x={-34} y={-34} width={68} height={68} color="#b98a3e" /></svg>
          <b>{props.monogram}</b>
        </div>
        <h1 className={styles.taCoverNames}>
          {props.brideName} <span className={styles.taCoverAmp}>&amp;</span> {props.groomName}
        </h1>
        <p className={styles.taCoverDate}>{props.day} · {props.displayDate}</p>
        <div className={styles.taGuestCard}>
          <small>Kepada Yth. Bapak/Ibu/Saudara/i</small>
          <strong>{props.guestName}</strong>
          <span>*Mohon maaf jika ada kesalahan dalam penulisan nama / gelar.</span>
        </div>
        <button type="button" className={styles.taOpenBtn} onClick={props.onOpen}>
          <span className={styles.taOpenSheen} aria-hidden="true" />
          Buka Undangan
        </button>
        {props.showQrButton ? (
          <button type="button" className={styles.textLink} onClick={props.onShowQr}>
            Tampilkan QR Check-in
          </button>
        ) : null}
      </div>

      {phase === "playing" ? (
        <button type="button" className={styles.taSkip} onClick={(e) => { e.stopPropagation(); props.onSkip(); }}>
          Lewati
        </button>
      ) : null}
      <p className={styles.taScrollCue} aria-hidden="true">Gulir ke bawah</p>
    </section>
  );
}


function parseDateParts(value: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || "");
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * Mini calendar of the event month with the wedding day marked by the
 * template's iconic object, plus the dress-code palette when the operator
 * filled data.dressCode (hidden entirely when empty).
 */
function CalendarDressCode({
  variant,
  data,
  titles,
}: {
  variant: EngineVariant;
  data: InvitationData;
  titles: [string, string];
}) {
  const parts = parseDateParts(data.event.date);
  const colors = (data.dressCode?.colors ?? []).filter((c) =>
    /^#[0-9a-fA-F]{3,8}$/.test(c.trim())
  );
  const note = data.dressCode?.note?.trim() || "";
  if (!parts && colors.length === 0 && !note) return null;

  let cells: (number | null)[] = [];
  if (parts) {
    const firstWeekday = (new Date(parts.year, parts.month, 1).getDay() + 6) % 7; // Monday first
    const daysInMonth = new Date(parts.year, parts.month + 1, 0).getDate();
    cells = [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
  }

  return (
    <section className={styles.section}>
      <SectionDivider variant={variant} />
      <p className={styles.eyebrow}>{titles[0]}</p>
      <h2 className={styles.sectionTitle}>{titles[1]}</h2>
      {parts && (
        <div
          className={styles.calendarCard}
          data-reveal
          role="img"
          aria-label={`Kalender ${MONTHS_ID[parts.month]} ${parts.year}, hari acara tanggal ${parts.day}`}
        >
          <p className={styles.calendarMonth}>
            {MONTHS_ID[parts.month]} <span>{parts.year}</span>
          </p>
          <div className={styles.calendarGrid} aria-hidden="true">
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
              <span key={d} className={styles.calendarHead}>{d}</span>
            ))}
            {cells.map((day, i) =>
              day === null ? (
                <span key={`blank-${i}`} />
              ) : (
                <span key={day} className={`${styles.calendarDay} ${day === parts.day ? styles.calendarDayMark : ""}`}>
                  {day}
                  {day === parts.day && <IconicObject variant={variant} size="sm" />}
                </span>
              )
            )}
          </div>
          <p className={styles.muted}>
            {data.event.day} · {data.event.displayDate}
          </p>
        </div>
      )}
      {(colors.length > 0 || note) && (
        <div className={styles.dressCard} data-reveal>
          <p className={styles.eyebrow}>Dress Code</p>
          {colors.length > 0 && (
            <div className={styles.swatchRow} aria-label={`Palet warna dress code: ${colors.join(", ")}`}>
              {colors.map((color) => (
                <span key={color} className={styles.swatch} style={{ backgroundColor: color }} title={color} />
              ))}
            </div>
          )}
          {note && <p className={styles.muted}>{note}</p>}
        </div>
      )}
    </section>
  );
}


type Wish = { id: string; name: string; message: string; created_at: string };

const PREVIEW_WISHES: Wish[] = [
  { id: "preview-1", name: "Keluarga Contoh", message: "Barakallahu lakuma, semoga lancar sampai hari bahagia.", created_at: "" },
  { id: "preview-2", name: "Sahabat Contoh", message: "Selamat! Tidak sabar merayakan bersama kalian.", created_at: "" },
];

function initials(bride: string, groom: string): string {
  const first = (s: string) => (s.trim().charAt(0) || "N").toUpperCase();
  return `${first(bride)} & ${first(groom)}`;
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}

function useCountdown(data: InvitationData) {
  const target = useMemo(
    () => parseWeddingDate(data.event.date, data.event.akad.time),
    [data.event.date, data.event.akad.time]
  );
  const [parts, setParts] = useState({ days: "00", hours: "00", mins: "00", secs: "00" });
  useEffect(() => {
    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (Number.isNaN(diff) || diff <= 0) {
        setParts({ days: "00", hours: "00", mins: "00", secs: "00" });
        return;
      }
      const pad = (n: number) => String(n).padStart(2, "0");
      setParts({
        days: pad(Math.floor(diff / 864e5)),
        hours: pad(Math.floor(diff / 36e5) % 24),
        mins: pad(Math.floor(diff / 6e4) % 60),
        secs: pad(Math.floor(diff / 1e3) % 60),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);
  return { target, parts };
}

export default function InvitationEngine({
  variant,
  data: rawData,
  slug,
  preview = false,
  demo = false,
  previewOpened,
  onPreviewOpenedChange,
}: TemplateProps & { variant: EngineVariant }) {
  const data = useMemo(() => withInvitationDefaults(rawData), [rawData]);
  const sakinah = variant === "monogram-sakinah";
  const noFacePhoto = sakinah || variant === "ilustrasi-berdua";
  const adat = isScene(variant) ? SCENE_THEMES[variant] : null;
  const visual = getTemplateMeta(variant)?.visual;
  const opening = visual?.opening;
  const ta = Boolean(opening);
  const titles: TemplateSectionTitles = visual?.sectionTitles ?? {
    couple: ["Mempelai", "Dua Hati yang Berbahagia"],
    events: ["Waktu & Tempat", "Rangkaian Acara"],
    calendar: ["Penanda Tanggal", "Hari yang Dinanti"],
    story: ["Kisah Kami", "Perjalanan Menuju Hari Bahagia"],
    gallery: ["Galeri", "Momen Kami"],
    gift: ["Amplop Digital", "Tanda Kasih"],
    rsvp: ["RSVP", "Konfirmasi Kehadiran"],
    wishes: ["Ucapan & Doa", "Kirim Ucapan"],
  };
  const materialClass =
    visual?.material === "marmer" ? styles.matMarble
    : visual?.material === "perkamen" ? styles.matParchment
    : visual?.material === "velvet" ? styles.matVelvet
    : visual?.material === "damask" ? styles.matDamask
    : visual?.material === "sutra" ? styles.matSatin
    : visual?.material === "kanvas" ? styles.matCanvas
    : visual?.material === "kaca" ? styles.matGlass
    : visual?.material === "film" ? styles.matFilm
    : styles.matPaper;
  const dateParts = parseDateParts(data.event.date);
  const monogramText = initials(data.couple.bride.shortName, data.couple.groom.shortName);
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const qrCardRef = useRef<HTMLDivElement>(null);
  const taHeadingRef = useRef<HTMLHeadingElement>(null);
  const taTimersRef = useRef<number[]>([]);

  const [internalOpened, setInternalOpened] = useState(false);
  const opened = preview ? Boolean(previewOpened) : internalOpened;
  const setOpened = useCallback(
    (next: boolean) => {
      if (preview) onPreviewOpenedChange?.(next);
      else setInternalOpened(next);
    },
    [preview, onPreviewOpenedChange]
  );

  const [taPhase, setTaPhase] = useState<TaPhase>("cover");
  const [taUnlocked, setTaUnlocked] = useState(false);
  const taStagePhase: TaPhase = preview && !demo ? (opened ? "settled" : "cover") : taPhase;
  const clearTaTimers = useCallback(() => {
    taTimersRef.current.forEach((t) => window.clearTimeout(t));
    taTimersRef.current = [];
  }, []);
  const settleTa = useCallback(() => {
    clearTaTimers();
    setTaPhase("settled");
    setTaUnlocked(true);
    window.setTimeout(() => taHeadingRef.current?.focus({ preventScroll: true }), 60);
  }, [clearTaTimers]);
  const handleOpen = useCallback(() => {
    setOpened(true);
    if (!ta || (preview && !demo)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settleTa();
      return;
    }
    setTaPhase("playing");
    setTaUnlocked(false);
    clearTaTimers();
    const tempo = opening?.tempo ?? 1;
    taTimersRef.current = [
      window.setTimeout(() => setTaUnlocked(true), 5100 / tempo),
      window.setTimeout(settleTa, 6100 / tempo),
    ];
  }, [ta, preview, demo, opening?.tempo, setOpened, settleTa, clearTaTimers]);
  useEffect(() => clearTaTimers, [clearTaTimers]);

  const [guestName, setGuestName] = useState("Tamu Undangan");
  const [token, setToken] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const qrModalRef = useRef<HTMLDivElement | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  useDialog(qrModalRef, showQr, () => setShowQr(false));
  const [toast, setToast] = useState<{ type: "success" | "error" | "warning"; message: string } | null>(null);
  const [lightbox, setLightbox] = useState("");
  useDialog(lightboxRef, Boolean(lightbox), () => setLightbox(""));
  const [wishes, setWishes] = useState<Wish[]>(preview ? PREVIEW_WISHES : []);
  const [stats, setStats] = useState(preview ? { hadir: 12, tidak: 3 } : { hadir: 0, tidak: 0 });
  const [rsvpName, setRsvpName] = useState("");
  const [attendance, setAttendance] = useState("Hadir");
  const [wishName, setWishName] = useState("");
  const [wishMessage, setWishMessage] = useState("");
  const [submitting, setSubmitting] = useState<"rsvp" | "wish" | "">("");

  const { target, parts } = useCountdown(data);
  const bride = data.couple.bride;
  const groom = data.couple.groom;
  const calendarUrl = googleCalendarUrl({
    title: `Pernikahan ${bride.shortName} & ${groom.shortName}`,
    start: target,
    location: [data.event.locationName, data.event.locationCity].filter(Boolean).join(", "),
    details: "Undangan pernikahan digital Nimantra",
  });

  const showToast = useCallback(
    (type: "success" | "error" | "warning", message: string) => {
      setToast({ type, message });
      window.setTimeout(() => setToast(null), 4500);
    },
    []
  );

  // Guest name + QR token come from the query string (guest surface only).
  useEffect(() => {
    if (preview) return;
    const params = new URLSearchParams(window.location.search);
    const raw =
      params.get("to") || params.get("tamu") || params.get("guest") || params.get("nama") || "";
    const name = raw.replace(/\s+/g, " ").trim().slice(0, 60);
    if (name) {
      setGuestName(name);
      setRsvpName(name);
      setWishName(name);
    }
    setToken(params.get("token") || "");
  }, [preview]);

  // Real wishes + RSVP counts, dibaca lewat route server per slug
  // (bukan query anon langsung yang filternya bisa dihilangkan).
  // Preview/catalog never fetch: dummy slug, dummy data above.
  useEffect(() => {
    // Ucapan baru diambil setelah cover dibuka: tamu yang tidak
    // membuka tidak membayar fetch + query database.
    if (preview || !opened) return;
    let cancelled = false;
    (async () => {
      const { wishes: list, stats: counts } = await fetchGuestWishes(slug);
      if (cancelled) return;
      setWishes(list as Wish[]);
      setStats({ hadir: counts.hadir, tidak: counts.tidakHadir });
    })();
    return () => {
      cancelled = true;
    };
  }, [preview, slug, opened]);

  // Reveal-on-scroll, scoped to this template root (legacy templates used
  // document-wide queries that could touch other surfaces).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || (preview && !demo)) return;
    const els = root.querySelectorAll("[data-reveal]");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute("data-visible", "true");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.1 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [preview, demo, opened]);

  // Sampul terkunci di permukaan tamu: halaman tidak bisa di-scroll
  // sebelum Buka Undangan ditekan. Preview katalog/admin tidak dikunci
  // agar frame pratinjau tetap bisa digeser di dalam bingkainya.
  useEffect(() => {
    if ((preview && !demo) || (opened && (!ta || taUnlocked))) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    window.scrollTo(0, 0);
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [preview, demo, opened, ta, taUnlocked]);

  // Music + hero video start only after the cover opens, never in preview.
  useEffect(() => {
    if (preview || !opened) return;
    if (data.media.music && audioRef.current) {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
    if (!prefersReducedMotion()) {
      heroVideoRef.current?.play().then(() => setVideoPlaying(true)).catch(() => setVideoPlaying(false));
    }
  }, [preview, opened, data.media.music]);

  useEffect(() => {
    if (preview) return;
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio || !data.media.music) return;
      if (document.hidden && !audio.paused) audio.pause();
      else if (!document.hidden && opened && playing) audio.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [preview, opened, playing, data.media.music]);


  const toggleVideo = () => {
    const video = heroVideoRef.current;
    if (!video) return;
    if (video.paused) video.play().then(() => setVideoPlaying(true)).catch(() => setVideoPlaying(false));
    else {
      video.pause();
      setVideoPlaying(false);
    }
  };

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().then(() => setPlaying(true)).catch(() => undefined);
    else {
      audio.pause();
      setPlaying(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", `${label} disalin.`);
    } catch {
      showToast("warning", `Salin manual: ${text}`);
    }
  };

  const downloadQris = async (url: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = "qris-nimantra.png";
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const downloadQrCard = async () => {
    if (!qrCardRef.current || exporting) return;
    setExporting(true);
    try {
      const url = await toJpeg(qrCardRef.current, { quality: 0.92, pixelRatio: 2 });
      const a = document.createElement("a");
      a.href = url;
      a.download = `qr-${slug}.jpg`;
      a.click();
    } catch {
      showToast("error", "Kartu QR belum bisa diunduh. Coba tangkap layar sebagai cadangan.");
    } finally {
      setExporting(false);
    }
  };

  const submitRsvp = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) return showToast("warning", "Mode pratinjau — kiriman tidak disimpan.");
    if (!rsvpName.trim()) return showToast("warning", "Isi nama terlebih dahulu.");
    setSubmitting("rsvp");
    const { error } = await submitGuestRsvp(
      { name: rsvpName.trim(), attendance, slug },
      e
    );
    setSubmitting("");
    if (error) return showToast("error", "RSVP belum terkirim. Coba lagi sebentar lagi.");
    setStats((s) =>
      attendance === "Hadir" ? { ...s, hadir: s.hadir + 1 } : { ...s, tidak: s.tidak + 1 }
    );
    showToast("success", "Terima kasih, konfirmasi kehadiranmu tersimpan.");
  };

  const submitWish = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) return showToast("warning", "Mode pratinjau — kiriman tidak disimpan.");
    if (!wishName.trim() || !wishMessage.trim())
      return showToast("warning", "Isi nama dan ucapan terlebih dahulu.");
    setSubmitting("wish");
    const { error } = await submitGuestWish(
      { name: wishName.trim(), message: wishMessage.trim(), slug },
      e
    );
    setSubmitting("");
    if (error) return showToast("error", "Ucapan belum terkirim. Coba lagi sebentar lagi.");
    setWishes((w) => [
      { id: `local-${Date.now()}`, name: wishName.trim(), message: wishMessage.trim(), created_at: new Date().toISOString() },
      ...w,
    ]);
    setWishMessage("");
    showToast("success", "Ucapanmu terkirim. Terima kasih atas doanya.");
  };

  const quoteText =
    data.media.quote?.text ||
    adat?.quote ||
    "Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya.";
  const quoteRef = data.media.quote?.ref || adat?.quoteRef || "QS. Ar-Rum: 21";
  const greeting =
    data.media.greetingText || adat?.greeting || "Assalamu'alaikum Warahmatullahi Wabarakatuh";
  const intro =
    data.media.introText ||
    adat?.intro ||
    "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.";
  const openingPhoto = noFacePhoto ? "" : data.media.openingPhoto || bride.photo || groom.photo;
  const heroMedia = noFacePhoto ? "" : data.media.heroVideo || openingPhoto;

  const personCard = (person: typeof bride, role: string) => (
    <article className={styles.personCard} data-reveal>
      {!noFacePhoto && person.photo ? (
        <div className={styles.personPhoto}>
          <Image src={person.photo} alt={`Foto ${person.fullName || person.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} />
        </div>
      ) : (
        <div className={styles.monogram} aria-hidden="true">
          {(person.shortName.trim().charAt(0) || "N").toUpperCase()}
        </div>
      )}
      <p className={styles.eyebrow}>{role}</p>
      <h3 className={styles.personName}>{person.fullName || person.shortName}</h3>
      <p className={styles.muted}>
        {person.label || (role === "Mempelai Wanita" ? "Putri dari" : "Putra dari")}
        <br />
        <strong>
          {person.parents.father}
          {person.parents.father && person.parents.mother ? " & " : ""}
          {person.parents.mother}
        </strong>
      </p>
      {person.instagram.url && (
        <a className={styles.textLink} href={person.instagram.url} target="_blank" rel="noreferrer">
          @{person.instagram.username || "instagram"}
        </a>
      )}
    </article>
  );

  const eventCard = (title: string, time: string) => (
    <article className={styles.eventCard} data-reveal>
      <p className={styles.eyebrow}>{title}</p>
      <p className={styles.eventDay}>{data.event.day}</p>
      <p className={styles.eventDate}>{data.event.displayDate}</p>
      {time && <p className={styles.muted}>{time}</p>}
      {data.event.locationName && <p className={styles.eventPlace}>{data.event.locationName}</p>}
      {data.event.locationCity && <p className={styles.muted}>{data.event.locationCity}</p>}
      {data.event.mapsUrl && (
        <a className={styles.outlineBtn} href={data.event.mapsUrl} target="_blank" rel="noreferrer">
          Lihat Lokasi
        </a>
      )}
    </article>
  );

  const paymentCard = (pay: InvitationPayment, index: number) => {
    const qrisImage = pay.images?.qrisImage || "";
    return (
      <article className={styles.giftCard} key={pay.id || index} data-reveal>
        <span className={styles.giftSeal} aria-hidden="true">
          <IconicObject variant={variant} initialsText={monogramText} size="sm" />
        </span>
        {!sakinah && pay.images?.logo && (
          <Image src={pay.images.logo} alt={`Logo ${pay.bank}`} width={0} height={0} sizes="120px" style={{ height: 36, width: "auto", objectFit: "contain" }} />
        )}
        <h3 className={styles.giftTitle}>{pay.bank || "Amplop Digital"}</h3>
        {pay.holderName && <p className={styles.muted}>a.n. {pay.holderName}</p>}
        {pay.isQris && qrisImage ? (
          <>
            <div className={styles.qrisWrap}>
              <Image src={qrisImage} alt="Kode QRIS amplop digital" fill sizes="240px" style={{ objectFit: "contain" }} />
            </div>
            <button type="button" className={styles.outlineBtn} onClick={() => downloadQris(qrisImage)}>
              Unduh QRIS
            </button>
          </>
        ) : pay.isAddress || pay.address ? (
          <>
            <p className={styles.giftValue}>{pay.address}</p>
            {pay.address && (
              <button type="button" className={styles.outlineBtn} onClick={() => copyText(pay.address || "", "Alamat")}>
                Salin Alamat
              </button>
            )}
          </>
        ) : (
          <>
            {pay.accountNumber && <p className={styles.giftValue}>{pay.accountNumber}</p>}
            {pay.accountNumber && (
              <button type="button" className={styles.outlineBtn} onClick={() => copyText(pay.accountNumber || "", "Nomor rekening")}>
                Salin Rekening
              </button>
            )}
          </>
        )}
      </article>
    );
  };

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${materialClass} ${sakinah ? styles.sakinah : adat ? styles[adat.className] : styles.editorial}`}
      data-nimantra-template={variant}
      data-preview={preview ? "true" : "false"}
      data-demo={demo ? "true" : "false"}
      data-opened={opened ? "true" : "false"}
      data-ta={ta ? "true" : "false"}
      data-ta-locked={ta && (!preview || demo) && !taUnlocked ? "true" : "false"}
    >
      {data.media.music && !preview && (
        <audio ref={audioRef} src={data.media.music} preload="none" loop />
      )}

      {ta ? (
        <TembusAmbangStage
          phase={taStagePhase}
          opening={opening}
          eyebrow={adat ? adat.coverEyebrow : "The Wedding Of"}
          brideName={bride.shortName}
          groomName={groom.shortName}
          monogram={monogramText}
          day={data.event.day}
          displayDate={data.event.displayDate}
          city={data.event.locationCity}
          guestName={guestName}
          preview={preview}
          showQrButton={Boolean(token) && !preview}
          onOpen={handleOpen}
          onSkip={settleTa}
          onShowQr={() => setShowQr(true)}
          headingRef={taHeadingRef}
        />
      ) : null}

      {/* ── Sampul ─────────────────────────────────────────────── */}
      {!ta ? (
      <section className={`${styles.cover} ${opened ? styles.coverClosed : ""}`} inert={opened} aria-hidden={opened}>
        {sakinah ? (
          <div className={`${styles.coverInner} ${styles.sakinahCover}`}>
            <SakinahPattern />
            <svg className={styles.archOrnament} viewBox="0 0 200 260" fill="none" aria-hidden="true">
              <path d="M20 250 V110 C20 55 60 25 100 10 C140 25 180 55 180 110 V250" stroke="currentColor" strokeWidth="1.5" />
              <path d="M38 250 V116 C38 68 70 42 100 30 C130 42 162 68 162 116 V250" stroke="currentColor" strokeWidth="1" opacity="0.55" />
            </svg>
            <p className={styles.eyebrow}>Walimatul &apos;Urs</p>
            <IconicObject variant={variant} initialsText={monogramText} size="lg" />
            <h1 className={styles.coverNames}>{bride.shortName} &amp; {groom.shortName}</h1>
            <p className={styles.muted}>{data.event.day} · {data.event.displayDate}</p>
          </div>
        ) : adat ? (
          <div className={styles.coverInner}>
            <p className={styles.eyebrow}>{adat.coverEyebrow}</p>
            <div className={styles.sceneWrap}>
              <TemplateScene variant={variant as SceneVariant} />
              {openingPhoto ? (
                <div className={`${styles.coverPhoto} ${styles.coverPhotoArch} ${styles.scenePhoto}`}>
                  <Image src={openingPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} priority />
                </div>
              ) : (
                <div className={styles.sceneSeal}>
                  <IconicObject variant={variant} initialsText={monogramText} size="lg" />
                </div>
              )}
            </div>
            <h1 className={styles.coverNames}>{bride.shortName} <span className={styles.amp}>&amp;</span> {groom.shortName}</h1>
            <p className={styles.muted}>{data.event.day} · {data.event.displayDate}</p>
            <SectionDivider variant={variant} initialsText={monogramText} />
          </div>
        ) : (
          <div className={`${styles.coverInner} ${styles.editorialCover}`}>
            <div className={styles.coverRule}>
              <span>The Wedding Of</span>
              <span>Edisi Hari Bahagia</span>
              <span>{data.event.displayDate}</span>
            </div>
            <div className={styles.editorialGrid}>
              {dateParts && (
                <div className={styles.editorialDate} aria-hidden="true">
                  <strong>{String(dateParts.day).padStart(2, "0")}</strong>
                  <span>{MONTHS_ID[dateParts.month]} {dateParts.year}</span>
                </div>
              )}
              {openingPhoto ? (
                <div className={`${styles.coverPhoto} ${styles.editorialPhoto}`}>
                  <Image src={openingPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} priority />
                </div>
              ) : (
                <div className={styles.editorialSeal}>
                  <IconicObject variant={variant} initialsText={monogramText} size="lg" />
                </div>
              )}
              <div className={styles.editorialSide} aria-hidden="true">
                <span>{data.event.day}</span>
                <span className={styles.barcode} />
              </div>
            </div>
            <h1 className={`${styles.coverNames} ${styles.editorialNames}`}>
              {bride.shortName} <span className={styles.amp}>&amp;</span> {groom.shortName}
            </h1>
            <div className={styles.editorialFoot}>
              <p className={styles.muted}>{data.event.locationCity}</p>
              <IconicObject variant={variant} initialsText={monogramText} size="sm" />
            </div>
          </div>
        )}
        <div className={styles.coverGuest}>
          <p className={styles.muted}>Kepada Yth. Bapak/Ibu/Saudara/i</p>
          <p className={styles.guestName}>{guestName}</p>
          <p className={styles.finePrint}>*Mohon maaf jika ada kesalahan dalam penulisan nama / gelar.</p>
          <button type="button" className={styles.primaryBtn} onClick={handleOpen}>
            Buka Undangan
          </button>
          {token && !preview && (
            <button type="button" className={styles.textLink} onClick={() => setShowQr(true)}>
              Tampilkan QR Check-in
            </button>
          )}
        </div>
      </section>
      ) : null}

      {/* ── Isi undangan ───────────────────────────────────────── */}
      <main className={styles.main} inert={!opened || (ta && !preview && !taUnlocked)}>
        <header className={styles.hero}>
          {ta ? (
            <>
              {adat && <TemplateOrnament variant={variant as SceneVariant} />}
              <p className={styles.eyebrow}>Hitung Mundur</p>
              {isVideoUrl(heroMedia) && (
                <div className={styles.heroPhoto}>
                  <video
                    ref={heroVideoRef}
                    src={heroMedia}
                    poster={openingPhoto || undefined}
                    muted
                    loop
                    playsInline
                    preload={preview ? "none" : "metadata"}
                    className={styles.heroVideo}
                    aria-label={`Video ${bride.shortName} dan ${groom.shortName}`}
                  />
                </div>
              )}
            </>
          ) : sakinah ? (
            <>
              <p className={styles.eyebrow}>Bismillahirrahmanirrahim</p>
              <IconicObject variant={variant} initialsText={monogramText} size="lg" />
              <h2 className={styles.heroNames}>{bride.shortName} &amp; {groom.shortName}</h2>
              <p className={styles.muted}>{data.event.day} · {data.event.displayDate} · {data.event.locationCity}</p>
            </>
          ) : (
            <>
              {adat && <TemplateOrnament variant={variant as SceneVariant} />}
              <p className={styles.eyebrow}>{adat ? adat.coverEyebrow : "The Wedding Of"}</p>
              <h2 className={styles.heroNames}>{bride.shortName} <span className={styles.amp}>&amp;</span> {groom.shortName}</h2>
              {!heroMedia && variant === "ilustrasi-berdua" && (
                <div className={styles.heroScene} aria-hidden="true">
                  <TemplateScene variant="ilustrasi-berdua" />
                </div>
              )}
              {heroMedia && (
                <div className={styles.heroPhoto}>
                  {isVideoUrl(heroMedia) ? (
                    <video
                      ref={heroVideoRef}
                      src={heroMedia}
                      poster={openingPhoto || undefined}
                      muted
                      loop
                      playsInline
                      preload={preview ? "none" : "metadata"}
                      className={styles.heroVideo}
                    />
                  ) : (
                    <Image src={heroMedia} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} />
                  )}
                </div>
              )}
              <p className={styles.muted}>{data.event.day} · {data.event.displayDate}</p>
            </>
          )}
          <div className={styles.countdown} role="timer" aria-label="Hitung mundur acara">
            {([
              [parts.days, "Hari"],
              [parts.hours, "Jam"],
              [parts.mins, "Menit"],
              [parts.secs, "Detik"],
            ] as const).map(([value, label]) => (
              <div className={styles.countCell} key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <a className={styles.outlineBtn} href={calendarUrl} target="_blank" rel="noreferrer">
            Save the Date
          </a>
        </header>

        <section className={styles.section} data-reveal>
          <p className={styles.quote}>“{quoteText}”</p>
          <p className={styles.eyebrow}>{quoteRef}</p>
        </section>

        <section className={styles.section}>
          <SectionDivider variant={variant} initialsText={monogramText} />
          <p className={styles.eyebrow}>{titles.couple[0]}</p>
          <h2 className={styles.sectionTitle}>{titles.couple[1]}</h2>
          <p className={styles.greeting}>{greeting}</p>
          <p className={styles.muted}>{intro}</p>
          <div className={styles.personGrid}>
            {personCard(bride, "Mempelai Wanita")}
            <div className={styles.ampDivider} aria-hidden="true">&amp;</div>
            {personCard(groom, "Mempelai Pria")}
          </div>
        </section>

        <section className={styles.section}>
          <SectionDivider variant={variant} initialsText={monogramText} />
          <p className={styles.eyebrow}>{titles.events[0]}</p>
          <h2 className={styles.sectionTitle}>{titles.events[1]}</h2>
          <div className={styles.eventGrid}>
            {eventCard(adat ? adat.eventTitles[0] : sakinah ? "Akad Nikah" : "Akad", data.event.akad.time)}
            {eventCard(adat ? adat.eventTitles[1] : sakinah ? "Walimah / Resepsi" : "Resepsi", data.event.resepsi.time)}
          </div>
          {data.event.livestream.url && (
            <div className={styles.liveCard} data-reveal>
              <p className={styles.eyebrow}>Siaran Langsung</p>
              {data.event.livestream.time && <p className={styles.muted}>{data.event.livestream.time}</p>}
              <a className={styles.primaryBtn} href={data.event.livestream.url} target="_blank" rel="noreferrer">
                Tonton di Sini
              </a>
            </div>
          )}
        </section>

        <CalendarDressCode variant={variant} data={data} titles={titles.calendar} />

        {data.media.story.length > 0 && (
          <section className={styles.section}>
            <SectionDivider variant={variant} initialsText={monogramText} />
            <p className={styles.eyebrow}>{titles.story[0]}</p>
            <h2 className={styles.sectionTitle}>{titles.story[1]}</h2>
            <div className={styles.storyList}>
              {data.media.story.map((item, i) => (
                <article className={styles.storyCard} key={i} data-reveal>
                  {!sakinah && item.src && (
                    <div className={styles.storyPhoto}>
                      <Image src={item.src} alt={item.title || "Kisah kami"} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} />
                    </div>
                  )}
                  {item.year && <p className={styles.eyebrow}>{item.year}</p>}
                  {item.title && <h3 className={styles.storyTitle}>{item.title}</h3>}
                  {item.subtitle && <p className={styles.muted}>{item.subtitle}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        {!sakinah && (data.media.gallery.length > 0 || data.media.galleryVideo) && (
          <section className={styles.section}>
            <p className={styles.eyebrow}>{titles.gallery[0]}</p>
            <h2 className={styles.sectionTitle}>{titles.gallery[1]}</h2>
            {data.media.galleryVideo && (
              <video
                src={data.media.galleryVideo}
                controls
                playsInline
                preload={preview ? "none" : "metadata"}
                poster={openingPhoto || undefined}
                className={styles.galleryVideo}
              />
            )}
            <div className={styles.galleryGrid}>
              {data.media.gallery.map((item, i) => (
                <button
                  type="button"
                  key={`${item.src}-${i}`}
                  className={`${styles.galleryItem} ${item.isLandscape ? styles.galleryWide : ""}`}
                  onClick={() => setLightbox(item.src)}
                  aria-label={`Perbesar foto galeri ${i + 1}`}
                >
                  <Image src={item.src} alt="" fill sizes="(max-width: 430px) 50vw, 215px" style={{ objectFit: "cover" }} />
                </button>
              ))}
            </div>
          </section>
        )}

        {data.payment.length > 0 && (
          <section className={styles.section}>
            <IconicObject variant={variant} initialsText={monogramText} size="lg" />
            <p className={styles.eyebrow}>{titles.gift[0]}</p>
            <h2 className={styles.sectionTitle}>{titles.gift[1]}</h2>
            <p className={styles.muted}>
              Doa restu Anda adalah hadiah terindah. Bila berkenan memberi tanda kasih, tersedia
              pilihan berikut.
            </p>
            <div className={styles.giftGrid}>{data.payment.map(paymentCard)}</div>
          </section>
        )}

        <section className={styles.section}>
          <p className={styles.eyebrow}>{titles.rsvp[0]}</p>
          <h2 className={styles.sectionTitle}>{titles.rsvp[1]}</h2>
          <p className={styles.muted}>{stats.hadir} tamu hadir · {stats.tidak} berhalangan</p>
          <form className={styles.form} onSubmit={submitRsvp}>
            <label>
              Nama
              <input value={rsvpName} onChange={(e) => setRsvpName(e.target.value)} placeholder="Nama Anda" autoComplete="name" />
            </label>
            <div className={styles.choiceRow} role="radiogroup" aria-label="Kehadiran">
              {(["Hadir", "Tidak Hadir"] as const).map((option) => (
                <button
                  type="button"
                  key={option}
                  role="radio"
                  aria-checked={attendance === option}
                  className={`${styles.choice} ${attendance === option ? styles.choiceActive : ""}`}
                  onClick={() => setAttendance(option)}
                >
                  {option}
                </button>
              ))}
            </div>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />
            <button type="submit" className={styles.primaryBtn} disabled={submitting === "rsvp"}>
              {submitting === "rsvp" ? "Mengirim…" : "Kirim Konfirmasi"}
            </button>
          </form>
        </section>

        <section className={styles.section}>
          <SectionDivider variant={variant} initialsText={monogramText} />
          <p className={styles.eyebrow}>{titles.wishes[0]}</p>
          <h2 className={styles.sectionTitle}>{titles.wishes[1]}</h2>
          <form className={styles.form} onSubmit={submitWish}>
            <label>
              Nama
              <input value={wishName} onChange={(e) => setWishName(e.target.value)} placeholder="Nama Anda" autoComplete="name" />
            </label>
            <label>
              Ucapan
              <textarea value={wishMessage} onChange={(e) => setWishMessage(e.target.value)} placeholder="Tulis doa terbaik untuk kedua mempelai…" rows={4} maxLength={500} />
            </label>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />
            <button type="submit" className={styles.primaryBtn} disabled={submitting === "wish"}>
              {submitting === "wish" ? "Mengirim…" : "Kirim Ucapan"}
            </button>
          </form>
          <div className={styles.wishList}>
            {wishes.map((wish) => (
              <article className={styles.wishCard} key={wish.id}>
                <div className={styles.wishAvatar} aria-hidden="true">
                  {(wish.name.trim().charAt(0) || "T").toUpperCase()}
                </div>
                <div>
                  <strong>{wish.name}</strong>
                  <p className={styles.muted}>{wish.message}</p>
                </div>
              </article>
            ))}
            {wishes.length === 0 && <p className={styles.muted}>Belum ada ucapan. Jadilah yang pertama memberi doa.</p>}
          </div>
        </section>

        <footer className={styles.closing}>
          <SectionDivider variant={variant} initialsText={monogramText} />
          {adat && <TemplateOrnament variant={variant as SceneVariant} />}
          <p className={styles.muted}>
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i
            berkenan hadir dan memberikan doa restu.
          </p>
          <p className={styles.eyebrow}>Kami yang berbahagia</p>
          <p className={styles.closingNames}>{bride.shortName} &amp; {groom.shortName}</p>
          <p className={styles.finePrint}>Undangan digital oleh Nimantra</p>
        </footer>
      </main>

      {data.media.music && !preview && opened && (
        <button
          type="button"
          className={`${styles.fab} ${playing ? styles.fabSpinning : ""}`}
          onClick={toggleMusic}
          aria-label={playing ? "Jeda musik" : "Putar musik"}
          aria-pressed={playing}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M9 18V6l10-2v11" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="6.5" cy="18" r="2.8" fill="currentColor" />
            <circle cx="16.5" cy="15" r="2.8" fill="currentColor" />
          </svg>
        </button>
      )}
      {token && !preview && opened && (
        <button type="button" className={`${styles.fab} ${styles.fabQr}`} onClick={() => setShowQr(true)} aria-label="Tampilkan QR check-in">
          QR
        </button>
      )}
      {!preview && opened && isVideoUrl(heroMedia) && (
        <button
          type="button"
          className={styles.fab}
          style={{ bottom: `calc(${20 + (data.media.music ? 58 : 0) + (token ? 58 : 0)}px + env(safe-area-inset-bottom, 0px))` }}
          onClick={toggleVideo}
          aria-label={videoPlaying ? "Jeda video" : "Putar video"}
          aria-pressed={videoPlaying}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {videoPlaying ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
        </button>
      )}

      {showQr && token && (
        <div className={styles.modalBackdrop} onClick={() => setShowQr(false)}>
          <div ref={qrModalRef} tabIndex={-1} className={styles.qrModal} role="dialog" aria-modal="true" aria-label="Kartu QR check-in" onClick={(e) => e.stopPropagation()}>
            <div className={styles.qrCard} ref={qrCardRef}>
              <p className={styles.eyebrow}>Check-in Tamu</p>
              <p className={styles.closingNames}>{bride.shortName} &amp; {groom.shortName}</p>
              <p className={styles.muted}>{data.event.displayDate} · {data.event.locationName}</p>
              <div className={styles.qrCode}>
                <QRCodeSVG value={token} size={180} />
              </div>
              <p className={styles.guestName}>{guestName}</p>
            </div>
            <button type="button" className={styles.primaryBtn} onClick={downloadQrCard} disabled={exporting}>
              {exporting ? "Menyiapkan…" : "Unduh Kartu QR"}
            </button>
            <button type="button" className={styles.textLink} onClick={() => setShowQr(false)}>
              Tutup
            </button>
          </div>
        </div>
      )}

      {lightbox && (
        <div ref={lightboxRef} tabIndex={-1} className={styles.modalBackdrop} onClick={() => setLightbox("")} role="dialog" aria-modal="true" aria-label="Foto galeri">
          <div className={styles.lightboxImg}>
            <Image src={lightbox} alt="Foto galeri diperbesar" fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "contain" }} />
          </div>
          <button type="button" className={styles.lightboxClose} aria-label="Tutup foto">×</button>
        </div>
      )}

      {toast && (
        <div
          className={`${styles.toast} ${styles[`toast-${toast.type}`]}`}
          data-nimantra-toast
          role={toast.type === "success" ? "status" : "alert"}
          aria-live={toast.type === "success" ? "polite" : "assertive"}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
