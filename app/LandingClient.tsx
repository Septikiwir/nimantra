"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import type { LandingContent } from "@/lib/landing-content";
import CatalogGrid from "./CatalogGrid";
import { publicSignupEnabled } from "@/lib/onboarding";
import { LandingCta, LandingFaqSection, LandingFooter, LandingNav, useWhatsapp } from "./LandingChrome";
import styles from "./page.module.css";
import { motionSafeScrollBehavior, prefersReducedMotion } from "@/lib/use-dialog";

const OPS_TABS = [
  {
    title: "RSVP Tamu",
    description: "Pantau daftar tamu yang hadir, jumlah pax, dan status konfirmasi langsung tanpa rekap manual.",
    href: "/#fitur",
    mockTitle: "Status Kehadiran Tamu",
    mockRows: [
      { label: "Keluarga Besar Mempelai", status: "Hadir (6 orang)" },
      { label: "Rekan Kantor Jakarta", status: "Hadir (2 orang)" },
      { label: "Sahabat Kuliah", status: "Menunggu konfirmasi" },
    ],
  },
  {
    title: "Buku Ucapan & Doa",
    description: "Tamu mengirim doa dan ucapan hangat langsung di halaman undangan dengan tampilan rapi.",
    href: "/#fitur",
    mockTitle: "Ucapan Terbaru Tamu",
    mockRows: [
      { label: "“Selamat menempuh hidup baru!”", status: "Rina & Dimas" },
      { label: "“Semoga sakinah mawaddah warahmah.”", status: "Keluarga Budi" },
      { label: "“Lancar sampai hari H ya!”", status: "Nadia Putri" },
    ],
  },
  {
    title: "Amplop Digital & QRIS",
    description: "Tampilkan QRIS dan nomor rekening dengan salin sekali klik agar tanda kasih lebih praktis.",
    href: "/#fitur",
    mockTitle: "Amplop Digital Siap Pakai",
    mockRows: [
      { label: "QRIS Amplop", status: "Siap dipindai" },
      { label: "Transfer Bank BCA / Mandiri", status: "Salin 1 klik" },
      { label: "Alamat Kirim Kado", status: "Terintegrasi peta" },
    ],
  },
  {
    title: "Link Nama Tamu Personal",
    description: "Setiap undangan dapat membawa nama tamu masing-masing di sampul pembuka secara otomatis.",
    href: "/katalog",
    mockTitle: "Personalisasi Tautan",
    mockRows: [
      { label: "?to=Bapak+Hendra+Sekeluarga", status: "Tampil di sampul" },
      { label: "?to=Tim+Design+Studio", status: "Siap kirim WA" },
      { label: "nimantra.vercel.app/alya-bima", status: "Tautan pendek" },
    ],
  },
];

const REV_TABS = [
  {
    title: "24 Tema Pilihan",
    description: "Mulai dari Adat Nusantara, Modern Minimalis, Floral Romantis, hingga Noir Sinematik.",
    href: "/katalog",
    mockTitle: "Pilihan Koleksi Tema",
    mockRows: [
      { label: "Sogan Keraton & Kamboja Bali", status: "Adat" },
      { label: "Editorial Gading & Monogram", status: "Modern" },
      { label: "Noir Sinematik & Taman Kaca", status: "Luxury" },
    ],
  },
  {
    title: "Musik & Video Latar",
    description: "Lengkapi momen pembuka dengan lagu pilihan dan cuplikan video prewedding yang ringan diputar.",
    href: "/katalog",
    mockTitle: "Audio & Media Optimal",
    mockRows: [
      { label: "Putar Otomatis Saat Buka Undangan", status: "Aktif" },
      { label: "Kompresi WebP & MP4 Cepat", status: "Hemat kuota tamu" },
      { label: "Kontrol Mute / Unmute", status: "Selalu tersedia" },
    ],
  },
  {
    title: "Peta & Simpan Kalender",
    description: "Arahkan tamu ke lokasi akad dan resepsi lewat Google Maps serta pengingat kalender otomatis.",
    href: "/#fitur",
    mockTitle: "Navigasi Acara Akurat",
    mockRows: [
      { label: "Google Maps Pin Lokasi", status: "1 klik navigasi" },
      { label: "Simpan ke Google Calendar", status: "Akad & Resepsi" },
      { label: "Hitung Mundur Zona Waktu WIB", status: "Real-time" },
    ],
  },
  {
    title: "Pratinjau Katalog Langsung",
    description: "Uji tampilan dan alur setiap template langsung di ponsel sebelum memilih desain akhir.",
    href: "/katalog",
    mockTitle: "Demo Interaktif Tanpa Daftar",
    mockRows: [
      { label: "Pratinjau Skala Mobile Asli", status: "Langsung di katalog" },
      { label: "Filter Kategori", status: "Sesuai tema" },
      { label: "Konsultasi Penyesuaian", status: "Via form konsultasi" },
    ],
  },
];

const CATEGORY_CARDS = [
  { title: "Adat Nusantara", query: "Adat", image: "/categories/adat-nusantara.jpg", bg: "#2b1d12" },
  { title: "Modern Minimalis", query: "Modern", image: "/categories/modern-minimalis.jpg", bg: "#1e293b" },
  { title: "Floral Romantis", query: "Floral", image: "/categories/floral-romantis.jpg", bg: "#2c4630" },
  { title: "Luxury & Sinematik", query: "Luxury", image: "/categories/luxury-sinematik.jpg", bg: "#18181b" },
  { title: "Islami & Syar'i", query: "Islami & Syar'i", image: "/categories/islami-syari.jpg", bg: "#0c3527" },
  { title: "Klasik & Vintage", query: "Klasik", image: "/categories/klasik-vintage.jpg", bg: "#3d2c1e" },
];

const SHOWCASE_HIGHLIGHTS = [
  {
    pill: "Dibantu Tim Nimantra",
    title: "Proses cepat tanpa perlu paham desain atau coding.",
    quote: "Cukup kirim teks, foto, dan detail acara via WhatsApp—semua tata letak langsung disiapkan rapi.",
  },
  {
    pill: "RSVP & Ucapan",
    title: "Data kehadiran dan ucapan tamu tersimpan terpusat.",
    quote: "Tamu mengisi kehadiran dalam detik, tanpa wajib login atau install aplikasi tambahan.",
  },
  {
    pill: "QRIS & Rekening",
    title: "Amplop digital aman dengan tombol salin cepat.",
    quote: "Mendukung gambar QRIS pribadi serta rekening bank dan e-wallet langsung atas nama mempelai.",
  },
  {
    pill: "24 Tema Kurasi",
    title: "Dari adat Jawa, Bali, Minang hingga editorial modern.",
    quote: "Setiap desain dioptimalkan agar tajam di ponsel dan ringan dibuka di berbagai koneksi.",
  },
];

