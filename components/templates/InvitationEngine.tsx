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
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from "react";
import LazyQrCode from "@/components/LazyQrCode";
import {
  fetchGuestWishes,
  submitGuestRsvp,
  submitGuestWish,
} from "@/lib/guest-client";
import { buildMiniCalendar, googleCalendarUrl, parseWeddingDate, withInvitationDefaults } from "@/lib/event-date";
import BrandLogo from "@/components/BrandLogo";
import CoupleLogo from "@/components/CoupleLogo";
import type { InvitationData, InvitationPayment, TemplateProps } from "@/lib/invitation-data";
import {
  UNIFORM_SECTION_TITLES,
  getTemplateMeta,
  type TemplateOpening,
  type TemplateSectionTitles,
} from "@/lib/templates";
import { resolveInvitationCopy } from "@/lib/religious-presets";
import styles from "./pilots.module.css";
import { SageStage } from "./SageScene";
import { TamanKacaStage } from "./TamanKacaScene";
import { EditorialStage } from "./EditorialScene";
import { SakinahStage } from "./SakinahScene";
import { SoganStage } from "./SoganScene";
import { SoganBody } from "./SoganBody";
import { PrianganStage } from "./PrianganScene";
import { UlosStage } from "./UlosScene";
import { PucukStage } from "./PucukScene";
import { MihrabStage } from "./MihrabScene";
import { HongStage } from "./HongScene";
import { SuratStage } from "./SuratScene";
import { KapelStage } from "./KapelScene";
import { AnginStage } from "./AnginScene";
import { AnginBody } from "./AnginBody";
import { EditorialBody } from "./EditorialBody";
import { PrianganBody } from "./PrianganBody";
import { KambojaBody } from "./KambojaBody";
import { PucukBody } from "./PucukBody";
import { SongketBody } from "./SongketBody";
import { SakinahBody } from "./SakinahBody";
import { HongBody } from "./HongBody";
import { UlosBody } from "./UlosBody";
import { TerakotaBody } from "./TerakotaBody";
import { TamanKacaBody } from "./TamanKacaBody";
import { PastelBody } from "./PastelBody";
import { BeludruBody } from "./BeludruBody";
import { NoirBody } from "./NoirBody";
import { TamanSageBody } from "./TamanSageBody";
import { IlustrasiBody } from "./IlustrasiBody";
import { KapelBody } from "./KapelBody";
import { SuratBody } from "./SuratBody";
import { MihrabBody } from "./MihrabBody";
import { IlustrasiStage } from "./IlustrasiScene";
import { NoirStage } from "./NoirScene";
import { BeludruStage } from "./BeludruScene";
import { PastelStage } from "./PastelScene";
import { TerakotaStage } from "./TerakotaScene";
import { SongketStage } from "./SongketScene";
import { KambojaStage } from "./KambojaScene";
import { TaButterflyProto, TaCorner, TaDefs, TaFore, TaForeNear, TaGate, TaMedallion, TaMid, TaPanelRings, TaSky, TaVineDivider } from "./TamanScene";
import { useDialog } from "@/lib/use-dialog";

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
    coverEyebrow: "The Wedding Of",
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
    coverEyebrow: "The Wedding Of",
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
 * drawn for Ulemika — no sacred symbols, no copied artwork.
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
 * template. All artwork below is original SVG geometry drawn for Ulemika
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
  const center = initialsText ? (<><text x="42" y="50" textAnchor="middle" className={styles.iconicText}>{initialsText?.[0]}</text><text x="58" y="64" textAnchor="middle" className={styles.iconicText}>{initialsText?.[1]}</text></>) : null;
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
            <><text x="42" y="48" textAnchor="middle" className={`${styles.iconicText} ${styles.iconicTextLight}`}>{initialsText?.[0]}</text><text x="58" y="62" textAnchor="middle" className={`${styles.iconicText} ${styles.iconicTextLight}`}>{initialsText?.[1]}</text></>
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
            <><text x="42" y="52" textAnchor="middle" className={`${styles.iconicText} ${styles.iconicTextLight}`}>{initialsText?.[0]}</text><text x="58" y="66" textAnchor="middle" className={`${styles.iconicText} ${styles.iconicTextLight}`}>{initialsText?.[1]}</text></>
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

interface TaStageProps {
  phase: TaPhase;
  opening?: TemplateOpening;
  eyebrow: string;
  brideName: string;
  groomName: string;
  monogram: string;
  logo?: string;
  logoMode?: import("@/lib/monogram").LogoMode;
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
  /* Partikel prototipe: 12 kelopak jatuh berputar + 10 serbuk emas. */
  const petals = [
    { x: 14, s: 4.6, d: 1.65, dur: 3.0 }, { x: 30, s: 3.8, d: 1.95, dur: 3.2 },
    { x: 46, s: 5.2, d: 1.5, dur: 3.3 }, { x: 60, s: 4.0, d: 2.15, dur: 3.0 },
    { x: 74, s: 4.8, d: 1.75, dur: 3.15 }, { x: 86, s: 3.6, d: 2.3, dur: 2.9 },
    { x: 22, s: 3.4, d: 2.55, dur: 2.8 }, { x: 54, s: 3.6, d: 2.65, dur: 2.75 },
    { x: 68, s: 4.2, d: 2.85, dur: 2.6 }, { x: 38, s: 3.2, d: 3.0, dur: 2.5 },
    { x: 92, s: 3.8, d: 2.05, dur: 3.05 }, { x: 8, s: 4.0, d: 2.4, dur: 2.85 },
  ];
  const dust = [
    { x: 18, y: 82, s: 2.0, d: 1.5 }, { x: 32, y: 90, s: 1.4, d: 1.7 },
    { x: 46, y: 84, s: 1.8, d: 1.58 }, { x: 58, y: 92, s: 1.3, d: 1.85 },
    { x: 70, y: 82, s: 2.2, d: 1.62 }, { x: 84, y: 88, s: 1.5, d: 1.78 },
    { x: 26, y: 68, s: 1.2, d: 2.05 }, { x: 76, y: 66, s: 1.2, d: 2.15 },
    { x: 50, y: 96, s: 1.7, d: 1.68 }, { x: 40, y: 74, s: 1.1, d: 2.3 },
  ];
  const petalColors = sage
    ? ["#e8c8c4", "#f0d9c8", "#f4ead2", "#d9a7a0"]
    : ["#e8b4b8", "#f0c9cd", "#f3e3c2", "#dfa0a8"];

