"use client";

/**
 * Live-but-static catalog preview.
 *
 * Renders the real invitation template (registry: V1–V4 + pilots) in a phone frame on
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
import "@/lib/template-fonts";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { InvitationData, InvitationPayment } from "@/lib/invitation-data";
import styles from "./page.module.css";

const TemplateV1 = dynamic(() => import("@/components/TemplateV1"), { ssr: false });
const TemplateV4 = dynamic(() => import("@/components/TemplateV4"), { ssr: false });
const TemplateEditorialGading = dynamic(() => import("@/components/TemplateEditorialGading"), { ssr: false });
const TemplateMonogramSakinah = dynamic(() => import("@/components/TemplateMonogramSakinah"), { ssr: false });
const TemplateSoganKeraton = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateSoganKeraton), { ssr: false });
const TemplatePrianganTeduh = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplatePrianganTeduh), { ssr: false });
const TemplateSongketMinang = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateSongketMinang), { ssr: false });
const TemplateKambojaBali = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateKambojaBali), { ssr: false });
const TemplateUlosDanau = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplateUlosDanau), { ssr: false });
const TemplatePucukMelayu = dynamic(() => import("@/components/templates/AdatTemplates").then((m) => m.TemplatePucukMelayu), { ssr: false });
const TemplateMihrabZamrud = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateMihrabZamrud), { ssr: false });
const TemplateHongEmas = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateHongEmas), { ssr: false });
const TemplateSuratSepia = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateSuratSepia), { ssr: false });
const TemplateKapelPutih = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateKapelPutih), { ssr: false });
const TemplateAnginSamudra = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateAnginSamudra), { ssr: false });
const TemplateIlustrasiBerdua = dynamic(() => import("@/components/templates/BatchTemplates").then((m) => m.TemplateIlustrasiBerdua), { ssr: false });
const TemplateTamanSage = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTamanSage), { ssr: false });
const TemplateNoirSinematik = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateNoirSinematik), { ssr: false });
const TemplateBeludruBurgundy = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateBeludruBurgundy), { ssr: false });
const TemplatePastelSeoul = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplatePastelSeoul), { ssr: false });
const TemplateTamanKaca = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTamanKaca), { ssr: false });
const TemplateTerakotaRustic = dynamic(() => import("@/components/templates/FinalTemplates").then((m) => m.TemplateTerakotaRustic), { ssr: false });

const STAGE_W = 390;
const STAGE_H = 694;

type Palette = {
  sky: [string, string];
  sun: string;
  /** [soft, mid, deep] scene tones (kept name from the old hill dummy). */
  hills: [string, string, string];
  silhouette: string;
  accent: string;
};

/**
 * One original scene per new template (Tahap A): the catalog dummy is the
 * template's own world — split gate, gonjong roofs, woven
 * lake stripes, editorial grid — not one repeated hill silhouette
 * recoloured twelve times. Every scene is drawn here as layered SVG
 * shapes and shipped as a base64 data URI: base64 keeps the URI valid
 * in unquoted CSS url(), next/image and plain <img> alike, and the
 * preview still downloads zero Supabase Storage media.
 */
type SceneKind =
  | "editorial" | "medallion" | "joglo" | "terraces"
  | "gonjong" | "splitgate" | "lake" | "rebung"
  | "mihrab" | "hong" | "sepia" | "kapel" | "samudra" | "ilustrasi"
  | "sagegarden" | "noirfilm" | "velvetcurtain" | "seoulcafe" | "glasshouse" | "clayarch";

const flower = (x: number, y: number, r: number, petal: string, heart: string) => {
  let petals = "";
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    petals += `<circle cx="${(x + Math.cos(a) * r * 0.72).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.72).toFixed(1)}" r="${(r * 0.62).toFixed(1)}" fill="${petal}"/>`;
  }
  return petals + `<circle cx="${x}" cy="${y}" r="${(r * 0.42).toFixed(1)}" fill="${heart}"/>`;
};

const leafSprig = (x: number, y: number, len: number, flip: number, color: string) =>
  `<path d="M${x} ${y} C ${x + flip * len * 0.2} ${y - len * 0.45}, ${x + flip * len * 0.55} ${y - len * 0.8}, ${x + flip * len} ${y - len}" stroke="${color}" stroke-width="6" fill="none" stroke-linecap="round"/>` +
  [0.25, 0.5, 0.75].map((t) =>
    `<ellipse cx="${x + flip * len * t}" cy="${y - len * t}" rx="${len * 0.16}" ry="${len * 0.07}" fill="${color}" opacity="0.85" transform="rotate(${flip * -38} ${x + flip * len * t} ${y - len * t})"/>`
  ).join("");