const ECOSYSTEM_ROWS = [
  [
    { src: "/icons/whatsapp.svg", label: "WhatsApp" },
    { src: "/icons/google-maps.svg", label: "Google Maps" },
    { src: "/icons/google-calendar.svg", label: "Google Calendar" },
    { src: "/icons/spotify.svg", label: "Spotify" },
    { src: "/icons/instagram-color.svg", label: "Instagram" },
  ],
  [
    { src: "/icons/youtube.svg", label: "YouTube" },
    { src: "/icons/tiktok.svg", label: "TikTok" },
    { src: "/icons/google-photos.svg", label: "Google Photos" },
    { src: "/icons/google-drive.svg", label: "Google Drive" },
    { src: "/icons/gmail.svg", label: "Gmail" },
  ],
  [
    { src: "/icons/visa.svg", label: "Visa" },
    { src: "/icons/mastercard.svg", label: "Mastercard" },
    { src: "/icons/cloudflare.svg", label: "Cloudflare" },
    { src: "/icons/nextjs.svg", label: "Next.js" },
    { src: "/icons/supabase.svg", label: "Supabase" },
  ],
  [
    { src: "/icons/vercel.svg", label: "Vercel" },
    { src: "/icons/apple.svg", label: "Apple" },
    { src: "/icons/telegram.svg", label: "Telegram" },
    { src: "/icons/facebook.svg", label: "Facebook" },
    { src: "/icons/pinterest.svg", label: "Pinterest" },
  ],
] as const;

const BEST_CHOICE_STARBURST = Array.from({ length: 40 }, (_, i) => {
  const angle = (i * Math.PI) / 20 - Math.PI / 2;
  const radius = i % 2 === 0 ? 47 : 39.5;
  const x = (50 + radius * Math.cos(angle)).toFixed(2);
  const y = (50 + radius * Math.sin(angle)).toFixed(2);
  return `${i === 0 ? "M" : "L"}${x} ${y}`;
}).join(" ") + " Z";

function ShowcaseCardIllustration({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg viewBox="0 0 280 92" fill="none" className={styles.hAccordionIllusSvg} aria-hidden="true">
        <rect x="2" y="14" width="76" height="62" rx="10" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.35)" />
        <path d="M16 34h48M16 46h34" stroke="rgba(255,255,255,0.85)" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="62" cy="58" r="6" fill="#fcffc4" />
        <path d="M84 45h16m-4-4 4 4-4 4" stroke="rgba(255,255,255,0.8)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="106" y="14" width="76" height="62" rx="10" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.45)" />
        <rect x="120" y="26" width="48" height="22" rx="5" stroke="rgba(255,255,255,0.75)" />
        <path d="M120 60h38" stroke="#daffe3" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M188 45h16m-4-4 4 4-4 4" stroke="rgba(255,255,255,0.8)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="210" y="14" width="68" height="62" rx="10" fill="rgba(255,255,255,0.22)" stroke="#ffffff" />
        <path d="M234 44l7 7 15-16" stroke="#fcffc4" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg viewBox="0 0 280 92" fill="none" className={styles.hAccordionIllusSvg} aria-hidden="true">
        <rect x="2" y="8" width="184" height="34" rx="10" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.4)" />
        <circle cx="22" cy="25" r="8" fill="#daffe3" />
        <path d="M38 22h86M38 30h56" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
        <rect x="26" y="50" width="198" height="34" rx="10" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.55)" />
        <circle cx="46" cy="67" r="8" fill="#fcffc4" />
        <path d="M62 64h96M62 72h64" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <rect x="200" y="12" width="76" height="30" rx="15" fill="#fff" />
        <text x="238" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0139a8" fontFamily="Arial, sans-serif">+128 Hadir</text>
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg viewBox="0 0 280 92" fill="none" className={styles.hAccordionIllusSvg} aria-hidden="true">
        <rect x="2" y="8" width="74" height="76" rx="12" fill="rgba(255,255,255,0.95)" />
        <rect x="14" y="20" width="20" height="20" rx="3" stroke="#021d55" strokeWidth="2.4" />
        <rect x="44" y="20" width="20" height="20" rx="3" stroke="#021d55" strokeWidth="2.4" />
        <rect x="14" y="50" width="20" height="20" rx="3" stroke="#021d55" strokeWidth="2.4" />
        <path d="M44 50h8v8h-8zM56 50h8v8h-8zM44 62h8v8h-8zM56 62h8v8h-8z" fill="#0156fc" />
        <rect x="92" y="12" width="184" height="68" rx="12" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.45)" />
        <rect x="108" y="26" width="26" height="18" rx="4" fill="#fcffc4" />
        <path d="M108 58h96M108 66h64" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 92" fill="none" className={styles.hAccordionIllusSvg} aria-hidden="true">
      <rect x="12" y="14" width="66" height="70" rx="10" transform="rotate(-6 12 14)" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.45)" />
      <rect x="96" y="8" width="70" height="74" rx="10" fill="rgba(255,255,255,0.24)" stroke="#ffffff" />
      <path d="M112 70V42a19 19 0 0 1 38 0v28" stroke="#fcffc4" strokeWidth="1.6" />
      <rect x="184" y="14" width="66" height="70" rx="10" transform="rotate(6 184 14)" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.45)" />
      <circle cx="131" cy="36" r="6" fill="#fcffc4" />
    </svg>
  );
}

function ShowcaseScrollCard({
  item,
  index,
  total,
  progress,
  onSelect,
}: {
  item: (typeof SHOWCASE_HIGHLIGHTS)[number];
  index: number;
  total: number;
  progress: MotionValue<number>;
  onSelect: () => void;
}) {
  const stops = Array.from({ length: total }, (_, idx) => idx / Math.max(1, total - 1));
  const flexValues = stops.map((_, idx) => (idx === index ? 2.8 : 1));
  const bgValues = stops.map((_, idx) => (idx === index ? "#0156fc" : "#021d55"));
  const quoteOpacities = stops.map((_, idx) => (idx === index ? 1 : 0));
  const quoteYs = stops.map((_, idx) => (idx === index ? 0 : 12));

  const flexGrow = useTransform(progress, stops, flexValues);
  const backgroundColor = useTransform(progress, stops, bgValues);
  const quoteOpacity = useTransform(progress, stops, quoteOpacities);
  const quoteY = useTransform(progress, stops, quoteYs);
  const illusScale = useTransform(progress, stops, stops.map((_, idx) => (idx === index ? 1 : 0.92)));

  return (
    <motion.button
      type="button"
      className={styles.hAccordionCard}
      style={{ flexGrow, backgroundColor }}
      onClick={onSelect}
    >
      <span className={styles.hAccordionPill}>{item.pill}</span>
      <div>
        <h3 className={styles.hAccordionTitle}>{item.title}</h3>
        <motion.p
          className={styles.hAccordionQuote}
          style={{ opacity: quoteOpacity, y: quoteY }}
        >
          {item.quote}
        </motion.p>
      </div>
      <motion.div
        className={styles.hAccordionIllus}
        style={{ opacity: quoteOpacity, y: quoteY, scale: illusScale }}
      >
        <ShowcaseCardIllustration index={index} />
      </motion.div>
      <span className={styles.hAccordionNotch} aria-hidden="true">
        <span className={styles.hAccordionPlay}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
          </svg>
        </span>
      </span>
    </motion.button>
  );
}

