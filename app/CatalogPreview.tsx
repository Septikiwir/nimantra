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
  hills: [string, string, string];
  silhouette: string;
  accent: string;
};

/**
 * Scenic dummy "photo" as a base64 SVG data URI. Base64 keeps the URI
 * valid everywhere templates use it — unquoted CSS url(), next/image,
 * and plain <img> — unlike the previous utf8 URI whose rgba(...)
 * parentheses broke CSS url() parsing and blanked the photos.
 * Still zero Supabase Storage media (no egress).
 */
const photo = (palette: Palette, seed = 0) => {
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
  const couple = photo(spec.palette, 0);
  const bride = photo(spec.palette, 1);
  const groom = photo(spec.palette, 2);
  const gallery = [0, 1, 2, 3, 4, 5].map((i) => ({
    src: photo(spec.palette, i),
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
        text: "Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya.",
        ref: "QS. Ar-Rum: 21",
        background: noPhoto ? "" : couple,
      },
      greetingText: "Assalamu'alaikum Warahmatullahi Wabarakatuh",
      introText:
        "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.",
      ogImage: "",
      story: [
        { src: noPhoto ? "" : gallery[0].src, subtitle: "Pertemuan pertama kami di kota ini." },
        { src: noPhoto ? "" : gallery[1].src, subtitle: "Hari lamaran yang membahagiakan." },
        { src: noPhoto ? "" : gallery[2].src, subtitle: "Menuju hari bahagia kami." },
      ],
      gallery: noPhoto ? [] : gallery,
    },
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