/** Layered scene art for one template; `v` shifts framing per photo slot. */
const sceneArt = (kind: SceneKind, p: Palette, v: number): string => {
  const [soft, mid, deep] = p.hills;
  const ink = p.silhouette;
  const dx = (v % 3 - 1) * 34;
  const dy = (v % 2) * 26;
  switch (kind) {
    case "editorial": // Editorial Gading — magazine grid, giant ampersand
      return (
        `<rect x="70" y="80" width="660" height="840" fill="none" stroke="${deep}" stroke-width="4"/>` +
        `<line x1="70" y1="210" x2="730" y2="210" stroke="${deep}" stroke-width="4"/>` +
        [0, 1, 2].map((i) => `<rect x="${110 + i * 130}" y="128" width="${86 - i * 18}" height="16" fill="${i === 0 ? p.accent : mid}"/>`).join("") +
        `<text x="${400 + dx}" y="${640 + dy}" font-family="Georgia, serif" font-size="430" fill="${deep}" text-anchor="middle">&amp;</text>` +
        `<circle cx="${588 + dx}" cy="${330 + dy}" r="104" fill="${p.accent}" opacity="0.5"/>` +
        [0, 1, 2, 3].map((i) => `<rect x="110" y="${742 + i * 42}" width="${i % 2 ? 300 : 430}" height="13" fill="${mid}" opacity="${0.85 - i * 0.16}"/>`).join("") +
        `<rect x="560" y="742" width="130" height="130" fill="${soft}"/>` +
        flower(625, 807, 40, p.sky[0], p.accent)
      );
    case "medallion": // Monogram Sakinah — geometric medallion, no figures
      return (
        Array.from({ length: 6 }, (_, r) =>
          Array.from({ length: 5 }, (_, c) =>
            `<path d="M${c * 170 + (r % 2) * 85 - 40} ${r * 175 + 40} l42 42 l-42 42 l-42 -42 Z" fill="none" stroke="${soft}" stroke-width="4" opacity="0.75"/>`
          ).join("")
        ).join("") +
        `<path d="M190 1000 L190 430 A210 210 0 0 1 610 430 L610 1000 Z" fill="${p.sky[0]}" opacity="0.92"/>` +
        `<path d="M190 1000 L190 430 A210 210 0 0 1 610 430 L610 1000" fill="none" stroke="${p.accent}" stroke-width="8"/>` +
        `<g transform="translate(400 ${470 + dy})"><circle r="150" fill="${mid}"/><circle r="150" fill="none" stroke="${p.accent}" stroke-width="7"/>` +
        Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return `<circle cx="${(Math.cos(a) * 112).toFixed(1)}" cy="${(Math.sin(a) * 112).toFixed(1)}" r="17" fill="${p.sky[0]}" opacity="0.9"/>`;
        }).join("") +
        `<path d="M0 -78 L56 0 L0 78 L-56 0 Z" fill="${p.accent}"/><circle r="24" fill="${p.sky[0]}"/></g>` +
        `<line x1="290" y1="760" x2="510" y2="760" stroke="${p.accent}" stroke-width="5"/>` +
        `<line x1="330" y1="800" x2="470" y2="800" stroke="${mid}" stroke-width="5"/>`
      );
    case "joglo": // Sogan Keraton — tiered joglo roof, kawung ellipses
      return (
        `<circle cx="${150 + dx}" cy="${180 + dy}" r="72" fill="${p.sun}" opacity="0.9"/>` +
        `<path d="M400 210 L640 400 L160 400 Z" fill="${deep}"/>` +
        `<path d="M400 300 L700 500 L100 500 Z" fill="${mid}"/>` +
        `<rect x="386" y="168" width="28" height="52" fill="${p.accent}"/>` +
        [215, 330, 470, 585].map((x) => `<rect x="${x - 15}" y="500" width="30" height="330" fill="${deep}"/>`).join("") +
        `<rect x="150" y="830" width="500" height="34" fill="${p.accent}"/>` +
        `<rect x="0" y="864" width="800" height="136" fill="${ink}"/>` +
        [0, 1, 2, 3].map((i) =>
          `<g transform="translate(${130 + i * 180} 932)" fill="none" stroke="${p.accent}" stroke-width="6" opacity="0.9">` +
          `<ellipse rx="52" ry="26"/><ellipse rx="52" ry="26" transform="rotate(90)"/></g>`
        ).join("") +
        leafSprig(70, 860, 190, 1, mid) + leafSprig(730, 860, 190, -1, mid)
      );
    case "terraces": // Priangan Teduh — rice terraces and bamboo
      return (
        `<circle cx="${620 + dx}" cy="${175 + dy}" r="76" fill="${p.sun}"/>` +
        `<path d="M0 430 C200 350 420 400 800 320 L800 1000 L0 1000 Z" fill="${soft}"/>` +
        [0, 1, 2, 3, 4].map((i) => {
          const y = 500 + i * 105;
          return `<path d="M0 ${y} C220 ${y - 64} 520 ${y + 30} 800 ${y - 44} L800 ${y + 52} C520 ${y + 118} 220 ${y + 30} 0 ${y + 88} Z" fill="${i % 2 ? mid : deep}" opacity="${0.55 + i * 0.11}"/>` +
            `<path d="M0 ${y} C220 ${y - 64} 520 ${y + 30} 800 ${y - 44}" fill="none" stroke="${p.sky[0]}" stroke-width="6" opacity="0.75"/>`;
        }).join("") +
        [96, 140, 184].map((x, i) =>
          `<g stroke="${deep}" stroke-width="15"><line x1="${x}" y1="1000" x2="${x - 18 - i * 8}" y2="${300 + i * 70}"/></g>` +
          leafSprig(x - 14 - i * 8, 380 + i * 70, 130, 1, mid)
        ).join("") +
        `<path d="M560 250 q26 -20 52 0 q26 -20 52 0" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>`
      );
    case "gonjong": // Songket Minang — upswept gonjong roofs, songket band
      return (
        `<circle cx="${400 + dx}" cy="${205 + dy}" r="84" fill="${p.sun}"/>` +
        `<path d="M90 560 C190 470 250 330 262 190 C292 340 350 470 440 560 Z" fill="${deep}"/>` +
        `<path d="M360 560 C460 470 520 330 532 190 C562 340 620 470 710 560 Z" fill="${mid}"/>` +
        `<path d="M215 620 C320 520 385 360 400 200 C415 360 480 520 585 620 Z" fill="${ink}"/>` +
        `<rect x="180" y="620" width="440" height="240" fill="${p.sky[0]}"/>` +
        [255, 400, 545].map((x) => `<path d="M${x - 42} 860 L${x - 42} 730 A42 42 0 0 1 ${x + 42} 730 L${x + 42} 860 Z" fill="${mid}"/>`).join("") +
        `<rect x="0" y="860" width="800" height="140" fill="${deep}"/>` +
        Array.from({ length: 8 }, (_, i) =>
          `<path d="M${50 + i * 100} 895 l34 34 l-34 34 l-34 -34 Z" fill="none" stroke="${p.accent}" stroke-width="6"/>` +
          `<circle cx="${50 + i * 100}" cy="929" r="8" fill="${p.accent}"/>`
        ).join("")
      );
    case "splitgate": // Kamboja Bali — split gate, frangipani, palm shade
      return (
        `<circle cx="${400 + dx}" cy="${240 + dy}" r="96" fill="${p.sun}"/>` +
        `<path d="M330 1000 L372 560 L428 560 L470 1000 Z" fill="${soft}"/>` +
        [0, 1, 2, 3].map((i) => {
          const y = 300 + i * 150;
          const w = 128 + i * 34;
          return `<path d="M${372 - w} ${y + 150} L${372 - w + 26} ${y} L372 ${y + 66} L372 ${y + 150} Z" fill="${i % 2 ? mid : deep}"/>` +
            `<path d="M${428 + w} ${y + 150} L${428 + w - 26} ${y} L428 ${y + 66} L428 ${y + 150} Z" fill="${i % 2 ? deep : mid}"/>`;
        }).join("") +
        [70, 730].map((x) =>
          `<path d="M${x} 1000 C ${x + (x < 400 ? 26 : -26)} 760, ${x + (x < 400 ? 10 : -10)} 560, ${x} 400" stroke="${deep}" stroke-width="24" fill="none"/>` +
          [-52, -18, 18, 52].map((a) =>
            `<path d="M${x} 400 Q ${x + a * 3.4} ${300 - Math.abs(a)} ${x + a * 4.6} ${400 + Math.abs(a) * 1.5}" stroke="${mid}" stroke-width="13" fill="none" stroke-linecap="round"/>`
          ).join("")
        ).join("") +
        flower(150, 890, 46, p.sky[0], p.accent) + flower(650, 890, 46, p.sky[0], p.accent) +
        flower(240, 950, 32, p.accent, p.sun) + flower(560, 950, 32, p.accent, p.sun)
      );
    case "lake": // Ulos Danau — saddle-roof house over woven lake stripes
      return (
        `<circle cx="${165 + dx}" cy="${185 + dy}" r="74" fill="${p.sun}"/>` +
        `<path d="M150 520 C300 430 360 300 400 215 C440 300 500 430 650 520 C520 478 280 478 150 520 Z" fill="${ink}"/>` +
        `<path d="M215 545 C330 485 470 485 585 545 L560 600 L240 600 Z" fill="${mid}"/>` +
        [300, 400, 500].map((x) => `<rect x="${x - 14}" y="600" width="28" height="130" fill="${ink}"/>`).join("") +
        `<rect x="235" y="600" width="330" height="26" fill="${p.accent}"/>` +
        [0, 1, 2, 3].map((i) => {
          const y = 760 + i * 62;
          return `<path d="M0 ${y} C140 ${y - 34} 260 ${y + 26} 400 ${y} C540 ${y - 26} 660 ${y + 34} 800 ${y} L800 ${y + 62} L0 ${y + 62} Z" fill="${i % 2 ? deep : mid}" opacity="${0.72 + i * 0.09}"/>`;
        }).join("") +
        `<g transform="translate(${565 + dx} ${712 + dy})"><path d="M-95 26 L95 26 L58 62 L-58 62 Z" fill="${ink}"/><rect x="-5" y="-72" width="10" height="98" fill="${ink}"/><path d="M8 -70 L8 20 L78 20 Z" fill="${p.sky[0]}"/></g>` +
        Array.from({ length: 10 }, (_, i) =>
          `<rect x="${i * 84 + 8}" y="742" width="44" height="9" fill="${p.accent}" opacity="0.85"/>`
        ).join("")
      );
    case "rebung": // Pucuk Melayu — layered bamboo-shoot triangles by a river
      return (
        `<circle cx="${615 + dx}" cy="${185 + dy}" r="80" fill="${p.sun}"/>` +
        [0, 1, 2].map((row) =>
          Array.from({ length: 5 - row }, (_, i) => {
            const x = 110 + row * 88 + i * 148;
            const y = 880 - row * 185;
            const h = 330 - row * 42;
            return `<path d="M${x - 74} ${y} L${x} ${y - h} L${x + 74} ${y} Z" fill="${[deep, mid, soft][row]}" opacity="${0.92 - row * 0.14}"/>` +
              `<path d="M${x - 40} ${y} L${x} ${y - h * 0.58} L${x + 40} ${y} Z" fill="none" stroke="${p.accent}" stroke-width="6" opacity="0.9"/>`;
          }).join("")
        ).join("") +
        `<path d="M0 905 C180 855 320 940 480 895 C620 855 720 920 800 890 L800 1000 L0 1000 Z" fill="${mid}"/>` +
        `<path d="M0 945 C200 900 420 975 800 930" fill="none" stroke="${p.sky[0]}" stroke-width="7" opacity="0.8"/>` +
        flower(120, 300, 36, p.sky[0], p.accent) + flower(215, 215, 26, p.accent, p.sun)
      );
    case "mihrab": // Mihrab Zamrud — layered arches, lanterns, dome
      return (
        `<path d="M120 1000 V470 C120 300 250 190 400 150 C550 190 680 300 680 470 V1000" fill="none" stroke="${deep}" stroke-width="26"/>` +
        `<path d="M190 1000 V500 C190 360 290 270 400 238 C510 270 610 360 610 500 V1000" fill="none" stroke="${p.accent}" stroke-width="12"/>` +
        `<path d="M400 60 C452 112 480 158 484 216 L316 216 C320 158 348 112 400 60 Z" fill="${mid}"/>` +
        `<rect x="392" y="26" width="16" height="44" fill="${p.accent}"/>` +
        [270, 400, 530].map((x, i) =>
          `<line x1="${x}" y1="${300 + (i % 2) * 40}" x2="${x}" y2="${360 + (i % 2) * 40}" stroke="${p.accent}" stroke-width="7"/>` +
          `<path d="M${x - 34} ${368 + (i % 2) * 40} h68 l14 30 l-14 76 h-68 l-14 -76 Z" fill="${deep}"/>` +
          `<circle cx="${x}" cy="${406 + (i % 2) * 40}" r="17" fill="${p.sun}"/>`
        ).join("") +
        Array.from({ length: 5 }, (_, i) => {
          const cx = 120 + i * 140;
          return `<path d="M${cx} 900 l10 22 22 10 -22 10 -10 22 -10 -22 -22 -10 22 -10 Z" fill="${p.accent}"/>`;
        }).join("") +
        `<rect x="0" y="956" width="800" height="44" fill="${deep}"/>`
      );
    case "hong": // Hong Emas — lanterns, cloud swirls, double medallion
      return (
        `<circle cx="400" cy="330" r="168" fill="none" stroke="${p.accent}" stroke-width="14"/>` +
        `<circle cx="400" cy="330" r="132" fill="none" stroke="${deep}" stroke-width="7"/>` +
        `<path d="M300 380 h150 a44 44 0 1 0 -44 -44 a34 34 0 1 0 34 34" fill="none" stroke="${deep}" stroke-width="15" stroke-linecap="round"/>` +
        [150, 650].map((x, i) =>
          `<line x1="${x}" y1="0" x2="${x}" y2="${120 + i * 60}" stroke="${p.accent}" stroke-width="8"/>` +
          `<ellipse cx="${x}" cy="${205 + i * 60}" rx="82" ry="92" fill="${mid}"/>` +
          `<path d="M${x - 82} ${205 + i * 60} h164 M${x} ${113 + i * 60} v184" stroke="${p.accent}" stroke-width="7"/>` +
          `<line x1="${x}" y1="${297 + i * 60}" x2="${x}" y2="${352 + i * 60}" stroke="${p.accent}" stroke-width="8"/>`
        ).join("") +
        [120, 300, 480, 660].map((cx, i) =>
          `<path d="M${cx - 56} ${640 + (i % 2) * 90} h84 a22 22 0 1 0 -22 -22 a17 17 0 1 0 17 17" fill="none" stroke="${mid}" stroke-width="11" stroke-linecap="round"/>`
        ).join("") +
        `<path d="M0 900 C180 830 300 790 400 790 C500 790 620 830 800 900 C620 946 180 946 0 900 Z" fill="${deep}"/>` +
        [0, 1].map((i) => `<path d="M${40 + i * 30} ${928 + i * 26} C260 ${884 + i * 26} 540 ${884 + i * 26} ${760 - i * 30} ${928 + i * 26}" fill="none" stroke="${p.accent}" stroke-width="8"/>`).join("")
      );
    case "sepia": // Surat Sepia — envelope, letter, stamp, wax seal
      return (
        `<g transform="rotate(-4 400 430)"><rect x="190" y="150" width="420" height="560" fill="${p.sky[0]}" stroke="${deep}" stroke-width="7"/>` +
        [270, 340, 410, 480, 550].map((y, i) => `<line x1="250" y1="${y}" x2="${i % 2 ? 450 : 550}" y2="${y}" stroke="${mid}" stroke-width="11" stroke-linecap="round" opacity="0.75"/>`).join("") +
        `<rect x="492" y="182" width="84" height="108" fill="${p.accent}"/><path d="M504 272 C522 226 546 226 564 272 Z" fill="${p.sky[0]}"/>` +
        `<circle cx="470" cy="238" r="52" fill="none" stroke="${deep}" stroke-width="6" opacity="0.6"/><circle cx="470" cy="238" r="36" fill="none" stroke="${deep}" stroke-width="4" opacity="0.5"/></g>` +
        `<path d="M40 640 L400 820 L760 640 L760 1000 L40 1000 Z" fill="${mid}"/>` +
        `<path d="M40 640 L400 820 L760 640" fill="none" stroke="${p.accent}" stroke-width="10"/>` +
        `<path d="M40 1000 L270 800 M760 1000 L530 800" stroke="${p.sky[0]}" stroke-width="7" opacity="0.7"/>` +
        `<circle cx="400" cy="798" r="72" fill="${deep}"/><circle cx="400" cy="798" r="72" fill="none" stroke="${deep}" stroke-width="18" stroke-dasharray="14 16" stroke-linecap="round"/>` +
        `<path d="M400 838 C362 804 374 762 400 782 C426 762 438 804 400 838 Z" fill="${p.sky[0]}"/>`
      );
    case "kapel": // Kapel Putih — chapel window, stained glass, white flowers
      return (
        `<circle cx="400" cy="300" r="190" fill="${p.sun}" opacity="0.45"/>` +
        [110, 690].map((x) => `<path d="M${x - 62} 1000 V520 C${x - 62} 430 ${x - 26} 380 ${x} 362 C${x + 26} 380 ${x + 62} 430 ${x + 62} 520 V1000 Z" fill="${soft}"/>`).join("") +
        `<path d="M238 1000 V470 C238 300 316 190 400 150 C484 190 562 300 562 470 V1000 Z" fill="${p.sky[0]}" stroke="${deep}" stroke-width="12"/>` +
        `<path d="M400 156 V1000 M242 470 H558 M282 660 H518" stroke="${p.accent}" stroke-width="9"/>` +
        `<circle cx="400" cy="330" r="62" fill="${p.accent}" opacity="0.9"/><path d="M400 238 V422 M352 292 H448" stroke="${p.sky[0]}" stroke-width="15"/>` +
        `<path d="M322 900 C356 838 444 838 478 900 C430 868 370 868 322 900 Z" fill="${mid}"/>` +
        flower(130, 910, 52, p.sky[0], p.accent) + flower(670, 910, 52, p.sky[0], p.accent) +
        flower(225, 955, 36, p.accent, p.sun) + flower(575, 955, 36, p.accent, p.sun)
      );
    case "samudra": // Angin Samudra — sun, sailboat, layered waves
      return (
        `<circle cx="400" cy="300" r="128" fill="${p.sun}"/><circle cx="400" cy="300" r="176" fill="none" stroke="${p.accent}" stroke-width="9" opacity="0.7"/>` +
        [150, 640].map((cx, i) => `<path d="M${cx - 52} ${180 + i * 70} q26 -24 52 0 q26 -24 52 0" fill="none" stroke="${ink}" stroke-width="9" stroke-linecap="round"/>`).join("") +
        `<path d="M0 560 C170 500 330 560 500 520 C640 488 730 530 800 505 L800 1000 L0 1000 Z" fill="${soft}"/>` +
        `<g transform="translate(520 520)"><path d="M-110 62 C-60 96 70 96 122 56 L84 104 L-72 104 Z" fill="${deep}"/><path d="M6 56 V-128 L104 46 Z" fill="${p.sky[0]}" stroke="${deep}" stroke-width="7"/><path d="M-8 56 V-84 L-76 46 Z" fill="${p.accent}"/></g>` +
        [0, 1, 2].map((i) => {
          const y = 700 + i * 96;
          return `<path d="M-20 ${y} q52 -36 104 0 t104 0 t104 0 t104 0 t104 0 t104 0 t104 0 t104 0" fill="none" stroke="${i % 2 ? mid : deep}" stroke-width="15" opacity="${0.95 - i * 0.2}"/>`;
        }).join("") +
        `<path d="M0 958 C220 922 580 922 800 958 L800 1000 L0 1000 Z" fill="${p.accent}" opacity="0.75"/>`
      );
    case "sagegarden": // Taman Sage — trellis arch, hedges, flower path
      return (
        `<circle cx="${640 + dx}" cy="${170 + dy}" r="76" fill="${p.sun}"/>` +
        `<path d="M0 620 C200 540 420 600 800 520 L800 1000 L0 1000 Z" fill="${soft}"/>` +
        `<path d="M190 1000 V520 C190 330 290 220 400 210 C510 220 610 330 610 520 V1000" fill="none" stroke="${deep}" stroke-width="26"/>` +
        `<path d="M252 1000 V545 C252 390 322 300 400 292 C478 300 548 390 548 545 V1000" fill="none" stroke="${p.accent}" stroke-width="11"/>` +
        [120, 680].map((x) => `<circle cx="${x}" cy="640" r="105" fill="${mid}"/><circle cx="${x + (x < 400 ? 80 : -80)}" cy="700" r="76" fill="${deep}"/>`).join("") +
        `<path d="M330 1000 L378 700 h44 L470 1000 Z" fill="${p.sky[0]}"/>` +
        flower(238, 360, 42, p.sky[0], p.accent) + flower(562, 360, 42, p.sky[0], p.accent) +
        flower(400, 262, 38, p.accent, p.sun) +
        flower(150, 880, 44, p.sky[0], p.accent) + flower(650, 880, 44, p.sky[0], p.accent) +
        leafSprig(70, 980, 200, 1, mid) + leafSprig(730, 980, 200, -1, mid)
      );
    case "noirfilm": // Noir Sinematik — marquee, spotlights, skyline
      return (
        [110, 250, 560, 700].map((cx, i) => `<path d="M${cx} ${120 + (i % 2) * 90} l10 22 24 3 -18 16 5 24 -21 -13 -21 13 5 -24 -18 -16 24 -3 Z" fill="${p.accent}"/>`).join("") +
        `<path d="M90 1000 L330 420 L410 420 L300 1000 Z" fill="${p.accent}" opacity="0.16"/>` +
        `<path d="M710 1000 L470 420 L390 420 L500 1000 Z" fill="${p.accent}" opacity="0.16"/>` +
        `<rect x="190" y="240" width="420" height="190" rx="18" fill="${p.sky[0]}" stroke="${p.accent}" stroke-width="10"/>` +
        [240, 320, 400, 480, 560].map((x) => `<circle cx="${x}" cy="272" r="13" fill="${p.accent}"/><circle cx="${x}" cy="398" r="13" fill="${p.accent}" opacity="0.8"/>`).join("") +
        `<line x1="270" y1="322" x2="530" y2="322" stroke="${deep}" stroke-width="17" stroke-linecap="round"/>` +
        `<line x1="320" y1="360" x2="480" y2="360" stroke="${mid}" stroke-width="13" stroke-linecap="round"/>` +
        [250, 550].map((x) => `<line x1="${x}" y1="430" x2="${x}" y2="620" stroke="${deep}" stroke-width="17"/><line x1="${x - 42}" y1="620" x2="${x + 42}" y2="620" stroke="${deep}" stroke-width="15" stroke-linecap="round"/>`).join("") +
        `<path d="M0 1000 V800 h90 v-80 h84 v80 h72 v-120 h92 v120 h76 v-70 h84 v70 h70 v-104 h92 v104 h80 V1000 Z" fill="${ink}"/>` +
        [44, 128, 292, 380, 556, 664, 748].map((x, i) => `<rect x="${x}" y="${828 + (i % 2) * 52}" width="26" height="34" fill="${p.accent}"/>`).join("")
      );
    case "velvetcurtain": // Beludru Burgundy — curtains, chandelier, cameo
      return (
        `<circle cx="400" cy="430" r="185" fill="${p.sun}" opacity="0.4"/>` +
        `<line x1="400" y1="0" x2="400" y2="150" stroke="${p.accent}" stroke-width="10"/>` +
        `<path d="M268 268 C330 330 470 330 532 268 M300 226 C350 276 450 276 500 226" fill="none" stroke="${p.accent}" stroke-width="11" stroke-linecap="round"/>` +
        [268, 334, 400, 466, 532].map((x, i) => `<circle cx="${x}" cy="${i === 2 ? 306 : 272}" r="19" fill="${p.accent}"/><line x1="${x}" y1="${i === 2 ? 325 : 291}" x2="${x}" y2="${i === 2 ? 356 : 322}" stroke="${p.accent}" stroke-width="8"/>`).join("") +
        `<path d="M0 0 h300 C230 180 205 480 240 1000 L0 1000 Z" fill="${deep}"/>` +
        `<path d="M800 0 H500 C570 180 595 480 560 1000 L800 1000 Z" fill="${deep}"/>` +
        [70, 140, 205].map((x) => `<path d="M${x} 0 C${x + 42} 300 ${x + 28} 650 ${x + 44} 1000" fill="none" stroke="${p.accent}" stroke-width="8" opacity="0.5"/>`).join("") +
        [730, 660, 595].map((x) => `<path d="M${x} 0 C${x - 42} 300 ${x - 28} 650 ${x - 44} 1000" fill="none" stroke="${p.accent}" stroke-width="8" opacity="0.5"/>`).join("") +
        `<path d="M0 0 h800 l-70 92 C620 34 520 96 400 96 C280 96 180 34 70 92 Z" fill="${ink}"/>` +
        `<ellipse cx="400" cy="640" rx="118" ry="158" fill="${mid}"/><ellipse cx="400" cy="640" rx="118" ry="158" fill="none" stroke="${p.accent}" stroke-width="10" stroke-dasharray="8 14" stroke-linecap="round"/>` +
        `<path d="M400 712 C344 660 360 580 400 612 C440 580 456 660 400 712 Z" fill="${p.sky[0]}"/>` +
        `<rect x="240" y="946" width="320" height="54" fill="${ink}"/><line x1="280" y1="973" x2="520" y2="973" stroke="${p.accent}" stroke-width="9" stroke-linecap="round"/>`
      );
    case "seoulcafe": // Pastel Seoul — awning cafe, sakura, photo cards
      return (
        `<circle cx="140" cy="170" r="72" fill="${p.sun}"/>` +
        [560, 690].map((cx, i) => `<path d="M${cx - 92} ${190 + i * 110} a56 42 0 0 1 50 -42 a66 48 0 0 1 84 -16 a50 40 0 0 1 44 58 Z" fill="${p.sky[0]}"/>`).join("") +
        `<path d="M800 60 C660 92 580 150 520 240" fill="none" stroke="${ink}" stroke-width="17" stroke-linecap="round"/>` +
        [720, 648, 580].map((cx, i) => flower(cx, 108 + i * 66, 46, p.accent, p.sky[0])).join("") +
        `<path d="M150 1000 V500 h500 V1000" fill="none" stroke="${deep}" stroke-width="18"/>` +
        [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${122 + i * 94} 420 h94 l-18 82 a47 34 0 0 1 -58 0 Z" fill="${i % 2 ? p.sky[0] : mid}" stroke="${deep}" stroke-width="6"/>`).join("") +
        `<g transform="rotate(-5 300 760)"><rect x="212" y="610" width="176" height="250" rx="16" fill="${p.sky[0]}" stroke="${deep}" stroke-width="9"/><path d="M300 782 C258 736 276 682 300 706 C324 682 342 736 300 782 Z" fill="${p.accent}"/><line x1="252" y1="822" x2="348" y2="822" stroke="${mid}" stroke-width="12" stroke-linecap="round"/></g>` +
        `<g transform="rotate(5 510 760)"><rect x="422" y="610" width="176" height="250" rx="16" fill="${p.sky[0]}" stroke="${deep}" stroke-width="9"/><circle cx="510" cy="706" r="44" fill="${p.sun}"/><path d="M458 800 C484 760 536 760 562 800 Z" fill="${mid}"/><line x1="462" y1="822" x2="558" y2="822" stroke="${mid}" stroke-width="12" stroke-linecap="round"/></g>` +
        `<path d="M0 940 C220 900 580 900 800 940 L800 1000 L0 1000 Z" fill="${soft}"/>` +
        [110, 250, 550, 690].map((cx, i) => `<ellipse cx="${cx}" cy="${896 - (i % 2) * 44}" rx="24" ry="13" fill="${p.accent}" opacity="0.85" transform="rotate(-28 ${cx} ${896 - (i % 2) * 44})"/>`).join("")
      );
    case "glasshouse": // Taman Kaca — glass dome, hanging plants, butterflies
      return (
        `<circle cx="400" cy="330" r="150" fill="${p.sun}" opacity="0.5"/>` +
        [140, 660].map((cx, i) => `<g transform="translate(${cx} ${210 + i * 130})" fill="${deep}"><ellipse cx="-34" cy="-10" rx="40" ry="21" transform="rotate(-32)"/><ellipse cx="34" cy="-10" rx="40" ry="21" transform="rotate(32)"/><rect x="-6" y="-30" width="12" height="60" rx="6"/></g>`).join("") +
        `<path d="M110 1000 V560 C110 330 240 180 400 168 C560 180 690 330 690 560 V1000" fill="none" stroke="${deep}" stroke-width="17"/>` +
        `<path d="M205 1000 V590 C205 400 295 282 400 272 C505 282 595 400 595 590 V1000" fill="none" stroke="${p.accent}" stroke-width="9"/>` +
        `<path d="M400 172 V1000 M118 540 H682 M168 330 C300 392 500 392 632 330" fill="none" stroke="${deep}" stroke-width="7" opacity="0.55"/>` +
        [262, 400, 538].map((x, i) => `<line x1="${x}" y1="${i === 1 ? 272 : 356}" x2="${x}" y2="${i === 1 ? 356 : 440}" stroke="${deep}" stroke-width="8"/><path d="M${x - 48} ${i === 1 ? 356 : 440} h96 l-18 58 h-60 Z" fill="${deep}"/><circle cx="${x}" cy="${i === 1 ? 340 : 424}" r="30" fill="${p.accent}"/>`).join("") +
        `<path d="M0 880 C220 820 580 820 800 880 L800 1000 L0 1000 Z" fill="${mid}"/>` +
        flower(150, 900, 48, p.sky[0], p.accent) + flower(650, 900, 48, p.sky[0], p.accent) +
        flower(270, 950, 34, p.accent, p.sun) + flower(530, 950, 34, p.accent, p.sun) +
        `<path d="M330 1000 L378 880 h44 L470 1000 Z" fill="${p.sky[0]}" opacity="0.9"/>`
      );
    case "clayarch": // Terakota Rustic — clay arches, sun, pampas pots
      return (
        `<circle cx="400" cy="300" r="118" fill="${p.sun}"/><circle cx="400" cy="300" r="162" fill="none" stroke="${p.accent}" stroke-width="9" opacity="0.65"/>` +
        `<path d="M0 720 C220 640 580 640 800 720 L800 1000 L0 1000 Z" fill="${soft}"/>` +
        `<path d="M130 1000 V600 C130 410 250 290 400 282 C550 290 670 410 670 600 V1000" fill="none" stroke="${mid}" stroke-width="52" opacity="0.55"/>` +
        `<path d="M205 1000 V625 C205 478 292 388 400 382 C508 388 595 478 595 625 V1000" fill="none" stroke="${deep}" stroke-width="34" opacity="0.85"/>` +
        `<path d="M272 1000 V650 C272 540 330 470 400 464 C470 470 528 540 528 650 V1000" fill="none" stroke="${p.accent}" stroke-width="17"/>` +
        [140, 660].map((x) => [0, 1, 2].map((i) => `<path d="M${x} 880 C${x + (i - 1) * 36} 790 ${x + (i - 1) * 56} 720 ${x + (i - 1) * 68} 660" fill="none" stroke="${p.accent}" stroke-width="9" stroke-linecap="round"/><ellipse cx="${x + (i - 1) * 68}" cy="650" rx="17" ry="44" fill="${p.accent}" transform="rotate(${(i - 1) * 20} ${x + (i - 1) * 68} 650)"/>`).join("") +
          `<path d="M${x - 54} 868 h108 c6 34 26 48 26 84 h-160 c0 -36 20 -50 26 -84 Z" fill="${deep}"/><line x1="${x - 62}" y1="916" x2="${x + 62}" y2="916" stroke="${p.sky[0]}" stroke-width="8" opacity="0.85"/>`).join("") +
        `<path d="M0 952 C240 918 560 918 800 952 L800 1000 L0 1000 Z" fill="${deep}"/>` +
        [320, 400, 480].map((cx) => `<circle cx="${cx}" cy="972" r="12" fill="${p.accent}"/>`).join("")
      );
    case "ilustrasi": // Ilustrasi Berdua — flat couple, balloons, stickers
      return (
        `<circle cx="140" cy="170" r="66" fill="${p.sun}"/>` +
        [610, 700].map((cx, i) => `<path d="M${cx} ${130 + i * 110} l11 25 27 3 -20 18 5 27 -23 -14 -23 14 5 -27 -20 -18 27 -3 Z" fill="${i ? p.accent : mid}"/>`).join("") +
        `<path d="M0 790 C180 710 340 770 520 730 C660 700 750 740 800 720 L800 1000 L0 1000 Z" fill="${soft}"/>` +
        `<path d="M268 330 C214 278 236 208 268 238 C300 208 322 278 268 330 Z" fill="${p.accent}"/>` +
        `<path d="M532 310 C484 262 503 198 532 225 C561 198 580 262 532 310 Z" fill="${mid}"/>` +
        `<path d="M268 330 C292 420 322 470 352 520 M532 310 C508 410 478 468 448 520" fill="none" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>` +
        `<circle cx="342" cy="545" r="42" fill="${p.sun}"/><path d="M306 592 C284 680 272 760 266 850 L420 850 C412 756 396 672 374 592 C352 574 326 574 306 592 Z" fill="${mid}"/>` +
        `<circle cx="462" cy="540" r="42" fill="${p.sun}"/><path d="M420 588 h84 l14 262 h-46 l-12 -150 l-12 150 h-46 Z" fill="${p.accent}"/>` +
        `<path d="M374 640 C404 668 428 668 448 638" fill="none" stroke="${ink}" stroke-width="16" stroke-linecap="round"/>` +
        [110, 205, 595, 690].map((cx, i) => `<circle cx="${cx}" cy="${850 - (i % 2) * 46}" r="17" fill="${i % 2 ? p.accent : mid}"/>`).join("") +
        flower(120, 640, 40, p.sky[0], p.accent) + flower(680, 620, 40, p.sky[0], p.accent)
      );
  }
};

