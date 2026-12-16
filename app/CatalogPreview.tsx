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
import dynamic from "next/dynamic";
import type { InvitationData } from "@/lib/invitation-data";
import styles from "./page.module.css";

const TemplateV1 = dynamic(() => import("@/components/TemplateV1"), { ssr: false });
const TemplateV2 = dynamic(() => import("@/components/TemplateV2"), { ssr: false });
const TemplateV3 = dynamic(() => import("@/components/TemplateV3"), { ssr: false });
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

const STAGE_W = 390;
const STAGE_H = 640;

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
  | "mihrab" | "hong" | "sepia" | "kapel" | "samudra" | "ilustrasi";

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
  dressCode?: { colors: string[]; note: string };
  greeting?: string;
  intro?: string;
  quote?: { text: string; ref: string };
  story?: [string, string, string];
};

/** Realistic fictional showcase data, distinct per template character. */
const DUMMIES: Record<string, DummySpec> = {
  // Sage Romantis — light sage garden feel.
  v1: {
    bride: { short: "Alya", full: "Alya Prameswari, S.Pd.", father: "Bapak Hartono Wijaya", mother: "Ibu Sri Rahayu" },
    groom: { short: "Bima", full: "Bima Aditama, S.T.", father: "Bapak Bambang Sutrisno", mother: "Ibu Dewi Lestari" },
    daysAhead: 84,
    locationName: "Pendopo Taman Sari",
    locationCity: "Yogyakarta",
    palette: { sky: ["#eef4e6", "#c9dcbc"], sun: "#f4e3b2", hills: ["#a8c3a0", "#7d9f74", "#4c6b4f"], silhouette: "#2c4630", accent: "#d9a7b0" },
    bank: "BCA",
  },
  // Zamrud Klasik — emerald + cream, formal.
  v2: {
    bride: { short: "Nadia", full: "Nadia Zahra, S.E.", father: "Bapak Muhammad Ridwan", mother: "Ibu Fatimah Az-Zahra" },
    groom: { short: "Rizky", full: "Rizky Ramadhan, S.Kom.", father: "Bapak H. Ahmad Fauzi", mother: "Ibu Hj. Nur Hidayah" },
    daysAhead: 112,
    locationName: "Gedung Graha Zamrud",
    locationCity: "Semarang",
    palette: { sky: ["#f6f1e2", "#d9e4cf"], sun: "#e8cf8f", hills: ["#5b8a72", "#2d6a4f", "#1b4332"], silhouette: "#10281c", accent: "#c9a96e" },
    bank: "Mandiri",
  },
  // Krem Minimalis — bright cream, soft and airy.
  v3: {
    bride: { short: "Sekar", full: "Sekar Ayu Lestari, S.Ars.", father: "Bapak Joko Prasetyo", mother: "Ibu Ratna Sari" },
    groom: { short: "Dimas", full: "Dimas Aryo Nugroho, S.T.", father: "Bapak Slamet Riyadi", mother: "Ibu Endang Wahyuni" },
    daysAhead: 63,
    locationName: "Aula Krem Atelier",
    locationCity: "Bandung",
    palette: { sky: ["#fdf8ee", "#f3e5cf"], sun: "#f7d9a8", hills: ["#e6d3ae", "#cbb489", "#9a7f52"], silhouette: "#5d4a2a", accent: "#b7c9a8" },
    bank: "BNI",
  },
  // Emerald Premium — deep emerald evening.
  v4: {
    bride: { short: "Laras", full: "Larasati Maharani, S.H.", father: "Bapak Raden Mas Soedjono", mother: "Ibu Raden Ayu Kartika" },
    groom: { short: "Fajar", full: "Fajar Nugraha, M.M.", father: "Bapak H. Bambang Hermawan", mother: "Ibu Hj. Siti Aminah" },
    daysAhead: 140,
    locationName: "Ballroom Emerald Palace",
    locationCity: "Jakarta Selatan",
    palette: { sky: ["#123527", "#0b2e1c"], sun: "#e9d8a6", hills: ["#1b4332", "#14532d", "#081f14"], silhouette: "#04120b", accent: "#c9a96e" },
    bank: "BRI",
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
    dressCode: { colors: ["#52624f", "#b99b5f", "#f7f2e9"], note: "Gading dan sage — rapi seperti halaman majalah." },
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
    dressCode: { colors: ["#2f5d50", "#be9a5e", "#faf6ee"], note: "Busana sopan bernuansa hijau sakinah dan krem." },
    story: ["Taaruf yang dijaga adab.", "Khitbah dengan restu kedua keluarga.", "Menuju akad yang sakinah."],
    bank: "BSI",
  },
  // Sogan Keraton — Javanese sogan brown, cream, gold.
  "sogan-keraton": {
    bride: { short: "Raras", full: "Raras Ayu Kusumawati, S.Sn.", father: "Bapak Raden Mas Haryo Kusumo", mother: "Ibu Raden Ayu Sekar Wangi" },
    groom: { short: "Galih", full: "Galih Pramudya, S.T.", father: "Bapak Ir. Bambang Pramudya", mother: "Ibu Sri Wahyuni" },
    daysAhead: 91,
    locationName: "Pendopo Agung Tamansari",
    locationCity: "Yogyakarta",
    palette: { sky: ["#f4e8d4", "#e2cda6"], sun: "#e8cf8f", hills: ["#b08954", "#7d5a33", "#4e351d"], silhouette: "#2e1f12", accent: "#c19a49" },
    scene: "joglo",
    dressCode: { colors: ["#4e351d", "#c19a49", "#f4e8d4"], note: "Sogan dan emas — batik atau busana cokelat klasik dipersilakan." },
    story: ["Bertemu di pendopo pada sore sogan.", "Lamaran dengan tata cara keluarga.", "Menuju pawiwahan kami."],
    bank: "BCA",
  },
  // Priangan Teduh — Sundanese mountain green.
  "priangan-teduh": {
    bride: { short: "Sinta", full: "Sinta Dewi Anggraini, S.Pd.", father: "Bapak Drs. Asep Hidayat", mother: "Ibu Euis Komariah" },
    groom: { short: "Asep", full: "Asep Saepudin, S.Kom.", father: "Bapak H. Dedi Supriadi", mother: "Ibu Hj. Tuti Alawiyah" },
    daysAhead: 70,
    locationName: "Saung Angklung Udjo",
    locationCity: "Bandung",
    palette: { sky: ["#f7f0df", "#dce8cf"], sun: "#f2d492", hills: ["#8fb996", "#4e7d5c", "#2c4f38"], silhouette: "#1c3325", accent: "#d9b45b" },
    scene: "terraces",
    dressCode: { colors: ["#2c4f38", "#d9b45b", "#f7f0df"], note: "Hijau pegunungan dan krem — teduh seperti Priangan." },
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
    dressCode: { colors: ["#6e1423", "#d4af37", "#f7ead2"], note: "Marun dan emas — semarak baralek." },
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
    palette: { sky: ["#faf5ea", "#f0e2c4"], sun: "#f7d9a8", hills: ["#a9c6a4", "#5d8a66", "#33513c"], silhouette: "#22392a", accent: "#e8b4b8" },
    scene: "splitgate",
    dressCode: { colors: ["#33513c", "#e8b4b8", "#faf5ea"], note: "Putih pasir dan hijau daun — segar tropis." },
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
    dressCode: { colors: ["#8c2b2e", "#315c6b", "#f3e7d3"], note: "Merah ulos dan biru danau — hangat dan berani." },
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
    dressCode: { colors: ["#175c46", "#c8a24a", "#f8f1df"], note: "Zamrud dan emas — anggun Melayu." },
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
    dressCode: { colors: ["#14532d", "#c9a45c", "#f8f3e7"], note: "Busana sopan zamrud, emas lembut, dan gading." },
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
    dressCode: { colors: ["#a31621", "#d4af37", "#fff6e5"], note: "Merah keberuntungan dan emas — meriah dan anggun." },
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
    dressCode: { colors: ["#7a3b3b", "#a98a54", "#e8dcc4"], note: "Sepia dan burgundy pudar — sentuhan vintage dipersilakan." },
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
    dressCode: { colors: ["#7c8da6", "#cbb27a", "#ffffff"], note: "Putih, biru abu, dan emas pucat — terang dan khidmat." },
    greeting: "Salam Sejahtera",
    intro: "Atas kasih dan penyertaan Tuhan, kami bermaksud menyelenggarakan pemberkatan pernikahan putra-putri kami.",
    quote: { text: "Kasih itu sabar, kasih itu murah hati; ia tidak cemburu, tidak memegahkan diri, dan tidak sombong.", ref: "1 Korintus 13:4" },
    story: ["Bertemu dalam pelayanan yang sama.", "Lamaran di hadapan keluarga.", "Menuju pemberkatan kami."],
    bank: "BCA",
  },
  // Angin Samudra — pantai modern, sea blue and sand.
  "angin-samudra": {
    bride: { short: "Nayla", full: "Nayla Zahra Kamila, S.Par.", father: "Bapak H. Kamiludin", mother: "Ibu Hj. Ratna Sari" },
    groom: { short: "Raka", full: "Raka Aditya Pradana, S.T.", father: "Bapak Ir. Aditya Pradana", mother: "Ibu Maya Kusuma" },
    daysAhead: 118,
    locationName: "Pantai Jimbaran",
    locationCity: "Badung, Bali",
    palette: { sky: ["#fbffff", "#d9eef2"], sun: "#f7d9a8", hills: ["#7fb6c4", "#1f5f73", "#123f4e"], silhouette: "#173a47", accent: "#e39a7b" },
    scene: "samudra",
    dressCode: { colors: ["#1f5f73", "#e39a7b", "#ead9b8"], note: "Biru laut, koral, dan pasir — santai tepi pantai." },
    story: ["Bertemu saat matahari terbenam di pantai.", "Lamaran di atas perahu kecil.", "Berlayar menuju hari bahagia."],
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
    dressCode: { colors: ["#4e7a5a", "#e8836b", "#e9c46a"], note: "Warna cerah terkendali — santai dan ceria." },
    greeting: "Halo, Keluarga dan Sahabat!",
    intro: "Kami punya kabar bahagia: dua tokoh utama cerita ini akan menikah, dan kamu diundang merayakannya.",
    quote: { text: "Cerita terbaik selalu dimulai dengan dua orang yang memilih berjalan berdua.", ref: "—" },
    story: ["Panel satu: bertemu di kedai kopi.", "Panel dua: lamaran dengan balon hati.", "Panel terakhir: hari bahagia kami!"],
    bank: "BRI",
  },
};