  return (
    <section
      className={`${styles.taStage} ${sage ? styles.taSage : ""} ${phase === "playing" ? styles.taPlaying : ""} ${phase === "settled" ? styles.taSettled : styles.taCoverPhase}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onPointerDown={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
      <TaDefs uid={uid} />

      <div className={styles.taWorld} aria-hidden="true">
        {/* BACKGROUND — pucat berkabut, parallax paling lambat */}
        <div className={`${styles.taLayer} ${styles.taSky}`}>
          <span className={styles.taSun} />
          <span className={styles.taSunCore} />
          <TaSky uid={uid} sage={sage} />
        </div>
        <div className={`${styles.taLayer} ${styles.taFog}`}><i /><i /><i /></div>
        {/* MIDGROUND — fokus tajam: gazebo/bangku, jalan batu, petak bunga */}
        <div className={`${styles.taLayer} ${styles.taMid}`}>
          <TaMid uid={uid} sage={sage} />
        </div>
        <div className={`${styles.taLayer} ${styles.taMidHaze}`}><i /><i /></div>
        <div className={`${styles.taLayer} ${styles.taDim}`} />
        <div className={`${styles.taLayer} ${styles.taRays}`}>
          <div className={styles.taRaysInner}><i /><i /><i /><i /><i /></div>
        </div>
        {/* THRESHOLD — pintu membuka penuh dulu, kamera masuk di tengah */}
        <div className={`${styles.taLayer} ${styles.taGate}`}>
          <TaGate uid={uid} sage={sage} />
        </div>
        <div className={`${styles.taLayer} ${styles.taBloom}`}><i /><i className={styles.taBloomCore} /></div>
      </div>

      <div className={styles.taParticles} aria-hidden="true">
        {petals.map((p, i) => (
          <span
            key={`p${i}`}
            className={styles.taPetal}
            style={{ left: `${p.x}%`, width: `${p.s}cqw`, animationDelay: `${p.d}s`, animationDuration: `${p.dur}s` }}
          >
            <svg viewBox="-16 -34 32 38"><use href={`#${uid}-petalP`} color={petalColors[i % petalColors.length]} /></svg>
          </span>
        ))}
        {dust.map((d, i) => (
          <span
            key={`d${i}`}
            className={styles.taDust}
            style={{ left: `${d.x}%`, top: `${d.y}%`, width: `${d.s}cqw`, height: `${d.s}cqw`, animationDelay: `${d.d}s` }}
          />
        ))}
        {sage ? petals.slice(0, 6).map((p, i) => (
          <span
            key={`l${i}`}
            className={styles.taLeafFall}
            style={{ left: `${p.x}%`, animationDelay: `${2.5 + i * 0.5}s`, animationDuration: `${5 + (i % 3)}s` }}
          />
        )) : null}
      </div>
      {!sage ? <TaButterflyProto uid={uid} far /> : null}
      <span className={styles.taBflyShadow} aria-hidden="true" />

      {/* HERO PANEL — oval lebar berukir prototipe, kinetic type */}
      <div className={styles.taPanel} aria-hidden={phase === "cover"}>
        <div className={styles.taPanelShadow} aria-hidden="true" />
        <div className={`${styles.taPanelFace} ${sage ? styles.taLeafPanelFace : ""}`}><span className={styles.taGoldSheen} aria-hidden="true" /></div>
        <TaPanelRings uid={uid} sage={sage} />
        <div className={styles.taPanelContent}>
          <div className={styles.taMono} aria-hidden="true">
            <TaMedallion uid={uid} />
            <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme={sage ? "taman-sage" : "taman-kaca"} height="11cqw" />
          </div>
          <p className={styles.taSave}><span>Save The Date</span></p>
          <div className={styles.taOrn} aria-hidden="true">
            <span className={styles.taOrnLine} />
            <svg className={styles.taOrnVine} viewBox="-8 -52 120 62"><use href={`#${uid}-vineScroll`} color="#b98a3e" /></svg>
            <span className={styles.taOrnDia} />
            <svg className={`${styles.taOrnVine} ${styles.taOrnVineR}`} viewBox="-8 -52 120 62"><use href={`#${uid}-vineScroll`} color="#b98a3e" /></svg>
            <span className={`${styles.taOrnLine} ${styles.taOrnLineR}`} />
          </div>
          <h2
            ref={props.headingRef}
            tabIndex={-1}
            className={styles.taHeroNames}
            aria-label={`${props.brideName} dan ${props.groomName}`}
          >
            <TaKineticName name={props.brideName} delay={sage ? 4540 : 4340} />
            <span className={styles.taAmp} aria-hidden="true">&amp;</span>
            <TaKineticName name={props.groomName} delay={sage ? 4860 : 4660} />
          </h2>
          <div className={styles.taDateRow}>
            <span className={styles.taDateLine} aria-hidden="true" />
            <p className={styles.taDate}><span>{props.day} · {props.displayDate}</span></p>
            <span className={`${styles.taDateLine} ${styles.taDateLineR}`} aria-hidden="true" />
          </div>
          {props.city ? <p className={styles.taPlace}><span>{props.city}</span></p> : null}
        </div>
      </div>

      {/* FOREGROUND bingkai dalam taman + terdekat blur yang keluar dulu */}
      <div className={`${styles.taLayer} ${styles.taFore}`} aria-hidden="true">
        <TaFore uid={uid} sage={sage} />
      </div>
      <div className={`${styles.taLayer} ${styles.taForeNear}`} aria-hidden="true">
        <TaForeNear uid={uid} />
      </div>
      <div className={styles.taVignette} aria-hidden="true" />
      {!sage ? <TaButterflyProto uid={uid} /> : null}

      {/* COVER POSTER — terkunci sampai Buka Undangan */}
      <div className={styles.taCover} inert={phase !== "cover"} aria-hidden={phase !== "cover"}>
        <span className={styles.taCoverGlow} aria-hidden="true" />
        <div className={styles.taCoverSeal} aria-hidden="true">
          <TaMedallion uid={uid} />
          <CoupleLogo logo={props.logo} mode={props.logoMode} groomName={props.groomName} brideName={props.brideName} theme={sage ? "taman-sage" : "taman-kaca"} height="11cqw" />
        </div>
        <p className={styles.taCoverEyebrow}>{props.eyebrow}</p>
        <h1 className={styles.taCoverNames}>
          {props.brideName} <span className={styles.taCoverAmp}>&amp;</span> {props.groomName}
        </h1>
        <TaVineDivider uid={uid} className={styles.taCoverDivider} />
        <p className={styles.taCoverDate}>{props.displayDate}</p>
        <div className={styles.taGuestCard}>
          <TaCorner uid={uid} className={`${styles.taGuestCorner} ${styles.taGuestTl}`} />
          <TaCorner uid={uid} className={`${styles.taGuestCorner} ${styles.taGuestTr}`} />
          <TaCorner uid={uid} className={`${styles.taGuestCorner} ${styles.taGuestBl}`} />
          <TaCorner uid={uid} className={`${styles.taGuestCorner} ${styles.taGuestBr}`} />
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
 * template's iconic object. Grid, marked day, weekday, and caption all
 * derive from the Tanggal Acara chosen in the admin form
 * (data.event.date) via buildMiniCalendar — the same helper SoganBody
 * and AnginBody use — never from the free-text event.day/displayDate,
 * so the calendar can never disagree with the form. A missing or
 * non-existent date hides the section entirely. No dress code: there
 * is no dress-code field in the admin form, so templates do not show one.
 */