const photo = (kind: SceneKind, palette: Palette, seed = 0) => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">` +
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${palette.sky[0]}"/><stop offset="1" stop-color="${palette.sky[1]}"/></linearGradient>` +
    `<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0.62" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.34"/></linearGradient></defs>` +
    `<rect width="800" height="1000" fill="url(#sky)"/>` +
    sceneArt(kind, palette, seed) +
    `<rect width="800" height="1000" fill="url(#shade)"/>` +
    `</svg>`;
  return "data:image/svg+xml;base64," + btoa(svg);
};

/**
 * Legacy V1–V4 catalog dummy "photo", unchanged from main.
 * Scenic dummy "photo" as a base64 SVG data URI. Base64 keeps the URI
 * valid everywhere templates use it — unquoted CSS url(), next/image,
 * and plain <img> — unlike the previous utf8 URI whose rgba(...)
 * parentheses broke CSS url() parsing and blanked the photos.
 * Still zero Supabase Storage media (no egress).
 */
const legacyPhoto = (palette: Palette, seed = 0) => {
  const sunX = 520 + (seed % 3) * 70 - 70;
  const sunY = 250 + (seed % 2) * 60;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">` +
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${palette.sky[0]}"/><stop offset="1" stop-color="${palette.sky[1]}"/></linearGradient>` +
    `<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0.55" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.45"/></linearGradient></defs>` +
    `<rect width="800" height="1000" fill="url(#sky)"/>` +
    `<circle cx="${sunX}" cy="${sunY}" r="92" fill="${palette.sun}" fill-opacity="0.9"/>` +
    `<circle cx="${sunX}" cy="${sunY}" r="140" fill="${palette.sun}" fill-opacity="0.22"/>` +
    `<path d="M0 560 C160 470 300 520 430 470 C560 420 680 480 800 430 L800 1000 L0 1000 Z" fill="${palette.hills[0]}" fill-opacity="0.55"/>` +
    `<path d="M0 660 C180 580 340 640 500 590 C630 550 720 600 800 570 L800 1000 L0 1000 Z" fill="${palette.hills[1]}" fill-opacity="0.75"/>` +
    `<path d="M0 790 C200 720 420 770 800 700 L800 1000 L0 1000 Z" fill="${palette.hills[2]}"/>` +
    // Couple silhouette holding hands on the front hill.
    `<g fill="${palette.silhouette}">` +
    `<circle cx="352" cy="668" r="26"/><path d="M326 700 C318 770 312 830 306 892 L398 892 C392 830 386 770 378 700 C362 688 342 688 326 700 Z"/>` +
    `<circle cx="452" cy="656" r="27"/><path d="M424 688 L480 688 L492 892 L412 892 Z"/>` +
    `<path d="M376 724 C396 742 410 742 428 722 L436 734 C416 760 392 760 370 736 Z"/>` +
    `</g>` +
    // Floral sprigs in the corners.
    `<g stroke="${palette.accent}" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.85">` +
    `<path d="M36 964 C60 900 96 862 150 836"/><path d="M764 964 C740 900 704 862 650 836"/></g>` +
    `<g fill="${palette.accent}" opacity="0.9">` +
    `<circle cx="66" cy="906" r="13"/><circle cx="104" cy="872" r="10"/><circle cx="140" cy="846" r="8"/>` +
    `<circle cx="734" cy="906" r="13"/><circle cx="696" cy="872" r="10"/><circle cx="660" cy="846" r="8"/></g>` +
    `<rect width="800" height="1000" fill="url(#shade)"/>` +
    `</svg>`;
  return "data:image/svg+xml;base64," + btoa(svg);
};