function dummyData(version: string): InvitationData {
  const spec = DUMMIES[version] ?? DUMMIES.v1;
  const noPhoto = version === "monogram-sakinah";
  const date = new Date(Date.now() + spec.daysAhead * 864e5);
  const iso = date.toISOString().slice(0, 10);
  const day = date.toLocaleDateString("id-ID", { weekday: "long" });
  const displayDate = date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const makePhoto = (seed: number) =>
    spec.scene ? photo(spec.scene, spec.palette, seed) : legacyPhoto(spec.palette, seed);
  const couple = makePhoto(0);
  const bride = makePhoto(1);
  const groom = makePhoto(2);
  const gallery = [0, 1, 2, 3, 4, 5].map((i) => ({
    src: makePhoto(i),
    isLandscape: i % 2 === 1,
  }));
  return {
    couple: {
      bride: {
        shortName: spec.bride.short,
        fullName: spec.bride.full,
        label: "Putri dari",
        parents: { father: spec.bride.father, mother: spec.bride.mother },
        instagram: { username: "", url: "" },
        photo: noPhoto ? "" : bride,
      },
      groom: {
        shortName: spec.groom.short,
        fullName: spec.groom.full,
        label: "Putra dari",
        parents: { father: spec.groom.father, mother: spec.groom.mother },
        instagram: { username: "", url: "" },
        photo: noPhoto ? "" : groom,
      },
    },
    event: {
      date: iso,
      displayDate,
      day,
      locationName: spec.locationName,
      locationCity: spec.locationCity,
      mapsUrl: "",
      akad: { time: "08.00 WIB - Selesai" },
      resepsi: { time: "11.00 - 13.00 WIB" },
      livestream: { time: "", url: "" },
    },
    media: {
      music: "",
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
    dressCode: spec.dressCode,
    payment: [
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
      { rootMargin: "600px 0px" }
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
            {v === "sogan-keraton" ? (
              <TemplateSoganKeraton data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "priangan-teduh" ? (
              <TemplatePrianganTeduh data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "songket-minang" ? (
              <TemplateSongketMinang data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "kamboja-bali" ? (
              <TemplateKambojaBali data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "ulos-danau" ? (
              <TemplateUlosDanau data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "pucuk-melayu" ? (
              <TemplatePucukMelayu data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "mihrab-zamrud" ? (
              <TemplateMihrabZamrud data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "hong-emas" ? (
              <TemplateHongEmas data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "surat-sepia" ? (
              <TemplateSuratSepia data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "kapel-putih" ? (
              <TemplateKapelPutih data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "angin-samudra" ? (
              <TemplateAnginSamudra data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "ilustrasi-berdua" ? (
              <TemplateIlustrasiBerdua data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "editorial-gading" ? (
              <TemplateEditorialGading data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "monogram-sakinah" ? (
              <TemplateMonogramSakinah data={data} slug="pratinjau-katalog" preview previewOpened />
            ) : v === "v2" ? (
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
            <span className={styles.catalogSkeletonNames}>{(DUMMIES[v] ?? DUMMIES.v1).bride.short} &amp; {(DUMMIES[v] ?? DUMMIES.v1).groom.short}</span>
            <span className={styles.catalogSkeletonHint}>Memuat pratinjau…</span>
          </div>
        )}
      </div>
    </div>
  );
}