function MiniCalendarSection({
  variant,
  data,
  titles,
}: {
  variant: EngineVariant;
  data: InvitationData;
  titles: [string, string];
}) {
  const calendar = buildMiniCalendar(data.event.date);
  if (!calendar) return null;

  return (
    <section className={styles.section}>
      <SectionDivider variant={variant} />
      <p className={styles.eyebrow}>{titles[0]}</p>
      <h2 className={styles.sectionTitle}>{titles[1]}</h2>
      <div
        className={styles.calendarCard}
        data-reveal
        role="img"
        aria-label={`Kalender ${calendar.monthName} ${calendar.year}, hari acara tanggal ${calendar.day}`}
      >
        <p className={styles.calendarMonth}>
          {calendar.monthName} <span>{calendar.year}</span>
        </p>
        <div className={styles.calendarGrid} aria-hidden="true">
          {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
            <span key={d} className={styles.calendarHead}>{d}</span>
          ))}
          {calendar.cells.map((day, i) =>
            day === null ? (
              <span key={`blank-${i}`} />
            ) : (
              <span key={day} className={`${styles.calendarDay} ${day === calendar.day ? styles.calendarDayMark : ""}`}>
                {day}
                {day === calendar.day && <IconicObject variant={variant} size="sm" />}
              </span>
            )
          )}
        </div>
        <p className={styles.muted}>
          {calendar.weekdayName} · {calendar.displayDate}
        </p>
      </div>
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
  return `${first(groom)}${first(bride)}`;
}