type DummySpec = {
  bride: { short: string; full: string; father: string; mother: string };
  groom: { short: string; full: string; father: string; mother: string };
  daysAhead: number;
  locationName: string;
  locationCity: string;
  palette: Palette;
  bank: string;
  /** Scene art for the 8 new templates; absent = legacy V1–V4 dummy. */
  scene?: SceneKind;
  /** Demo V1/V4 meniru undangan live-nya (Fizah & Hanif / raymond-lusi):
   *  aset (video background, foto, musik, logo, galeri, kisah) persis
   *  live, hanya nama, nomor HP, bank, alamat/lokasi, dan IG pengantin
   *  yang dummy (keputusan user 2026-12-24). */
  fixedDate?: string;
  labelBride?: string;
  labelGroom?: string;
  instagramBride?: { username: string; url: string };
  instagramGroom?: { username: string; url: string };
  mapsUrl?: string;
  livestream?: { time: string; url: string };
  /** Media persis undangan live; menggantikan media dummy generik. */
  media?: InvitationData["media"];
  /** Kartu amplop struktur live, isi bank/alamat/HP dummy. */
  payment?: InvitationPayment[];
  photos?: { couple: string; bride: string; groom: string; gallery: string[] };
  akadTime?: string;
  resepsiTime?: string;
  greeting?: string;
  intro?: string;
  quote?: { text: string; ref: string };
  story?: [string, string, string];
};