function CircularTimerRing() {
  return (
    <svg className={styles.switcherRing} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" />
      <circle
        className={styles.switcherRingFill}
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeDasharray="56.55"
        strokeDashoffset="56.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

type SwitcherTabItem = {
  title: string;
  description: string;
  mockTitle: string;
  mockRows: Array<{ label: string; status: string }>;
};

function SwitcherPreviewScreen({
  eyebrow,
  mockTitle,
  mockRows,
  pillTone,
}: {
  eyebrow: string;
  mockTitle: string;
  mockRows: Array<{ label: string; status: string }>;
  pillTone: "ok" | "blue";
}) {
  const pillClass = pillTone === "ok" ? styles.bentoPillOk : styles.bentoPillBlue;
  return (
    <div className={styles.folderScreen}>
      <p className={styles.eyebrow} style={{ marginBottom: 12 }}>
        <span className={styles.eyebrowDot} /> {eyebrow}
      </p>
      <h4 className={styles.folderScreenTitle}>{mockTitle}</h4>
      {mockRows.map((row) => (
        <div key={row.label} className={styles.bentoRow}>
          <span className={styles.bentoRowLabel}>{row.label}</span>
          <span className={pillClass}>{row.status}</span>
        </div>
      ))}
    </div>
  );
}

function SwitcherTabCard({
  tab,
  active,
  timerKey,
  eyebrow,
  pillTone,
  powder,
  onSelect,
}: {
  tab: SwitcherTabItem;
  active: boolean;
  timerKey: string;
  eyebrow: string;
  pillTone: "ok" | "blue";
  powder?: boolean;
  onSelect: () => void;
}) {
  return (
    <div className={`${styles.switcherTab} ${active ? styles.switcherTabActive : ""}`}>
      <button
        type="button"
        className={styles.switcherTabTrigger}
        aria-expanded={active}
        onClick={onSelect}
      >
        <div className={styles.switcherTabHead}>
          <span className={styles.switcherTabTitle}>{tab.title}</span>
          {active && <CircularTimerRing key={timerKey} />}
        </div>
        {active && <p className={styles.switcherTabDesc}>{tab.description}</p>}
      </button>
      {active && (
        <div
          className={`${styles.switcherMobileFrame} ${
            powder ? styles.switcherMobileFramePowder : ""
          }`}
        >
          <SwitcherPreviewScreen
            eyebrow={eyebrow}
            mockTitle={tab.mockTitle}
            mockRows={tab.mockRows}
            pillTone={pillTone}
          />
        </div>
      )}
    </div>
  );
}

function BentoFeatureVisual({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className={styles.bentoVizLight} aria-hidden="true">
        <div className={styles.bentoVizHead}>
          <span className={styles.bentoLiveBadge}>
            <span className={styles.bentoLiveDot} /> Live Sync
          </span>
          <span className={styles.bentoVizMeta}>142 Tamu Terdata</span>
        </div>
        <div className={styles.bentoBars}>
          <div className={styles.bentoBarRow}>
            <span>Hadir</span>
            <div className={styles.bentoBarTrack}>
              <motion.div
                className={styles.bentoBarFillOk}
                initial={{ width: "0%" }}
                whileInView={{ width: "84%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, ease: "easeOut" }}
              />
            </div>
            <strong>84%</strong>
          </div>
          <div className={styles.bentoBarRow}>
            <span>Berhalangan</span>
            <div className={styles.bentoBarTrack}>
              <motion.div
                className={styles.bentoBarFillWarn}
                initial={{ width: "0%" }}
                whileInView={{ width: "16%" }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: 0.15, ease: "easeOut" }}
              />
            </div>
            <strong>16%</strong>
          </div>
        </div>
      </div>
    );
  }

  if (index === 1) {
    return (
      <div className={styles.bentoWishStack} aria-hidden="true">
        <motion.div
          className={styles.bentoWishCard}
          initial={{ opacity: 0, x: -12 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <span className={styles.bentoWishAvatar}>R</span>
          <div>
            <strong>Rina &amp; Dimas</strong>
            <p>“Selamat menempuh hidup baru, lancar sampai hari H!”</p>
          </div>
        </motion.div>
        <motion.div
          className={`${styles.bentoWishCard} ${styles.bentoWishCardShift}`}
          initial={{ opacity: 0, x: 12 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <span className={styles.bentoWishAvatarAlt}>B</span>
          <div>
            <strong>Keluarga Budi</strong>
            <p>“Semoga menjadi keluarga sakinah mawaddah warahmah.”</p>
          </div>
        </motion.div>
      </div>
    );
  }

  if (index === 2) {
    return (
      <div className={styles.bentoQrisStage} aria-hidden="true">
        <div className={styles.bentoQrisCard}>
          <div className={styles.bentoQrisGrid}>
            <span className={styles.bentoQrisSquare} />
            <span className={styles.bentoQrisSquare} />
            <span className={styles.bentoQrisDots} />
            <span className={styles.bentoQrisSquare} />
          </div>
          <div className={styles.bentoScanLine} />
          <span className={styles.bentoQrisTag}>QRIS Instan</span>
        </div>
        <div className={styles.bentoBankCol}>
          <div className={styles.bentoBankPill}>
            <span>BCA •••• 8821</span>
            <span className={styles.bentoPillOk}>Salin ✓</span>
          </div>
          <div className={styles.bentoBankPill}>
            <span>Mandiri •••• 4409</span>
            <span className={styles.bentoPillBlue}>Aktif</span>
          </div>
          <div className={styles.bentoBankPill}>
            <span>Alamat Kirim Kado</span>
            <span className={styles.bentoPillOk}>Siap</span>
          </div>
        </div>
      </div>
    );
  }

  if (index === 3) {
    return (
      <div className={styles.bentoGalleryStage} aria-hidden="true">
        <div className={styles.bentoPhotoMosaic}>
          <div className={styles.bentoPhotoTileA}>
            <svg viewBox="0 0 80 60" fill="none">
              <circle cx="56" cy="18" r="8" fill="#fcffc4" opacity="0.85" />
              <path d="M0 48 Q24 28 48 40 T80 34 V60 H0 Z" fill="#1e3d34" opacity="0.7" />
            </svg>
          </div>
          <div className={styles.bentoPhotoTileB}>
            <svg viewBox="0 0 80 60" fill="none">
              <circle cx="24" cy="20" r="9" fill="#f7ead2" opacity="0.8" />
              <path d="M0 44 Q32 26 56 38 T80 30 V60 H0 Z" fill="#6e1423" opacity="0.6" />
            </svg>
          </div>
          <div className={styles.bentoPhotoTileC}>
            <svg viewBox="0 0 80 60" fill="none">
              <rect x="24" y="10" width="32" height="40" rx="16" stroke="#ffffff" strokeWidth="1.5" opacity="0.65" />
              <circle cx="40" cy="24" r="6" fill="#fcffc4" opacity="0.85" />
            </svg>
          </div>
        </div>
        <div className={styles.bentoVideoBar}>
          <span className={styles.bentoPlayDot}>
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M5.5 3.5 12.5 8l-7 4.5z" />
            </svg>
          </span>
          <div className={styles.bentoVideoTrack}>
            <span className={styles.bentoVideoProgress} />
          </div>
          <span>00:28</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.bentoMapStage} aria-hidden="true">
      <div className={styles.bentoMapCanvas}>
        <div className={styles.bentoMapPinWrap}>
          <span className={styles.bentoMapPulse} />
          <span className={styles.bentoMapPin}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </span>
        </div>
        <span className={styles.bentoMapLabel}>Gedung Acara • Maps</span>
      </div>
      <div className={styles.bentoDateBox}>
        <span className={styles.bentoDateMonth}>MEI</span>
        <strong className={styles.bentoDateDay}>17</strong>
        <span className={styles.bentoDateAction}>Simpan Kalender ↗</span>
      </div>
    </div>
  );
}

export default function LandingClient({ content }: { content: LandingContent }) {
  const { whatsapp, waHref, waTarget, waRel } = useWhatsapp(content);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [opsIdx, setOpsIdx] = useState(0);
  const [revIdx, setRevIdx] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const pauseProps = {
    onMouseEnter: () => setAutoPaused(true),
    onMouseLeave: () => setAutoPaused(false),
    onFocus: () => setAutoPaused(true),
    onBlur: () => setAutoPaused(false),
  };
  const showcaseRunwayRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: rawShowcaseProgress } = useScroll({
    target: showcaseRunwayRef,
    offset: ["start start", "end end"],
  });
  const showcaseProgress = useSpring(rawShowcaseProgress, {
    stiffness: 180,
    damping: 28,
    mass: 0.35,
  });

  function jumpToShowcaseCard(idx: number) {
    const el = showcaseRunwayRef.current;
    if (!el || window.innerWidth <= 1024) return;
    const rect = el.getBoundingClientRect();
    const runwayTop = window.scrollY + rect.top;
    const scrollable = Math.max(0, el.offsetHeight - window.innerHeight);
    if (scrollable <= 0) return;
    const targetProgress = idx / Math.max(1, SHOWCASE_HIGHLIGHTS.length - 1);
    window.scrollTo({
      top: runwayTop + scrollable * targetProgress,
      behavior: motionSafeScrollBehavior(),
    });
  }

  // Testimoni hanya tampil bila pemilik mengisi testimoni asli di CMS;
  // tidak ada testimoni contoh yang menyamar sebagai pelanggan.
  const testimonials = content.testimonials;
  const currentQuote =
    testimonials.length > 0 ? testimonials[quoteIdx % testimonials.length] : null;

  // Auto-advance Testimonial Quote Slider every 5s unless reduced motion is preferred
  useEffect(() => {
    if (testimonials.length <= 1) return;
    if (autoPaused || prefersReducedMotion()) return;
    const timer = window.setTimeout(() => {
      setQuoteIdx((i) => (i + 1) % testimonials.length);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [quoteIdx, testimonials.length, autoPaused]);

  // Auto-advance each Feature Switcher 6s after its active tab changes
  useEffect(() => {
    if (autoPaused || prefersReducedMotion()) return;
    const timer = window.setTimeout(() => {
      setOpsIdx((i) => (i + 1) % OPS_TABS.length);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [opsIdx, autoPaused]);

  useEffect(() => {
    if (autoPaused || prefersReducedMotion()) return;
    const timer = window.setTimeout(() => {
      setRevIdx((i) => (i + 1) % REV_TABS.length);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [revIdx, autoPaused]);

  const activeOps = OPS_TABS[opsIdx];
  const activeRev = REV_TABS[revIdx];

  return (
    <MotionConfig reducedMotion="user">
    <div className={styles.root}>
      <LandingNav content={content} />

      <main id="konten-utama" tabIndex={-1}>
        {/* ─── Section 1: Hero (#f7f5f2) ─── */}
        <section className={styles.hero}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> {content.hero.badge}
            </p>
            <h1 className={styles.displayHero}>
              {content.hero.title}{" "}
              <span className={styles.heroAccentBox}>{content.hero.titleAccent}</span>
            </h1>
            <p className={styles.heroSub}>{content.hero.subtitle}</p>
            <div className={styles.heroCtas}>
              <Link href="/katalog" className={styles.btnPrimary}>
                Lihat Katalog Tema
              </Link>
              <a
                href={waHref("Halo Nimantra, saya ingin konsultasi undangan digital.")}
                target={waTarget}
                rel={waRel}
                className={styles.btnOutline}
              >
                {whatsapp ? "Konsultasi WhatsApp" : "Konsultasi Gratis"}
              </a>
            </div>

            <div className={styles.heroStage}>
              <div className={styles.heroStageGrid}>
                <div className={styles.heroStageCard}>
                  <span className={styles.bentoPillOk}>Contoh tampilan · RSVP tamu</span>
                  <h2 style={{ fontSize: "1.25rem", margin: "12px 0 8px" }}>Daftar Tamu Terbaru</h2>
                  <div className={styles.bentoRow}>
                    <span>Keluarga Besar</span>
                    <span className={styles.bentoPillOk}>Hadir</span>
                  </div>
                  <div className={styles.bentoRow}>
                    <span>Rekan Studio</span>
                    <span className={styles.bentoPillOk}>Hadir</span>
                  </div>
                  <div className={styles.bentoRow}>
                    <span>Sahabat Kampus</span>
                    <span className={styles.bentoPillBlue}>Ucapan Baru</span>
                  </div>
                </div>

                <div className={styles.heroStageCardPrimary}>
                  <span className={styles.heroStagePill}>● Undangan Aktif</span>
                  <p className={styles.heroStageCouple}>
                    {content.hero.coupleNames || "Alya & Bima"}
                  </p>
                  <p className={styles.heroStageMeta}>
                    {content.hero.eventLine || "Minggu, 17 Mei 2026 • Siap Dibagikan"}
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span className={styles.megaPartnerPill}>RSVP &amp; Doa</span>
                    <span className={styles.megaPartnerPill}>QRIS Amplop</span>
                    <span className={styles.megaPartnerPill}>Google Maps</span>
                  </div>
                </div>

                <div className={styles.heroStageCard}>
                  <span className={styles.bentoPillBlue}>24 Template Pilihan</span>
                  <h2 style={{ fontSize: "1.25rem", margin: "12px 0 8px" }}>Personalisasi Tamu</h2>
                  <p style={{ fontSize: "0.9rem", color: "#555c69", margin: "0 0 10px" }}>
                    Satu tautan fleksibel untuk menyapa setiap tamu secara personal di sampul.
                  </p>
                  <div className={styles.bentoRow}>
                    <span>nimantra.vercel.app</span>
                    <span className={styles.bentoPillOk}>HTTPS</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 2: Logo Marquee + Royal Blue Testimonial Slider + Rating Cards ─── */}
        <section id="testimoni" className={`${styles.section} ${styles.sectionCompact}`} {...pauseProps}>
          <div className={styles.container}>
            <h2 className={styles.marqueeTitle}>
              {testimonials.length > 0
                ? "Cerita pasangan yang memakai Nimantra"
                : "24 template untuk berbagai tema pernikahan"}
            </h2>

            <div className={styles.marqueeWrap} aria-hidden="true">
              <div className={styles.marqueeTrack}>
                {[...content.templates.slice(0, 10), ...content.templates.slice(0, 10)].map((tpl, i) => (
                  <span key={`${tpl.version}-${i}`} className={styles.marqueeItem}>
                    {tpl.name}
                  </span>
                ))}
              </div>
            </div>

            {currentQuote && (
              <div className={styles.sliderCard}>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={quoteIdx}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                  >
                    <blockquote className={styles.sliderQuote}>
                      &ldquo;{currentQuote.quote}&rdquo;
                    </blockquote>
                    <div className={styles.sliderAuthor}>
                      <span className={styles.sliderAvatar} aria-hidden="true">
                        {currentQuote.name.charAt(0)}
                      </span>
                      <div>
                        <strong className={styles.sliderAuthorName}>{currentQuote.name}</strong>
                        {currentQuote.detail && (
                          <span className={styles.sliderAuthorDetail}>{currentQuote.detail}</span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className={styles.sliderNotch}>
                  <div className={styles.sliderProgress} aria-hidden="true">
                    {testimonials.map((_, idx) => {
                      const activeIdx = quoteIdx % testimonials.length;
                      const isDone = idx < activeIdx;
                      const isActive = idx === activeIdx;
                      return (
                        <span key={idx} className={styles.sliderProgressSeg}>
                          {isDone && <span className={styles.sliderProgressDone} />}
                          {isActive && (
                            <span
                              key={`quote-bar-${quoteIdx}`}
                              className={styles.sliderProgressFill}
                            />
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <div className={styles.sliderControls}>
                    <button
                      type="button"
                      className={styles.sliderArrow}
                      aria-label="Testimoni sebelumnya"
                      onClick={() =>
                        setQuoteIdx((i) => (i - 1 + testimonials.length) % testimonials.length)
                      }
                    >
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12.5 8h-9M7 4.5 3.5 8 7 11.5" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className={styles.sliderArrow}
                      aria-label="Testimoni berikutnya"
                      onClick={() => setQuoteIdx((i) => (i + 1) % testimonials.length)}
                    >
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className={styles.ratingStrip}>
              <div className={styles.ratingCard}>
                <span className={styles.ratingBrand}>Tema Terkurasi</span>
                <span className={styles.ratingScore}>{content.templates.length} Pilihan Desain</span>
              </div>
              <div className={styles.ratingCard}>
                <span className={styles.ratingBrand}>Kecepatan Muat</span>
                <span className={styles.ratingScore}>Mobile-First &amp; WebP</span>
              </div>
              <div className={styles.ratingCard}>
                <span className={styles.ratingBrand}>Layanan Terima Beres</span>
                <span className={styles.ratingScore}>Dibantu Sampai Jadi</span>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 3: Value Props 5-Card Interlocking Bento (#ebe7e0) ─── */}
        <section id="fitur" className={styles.section}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Keunggulan Platform
            </p>
            <h2 className={styles.sectionTitle}>
              Mengapa pasangan memilih Nimantra untuk hari bahagianya
            </h2>
            <p className={styles.sectionSub}>
              Semua kebutuhan tamu dan mempelai tersusun rapi dalam satu tautan undangan yang ringan, cepat, dan mudah diperbarui.
            </p>

            <div className={styles.bentoGrid}>
              {content.features.slice(0, 5).map((feature, i) => {
                const spanClass =
                  i === 0
                    ? styles.bentoSpan7
                    : i === 1
                      ? styles.bentoSpan5
                      : i === 2
                        ? styles.bentoSpan12
                        : i === 3
                          ? styles.bentoSpan5
                          : styles.bentoSpan7;
                const highlightClass =
                  i === 0
                    ? styles.bentoCardBlue
                    : i === 2
                      ? styles.bentoCardNavy
                      : i === 4
                        ? styles.bentoCardPowder
                        : "";

                return (
                  <motion.article
                    key={i}
                    className={`${styles.bentoCard} ${spanClass} ${highlightClass}`}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: i * 0.06 }}
                    whileHover={{ y: -4 }}
                  >
                    <div>
                      <h3 className={styles.bentoTitle}>{feature.title}</h3>
                      <p className={styles.bentoDesc}>{feature.description}</p>
                    </div>
                    <BentoFeatureVisual index={i} />
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ─── Section 4a: Operations Feature Switcher (#ffffff + #80aafd Folder Frame) ─── */}
        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Pengelolaan Tamu
            </p>
            <h2 className={styles.sectionTitle}>
              Interaksi tamu &amp; tanda kasih dalam satu alur
            </h2>
            <p className={styles.sectionSub}>
              Tamu tidak perlu mengunduh aplikasi apa pun—cukup buka tautan untuk melihat jadwal, mengirim ucapan, hingga memindai QRIS.
            </p>

            <div className={styles.switcherSplit} {...pauseProps}>
              <div className={styles.switcherTabs}>
                {OPS_TABS.map((tab, i) => (
                  <SwitcherTabCard
                    key={tab.title}
                    tab={tab}
                    active={i === opsIdx}
                    timerKey={`ops-${opsIdx}`}
                    eyebrow="Simulasi Tampilan Undangan"
                    pillTone="ok"
                    onSelect={() => setOpsIdx(i)}
                  />
                ))}
              </div>

              <div className={`${styles.folderFrame} ${styles.switcherDesktopFrame}`}>
                <span className={styles.folderTabEar}>{activeOps.title}</span>
                <SwitcherPreviewScreen
                  eyebrow="Simulasi Tampilan Undangan"
                  mockTitle={activeOps.mockTitle}
                  mockRows={activeOps.mockRows}
                  pillTone="ok"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 4b: Design & Distribution Feature Switcher (#ffffff + #d9e3f0 Folder Frame) ─── */}
        <section className={`${styles.section} ${styles.sectionWhite}`} style={{ paddingTop: 20 }}>
          <div className={styles.container}>
            <div className={`${styles.switcherSplit} ${styles.switcherSplitReverse}`} {...pauseProps}>
              <div className={`${styles.folderFrame} ${styles.folderFramePowder} ${styles.switcherDesktopFrame}`}>
                <span className={styles.folderTabEar}>{activeRev.title}</span>
                <SwitcherPreviewScreen
                  eyebrow="Kustomisasi Desain & Media"
                  mockTitle={activeRev.mockTitle}
                  mockRows={activeRev.mockRows}
                  pillTone="blue"
                />
              </div>

              <div>
                <p className={styles.eyebrow}>
                  <span className={styles.eyebrowDot} /> Estetika &amp; Distribusi
                </p>
                <h2 className={styles.sectionTitle} style={{ fontSize: "clamp(1.75rem, 2.8vw, 2.5rem)" }}>
                  Desain berkarakter dengan performa optimal
                </h2>
                <div className={styles.switcherTabs}>
                  {REV_TABS.map((tab, i) => (
                    <SwitcherTabCard
                      key={tab.title}
                      tab={tab}
                      active={i === revIdx}
                      timerKey={`rev-${revIdx}`}
                      eyebrow="Kustomisasi Desain & Media"
                      pillTone="blue"
                      powder
                      onSelect={() => setRevIdx(i)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 5: 3x2 Category Grid + Live Katalog ─── */}
        <section id="katalog" className={styles.section}>
          <div className={styles.container}>
            <div style={{ textAlign: "center" }}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Ragam Gaya Undangan
              </p>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Desain terkurasi untuk setiap konsep pernikahan
              </h2>
              <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
                Pilih nuansa yang paling mewakili cerita kalian—mulai dari sakralnya adat Nusantara hingga editorial modern yang bersih.
              </p>
            </div>

            <div className={styles.categoryGrid}>
              {CATEGORY_CARDS.map((cat) => (
                <Link
                  key={cat.title}
                  href={`/katalog?kategori=${encodeURIComponent(cat.query)}`}
                  className={styles.categoryCard}
                  style={{ background: cat.bg }}
                >
                  <Image
                    src={cat.image}
                    alt={cat.title}
                    fill
                    sizes="(max-width: 1024px) 50vw, 33vw"
                    className={styles.categoryArt}
                  />
                  <div className={styles.categoryNotch}>
                    <h3 className={styles.categoryNotchTitle}>{cat.title}</h3>
                    <span className={styles.categoryArrow} aria-hidden="true">↗</span>
                  </div>
                </Link>
              ))}
            </div>

            <CatalogGrid templates={content.templates} whatsapp={whatsapp} limit={12} showViewAll />
          </div>
        </section>

        {/* ─── Section 6: Expandable 4-Card Scroll-Pinned Showcase + Pricing ─── */}
        <section className={styles.section}>
          <div className={styles.container}>
            <div ref={showcaseRunwayRef} className={styles.hAccordionRunway}>
              <div className={styles.hAccordionSticky}>
                <div style={{ textAlign: "center" }}>
                  <p className={styles.eyebrow}>
                    <span className={styles.eyebrowDot} /> Standar Kualitas Nimantra
                  </p>
                  <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                    Dibangun untuk momen sekali seumur hidup
                  </h2>
                </div>

                <div className={styles.hAccordion} style={{ marginTop: 28 }}>
                  {SHOWCASE_HIGHLIGHTS.map((item, i) => (
                    <ShowcaseScrollCard
                      key={item.pill}
                      item={item}
                      index={i}
                      total={SHOWCASE_HIGHLIGHTS.length}
                      progress={showcaseProgress}
                      onSelect={() => jumpToShowcaseCard(i)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div id="harga" style={{ textAlign: "center", marginTop: 48, scrollMarginTop: 100 }}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Paket &amp; Harga
              </p>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Transparan tanpa biaya tersembunyi
              </h2>
              <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
                Pilih paket yang sesuai kebutuhan acaramu, lengkap dengan bantuan pengisian data hingga siap dibagikan.
              </p>
            </div>

            <div className={styles.packageGrid}>
              {content.packages.map((pkg, i) => (
                <article
                  key={pkg.name}
                  className={`${styles.packageCard} ${pkg.highlighted ? styles.packageHot : ""}`}
                >
                  {pkg.highlighted && (
                    <>
                      <div className={styles.packageShineWrap} aria-hidden="true">
                        <span className={styles.packageShineBeam} />
                      </div>
                      <div className={styles.bestChoiceSeal} aria-label="Best Choice">
                        <svg viewBox="0 0 100 100" className={styles.bestChoiceSvg} aria-hidden="true">
                          <defs>
                            <linearGradient id="best-choice-foil" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#fff7cf" />
                              <stop offset="35%" stopColor="#f7d165" />
                              <stop offset="70%" stopColor="#c98e1e" />
                              <stop offset="100%" stopColor="#ffefb0" />
                            </linearGradient>
                            <linearGradient id="best-choice-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
                              <stop offset="0%" stopColor="rgba(255,255,255,0.75)" />
                              <stop offset="55%" stopColor="rgba(255,255,255,0.12)" />
                              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                            </linearGradient>
                            <linearGradient id="best-choice-sweep" x1="0%" y1="0%" x2="100%" y2="0%">
                              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                              <stop offset="45%" stopColor="rgba(255,255,255,0.75)" />
                              <stop offset="55%" stopColor="rgba(255,252,224,0.9)" />
                              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                            </linearGradient>
                            <clipPath id="best-choice-clip">
                              <path d={BEST_CHOICE_STARBURST} />
                            </clipPath>
                          </defs>
                          <path
                            d={BEST_CHOICE_STARBURST}
                            fill="url(#best-choice-foil)"
                            stroke="#fff7d6"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                          />
                          <circle cx="50" cy="50" r="35" fill="none" stroke="#6c4503" strokeWidth="1" strokeDasharray="2 2" opacity="0.55" />
                          <circle cx="50" cy="50" r="31.5" fill="none" stroke="#fff7d6" strokeWidth="0.9" opacity="0.8" />
                          <path d="M50 25 L51.8 29.2 L56.3 29.6 L52.8 32.6 L53.9 37 L50 34.6 L46.1 37 L47.2 32.6 L43.7 29.6 L48.2 29.2 Z" fill="#543300" />
                          <text
                            x="50"
                            y="50"
                            textAnchor="middle"
                            fontSize="10.5"
                            fontWeight="800"
                            letterSpacing="0.8"
                            fill="#4b2d00"
                            fontFamily="Arial, sans-serif"
                          >
                            BEST
                          </text>
                          <text
                            x="50"
                            y="63"
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="800"
                            letterSpacing="0.7"
                            fill="#4b2d00"
                            fontFamily="Arial, sans-serif"
                          >
                            CHOICE
                          </text>
                          <path d="M21 38 A31 31 0 0 1 79 38 Q50 50 21 38 Z" fill="url(#best-choice-gloss)" />
                          <g clipPath="url(#best-choice-clip)">
                            <rect
                              x="-50"
                              y="-20"
                              width="34"
                              height="140"
                              fill="url(#best-choice-sweep)"
                              className={styles.bestChoiceShineBeam}
                            />
                          </g>
                        </svg>
                      </div>
                    </>
                  )}
                  <h3 style={{ fontSize: "1.65rem", margin: 0, position: "relative", zIndex: 2 }}>{pkg.name}</h3>
                  <p className={styles.packagePrice} style={{ position: "relative", zIndex: 2 }}>
                    {pkg.price}
                    {pkg.period && <span className={styles.packagePeriod}>{pkg.period}</span>}
                  </p>
                  <p className={styles.packageDesc} style={{ position: "relative", zIndex: 2 }}>{pkg.description}</p>
                  {(() => {
                    const intent = ["sederhana", "favorit", "premium"].find(
                      (code) => pkg.name.toLowerCase().includes(code)
                    );
                    return intent && publicSignupEnabled() ? (
                      <a
                        href={`/login?intent=${intent}`}
                        className={pkg.highlighted ? styles.btnSecondary : styles.btnPrimary}
                        style={{ position: "relative", zIndex: 2 }}
                      >
                        Pesan Paket Ini →
                      </a>
                    ) : (
                      <a
                        href={
                          whatsapp
                            ? waHref(`Halo Nimantra, saya tertarik dengan ${pkg.name}. Boleh minta info lebih lanjut?`)
                            : `/contact-us?paket=${encodeURIComponent(pkg.name)}`
                        }
                        target={whatsapp ? waTarget : undefined}
                        rel={whatsapp ? waRel : undefined}
                        className={pkg.highlighted ? styles.btnSecondary : styles.btnPrimary}
                        style={{ position: "relative", zIndex: 2 }}
                      >
                        Pesan Paket Ini →
                      </a>
                    );
                  })()}
                  <ul className={styles.packageList} style={{ position: "relative", zIndex: 2 }}>
                    {pkg.features.map((f, j) => (
                        <li key={j}>{f}</li>
                      ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Batch 3: pilihan dibuatkan tim vs buat sendiri ─── */}
        <section id="pilih-cara" className={styles.section}>
          <div className={styles.container}>
            <div style={{ textAlign: "center" }}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Pilih Caramu
              </p>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Dibuatkan tim, atau buat sendiri
              </h2>
              <p className={`${styles.sectionSub} ${styles.sectionSubCenter}`}>
                Pasangan dan vendor bisa memilih dibantu tim Nimantra, atau mengatur undangan
                sendiri dari dashboard. Ketentuan harga, revisi, komisi, dan merek mengikuti
                jalur yang dipilih.
              </p>
            </div>
            <div className={styles.partnerPathsGrid}>
              <article className={styles.partnerPathCard}>
                <span className={styles.partnerPathBadge}>Tanpa perlu mengatur sendiri</span>
                <h3 className={styles.partnerPathTitle}>Dibuatkan Tim Nimantra</h3>
                <ul className={styles.partnerPathList}>
                  <li>Pasangan: kirim data lewat form konsultasi, tim menyusun undangan dan mengirim pratinjau untuk diperiksa.</li>
                  <li>Pasangan: revisi mengikuti paket yang dipilih.</li>
                  <li>Vendor — {content.partner.referralTitle}: klien membayar harga retail, tim membuatkan, mitra menerima komisi per pesanan berhasil.</li>
                  <li>{content.partner.referralFit}.</li>
                </ul>
                <div className={styles.partnerPathCta}>
                  <a
                    href={waHref("Halo Nimantra, saya ingin undangan saya dibuatkan tim.")}
                    target={whatsapp ? waTarget : undefined}
                    rel={whatsapp ? waRel : undefined}
                    className={styles.btnPrimary}
                  >
                    {whatsapp ? "Konsultasi via WhatsApp" : "Isi Form Konsultasi"}
                  </a>
                  <Link href="/vendor#vendor-dua-jalur" className={styles.btnOutline}>
                    Lihat {content.partner.referralTitle}
                  </Link>
                </div>
              </article>
              <article className={`${styles.partnerPathCard} ${styles.partnerPathCardFeatured}`}>
                <span className={`${styles.partnerPathBadge} ${styles.partnerPathBadgeFeatured}`}>
                  Atur sendiri di dashboard
                </span>
                <h3 className={styles.partnerPathTitle}>Buat Sendiri</h3>
                <ul className={`${styles.partnerPathList} ${styles.partnerPathListFeatured}`}>
                  <li>Pasangan: buat akun pribadi dan susun undangan sendiri dengan Paket Sederhana, Favorit, atau Premium.</li>
                  <li>Vendor — {content.partner.selfServeTitle}: beli kredit prabayar, buat undangan klien sendiri, simpan 100% harga jual tanpa komisi tambahan.</li>
                  <li>Vendor: logo/nama usaha atau white-label mengikuti plan kredit yang dipilih.</li>
                  <li>{content.partner.selfServeFit}.</li>
                </ul>
                <div className={styles.partnerPathCta}>
                  {publicSignupEnabled() ? (
                    <Link href="/login?intent=trial" className={styles.btnSecondary}>
                      Coba Gratis 7 Hari
                    </Link>
                  ) : (
                    <Link href="/contact-us" className={styles.btnSecondary}>
                      Tanya Jalur Buat Sendiri
                    </Link>
                  )}
                  <Link href="/vendor#vendor-dua-jalur" className={styles.btnOutline}>
                    Lihat Kredit Vendor
                  </Link>
                </div>
                {publicSignupEnabled() && (
                  <p className={styles.serviceChoiceNote}>
                    Trial 7 hari untuk 1 undangan. Selama trial RSVP dan ucapan belum bisa
                    dikirim tamu, tetapi amplop digital yang kamu isi sudah aktif.
                  </p>
                )}
              </article>
            </div>
          </div>
        </section>

        {/* ─── Section 7: Ecosystem & Partner Split (#ffffff) ─── */}
        <section id="vendor" className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            <div style={{ textAlign: "center" }}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Ekosistem &amp; Kemitraan
              </p>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Terhubung dengan platform yang sudah dipakai tamu
              </h2>
            </div>

            <div className={styles.ecosystemSplit} style={{ marginTop: 32 }}>
              <div className={styles.ecosystemLeft}>
                <div className={styles.ecosystemBlueCard}>
                  <span className={styles.ecosystemBadgeIcon} aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                      <path d="M17.5 3.5v6 M14.5 6.5h6" />
                    </svg>
                  </span>
                  <h3>{content.partner.title}</h3>
                  <p style={{ color: "#ccddfe", margin: "0 0 24px" }}>{content.partner.subtitle}</p>
                  <Link href="/vendor" className={styles.btnSecondary}>
                    Program Vendor &amp; WO →
                  </Link>
                </div>
                <div className={styles.ecosystemWhiteCard}>
                  <div>
                    <strong style={{ display: "block", fontSize: "1.05rem" }}>
                      Lihat semua tema &amp; integrasi
                    </strong>
                    <span style={{ fontSize: "0.9rem", color: "#555c69" }}>
                      {content.templates.length} desain siap pakai di katalog
                    </span>
                  </div>
                  <Link href="/katalog" className={styles.btnOutline}>
                    Buka Katalog
                  </Link>
                </div>
              </div>

              <div className={styles.ecosystemMatrix} aria-hidden="true">
                {ECOSYSTEM_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className={styles.ecosystemMarqueeLine}>
                    <div
                      className={`${styles.ecosystemTrack} ${
                        rowIdx === 0
                          ? styles.ecosystemTrackA
                          : rowIdx === 1
                            ? styles.ecosystemTrackB
                            : rowIdx === 2
                              ? styles.ecosystemTrackC
                              : styles.ecosystemTrackD
                      }`}
                    >
                      {[...row, ...row].map((item, idx) => (
                        <div key={`${item.label}-${idx}`} className={styles.ecosystemTile} title={item.label}>
                          <Image
                            src={item.src}
                            alt={item.label}
                            width={52}
                            height={52}
                            className={styles.ecosystemTileImg}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ─── Section 8: Support Bento (#d9e3f0 & #b9dcff) ─── */}
        <section className={styles.section} style={{ paddingBottom: 32 }}>
          <div className={styles.container}>
            <div style={{ textAlign: "center" }}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Dukungan Penuh
              </p>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Tim pendamping siap membantu dari awal hingga hari H
              </h2>
            </div>

            <div className={styles.supportGrid} style={{ marginTop: 32 }}>
              <article className={styles.supportCardLeft}>
                <div>
                  <h3 style={{ fontSize: "1.85rem", margin: "0 0 10px" }}>
                    Dibuatkan sampai siap bagikan
                  </h3>
                  <p style={{ margin: 0, color: "#2b3344" }}>
                    Tidak perlu pusing menyusun layout sendiri. Tim kami menata teks, foto, musik, hingga QRIS dengan rapi.
                  </p>
                </div>
                <div className={styles.supportOrbits} aria-hidden="true">
                  {["DS", "AR", "NM", "WO"].map((init) => (
                    <span key={init} className={styles.supportAvatar}>
                      {init}
                    </span>
                  ))}
                </div>
              </article>

              <article className={styles.supportCardRight}>
                <div>
                  <h3 style={{ fontSize: "1.85rem", margin: "0 0 10px" }}>
                    Berbagai jalur komunikasi cepat
                  </h3>
                  <p style={{ margin: 0, color: "#2b3344" }}>
                    Butuh revisi jadwal, ganti foto galeri, atau tambah rekening? Hubungi kami langsung lewat jalur pilihanmu.
                  </p>
                </div>
                <div className={styles.supportChannels}>
                  {whatsapp && <span className={styles.supportChannelChip}>WhatsApp Admin</span>}
                  {content.contact.email && <span className={styles.supportChannelChip}>Email</span>}
                  <span className={styles.supportChannelChip}>Panduan Blog</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ─── Section 9: Cascading Steps (#cara-pesan) + Mid Banner ─── */}
        <section id="cara-pesan" className={styles.section}>
          <div className={styles.container}>
            <div style={{ textAlign: "center" }}>
              <p className={styles.eyebrow}>
                <span className={styles.eyebrowDot} /> Cara Pemesanan
              </p>
              <h2 className={`${styles.sectionTitle} ${styles.sectionTitleCenter}`}>
                Mulai dalam beberapa langkah sederhana
              </h2>
            </div>

            <div className={styles.stepsCascade} style={{ marginTop: 36 }}>
              {content.steps.map((step, i) => (
                <article key={i} className={styles.stepCard}>
                  <span className={styles.stepCircle}>{String(i + 1).padStart(2, "0")}</span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              ))}
            </div>

            <div className={styles.midBanner}>
              <h2>Platform undangan pernikahan digital yang elegan dan praktis</h2>
              <a
                href={waHref("Halo Nimantra, saya ingin memulai pemesanan undangan digital.")}
                target={waTarget}
                rel={waRel}
                className={styles.btnSecondary}
              >
                Konsultasi Gratis →
              </a>
            </div>
          </div>
        </section>

        {/* ─── Section 10: Tabbed FAQ (#faq) ─── */}
        <LandingFaqSection
          eyebrow="Pertanyaan Umum"
          title="Sering ditanyakan"
          subtitle="Temukan jawaban seputar pemesanan, pengisian data, revisi, dan fitur undangan Nimantra."
          faqs={content.faqs}
        />

        <LandingCta content={content} />
      </main>

      <LandingFooter content={content} />
    </div>
    </MotionConfig>
  );
}
