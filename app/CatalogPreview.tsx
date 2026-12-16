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
  | "gonjong" | "splitgate" | "lake" | "rebung";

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

const stars = (color: string, seed: number) =>
  Array.from({ length: 26 }, (_, i) => {
    const x = (i * 173 + seed * 61) % 800;
    const y = (i * 97 + seed * 43) % 520;
    const r = 2 + ((i * 7 + seed) % 3);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${0.35 + ((i + seed) % 4) * 0.16}"/>`;
  }).join("");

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
    const el = frameRef.current;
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