/** Realistic fictional showcase data, distinct per template character. */
const DUMMIES: Record<string, DummySpec> = {
  // Sage Romantis — demo meniru undangan live Fizah & Hanif: aset
  // persis live, nama/HP/bank/alamat/lokasi/IG dummy.
  v1: {
    bride: { short: "Alya", full: "Alya Prameswari, S.Pd.", father: "Bapak H. Bambang Prameswari", mother: "Ibu Hj. Ratna Dewi" },
    groom: { short: "Bima", full: "Bima Aditya, M.Pd.", father: "Bapak H. Slamet Aditya", mother: "Ibu Hj. Endang Wahyuni" },
    labelBride: "Putri Pertama Dari",
    labelGroom: "Putra Pertama Dari",
    instagramBride: { username: "ALYA.CONTOH", url: "https://www.instagram.com/" },
    instagramGroom: { username: "BIMA.CONTOH", url: "https://www.instagram.com/" },
    daysAhead: 0,
    fixedDate: "2026-05-17",
    locationName: "Gedung Contoh",
    locationCity: "Kota Contoh",
    mapsUrl: "https://www.google.com/maps",
    livestream: { time: "08.45 WIB", url: "https://www.instagram.com/" },
    palette: { sky: ["#eef4e6", "#c9dcbc"], sun: "#f4e3b2", hills: ["#a8c3a0", "#7d9f74", "#4c6b4f"], silhouette: "#2c4630", accent: "#d9a7b0" },
    photos: {
      couple: "/fizah-hanif/opening.JPG?v=2",
      bride: "/fizah-hanif/Fizah.webp",
      groom: "/fizah-hanif/Hanif.webp",
      gallery: [
        "/fizah-hanif/gallery/1.webp",
        "/fizah-hanif/gallery/2.webp",
        "/fizah-hanif/gallery/3.webp",
        "/fizah-hanif/gallery/4.webp",
        "/fizah-hanif/gallery/5.webp",
        "/fizah-hanif/gallery/6.webp",
        "/fizah-hanif/gallery/7.webp",
        "/fizah-hanif/gallery/8.webp",
        "/fizah-hanif/gallery/9.webp",
        "/fizah-hanif/gallery/10.webp",
        "/fizah-hanif/gallery/11.webp",
        "/fizah-hanif/gallery/12.webp",
        "/fizah-hanif/gallery/13.webp",
        "/fizah-hanif/gallery/14.webp",
      ],
    },
    media: {
      music: "/fizah-hanif/music.mp3",
      heroVideo: "/fizah-hanif/hero-video.mp4",
      logo: "/fizah-hanif/logo_hanif.png",
      openingPhoto: "/fizah-hanif/opening.JPG?v=2",
      galleryVideo: "/fizah-hanif/gallery-video.mp4",
      qrBannerPhoto: "",
      quote: {
        text: "Dan diantara tanda-tanda kekuasaanNya ialah Dia menciptakan untukmu pasangan-pasangan dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya, dan dijadikanNya diantaramu rasa kasih dan sayang.",
        ref: "QS. Ar-Rum : 21",
        background: "",
      },
      greetingText: "Assalamu'alaikum Wr. Wb.",
      introText: "Dengan memohon Rahmat dan Ridho Allah Subhanahu Wa Ta'ala, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri pernikahan kami",
      ogImage: "",
      story: [
        { src: "/fizah-hanif/1.webp", subtitle: "Yogyakarta, 8 Mei 2018, kota tempat pertama kali bertemu. Pertemanan sederhana yang berkembang menjadi sesuatu yang lebih dalam." },
        { src: "/fizah-hanif/2.webp", subtitle: "Waktu membawa kami ke ketinggian Gunung Prau—pendakian pertama kami bersama. Di sanalah, hati kami mulai saling mengenal." },
        { src: "/fizah-hanif/3.webp", subtitle: "Seiring berjalannya waktu, —hingga cinta dengan lembut menemukan jalannya dalam hidup kami. 13 September 2025, kami mengikat janji, dan pada 17 Mei 2026, kami memulai selamanya." },
        { src: "/fizah-hanif/4.webp", subtitle: "Pertemuan yang menjadi perjalanan seumur hidup—ini adalah kisah kami, cerita kami, cinta kami." },
      ],
      gallery: [
        { src: "/fizah-hanif/gallery/1.webp", isLandscape: true },
        { src: "/fizah-hanif/gallery/2.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/3.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/4.webp", isLandscape: true },
        { src: "/fizah-hanif/gallery/5.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/6.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/7.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/8.webp", isLandscape: true },
        { src: "/fizah-hanif/gallery/9.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/10.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/11.webp", isLandscape: true },
        { src: "/fizah-hanif/gallery/12.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/13.webp", isLandscape: false },
        { src: "/fizah-hanif/gallery/14.webp", isLandscape: false },
      ],
    },
    payment: [
      {
        id: "demo-v1-bank",
        bank: "Bank Contoh",
        holderName: "BIMA ADITYA",
        accountNumber: "1234567890",
        isQris: false,
        isAddress: false,
        address: "",
        images: { logo: "/fizah-hanif/logo_hanif.png", chipImage: "/fizah-hanif/Qris1.jpeg" },
      },
      {
        id: "demo-v1-alamat",
        bank: "Alamat Pengiriman",
        holderName: "Alya Prameswari",
        isQris: false,
        isAddress: true,
        address: "Jalan Contoh No. 1, Kelurahan Contoh, Kecamatan Contoh, Kota Contoh, 12345\n(HP : +62 812-3456-7890)",
        images: {},
      },
    ],
    akadTime: "09.00 WIB — Selesai",
    resepsiTime: "16.00 WIB — Selesai",
    bank: "Bank Contoh",
  },
  // Emerald Premium — demo meniru undangan live raymond-lusi: aset
  // persis live, nama/HP/bank/alamat/lokasi/IG dummy.
  v4: {
    bride: { short: "Nadia", full: "Nadia Prameswari, S.Tr.Kes.", father: "Bapak Bambang Prameswari", mother: "Ibu Ratna Dewi" },
    groom: { short: "Rizky", full: "Rizky Aditya Pratama", father: "Bapak Slamet Aditya", mother: "Ibu Endang Wahyuni" },
    labelBride: "Putri Kedua dari",
    labelGroom: "Putra Kedua dari",
    instagramBride: { username: "NADIA.CONTOH", url: "https://www.instagram.com/" },
    instagramGroom: { username: "RIZKY.CONTOH", url: "https://www.instagram.com/" },
    daysAhead: 0,
    fixedDate: "2026-09-26",
    locationName: "Gedung Contoh",
    locationCity: "Kota Contoh",
    mapsUrl: "https://www.google.com/maps",
    livestream: { time: "08.00 - Selesai", url: "https://www.instagram.com/" },
    palette: { sky: ["#123527", "#0b2e1c"], sun: "#e9d8a6", hills: ["#1b4332", "#14532d", "#081f14"], silhouette: "#04120b", accent: "#c9a96e" },
    photos: {
      couple: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/media/openingPhoto_zz2xbo0rua.jpeg",
      bride: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/couple/bridePhoto_8rrf8oivk63.jpeg",
      groom: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/couple/groomPhoto_emp7nursph.jpeg",
      gallery: [
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097789207_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097792615_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097799978_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097803254_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097809013_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097811852_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097815317_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097824012_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097827212_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097830261_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097836553_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097848443_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097852448_0.jpeg",
        "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097856063_0.jpeg",
      ],
    },
    media: {
      music: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusy/media/music_xdl4l38g69d.mp3",
      heroVideo: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/media/heroVideo_20cyxblngpp.mp4",
      logo: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusy/media/logo_k0tdlxahwz.png",
      openingPhoto: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/media/openingPhoto_zz2xbo0rua.jpeg",
      galleryVideo: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/media/galleryVideo_pmaabob7snj.mp4",
      qrBannerPhoto: "",
      quote: {
        text: "Dan diantara tanda-tanda kekuasaanNya ialah Dia menciptakan untukmu pasangan-pasangan dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya, dan dijadikanNya diantaramu rasa kasih dan sayang.",
        ref: "QS. Ar-Rum : 21",
        background: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/quote/quoteBackground_c85atb4yj6c.jpeg",
      },
      greetingText: "Assalamu'alaikum Wr. Wb.",
      introText: "Dengan memohon Rahmat dan Ridho Allah Subhanahu Wa Ta'ala, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri pernikahan kami",
      ogImage: "",
      story: [
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_0_z3k0kjgeqxi.jpeg", subtitle: "Love story kami dimulai pada tahun 2017. Kami pertama kali bertemu saat mengikuti latihan lomba seni tari untuk sebuah acara di KODIM. Dari latihan bersama, tumbuh rasa ketertarikan satu sama lain. Hingga sehari sebelum lomba, saat istirahat latihan tari, Rizky memberanikan diri mengungkapkan perasaannya di depan teman-teman. Nadia pun menerima perasaan Rizky. Sejak saat itu, perjalanan cinta kami dimulai…" },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_1_x1cp1xfhttn.jpeg", subtitle: "Tahun 2018 menjadi awal kami menjalani hubungan jarak jauh. Nadia berangkat ke Solo untuk melanjutkan kuliah. Jarak mulai menjadi bagian dari perjalanan cinta kami. Kami belajar untuk saling percaya, menjaga komunikasi, dan tetap mempertahankan hubungan meskipun tidak bisa selalu bersama." },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_2_3x4lktibh3o.jpeg", subtitle: "2019 — Setahun kemudian, Rizky menyusul untuk melanjutkan kuliah di Yogyakarta. Meskipun berada di kota yang berbeda, kami masih beberapa kali menyempatkan diri untuk bertemu. Di tengah kesibukan kuliah dan kehidupan masing-masing, kami tetap berusaha menjaga hubungan yang sudah kami jalani." },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_3_q4zo0oxqccr.jpeg", subtitle: "Jarak mengajarkan kami bahwa mencintai bukan hanya tentang selalu berada di dekat orang yang kita sayangi, tetapi juga tentang tetap percaya ketika kami harus berada jauh. Tahun demi tahun kami lewati. Ada rasa rindu, ada kesibukan, dan ada berbagai tantangan yang datang silih berganti." },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_4_od7dqtztyti.jpeg", subtitle: "Setelah kurang lebih empat tahun menjalani LDR, tahun 2022 menjadi salah satu titik penting dalam perjalanan kami. Nadia menyelesaikan kuliahnya dan memutuskan untuk kembali ke Kalimantan Barat. Nadia kemudian bekerja di Kabupaten Ketapang. Sementara itu, Rizky masih terus berjuang menyelesaikan pendidikannya." },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_5_o7m05p3xape.jpeg", subtitle: "Rizky terus melanjutkan perjuangannya hingga akhirnya berhasil menyelesaikan kuliah pada November 2023. Satu per satu perjuangan kami mulai membuahkan hasil. Kami mulai memasuki fase kehidupan yang berbeda, bukan lagi hanya tentang kuliah dan LDR, tetapi mulai memikirkan masa depan." },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_6_sksx0jd64l9.jpeg", subtitle: "Tahun 2024 menjadi awal dari babak baru. Setelah melewati perjalanan panjang, kami mulai menata masa depan dan saling mendukung dalam kehidupan masing-masing. Hingga di tahun 2025, keyakinan untuk melangkah bersama semakin kuat, membawa kami semakin dekat pada keputusan untuk membangun kehidupan bersama." },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/story/storyPhoto_7_m90zykiju0p.jpeg", subtitle: "Tahun 2026 menjadi tahun istimewa bagi kami. Pada 8 Februari 2026, Rizky melamar Nadia di hadapan kedua keluarga. Setelah melalui pembicaraan bersama, kami sepakat untuk melangkah ke jenjang pernikahan pada 26 September 2026. Ini adalah kisah kami. Dan perjalanan sembilan tahun ini bukanlah akhir, melainkan awal dari perjalanan kami sebagai suami dan istri." },
      ],
      gallery: [
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097789207_0.jpeg", isLandscape: false },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097792615_0.jpeg", isLandscape: true },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097799978_0.jpeg", isLandscape: false },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097803254_0.jpeg", isLandscape: true },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097809013_0.jpeg", isLandscape: false },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097811852_0.jpeg", isLandscape: true },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097815317_0.jpeg", isLandscape: false },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097824012_0.jpeg", isLandscape: true },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097827212_0.jpeg", isLandscape: false },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097830261_0.jpeg", isLandscape: true },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097836553_0.jpeg", isLandscape: false },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097848443_0.jpeg", isLandscape: true },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097852448_0.jpeg", isLandscape: false },
        { src: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusi/gallery/gallery_1789097856063_0.jpeg", isLandscape: true },
      ],
    },
    payment: [
      {
        id: "demo-v4-bank-1",
        bank: "Bank Contoh",
        holderName: "Rizky Aditya Pratama",
        accountNumber: "1234567890",
        isQris: false,
        isAddress: false,
        address: "",
        images: { chipImage: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusy/payment/paymentChip_0_kpvf4cs8dld.webp" },
      },
      {
        id: "demo-v4-bank-2",
        bank: "Bank Contoh",
        holderName: "Nadia Prameswari",
        accountNumber: "0987654321",
        isQris: false,
        isAddress: false,
        address: "",
        images: { chipImage: "https://moiverzptaelrnqfmsjo.supabase.co/storage/v1/object/public/invitations/raymond-lusy/payment/paymentChip_1_yv0see1qteh.webp" },
      },
      {
        id: "demo-v4-alamat",
        bank: "Alamat Pengiriman",
        holderName: "Nadia Prameswari",
        isQris: false,
        isAddress: true,
        address: "Jalan Contoh No. 1, Kelurahan Contoh, Kecamatan Contoh, Kota Contoh (081234567890)",
        images: {},
      },
    ],
    akadTime: "08.00 - Selesai",
    resepsiTime: "16.00 - 20.00",
    bank: "Bank Contoh",
  },
  // Editorial Gading — ivory magazine, sage ink, faded gold.
  "editorial-gading": {
    bride: { short: "Kirana", full: "Kirana Ayu Prameswari, S.Ds.", father: "Bapak Ir. Bambang Prameswari", mother: "Ibu Ratna Dewi" },
    groom: { short: "Arka", full: "Arka Nararya, S.T.", father: "Bapak Drs. Hendra Nararya", mother: "Ibu Maya Kusuma" },
    daysAhead: 96,
    locationName: "Galeri Gading Kemang",
    locationCity: "Jakarta Selatan",
    palette: { sky: ["#f7f2e9", "#e9dfc9"], sun: "#e6cf9e", hills: ["#b9c2ab", "#7d8b6f", "#52624f"], silhouette: "#2b332a", accent: "#b99b5f" },
    scene: "editorial",
    story: ["Bab pertama: pertemuan di galeri.", "Bab kedua: lamaran yang diterbitkan keluarga.", "Bab ketiga: hari bahagia kami."],
    bank: "BCA",
  },
  // Monogram Sakinah — syar'i, no couple photos anywhere in the preview.
  "monogram-sakinah": {
    bride: { short: "Fatimah", full: "Fatimah Az-Zahra, S.Pd.I.", father: "Bapak H. Abdullah Syafiq", mother: "Ibu Hj. Maryam Shalihah" },
    groom: { short: "Yusuf", full: "Yusuf Hamzah, Lc.", father: "Bapak H. Ibrahim Hamzah", mother: "Ibu Hj. Khadijah Aminah" },
    daysAhead: 77,
    locationName: "Masjid Agung Al-Azhar",
    locationCity: "Jakarta Selatan",
    palette: { sky: ["#faf6ee", "#e7dcc4"], sun: "#e2c98f", hills: ["#9db8a8", "#4e7a68", "#2f5d50"], silhouette: "#1e3d34", accent: "#be9a5e" },
    scene: "medallion",
    story: ["Taaruf yang dijaga adab.", "Khitbah dengan restu kedua keluarga.", "Menuju akad yang sakinah."],
    bank: "BSI",
  },
  // Sogan Keraton — authentic Yogyakarta sogan brown, teak wood, olive leaf & prada gold.
  "sogan-keraton": {
    bride: { short: "Raras", full: "Raras Ayu Kusumawati, S.Sn.", father: "Bapak Raden Mas Haryo Kusumo", mother: "Ibu Raden Ayu Sekar Wangi" },
    groom: { short: "Galih", full: "Galih Pramudya, S.T.", father: "Bapak Ir. Bambang Pramudya", mother: "Ibu Sri Wahyuni" },
    daysAhead: 91,
    locationName: "Pendopo Agung Tamansari",
    locationCity: "Yogyakarta",
    palette: { sky: ["#f0e5cf", "#e3d3b1"], sun: "#ebd08c", hills: ["#5d6246", "#543118", "#321c0e"], silhouette: "#321c0e", accent: "#c48a2c" },
    scene: "joglo",
    story: ["Bertemu di sore tenang Yogyakarta berbalut hangat batik soga.", "Lamaran hangat bersama keluarga dalam tata cara adat Keraton.", "Menuju pawiwahan kami di bawah naungan Pendopo Agung."],
    bank: "BCA",
  },
  // Priangan Teduh — Sundanese mountain green.
  "priangan-teduh": {
    bride: { short: "Sinta", full: "Sinta Dewi Anggraini, S.Pd.", father: "Bapak Drs. Asep Hidayat", mother: "Ibu Euis Komariah" },
    groom: { short: "Asep", full: "Asep Saepudin, S.Kom.", father: "Bapak H. Dedi Supriadi", mother: "Ibu Hj. Tuti Alawiyah" },
    daysAhead: 70,
    locationName: "Saung Angklung Udjo",
    locationCity: "Bandung",
    palette: { sky: ["#fdf3d8", "#cdeffd"], sun: "#f2b705", hills: ["#7cc98f", "#43a35e", "#256b45"], silhouette: "#1e4630", accent: "#ff6b57" },
    scene: "terraces",
    story: ["Bertemu di antara bukit Priangan.", "Lamaran di saung keluarga.", "Menuju hari teduh kami."],
    bank: "BJB",
  },
  // Songket Minang — maroon and gold.
  "songket-minang": {
    bride: { short: "Intan", full: "Intan Permata Sari, S.E.", father: "Bapak H. Syafril Dt. Rajo Nan Sati", mother: "Ibu Hj. Yusnidar" },
    groom: { short: "Rizal", full: "Rizal Fahmi, S.T.", father: "Bapak Ir. Fahmi Dt. Bandaro", mother: "Ibu Rosmaini" },
    daysAhead: 105,
    locationName: "Gedung Rohana Kudus",
    locationCity: "Padang",
    palette: { sky: ["#f7ead2", "#ecc9a0"], sun: "#f0d48a", hills: ["#a34a52", "#6e1423", "#3d0a14"], silhouette: "#24060d", accent: "#d4af37" },
    scene: "gonjong",
    story: ["Bertemu di ranah Minang.", "Maresek dan lamaran keluarga.", "Menuju baralek gadang kami."],
    bank: "Nagari",
  },
  // Kamboja Bali — white sand, leaf green, frangipani.
  "kamboja-bali": {
    bride: { short: "Ayu", full: "Ni Made Ayu Lestari, S.Par.", father: "Bapak I Wayan Sudarma", mother: "Ibu Ni Ketut Rai" },
    groom: { short: "Made", full: "I Made Wirawan, S.T.", father: "Bapak I Nyoman Wirawan", mother: "Ibu Ni Luh Putu Ari" },
    daysAhead: 84,
    locationName: "Taman Bhagawan Tanjung Benoa",
    locationCity: "Badung, Bali",
    palette: { sky: ["#faf5ea", "#f0e2c4"], sun: "#f7d9a8", hills: ["#a9c6a4", "#5d8a66", "#33513c"], silhouette: "#22392a", accent: "#c7a15a" },
    scene: "splitgate",
    greeting: "Om Swastyastu",
    intro: "Atas asung kertha wara nugraha Ida Sang Hyang Widhi Wasa, kami bermaksud menyelenggarakan pawiwahan putra-putri kami.",
    quote: { text: "Dua hati yang dipertemukan dalam ketulusan akan tumbuh seperti kamboja yang mekar di pagi hari.", ref: "—" },
    bank: "BPD Bali",
  },
  // Ulos Danau — ulos red, cream, lake blue.
  "ulos-danau": {
    bride: { short: "Sari", full: "Sari Novita Br. Simanjuntak, S.Pd.", father: "Bapak Drs. Parlindungan Simanjuntak", mother: "Ibu Rosdiana Br. Siahaan" },
    groom: { short: "Daniel", full: "Daniel Panggabean, S.T.", father: "Bapak Ir. Mangatur Panggabean", mother: "Ibu Tiurma Br. Hutagalung" },
    daysAhead: 98,
    locationName: "Gedung Sopo Godang",
    locationCity: "Medan",
    palette: { sky: ["#f3e7d3", "#d9e2e4"], sun: "#eed9a4", hills: ["#b06a5e", "#8c2b2e", "#315c6b"], silhouette: "#201a17", accent: "#d4af37" },
    scene: "lake",
    greeting: "Salam sejahtera bagi kita semua",
    intro: "Dengan penuh syukur, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
    quote: { text: "Kasih yang tulus mengikat dua keluarga menjadi satu, sehangat ulos yang menyelimuti.", ref: "—" },
    story: ["Bertemu di tepi danau yang tenang.", "Lamaran dengan ulos kasih sayang.", "Menuju hari bahagia kami."],
    bank: "BRI",
  },
  // Pucuk Melayu — emerald, gold, ivory.
  "pucuk-melayu": {
    bride: { short: "Nurul", full: "Nurul Hidayah, S.Pd.I.", father: "Bapak H. Muhammad Yunus", mother: "Ibu Hj. Fatimah Zahra" },
    groom: { short: "Ahmad", full: "Ahmad Fauzan, S.H.", father: "Bapak H. Tengku Ahmad Syah", mother: "Ibu Hj. Raja Aminah" },
    daysAhead: 77,
    locationName: "Balai Adat Melayu Riau",
    locationCity: "Pekanbaru",
    palette: { sky: ["#f8f1df", "#d8e8d2"], sun: "#ecd28e", hills: ["#5d9a7d", "#175c46", "#0c3527"], silhouette: "#08241a", accent: "#c8a24a" },
    scene: "rebung",
    story: ["Bertemu di balai adat Melayu.", "Lamaran berbalas pantun keluarga.", "Menuju hari anggun kami."],
    bank: "BSI",
  },
  // Mihrab Zamrud — Islami modern, emerald and soft gold.
  "mihrab-zamrud": {
    bride: { short: "Aisyah", full: "Aisyah Nur Ramadhani, S.Pd.I.", father: "Bapak H. Muhammad Ridwan", mother: "Ibu Hj. Siti Maryam" },
    groom: { short: "Bilal", full: "Bilal Ahmad Fauzi, S.E.", father: "Bapak H. Ahmad Fauzi", mother: "Ibu Hj. Nur Hidayah" },
    daysAhead: 88,
    locationName: "Masjid Raya Baiturrahman",
    locationCity: "Semarang",
    palette: { sky: ["#f8f3e7", "#dce8d8"], sun: "#e6cf9e", hills: ["#7fae94", "#2d6a4f", "#14532d"], silhouette: "#0c3527", accent: "#c9a45c" },
    scene: "mihrab",
    story: ["Dipertemukan dalam majelis ilmu.", "Khitbah dengan restu keluarga.", "Menuju akad di bawah lengkung mihrab."],
    bank: "BSI",
  },
  // Hong Emas — Tionghoa kontemporer, red and gold.
  "hong-emas": {
    bride: { short: "Mei", full: "Mei Ling Hartono, S.E.", father: "Bapak Hartono Wijaya", mother: "Ibu Lianawati Chen" },
    groom: { short: "Kevin", full: "Kevin Alexander Lim, S.T.", father: "Bapak Lim Kian Hok", mother: "Ibu Grace Tanuwijaya" },
    daysAhead: 102,
    locationName: "Grand Ballroom Hotel Mulia",
    locationCity: "Jakarta Pusat",
    palette: { sky: ["#fff6e5", "#f3ddba"], sun: "#f0d48a", hills: ["#c14b52", "#a31621", "#5d0a12"], silhouette: "#2b0d10", accent: "#d4af37" },
    scene: "hong",
    greeting: "Salam Sejahtera",
    intro: "Dengan penuh sukacita, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
    quote: { text: "Benang merah yang tak terlihat mengikat dua hati yang ditakdirkan bertemu, sejauh apa pun jaraknya.", ref: "—" },
    story: ["Bertemu di perayaan keluarga.", "Sangjit dan tea pai penuh tawa.", "Menuju hari merah keemasan kami."],
    bank: "BCA",
  },
  // Surat Sepia — vintage letter, sepia and burgundy.
  "surat-sepia": {
    bride: { short: "Rani", full: "Rani Puspita Dewi, S.S.", father: "Bapak Drs. Bambang Puspito", mother: "Ibu Sri Wahyuni" },
    groom: { short: "Bimo", full: "Bimo Prasetyo, S.Ars.", father: "Bapak Ir. Hadi Prasetyo", mother: "Ibu Ratna Dewi" },
    daysAhead: 74,
    locationName: "Gedung Arsip Nasional",
    locationCity: "Jakarta Barat",
    palette: { sky: ["#f4ead2", "#e8dcc4"], sun: "#e2c98f", hills: ["#c2a878", "#7a3b3b", "#4a3428"], silhouette: "#33241b", accent: "#a98a54" },
    scene: "sepia",
    story: ["Kartu pos pertama dari kota lama.", "Surat lamaran bersegel lilin.", "Menuju bab terakhir yang bahagia."],
    bank: "Mandiri",
  },
  // Kapel Putih — pemberkatan terang, white and pale gold.
  "kapel-putih": {
    bride: { short: "Maria", full: "Maria Angelina Putri, S.Ked.", father: "Bapak Yohanes Budi Santoso", mother: "Ibu Theresia Lestari" },
    groom: { short: "Yohanes", full: "Yohanes Kristianto, S.T.", father: "Bapak Paulus Kristianto", mother: "Ibu Anna Wijaya" },
    daysAhead: 95,
    locationName: "Kapel Santa Maria",
    locationCity: "Bogor",
    palette: { sky: ["#ffffff", "#f7f1e6"], sun: "#f2dfae", hills: ["#b9c6d4", "#7c8da6", "#46586e"], silhouette: "#2e3a47", accent: "#cbb27a" },
    scene: "kapel",
    greeting: "Salam Sejahtera",
    intro: "Atas kasih dan penyertaan Tuhan, kami bermaksud menyelenggarakan pemberkatan pernikahan putra-putri kami.",
    quote: { text: "Kasih itu sabar, kasih itu murah hati; ia tidak cemburu, tidak memegahkan diri, dan tidak sombong.", ref: "1 Korintus 13:4" },
    story: ["Bertemu dalam pelayanan yang sama.", "Lamaran di hadapan keluarga.", "Menuju pemberkatan kami."],
    bank: "BCA",
  },
  // Angin Samudra — slate-navy coastal engraving, terracotta lighthouse, cotton ivory.
  "angin-samudra": {
    bride: { short: "Nayla", full: "Nayla Zahra Kamila, S.Par.", father: "Bapak H. Kamiludin", mother: "Ibu Hj. Ratna Sari" },
    groom: { short: "Raka", full: "Raka Aditya Pradana, S.T.", father: "Bapak Ir. Aditya Pradana", mother: "Ibu Maya Kusuma" },
    daysAhead: 118,
    locationName: "Kapel Tebing Jimbaran",
    locationCity: "Badung, Bali",
    palette: { sky: ["#f5f6f0", "#e6ecee"], sun: "#de8a66", hills: ["#6e8a96", "#22364b", "#1b2e42"], silhouette: "#1f3347", accent: "#c85a32" },
    scene: "samudra",
    story: ["Bertemu di tebing kapur menatap cakrawala laut sore.", "Lamaran hangat di bawah cahaya mercusuar pesisir.", "Berlayar bersama menuju hari bahagia kami."],
    bank: "BNI",
  },
  // Ilustrasi Berdua — playful, no couple photos.
  "ilustrasi-berdua": {
    bride: { short: "Tania", full: "Tania Kirana, S.Ds.", father: "Bapak Bambang Kirana", mother: "Ibu Dewi Lestari" },
    groom: { short: "Dito", full: "Dito Pradana, S.Kom.", father: "Bapak Hadi Pradana", mother: "Ibu Sari Wahyuni" },
    daysAhead: 66,
    locationName: "Taman Mini Indonesia Indah",
    locationCity: "Jakarta Timur",
    palette: { sky: ["#fff6e9", "#fdeeda"], sun: "#e9c46a", hills: ["#a8c3a0", "#4e7a5a", "#2c4f38"], silhouette: "#263238", accent: "#e8836b" },
    scene: "ilustrasi",
    greeting: "Halo, Keluarga dan Sahabat!",
    intro: "Kami punya kabar bahagia: dua tokoh utama cerita ini akan menikah, dan kamu diundang merayakannya.",
    quote: { text: "Cerita terbaik selalu dimulai dengan dua orang yang memilih berjalan berdua.", ref: "—" },
    story: ["Panel satu: bertemu di kedai kopi.", "Panel dua: lamaran dengan balon hati.", "Panel terakhir: hari bahagia kami!"],
    bank: "BRI",
  },
  // Taman Sage — bright morning garden.
  "taman-sage": {
    bride: { short: "Nadia", full: "Nadia Ayu Lestari, S.Pd.", father: "Bapak Hartono Lestari", mother: "Ibu Sri Wahyuni" },
    groom: { short: "Fikri", full: "Fikri Ramadhan, S.T.", father: "Bapak Ahmad Ramadhan", mother: "Ibu Dewi Anggraini" },
    daysAhead: 79,
    locationName: "Taman Bunga Nusantara",
    locationCity: "Cianjur",
    palette: { sky: ["#fbf7ee", "#e4ecd8"], sun: "#f2dfae", hills: ["#a8c3a0", "#6f8f6a", "#35523b"], silhouette: "#26382a", accent: "#d9a7a0" },
    scene: "sagegarden",
    story: ["Bertemu di taman kota saat piknik.", "Lamaran di bawah gerbang sulur.", "Menuju hari taman kami."],
    bank: "BCA",
  },
  // Noir Sinematik — premium film night.
  "noir-sinematik": {
    bride: { short: "Vania", full: "Vania Clarissa, S.Sn.", father: "Bapak Richard Clarissa", mother: "Ibu Margaret Wijaya" },
    groom: { short: "Reno", full: "Reno Aditama, M.M.", father: "Bapak Bambang Aditama", mother: "Ibu Ratna Sari" },
    daysAhead: 121,
    locationName: "Ballroom Hotel Kempinski",
    locationCity: "Jakarta Pusat",
    palette: { sky: ["#23232a", "#111114"], sun: "#e3cf9f", hills: ["#3a3a42", "#23232a", "#111114"], silhouette: "#f4efe6", accent: "#d6be8a" },
    scene: "noirfilm",
    greeting: "Salam Sejahtera",
    intro: "Dengan penuh sukacita, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
    quote: { text: "Setiap kisah cinta itu indah, tetapi kisah kami adalah favoritku.", ref: "—" },
    story: ["Adegan pertama: bertemu di festival film.", "Adegan lamaran di bawah lampu kota.", "Premiere hari bahagia kami."],
    bank: "Mandiri",
  },
  // Beludru Burgundy — classic velvet luxury.
  "beludru-burgundy": {
    bride: { short: "Aurelia", full: "Aurelia Maharani, S.H.", father: "Bapak Raden Mas Haryo", mother: "Ibu Raden Ayu Sekar" },
    groom: { short: "Dimas", full: "Dimas Prayoga, M.B.A.", father: "Bapak H. Prayoga Santoso", mother: "Ibu Hj. Aminah Santoso" },
    daysAhead: 108,
    locationName: "Gedung Sate Ballroom",
    locationCity: "Bandung",
    palette: { sky: ["#f6ebdd", "#e8d3b8"], sun: "#e8cf9a", hills: ["#8a4353", "#571c2a", "#3d1119"], silhouette: "#2b171b", accent: "#c6a15b" },
    scene: "velvetcurtain",
    greeting: "Salam Sejahtera",
    intro: "Dengan penuh sukacita dan rasa syukur, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
    quote: { text: "Cinta yang sejati tidak lekang oleh waktu; ia justru semakin dalam.", ref: "—" },
    story: ["Bertemu di konser musik klasik.", "Lamaran dalam balutan beludru.", "Menuju malam resepsi agung."],
    bank: "BCA",
  },
  // Pastel Seoul — Korean pastel, friendly.
  "pastel-seoul": {
    bride: { short: "Sasa", full: "Salsabila Putri, S.Ds.", father: "Bapak Bambang Putri", mother: "Ibu Dewi Lestari" },
    groom: { short: "Galih", full: "Galih Permana, S.Kom.", father: "Bapak Hadi Permana", mother: "Ibu Sari Wahyuni" },
    daysAhead: 58,
    locationName: "Kafe Sakura Kemang",
    locationCity: "Jakarta Selatan",
    palette: { sky: ["#fff9f5", "#fdeef2"], sun: "#f7d9a8", hills: ["#f3b8c6", "#d97b9c", "#a83e63"], silhouette: "#33313a", accent: "#7fa8d9" },
    scene: "seoulcafe",
    greeting: "Halo, Keluarga dan Sahabat!",
    intro: "Kabar bahagia dari kami: dua hati ini akan menikah, dan kami ingin merayakannya bersama orang-orang tersayang.",
    quote: { text: "Bersamamu, hari biasa pun terasa seperti adegan favorit.", ref: "—" },
    story: ["Foto pertama di kafe sakura.", "Lamaran dengan kartu foto.", "Menuju album hari bahagia."],
    bank: "BRI",
  },
  // Taman Kaca — glasshouse fairytale.
  "taman-kaca": {
    bride: { short: "Luna", full: "Luna Prameswari, S.Ars.", father: "Bapak Ir. Bambang Prameswari", mother: "Ibu Ratna Dewi" },
    groom: { short: "Arga", full: "Arga Nararya, S.T.", father: "Bapak Drs. Hendra Nararya", mother: "Ibu Maya Kusuma" },
    daysAhead: 92,
    locationName: "Rumah Kaca Kebun Raya",
    locationCity: "Bogor",
    palette: { sky: ["#fff8ee", "#eef3e2"], sun: "#f2dfae", hills: ["#a8bfa5", "#6f8f6a", "#42624c"], silhouette: "#2c3a30", accent: "#d8be8a" },
    scene: "glasshouse",
    story: ["Bertemu di rumah kaca kebun raya.", "Lamaran di antara tanaman gantung.", "Menuju hari kelopak jatuh."],
    bank: "BNI",
  },
  // Terakota Rustic — warm clay rustic.
  "terakota-rustic": {
    bride: { short: "Rara", full: "Rara Ayu Ningrum, S.P.", father: "Bapak Joko Ningrum", mother: "Ibu Ratna Sari" },
    groom: { short: "Bara", full: "Bara Aditya, S.T.", father: "Bapak Slamet Aditya", mother: "Ibu Endang Wahyuni" },
    daysAhead: 71,
    locationName: "Pendopo Terakota",
    locationCity: "Yogyakarta",
    palette: { sky: ["#f6ebdd", "#efdcc4"], sun: "#e8b07d", hills: ["#d9a37e", "#b56545", "#96482a"], silhouette: "#3d2a20", accent: "#c47b58" },
    scene: "clayarch",
    story: ["Bertemu di bengkel gerabah.", "Lamaran saat matahari terbenam.", "Menuju hari sehangat tanah."],
    bank: "Mandiri",
  },
};