function useCountdown(data: InvitationData, enabled = true) {
  const target = useMemo(
    () => parseWeddingDate(data.event.date, data.event.akad.time),
    [data.event.date, data.event.akad.time]
  );
  const [parts, setParts] = useState({ days: "00", hours: "00", mins: "00", secs: "00" });
  useEffect(() => {
    if (!enabled) return;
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
  }, [target, enabled]);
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
  coverOnly = false,
}: TemplateProps & { variant: EngineVariant }) {
  const data = useMemo(() => withInvitationDefaults(rawData), [rawData]);
  const sakinah = variant === "monogram-sakinah";
  const noFacePhoto = sakinah || variant === "ilustrasi-berdua";
  const adat = isScene(variant) ? SCENE_THEMES[variant] : null;
  const wekitaStage = ({
    "sogan-keraton": SoganStage,
    "priangan-teduh": PrianganStage,
    "songket-minang": SongketStage,
    "kamboja-bali": KambojaStage,
    "ulos-danau": UlosStage,
    "pucuk-melayu": PucukStage,
    "mihrab-zamrud": MihrabStage,
    "hong-emas": HongStage,
    "surat-sepia": SuratStage,
    "kapel-putih": KapelStage,
    "angin-samudra": AnginStage,
    "ilustrasi-berdua": IlustrasiStage,
    "noir-sinematik": NoirStage,
    "beludru-burgundy": BeludruStage,
    "pastel-seoul": PastelStage,
    "terakota-rustic": TerakotaStage,
  } as Record<string, typeof SoganStage>)[variant];
  const visual = getTemplateMeta(variant)?.visual;
  const opening = visual?.opening;
  const ta = Boolean(opening);
  const titles: TemplateSectionTitles = visual?.sectionTitles ?? UNIFORM_SECTION_TITLES;
  const resolvedCopy = useMemo(
    () =>
      resolveInvitationCopy(
        data,
        adat ??
          (sakinah
            ? {
                coverEyebrow: "Walimatul 'Urs",
                eventTitles: ["Akad Nikah", "Walimah / Resepsi"],
                greeting: "Assalamu'alaikum Warahmatullahi Wabarakatuh",
              }
            : {
                coverEyebrow: "The Wedding Of",
                eventTitles: ["Akad Nikah", "Resepsi"],
              })
      ),
    [data, adat, sakinah]
  );
  const previewWishes = useMemo<Wish[]>(
    () => [
      { ...PREVIEW_WISHES[0], message: resolvedCopy.previewWish },
      PREVIEW_WISHES[1],
    ],
    [resolvedCopy.previewWish]
  );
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
    // Tempo versi baru pola Sogan: Sogan Keraton, Priangan Teduh,
    // Editorial Gading, Angin Samudra, Kamboja Bali, Pucuk Melayu,
    // Songket Minang, Monogram Sakinah, Hong Emas, Ulos Danau,
    // Mihrab Zamrud, Surat Sepia, Kapel Putih, Ilustrasi Berdua,
    // Taman Sage, Noir Sinematik, Beludru Burgundy, Pastel Seoul,
    // Taman Kaca & Terakota Rustic ±9,5 detik (unlock 8,9, panel
    // mendarat terakhir, lalu diam).
    const wekitaProto =
      variant === "sogan-keraton" || variant === "priangan-teduh" ||
      variant === "songket-minang" || variant === "kamboja-bali" ||
      variant === "pucuk-melayu" || variant === "monogram-sakinah" ||
      variant === "hong-emas" || variant === "ulos-danau" ||
      variant === "mihrab-zamrud" || variant === "surat-sepia" ||
      variant === "kapel-putih" || variant === "ilustrasi-berdua" ||
      variant === "taman-sage" || variant === "noir-sinematik" ||
      variant === "beludru-burgundy" || variant === "pastel-seoul" ||
      variant === "taman-kaca" || variant === "terakota-rustic" ||
      variant === "angin-samudra" || variant === "editorial-gading";
    taTimersRef.current = [
      window.setTimeout(() => setTaUnlocked(true), wekitaProto ? 8900 : 5100 / tempo),
      window.setTimeout(settleTa, wekitaProto ? 9500 : 6100 / tempo),
    ];
  }, [ta, preview, demo, opening?.tempo, variant, setOpened, settleTa, clearTaTimers]);
  useEffect(() => clearTaTimers, [clearTaTimers]);

  // Tidak ada tombol Lewati (keputusan user 2026-12-25): opening
  // dilewati by aksi user saja — scroll (wheel/sentuh geser) atau
  // ketuk/tekan (pointer di stage, atau tombol keyboard). Listener
  // window ini menampung scroll di luar stage (mis. di atas banner
  // demo) dan keyboard, karena scroll halaman terkunci selama
  // opening berjalan.
  useEffect(() => {
    if (!ta || (preview && !demo) || taPhase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (["Escape", "Enter", " ", "ArrowDown", "PageDown"].includes(e.key)) {
        e.preventDefault();
        settleTa();
      }
    };
    window.addEventListener("wheel", settleTa, { passive: true });
    window.addEventListener("touchmove", settleTa, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", settleTa);
      window.removeEventListener("touchmove", settleTa);
      window.removeEventListener("keydown", onKey);
    };
  }, [ta, preview, demo, taPhase, settleTa]);

  const [guestName, setGuestName] = useState("Tamu Undangan");
  const [token, setToken] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const qrModalRef = useRef<HTMLDivElement | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  useDialog(qrModalRef, showQr, () => setShowQr(false));
  const [toast, setToast] = useState<{ type: "success" | "error" | "warning"; message: string } | null>(null);
  const [lightbox, setLightbox] = useState("");
  useDialog(lightboxRef, Boolean(lightbox), () => setLightbox(""));
  const [wishes, setWishes] = useState<Wish[]>(preview ? PREVIEW_WISHES : []);
  const displayedWishes = preview ? previewWishes : wishes;
  const [stats, setStats] = useState(preview ? { hadir: 12, tidak: 3 } : { hadir: 0, tidak: 0 });
  // Data sekunder per section (Lighthouse Tahap 5): ucapan + hitungan
  // RSVP baru diambil saat section RSVP mendekati viewport, bukan
  // begitu cover dibuka. Placeholder yang tampil sebelumnya sama
  // persis (daftar kosong + angka 0), jadi tidak ada perubahan
  // tampilan; fetch dimulai 800px sebelum section terlihat.
  const rsvpSectionRef = useRef<HTMLElement | null>(null);
  const [wishesNear, setWishesNear] = useState(false);
  const [rsvpName, setRsvpName] = useState("");
  const [attendance, setAttendance] = useState("Hadir");
  const [wishName, setWishName] = useState("");
  const [wishMessage, setWishMessage] = useState("");
  const [submitting, setSubmitting] = useState<"rsvp" | "wish" | "">("");

  const { target, parts } = useCountdown(data, !coverOnly);
  const bride = data.couple.bride;
  const groom = data.couple.groom;
  const calendarUrl = googleCalendarUrl({
    title: `Pernikahan ${bride.shortName} & ${groom.shortName}`,
    start: target,
    location: [data.event.locationName, data.event.locationCity].filter(Boolean).join(", "),
    details: "Undangan pernikahan digital Ulemika",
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
    if (preview || coverOnly) return;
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
  }, [preview, coverOnly]);

  // Amati section RSVP: data ucapan sekunder menyusul saat tamu
  // mendekatinya (Tahap 5), bukan membebani pembukaan undangan.
  useEffect(() => {
    if (wishesNear || preview || coverOnly) return;
    const el = rsvpSectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setWishesNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setWishesNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "800px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [wishesNear, preview, coverOnly]);

  // Real wishes + RSVP counts, dibaca lewat route server per slug
  // (bukan query anon langsung yang filternya bisa dihilangkan).
  // Preview/catalog never fetch: dummy slug, dummy data above.
  useEffect(() => {
    // Ucapan baru diambil setelah cover dibuka DAN section RSVP
    // mendekati viewport: tamu yang tidak membuka atau tidak
    // menggulir sampai sana tidak membayar fetch + query database.
    if (preview || coverOnly || !opened || !wishesNear) return;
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
  }, [preview, coverOnly, slug, opened, wishesNear]);

  // Efek muncul pola V1/V4 (keputusan user 2026-12-25): tiap elemen
  // di dalam section muncul satu per satu saat masuk layar dengan
  // jeda berurutan 0,1 detik antar elemen di section yang sama,
  // bukan section utuh yang muncul serentak. Sama seperti V1/V4:
  // durasi 1 detik, varian up (naik 30px) / scale (0,97) / fade,
  // pemicu threshold 0.1 + rootMargin bawah -20% sehingga elemen
  // di tepi bawah layar ditahan sampai benar-benar masuk area
  // pandang, dan sekali muncul tetap muncul. Penandaan elemen
  // dilakukan sejak sampul masih terkunci (di balik cover) agar
  // tidak ada kedipan; pengamatan baru dimulai setelah undangan
  // terbuka dan opening selesai, seperti hero V1/V4. Preview
  // katalog/admin tidak ditandai: statis dan inert.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || (preview && !demo)) return;
    const main = root.querySelector("main");
    if (!main) return;

    const variantOf = (el: Element): string => {
      const preset = el.getAttribute("data-reveal");
      if (preset === "scale" || preset === "fade" || preset === "up") return preset;
      if (el.tagName === "IMG" || el.tagName === "BUTTON" || el.tagName === "SPAN") return "fade";
      if (el.tagName === "DIV" && el.querySelector(":scope > img")) return "scale";
      return "up";
    };
    const isDecorative = (el: Element) =>
      el.tagName !== "IMG" &&
      (el.getAttribute("aria-hidden") === "true" ||
        (!el.textContent?.trim() && !el.querySelector("img, button, a, input, textarea, svg")));
    const tag = (el: Element, step: number) => {
      if (el.getAttribute("data-visible") === "true") return;
      el.setAttribute("data-reveal", variantOf(el));
      (el as HTMLElement).style.setProperty(
        "--reveal-delay",
        `${Math.min(step, 6) / 10}s`
      );
    };
    // Satuan reveal adalah elemen bermakna di section: judul, teks,
    // card, form, tombol. Wadah grid/daftar diuraikan ke anaknya
    // agar isinya berurutan (card profil dan &, sel countdown, foto
    // galeri, bab kisah, ucapan), sedangkan isi card tetap satu
    // kesatuan seperti V1/V4.
    const collect = (parent: Element) => {
      let step = 0;
      for (const child of Array.from(parent.children)) {
        if (isDecorative(child)) continue;
        const isUnit =
          child.hasAttribute("data-reveal") ||
          ["H2", "H3", "P", "FORM", "ARTICLE", "BUTTON", "A", "IMG"].includes(child.tagName);
        if (isUnit) {
          tag(child, step);
          step += 1;
          continue;
        }
        const kids = Array.from(child.children).filter((kid) => !isDecorative(kid));
        if (kids.length === 0) {
          tag(child, step);
          step += 1;
          continue;
        }
        kids.forEach((kid, i) => {
          // Daftar panjang (galeri, kisah, ucapan) tidak menumpuk
          // jeda: foto galeri berurutan per baris, bab kisah dan
          // ucapan muncul mengikuti scroll-nya masing-masing.
          const stagger = kids.length <= 4 ? i : kid.tagName === "BUTTON" ? i % 3 : 0;
          tag(kid, step + stagger);
        });
        step += 1;
      }
    };
    for (const section of Array.from(
      main.querySelectorAll(":scope > header, :scope > section, :scope > footer")
    )) {
      // Section kutipan lama ditandai utuh; sekarang isinya yang
      // muncul satu per satu.
      section.removeAttribute("data-reveal");
      collect(section);
    }

    if (!opened || (ta && !taUnlocked)) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Angka tanggal besar di card acara menghitung naik 1 -> tanggal
    // selama 1,2 detik saat card-nya masuk layar, seperti V1/V4.
    const countUp = (card: Element) => {
      const el = card.querySelector<HTMLElement>("[data-countup]");
      if (!el || el.dataset.counted === "true") return;
      el.dataset.counted = "true";
      const target = Number.parseInt(el.textContent || "", 10);
      if (reduced || !Number.isFinite(target) || target <= 1) return;
      const width = (el.textContent || "").trim().length;
      const delayMs =
        Number.parseFloat(
          (card as HTMLElement).style.getPropertyValue("--reveal-delay") || "0"
        ) * 1000;
      const start = performance.now() + delayMs;
      const tick = (now: number) => {
        if (!el.isConnected) return;
        const progress = Math.min(Math.max((now - start) / 1200, 0), 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = String(Math.round(1 + (target - 1) * eased)).padStart(width, "0");
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const reveal = (el: HTMLElement) => {
      if (el.getAttribute("data-visible") === "true") return;
      el.setAttribute("data-visible", "true");
      io.unobserve(el);
      countUp(el);
      // Jeda hanya untuk kemunculan; sesudahnya dibersihkan agar
      // hover/fokus elemen tidak ikut tertunda.
      const delayMs =
        Number.parseFloat(el.style.getPropertyValue("--reveal-delay") || "0") * 1000;
      window.setTimeout(() => el.style.removeProperty("--reveal-delay"), delayMs + 1100);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          reveal(entry.target as HTMLElement);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -20% 0px" }
    );
    main.querySelectorAll("[data-reveal]").forEach((el) => {
      if (el.getAttribute("data-visible") !== "true") io.observe(el);
    });
    // Pengaman ujung halaman (audit footer 2026-12-25): elemen di
    // 20% terbawah layar tidak pernah masuk zona pemicu rootMargin
    // -20% saat scroll sudah mentok — kredit footer "Undangan
    // digital oleh" + logo Ulemika persis di zona itu (terukur
    // 10px di bawah batas zona di layar 390x844), jadi kalau tamu
    // swipe cepat langsung ke bawah, kredit itu terkunci opacity 0
    // selamanya. Begitu scroll mentok di ujung dokumen, semua
    // elemen yang belum muncul dimunculkan.
    const revealAtBottom = () => {
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY < doc.scrollHeight - 2) return;
      main
        .querySelectorAll<HTMLElement>("[data-reveal]:not([data-visible='true'])")
        .forEach(reveal);
    };
    revealAtBottom();
    window.addEventListener("scroll", revealAtBottom, { passive: true });
    window.addEventListener("resize", revealAtBottom);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", revealAtBottom);
      window.removeEventListener("resize", revealAtBottom);
    };
  }, [preview, demo, opened, ta, taUnlocked, wishes.length]);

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

  // Music starts only after the cover opens. Preview katalog/admin
  // tidak pernah membunyikan musik, tetapi demo publik berperilaku
  // seperti tamu: musik jalan setelah Buka Undangan. Video di
  // section hitung mundur di-take out dari semua template versi
  // baru (keputusan user 2026-12-25); V1/V4 tidak berubah.
  useEffect(() => {
    if ((preview && !demo) || !opened) return;
    if (data.media.music && audioRef.current) {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }, [preview, demo, opened, data.media.music]);

  useEffect(() => {
    if (preview && !demo) return;
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio || !data.media.music) return;
      if (document.hidden && !audio.paused) audio.pause();
      else if (!document.hidden && opened && playing) audio.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [preview, demo, opened, playing, data.media.music]);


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
      a.download = "qris-ulemika.png";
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
      const url = await (await import("html-to-image")).toJpeg(qrCardRef.current, { quality: 0.92, pixelRatio: 2 });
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

  const submitRsvpAndWish = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) return showToast("warning", "Mode pratinjau — kiriman tidak disimpan.");
    const name = rsvpName.trim();
    const message = wishMessage.trim();
    if (!name) return showToast("warning", "Isi nama terlebih dahulu.");

    setSubmitting("rsvp");
    if (message) {
      const [rsvpRes, wishRes] = await Promise.all([
        submitGuestRsvp({ name, attendance, slug }, e),
        submitGuestWish({ name, message, slug }, e),
      ]);
      setSubmitting("");
      if (!rsvpRes.error) {
        setStats((s) =>
          attendance === "Hadir" ? { ...s, hadir: s.hadir + 1 } : { ...s, tidak: s.tidak + 1 }
        );
      }
      if (!wishRes.error) {
        setWishes((w) => [
          { id: `local-${Date.now()}`, name, message, created_at: new Date().toISOString() },
          ...w,
        ]);
        setWishMessage("");
      }
      if (rsvpRes.error && wishRes.error) {
        return showToast("error", "Kiriman belum terkirim. Coba lagi sebentar lagi.");
      }
      if (rsvpRes.error) {
        return showToast("warning", "Ucapan tersimpan, tetapi RSVP belum terkirim. Coba kirim ulang.");
      }
      if (wishRes.error) {
        return showToast("warning", "RSVP tersimpan, tetapi ucapan belum terkirim. Coba kirim ulang.");
      }
      return showToast("success", "Terima kasih, konfirmasi kehadiran dan ucapanmu tersimpan.");
    }

    const { error } = await submitGuestRsvp({ name, attendance, slug }, e);
    setSubmitting("");
    if (error) return showToast("error", "RSVP belum terkirim. Coba lagi sebentar lagi.");
    setStats((s) =>
      attendance === "Hadir" ? { ...s, hadir: s.hadir + 1 } : { ...s, tidak: s.tidak + 1 }
    );
    showToast("success", "Terima kasih, konfirmasi kehadiranmu tersimpan.");
  };

  const { quoteText, quoteRef, greeting, intro } = resolvedCopy;
  const openingPhoto = noFacePhoto ? "" : data.media.openingPhoto || bride.photo || groom.photo;

  const personCard = (person: typeof bride, role: string) => (
    <article className={styles.personCard} data-reveal="scale">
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
            <p className={styles.giftAddress}>{pay.address}</p>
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
      {(!preview || demo) && (
        <div
          className={styles.desktopBackdrop}
          aria-hidden="true"
          style={
            {
              "--desktop-backdrop": `url("/templates/${variant}/scroll-backdrop.webp")`,
            } as CSSProperties
          }
        />
      )}
      {data.media.music && (!preview || demo) && (
        <audio ref={audioRef} src={data.media.music} preload="none" loop />
      )}

      {ta && (variant === "editorial-gading" || variant === "monogram-sakinah") ? (
        variant === "editorial-gading" ? (
          <EditorialStage
            phase={taStagePhase}
            eyebrow="The Wedding Of"
            coverEyebrow={data.event.coverEyebrow || undefined}
            panelKind={resolvedCopy.panelKind}
            brideName={bride.shortName}
            groomName={groom.shortName}
            monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
            day={data.event.day}
            displayDate={data.event.displayDate}
            city={data.event.locationCity}
            guestName={guestName}
            showQrButton={Boolean(token) && !preview}
            onOpen={handleOpen}
            onSkip={settleTa}
            onShowQr={() => setShowQr(true)}
            headingRef={taHeadingRef}
          />
        ) : (
          <SakinahStage
            phase={taStagePhase}
            eyebrow="The Wedding Of"
            coverEyebrow={data.event.coverEyebrow || undefined}
            panelKind={resolvedCopy.panelKind}
            brideName={bride.shortName}
            groomName={groom.shortName}
            monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
            day={data.event.day}
            displayDate={data.event.displayDate}
            city={data.event.locationCity}
            guestName={guestName}
            showQrButton={Boolean(token) && !preview}
            onOpen={handleOpen}
            onSkip={settleTa}
            onShowQr={() => setShowQr(true)}
            headingRef={taHeadingRef}
          />
        )
      ) : ta && (variant === "songket-minang" || variant === "kamboja-bali") ? (
        variant === "songket-minang" ? (
          <SongketStage
            phase={taStagePhase}
            eyebrow="The Wedding Of"
            coverEyebrow={data.event.coverEyebrow || undefined}
            panelKind={resolvedCopy.panelKind}
            brideName={bride.shortName}
            groomName={groom.shortName}
            monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
            day={data.event.day}
            displayDate={data.event.displayDate}
            city={data.event.locationCity}
            guestName={guestName}
            showQrButton={Boolean(token) && !preview}
            onOpen={handleOpen}
            onSkip={settleTa}
            onShowQr={() => setShowQr(true)}
            headingRef={taHeadingRef}
          />
        ) : (
          <KambojaStage
            phase={taStagePhase}
            eyebrow="The Wedding Of"
            coverEyebrow={data.event.coverEyebrow || undefined}
            panelKind={resolvedCopy.panelKind}
            brideName={bride.shortName}
            groomName={groom.shortName}
            monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
            day={data.event.day}
            displayDate={data.event.displayDate}
            city={data.event.locationCity}
            guestName={guestName}
            showQrButton={Boolean(token) && !preview}
            onOpen={handleOpen}
            onSkip={settleTa}
            onShowQr={() => setShowQr(true)}
            headingRef={taHeadingRef}
          />
        )
       ) : ta && wekitaStage ? (
        (() => {
          const ProtoStage = wekitaStage;
          return (
            <ProtoStage
              phase={taStagePhase}
              eyebrow="The Wedding Of"
              coverEyebrow={data.event.coverEyebrow || undefined}
              panelKind={resolvedCopy.panelKind}
              brideName={bride.shortName}
              groomName={groom.shortName}
              monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
              day={data.event.day}
              displayDate={data.event.displayDate}
              city={data.event.locationCity}
              guestName={guestName}
              showQrButton={Boolean(token) && !preview}
              onOpen={handleOpen}
              onSkip={settleTa}
              onShowQr={() => setShowQr(true)}
              headingRef={taHeadingRef}
            />
          );
        })()
      ) : ta && variant === "taman-kaca" ? (
        <TamanKacaStage
          phase={taStagePhase}
          eyebrow={adat ? adat.coverEyebrow : "The Wedding Of"}
          coverEyebrow={data.event.coverEyebrow || undefined}
          panelKind={resolvedCopy.panelKind}
          brideName={bride.shortName}
          groomName={groom.shortName}
          monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
          day={data.event.day}
          displayDate={data.event.displayDate}
          city={data.event.locationCity}
          guestName={guestName}
          showQrButton={Boolean(token) && !preview}
          onOpen={handleOpen}
          onSkip={settleTa}
          onShowQr={() => setShowQr(true)}
          headingRef={taHeadingRef}
        />
      ) : ta && variant === "taman-sage" ? (
        <SageStage
          phase={taStagePhase}
          eyebrow={adat ? adat.coverEyebrow : "The Wedding Of"}
          coverEyebrow={data.event.coverEyebrow || undefined}
          panelKind={resolvedCopy.panelKind}
          brideName={bride.shortName}
          groomName={groom.shortName}
          monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
          day={data.event.day}
          displayDate={data.event.displayDate}
          city={data.event.locationCity}
          guestName={guestName}
          showQrButton={Boolean(token) && !preview}
          onOpen={handleOpen}
          onSkip={settleTa}
          onShowQr={() => setShowQr(true)}
          headingRef={taHeadingRef}
        />
      ) : ta ? (
        <TembusAmbangStage
          phase={taStagePhase}
          opening={opening}
          eyebrow={resolvedCopy.panelKind || (adat ? adat.coverEyebrow : "The Wedding Of")}
          brideName={bride.shortName}
          groomName={groom.shortName}
          monogram={monogramText}
            logo={data.media.logo}
            logoMode={data.media.logoMode}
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
            <p className={styles.eyebrow}>{resolvedCopy.panelKind || "Walimatul 'Urs"}</p>
            <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={88} />
            <h1 className={styles.coverNames}>{bride.shortName} &amp; {groom.shortName}</h1>
            <p className={styles.muted}>{data.event.day} · {data.event.displayDate}</p>
          </div>
        ) : adat ? (
          <div className={styles.coverInner}>
            <p className={styles.eyebrow}>{resolvedCopy.panelKind || adat.coverEyebrow}</p>
            <div className={styles.sceneWrap}>
              <TemplateScene variant={variant as SceneVariant} />
              {openingPhoto ? (
                <div className={`${styles.coverPhoto} ${styles.coverPhotoArch} ${styles.scenePhoto}`}>
                  <Image src={openingPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} priority />
                </div>
              ) : (
                <div className={styles.sceneSeal}>
                  <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={88} />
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
                  <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={88} />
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
      {!coverOnly && (variant === "editorial-gading" ? (
        <EditorialBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "kamboja-bali" ? (
        <KambojaBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "mihrab-zamrud" ? (
        <MihrabBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "surat-sepia" ? (
        <SuratBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "kapel-putih" ? (
        <KapelBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "ilustrasi-berdua" ? (
        <IlustrasiBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "taman-sage" ? (
        <TamanSageBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "noir-sinematik" ? (
        <NoirBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "beludru-burgundy" ? (
        <BeludruBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "pastel-seoul" ? (
        <PastelBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "taman-kaca" ? (
        <TamanKacaBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "terakota-rustic" ? (
        <TerakotaBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "pucuk-melayu" ? (
        <PucukBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "songket-minang" ? (
        <SongketBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "monogram-sakinah" ? (
        <SakinahBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "hong-emas" ? (
        <HongBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "ulos-danau" ? (
        <UlosBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "priangan-teduh" ? (
        <PrianganBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "angin-samudra" ? (
        <AnginBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : variant === "sogan-keraton" ? (
        <SoganBody
          data={data}
          titles={titles}
          opened={opened}
          inert={!opened || (ta && !preview && !taUnlocked)}
          parts={parts}
          calendarUrl={calendarUrl}
          quoteText={quoteText}
          quoteRef={quoteRef}
          greeting={greeting}
          intro={intro}
          eventTitles={resolvedCopy.eventTitles}
          monogramText={monogramText}
          copyText={copyText}
          downloadQris={downloadQris}
          setLightbox={setLightbox}
          stats={stats}
          rsvpName={rsvpName}
          setRsvpName={(v) => {
            setRsvpName(v);
            setWishName(v);
          }}
          attendance={attendance}
          setAttendance={setAttendance}
          wishMessage={wishMessage}
          setWishMessage={setWishMessage}
          submitRsvpAndWish={submitRsvpAndWish}
          wishes={displayedWishes}
          submitting={submitting}
        />
      ) : (
      <main className={styles.main} inert={!opened || (ta && !preview && !taUnlocked)}>
        <header className={styles.hero}>
          {ta ? (
            <>
              {adat && <TemplateOrnament variant={variant as SceneVariant} />}
              <p className={styles.eyebrow}>Hitung Mundur</p>
            </>
          ) : sakinah ? (
            <>
              <p className={styles.eyebrow}>{resolvedCopy.greeting}</p>
              <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={88} />
              <h2 className={styles.heroNames}>{bride.shortName} &amp; {groom.shortName}</h2>
              <p className={styles.muted}>{data.event.day} · {data.event.displayDate} · {data.event.locationCity}</p>
            </>
          ) : (
            <>
              {adat && <TemplateOrnament variant={variant as SceneVariant} />}
              <p className={styles.eyebrow}>{resolvedCopy.panelKind || (adat ? adat.coverEyebrow : "The Wedding Of")}</p>
              <h2 className={styles.heroNames}>{bride.shortName} <span className={styles.amp}>&amp;</span> {groom.shortName}</h2>
              {openingPhoto && (
                <div className={styles.heroPhoto}>
                  <Image src={openingPhoto} alt={`Foto ${bride.shortName} dan ${groom.shortName}`} fill sizes="(max-width: 430px) 100vw, 430px" style={{ objectFit: "cover" }} />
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
          {quoteRef && <p className={styles.eyebrow}>{quoteRef}</p>}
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
            {eventCard(resolvedCopy.eventTitles[0], data.event.akad.time)}
            {eventCard(resolvedCopy.eventTitles[1], data.event.resepsi.time)}
          </div>
          {data.event.livestream.url && (
            <div className={styles.liveCard} data-reveal>
              <p className={styles.eyebrow}>{titles.livestream[1]}</p>
              {(data.event.day || data.event.displayDate) && (
                <p className={styles.eventDate}>
                  {[data.event.day, data.event.displayDate].filter(Boolean).join(", ")}
                </p>
              )}
              {data.event.livestream.time && <p className={styles.muted}>{data.event.livestream.time}</p>}
              <a className={styles.primaryBtn} href={data.event.livestream.url} target="_blank" rel="noreferrer">
                Tonton di Sini
              </a>
            </div>
          )}
        </section>

        <MiniCalendarSection variant={variant} data={data} titles={titles.calendar} />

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

        {!sakinah && data.media.gallery.length > 0 && (
          <section className={styles.section}>
            <p className={styles.eyebrow}>{titles.gallery[0]}</p>
            <h2 className={styles.sectionTitle}>{titles.gallery[1]}</h2>
            <div className={styles.galleryGrid}>
              {data.media.gallery.map((item, i) => (
                <button
                  type="button"
                  key={`${item.src}-${i}`}
                  className={`${styles.galleryItem} ${item.isLandscape ? styles.galleryWide : ""}`}
                  onClick={() => setLightbox(item.src)}
                  aria-label={`Perbesar foto galeri ${i + 1}`}
                >
                  <Image src={item.src} alt="" fill sizes={item.isLandscape ? "(max-width: 430px) 66vw, 300px" : "(max-width: 430px) 33vw, 140px"} style={{ objectFit: "cover" }} />
                </button>
              ))}
            </div>
          </section>
        )}

        {data.payment.length > 0 && (
          <section className={styles.section}>
            <CoupleLogo logo={data.media.logo} mode={data.media.logoMode} groomName={groom.shortName} brideName={bride.shortName} theme={variant} height={88} />
            <p className={styles.eyebrow}>{titles.gift[0]}</p>
            <h2 className={styles.sectionTitle}>{titles.gift[1]}</h2>
            <p className={styles.muted}>
              Doa restu Anda adalah hadiah terindah. Bila berkenan memberi tanda kasih, tersedia
              pilihan berikut.
            </p>
            <div className={styles.giftGrid}>{data.payment.map(paymentCard)}</div>
          </section>
        )}

        <section className={styles.section} ref={rsvpSectionRef}>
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
            {displayedWishes.map((wish) => (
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
            {displayedWishes.length === 0 && <p className={styles.muted}>Belum ada ucapan. Jadilah yang pertama memberi doa.</p>}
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
          <div className={styles.finePrint} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <span>Undangan digital oleh</span>
          <span style={{ background: "rgba(255,255,255,0.85)", borderRadius: 16, padding: "8px 14px", display: "inline-flex" }}>
            <BrandLogo tone="berwarna" height={64} />
          </span>
        </div>
        </footer>
      </main>
      ))}

      {data.media.music && (!preview || demo) && opened && (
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

      {showQr && token && (
        <div className={styles.modalBackdrop} onClick={() => setShowQr(false)}>
          <div ref={qrModalRef} tabIndex={-1} className={styles.qrModal} role="dialog" aria-modal="true" aria-label="Kartu QR check-in" onClick={(e) => e.stopPropagation()}>
            <div className={styles.qrCard} ref={qrCardRef}>
              <p className={styles.eyebrow}>Check-in Tamu</p>
              <p className={styles.closingNames}>{bride.shortName} &amp; {groom.shortName}</p>
              <p className={styles.muted}>{data.event.displayDate} · {data.event.locationName}</p>
              <div className={styles.qrCode}>
                <LazyQrCode value={token} size={180} />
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