function dummyData(version: string): InvitationData {
  const spec = DUMMIES[version] ?? DUMMIES.v1;
  const noPhoto = version === "monogram-sakinah";
  const date = spec.fixedDate
    ? new Date(`${spec.fixedDate}T12:00:00Z`)
    : new Date(Date.now() + spec.daysAhead * 864e5);
  const iso = spec.fixedDate ?? date.toISOString().slice(0, 10);
  const day = date.toLocaleDateString("id-ID", { weekday: "long", timeZone: "Asia/Jakarta" });
  const displayDate = date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  const makePhoto = (seed: number) =>
    spec.scene ? photo(spec.scene, spec.palette, seed) : legacyPhoto(spec.palette, seed);
  const couple = spec.photos?.couple ?? makePhoto(0);
  const bride = spec.photos?.bride ?? makePhoto(1);
  const groom = spec.photos?.groom ?? makePhoto(2);
  const gallery = (spec.photos?.gallery ?? [0, 1, 2, 3, 4, 5].map((i) => makePhoto(i))).map(
    (src, i) => ({ src, isLandscape: i % 2 === 1 })
  );
  return {
    couple: {
      bride: {
        shortName: spec.bride.short,
        fullName: spec.bride.full,
        label: spec.labelBride ?? "Putri dari",
        parents: { father: spec.bride.father, mother: spec.bride.mother },
        instagram: spec.instagramBride ?? { username: "", url: "" },
        photo: noPhoto ? "" : bride,
      },
      groom: {
        shortName: spec.groom.short,
        fullName: spec.groom.full,
        label: spec.labelGroom ?? "Putra dari",
        parents: { father: spec.groom.father, mother: spec.groom.mother },
        instagram: spec.instagramGroom ?? { username: "", url: "" },
        photo: noPhoto ? "" : groom,
      },
    },
    event: {
      date: iso,
      displayDate,
      day,
      locationName: spec.locationName,
      locationCity: spec.locationCity,
      mapsUrl: spec.mapsUrl ?? "",
      akad: { time: spec.akadTime ?? "08.00 WIB - Selesai" },
      resepsi: { time: spec.resepsiTime ?? "11.00 - 13.00 WIB" },
      livestream: spec.livestream ?? { time: "", url: "" },
    },
    media: spec.media ?? {
      // Trek demo publik: tanpa ini 20 template versi baru tidak
      // punya musik sama sekali di /demo. Kartu katalog tidak
      // mengunduhnya (audio tidak dirender di preview non-demo).
      music: "/fizah-hanif/music.mp3",
      heroVideo: "",
      logo: "",
      openingPhoto: noPhoto ? "" : couple,
      galleryVideo: "",
      qrBannerPhoto: "",
      quote: {
        text: spec.quote?.text ?? "Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya.",
        ref: spec.quote?.ref ?? "QS. Ar-Rum: 21",
        background: noPhoto ? "" : couple,
      },
      greetingText: spec.greeting ?? "Assalamu'alaikum Warahmatullahi Wabarakatuh",
      introText:
        spec.intro ??
        "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
      ogImage: "",
      story: (spec.story ?? [
        "Pertemuan pertama kami di kota ini.",
        "Hari lamaran yang membahagiakan.",
        "Menuju hari bahagia kami.",
      ]).map((subtitle, i) => ({
        src: noPhoto ? "" : gallery[i].src,
        subtitle,
      })),
      gallery: noPhoto ? [] : gallery,
    },
    payment: spec.payment ?? [
      {
        id: "catalog-preview-payment",
        bank: spec.bank,
        holderName: spec.bride.full.replace(/,.*$/, ""),
        accountNumber: "1234567890",
        isQris: false,
        isAddress: false,
        address: "",
        images: {},
      },
    ],
  };
}


/** Render satu template dalam mode pratinjau (kiriman tamu mati). */
function renderTemplate(
  v: string,
  data: InvitationData,
  opened: boolean,
  onOpenedChange?: (opened: boolean) => void,
  demo = false
) {
  return (
    v === "sogan-keraton" ? (
  <TemplateSoganKeraton data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "priangan-teduh" ? (
  <TemplatePrianganTeduh data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "songket-minang" ? (
  <TemplateSongketMinang data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "kamboja-bali" ? (
  <TemplateKambojaBali data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "ulos-danau" ? (
  <TemplateUlosDanau data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "pucuk-melayu" ? (
  <TemplatePucukMelayu data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "mihrab-zamrud" ? (
  <TemplateMihrabZamrud data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "hong-emas" ? (
  <TemplateHongEmas data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "surat-sepia" ? (
  <TemplateSuratSepia data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "kapel-putih" ? (
  <TemplateKapelPutih data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "angin-samudra" ? (
  <TemplateAnginSamudra data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "ilustrasi-berdua" ? (
  <TemplateIlustrasiBerdua data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "taman-sage" ? (
  <TemplateTamanSage data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "noir-sinematik" ? (
  <TemplateNoirSinematik data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "beludru-burgundy" ? (
  <TemplateBeludruBurgundy data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "pastel-seoul" ? (
  <TemplatePastelSeoul data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "taman-kaca" ? (
  <TemplateTamanKaca data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "terakota-rustic" ? (
  <TemplateTerakotaRustic data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "editorial-gading" ? (
  <TemplateEditorialGading data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "monogram-sakinah" ? (
  <TemplateMonogramSakinah data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : v === "v4" ? (
  <TemplateV4 data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
) : (
  <TemplateV1 data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} />
)
  );
}

/**
 * Undangan demo publik: dummy katalog (V1/V4 meniru undangan live
 * Fizah & Hanif / raymond-lusi — aset persis live, hanya nama, nomor
 * HP, bank, alamat/lokasi, dan IG yang dummy), mode pratinjau
 * sehingga RSVP/ucapan tidak pernah terkirim. Template
 * Tembus Ambang (Taman Kaca/Sage) memainkan animasi pembukanya
 * sungguhan di demo; kartu katalog tetap statik-inert.
 */
export function DemoInvitation({ version }: { version: string }) {
  const v = version.toLowerCase();
  const [opened, setOpened] = useState(false);
  const [data] = useState<InvitationData>(() => {
    const dummy = dummyData(v);
    // V1/V4: kartu amplop struktur live dengan isi bank/alamat dummy
    // tetap tampil seperti undangan live; demo lain amplop kosong.
    return v === "v1" || v === "v4" ? dummy : { ...dummy, payment: [] };
  });
  return (
    <div
      style={{
        minHeight: "100dvh",
        // position + zIndex membuat pembungkus ini stacking context:
        // video background V1/V4 (.fixed-bg-video, z-index: -1) lalu
        // melukis DI ATAS latar hijau pembungkus tetapi tetap di
        // bawah konten undangan, seperti di halaman tamu asli yang
        // tidak punya pembungkus berlatar. Tanpa ini latar hijau
        // menutupi video di seluruh demo (video hanya terlihat di
        // strip bawah setelah pembungkus berakhir).
        position: "relative",
        zIndex: 0,
        background:
          "radial-gradient(90% 60% at 50% 0%, rgba(217,184,120,0.22), transparent 60%), linear-gradient(180deg, #173524, #0f2a1c 55%, #173524)",
      }}
    >
    <div
      style={{
        maxWidth: 430,
        margin: "0 auto",
        position: "relative",
        boxShadow: "0 0 70px rgba(0,0,0,0.5)",
      }}
    >
      {renderTemplate(v, data, opened, setOpened, true)}
      <div
        role="note"
        style={{
          position: "fixed",
          left: "50%",
          transform: "translateX(-50%)",
          bottom: 10,
          zIndex: 9999,
          display: "flex",
          gap: 10,
          alignItems: "center",
          maxWidth: "calc(100vw - 24px)", whiteSpace: "nowrap",
          padding: "7px 12px",
          borderRadius: 999,
          background: "rgba(1, 57, 168, 0.94)",
          color: "#ffffff",
          fontSize: 11.5,
          fontWeight: 600,
          boxShadow: "0 10px 30px rgba(1, 40, 120, 0.35)",
          textAlign: "center",
          lineHeight: 1.35,
        }}
      >
        <span>
          {"Contoh · data fiktif · RSVP & ucapan tidak dikirim"}
        </span>
        <Link href="/katalog" style={{ color: "#ffffff", textDecoration: "underline" }}>
          Katalog
        </Link>
      </div>
    </div>
    </div>
  );
}

export default function CatalogPreview({ version }: { version: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0.72);
  const v = version.toLowerCase();
  const [data] = useState(() => dummyData(v));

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
      { rootMargin: "120px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Templates are designed for a ~390px phone column; render them at
  // that width and scale the stage to the card so typography keeps
  // phone proportions at every breakpoint.
  useEffect(() => {
    // Measure the inner screen, not the outer phone frame: the frame's
    // 9px bezel padding on each side is not part of the visible screen,
    // so scaling to the frame width pushed the stage 18px too wide,
    // shifting content right and clipping the countdown.
    const el = screenRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setScale(el.clientWidth / STAGE_W);
    });
    ro.observe(el);
    setScale(el.clientWidth / STAGE_W);
    return () => ro.disconnect();
  }, []);

  return (
    <div className={styles.catalogPhone} ref={frameRef} aria-hidden="true">
      <div className={styles.catalogScreen} ref={screenRef}>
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
            {renderTemplate(v, data, false)}
          </div>
        ) : (
          <div className={styles.catalogSkeleton}>
            <span className={styles.catalogSkeletonNames}>{(DUMMIES[v] ?? DUMMIES.v1).bride.short} &amp; {(DUMMIES[v] ?? DUMMIES.v1).groom.short}</span>
            <span className={styles.catalogSkeletonHint}>Memuat pratinjau…</span>
          </div>
        )}
      </div>
    </div>
  );
}
