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
 * when the card approaches the viewport (IntersectionObserver);
 * demo media comes from the local V1 assets in public/fizah-hanif,
 * so the preview downloads no Supabase Storage media.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import "@/lib/template-fonts";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { InvitationData, InvitationPayment } from "@/lib/invitation-data";
import {
  assetsBaseUrl,
  rewriteMediaUrlsDeep,
  type MediaBackend,
} from "@/lib/media-url";
import {
  applyDemoMedia,
  type DemoMediaEntry,
} from "@/lib/demo-media";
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
const TemplateLengkungKrem = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateLengkungKrem), { ssr: false });
const TemplateKelabuBokeh = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateKelabuBokeh), { ssr: false });
const TemplateAtelierZaitun = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateAtelierZaitun), { ssr: false });
const TemplateGaleriMonokrom = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplateGaleriMonokrom), { ssr: false });
const TemplatePanggungNoir = dynamic(() => import("@/components/templates/SinematikTemplates").then((m) => m.TemplatePanggungNoir), { ssr: false });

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

/* Palette/scene per template dipertahankan sebagai identitas dummy;
   media demo sekarang diisi dari demo V1 (lihat DEMO_V1_GALLERY). */
type SceneKind =
  | "editorial" | "medallion" | "joglo" | "terraces"
  | "gonjong" | "splitgate" | "lake" | "rebung"
  | "mihrab" | "hong" | "sepia" | "kapel" | "samudra" | "ilustrasi"
  | "sagegarden" | "noirfilm" | "velvetcurtain" | "seoulcafe" | "glasshouse" | "clayarch";

type DummySpec = {
  bride: { short: string; full: string; father: string; mother: string };
  groom: { short: string; full: string; father: string; mother: string };
  daysAhead: number;
  locationName: string;
  locationCity: string;
  palette: Palette;
  bank: string;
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
      couple: "/fizah-hanif/opening.webp",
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
      music: "/fizah-hanif/music.m4a",
      heroVideo: "/fizah-hanif/hero-video.mp4",
      logo: "/fizah-hanif/logo_hanif.png",
      logoMode: "upload",
      openingPhoto: "/fizah-hanif/opening.webp",
      galleryVideo: "/fizah-hanif/gallery-video.mp4",
      qrBannerPhoto: "",
      quote: {
        text: "Dan diantara tanda-tanda kekuasaanNya ialah Dia menciptakan untukmu pasangan-pasangan dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya, dan dijadikanNya diantaramu rasa kasih dan sayang.",
        ref: "QS. Ar-Rum : 21",
        background: "/fizah-hanif/Doa.webp",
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
        images: { logo: "/fizah-hanif/logo_hanif.png", chipImage: "/fizah-hanif/Qris1.jpg" },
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
      logo: "",
      logoMode: "auto", // monogram inisial otomatis V4 (file logo lama sudah hilang)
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
    bank: "Mandiri",
  },
  "lengkung-krem": {
    bride: { short: "Kirana", full: "Kirana Ayu Lestari, S.Ars.", father: "Bapak H. Bambang Prameswari", mother: "Ibu Hj. Ratna Dewi" },
    groom: { short: "Arka", full: "Arka Pradana, S.T.", father: "Bapak H. Slamet Aditya", mother: "Ibu Hj. Endang Wahyuni" },
    daysAhead: 64,
    locationName: "Galeri Krem",
    locationCity: "Jakarta",
    palette: { sky: ["#f7f2ea", "#e4d8c6"], sun: "#d8c3a5", hills: ["#e8dcc8", "#d8c3a5", "#a68b6b"], silhouette: "#2b2118", accent: "#c9a87c" },
    bank: "BCA",
  },
  "kelabu-bokeh": {
    bride: { short: "Sinta", full: "Sinta Maharani, S.Psi.", father: "Bapak H. Bambang Prameswari", mother: "Ibu Hj. Ratna Dewi" },
    groom: { short: "Galih", full: "Galih Ramadhan, S.Kom.", father: "Bapak H. Slamet Aditya", mother: "Ibu Hj. Endang Wahyuni" },
    daysAhead: 58,
    locationName: "Studio Kelabu",
    locationCity: "Bandung",
    palette: { sky: ["#f4f4f2", "#d9d9d9"], sun: "#ffffff", hills: ["#cfcfcf", "#9a9a9a", "#555550"], silhouette: "#1a1a1a", accent: "#8a8a85" },
    bank: "Mandiri",
  },
  "atelier-zaitun": {
    bride: { short: "Larassati", full: "Larassati Wulandari, S.Sn.", father: "Bapak H. Bambang Prameswari", mother: "Ibu Hj. Ratna Dewi" },
    groom: { short: "Bimo", full: "Bimo Aditama, S.T.", father: "Bapak H. Slamet Aditya", mother: "Ibu Hj. Endang Wahyuni" },
    daysAhead: 72,
    locationName: "Atelier Zaitun",
    locationCity: "Yogyakarta",
    palette: { sky: ["#f3efe3", "#c9cdb4"], sun: "#c2a86b", hills: ["#b7bda0", "#9aa483", "#6b7250"], silhouette: "#262b1e", accent: "#c2a86b" },
    bank: "BNI",
  },
  "galeri-monokrom": {
    bride: { short: "Nadia", full: "Nadia Kirana, S.Ds.", father: "Bapak H. Bambang Prameswari", mother: "Ibu Hj. Ratna Dewi" },
    groom: { short: "Raka", full: "Raka Prameswara, S.E.", father: "Bapak H. Slamet Aditya", mother: "Ibu Hj. Endang Wahyuni" },
    daysAhead: 66,
    locationName: "Galeri Putih",
    locationCity: "Surabaya",
    palette: { sky: ["#ffffff", "#fafafa"], sun: "#e8e8e8", hills: ["#e8e8e8", "#c9c9c9", "#6e6e6e"], silhouette: "#111111", accent: "#111111" },
    bank: "BRI",
  },
  "panggung-noir": {
    bride: { short: "Velia", full: "Velia Anastasia, S.Sn.", father: "Bapak H. Bambang Prameswari", mother: "Ibu Hj. Ratna Dewi" },
    groom: { short: "Damar", full: "Damar Wicaksono, S.T.", father: "Bapak H. Slamet Aditya", mother: "Ibu Hj. Endang Wahyuni" },
    daysAhead: 60,
    locationName: "Panggung Noir",
    locationCity: "Jakarta",
    palette: { sky: ["#1e1e1e", "#0a0a0a"], sun: "#c9c9c9", hills: ["#3a3a3a", "#2c2c2c", "#141414"], silhouette: "#ffffff", accent: "#c9c9c9" },
    bank: "BCA",
  },
};

/**
 * Media demo V1 (Fizah Hanif) dipakai mengisi media semua demo
 * template (keputusan user 2026-12-25): section galeri foto seperti
 * V1/V4 — video galeri di atas grid 14 foto — tampil di semua demo,
 * bukan lagi foto pemandangan hasil generate. Monogram Sakinah
 * (syar'i) dan Ilustrasi Berdua tetap pengecualian tanpa foto:
 * foto mempelai, foto kisah, galeri, dan video tidak diisi.
 */
const DEMO_V1_GALLERY: InvitationData["media"]["gallery"] = [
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
];
// Isi kisah demo semua template disamakan dengan kisah V1
// (keputusan user 2026-12-25): 4 bab persis demo V1, foto dan
// ceritanya. Template tanpa foto tetap menampilkan ceritanya
// sebagai teks saja.
const DEMO_V1_STORY: InvitationData["media"]["story"] = [
  { src: "/fizah-hanif/1.webp", subtitle: "Yogyakarta, 8 Mei 2018, kota tempat pertama kali bertemu. Pertemanan sederhana yang berkembang menjadi sesuatu yang lebih dalam." },
  { src: "/fizah-hanif/2.webp", subtitle: "Waktu membawa kami ke ketinggian Gunung Prau—pendakian pertama kami bersama. Di sanalah, hati kami mulai saling mengenal." },
  { src: "/fizah-hanif/3.webp", subtitle: "Seiring berjalannya waktu, —hingga cinta dengan lembut menemukan jalannya dalam hidup kami. 13 September 2025, kami mengikat janji, dan pada 17 Mei 2026, kami memulai selamanya." },
  { src: "/fizah-hanif/4.webp", subtitle: "Pertemuan yang menjadi perjalanan seumur hidup—ini adalah kisah kami, cerita kami, cinta kami." },
];

function dummyData(
  version: string,
  demoMedia?: DemoMediaEntry
): InvitationData {
  return applyDemoMedia(dummyDataBawaan(version), version, demoMedia);
}

function dummyDataBawaan(version: string): InvitationData {
  // Demo V4 menunjuk media Supabase live; saat flip R2, cermin publik
  // NEXT_PUBLIC_MEDIA_BACKEND=r2 menulis ulangnya ke assets bersamaan
  // dengan flag server MEDIA_BACKEND (satu redeploy).
  const publicBackend: MediaBackend =
    process.env.NEXT_PUBLIC_MEDIA_BACKEND === "r2" ? "r2" : "supabase";
  const spec = rewriteMediaUrlsDeep(
    DUMMIES[version] ?? DUMMIES.v1,
    publicBackend,
    assetsBaseUrl()
  );
  const noPhoto = version === "monogram-sakinah" || version === "ilustrasi-berdua";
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
  // Media demo generik diisi dari demo V1; spec.photos/media V1/V4
  // tetap menang untuk demo V1/V4 sendiri.
  const couple = spec.photos?.couple ?? "/fizah-hanif/opening.webp";
  const bride = spec.photos?.bride ?? "/fizah-hanif/Fizah.webp";
  const groom = spec.photos?.groom ?? "/fizah-hanif/Hanif.webp";
  const gallery = spec.media?.gallery ?? DEMO_V1_GALLERY;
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
      livestream: spec.livestream ?? {
        time: "08.00 WIB - Selesai",
        url: "https://www.instagram.com/",
      },
    },
    media: spec.media ?? {
      // Trek demo publik: tanpa ini template versi baru tidak
      // punya musik sama sekali di /demo. Kartu katalog tidak
      // mengunduhnya (audio tidak dirender di preview non-demo).
      music: "/fizah-hanif/music.m4a",
      heroVideo: noPhoto ? "" : "/fizah-hanif/hero-video.mp4",
      logo: "",
      openingPhoto: noPhoto ? "" : couple,
      galleryVideo: noPhoto ? "" : "/fizah-hanif/gallery-video.mp4",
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
      story: DEMO_V1_STORY.map((item) => ({
        src: noPhoto ? "" : item.src,
        subtitle: item.subtitle,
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
      {
        id: "catalog-preview-qris",
        bank: "QRIS Contoh",
        holderName: `${spec.bride.short} & ${spec.groom.short}`,
        accountNumber: "",
        isQris: true,
        isAddress: false,
        address: "",
        images: { qrisImage: "/fizah-hanif/Qris1.jpg" },
      },
      {
        id: "catalog-preview-alamat",
        bank: "Alamat Pengiriman",
        holderName: spec.bride.short,
        accountNumber: "",
        isQris: false,
        isAddress: true,
        address: `Jalan Contoh No. 1, ${spec.locationCity} (HP: +62 812-3456-7890)`,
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
  demo = false,
  coverOnly = false
) {
  return (
    v === "sogan-keraton" ? (
  <TemplateSoganKeraton data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "priangan-teduh" ? (
  <TemplatePrianganTeduh data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "songket-minang" ? (
  <TemplateSongketMinang data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "kamboja-bali" ? (
  <TemplateKambojaBali data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "ulos-danau" ? (
  <TemplateUlosDanau data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "pucuk-melayu" ? (
  <TemplatePucukMelayu data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "mihrab-zamrud" ? (
  <TemplateMihrabZamrud data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "hong-emas" ? (
  <TemplateHongEmas data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "surat-sepia" ? (
  <TemplateSuratSepia data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "kapel-putih" ? (
  <TemplateKapelPutih data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "angin-samudra" ? (
  <TemplateAnginSamudra data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "ilustrasi-berdua" ? (
  <TemplateIlustrasiBerdua data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "taman-sage" ? (
  <TemplateTamanSage data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "noir-sinematik" ? (
  <TemplateNoirSinematik data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "beludru-burgundy" ? (
  <TemplateBeludruBurgundy data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "pastel-seoul" ? (
  <TemplatePastelSeoul data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "taman-kaca" ? (
  <TemplateTamanKaca data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "terakota-rustic" ? (
  <TemplateTerakotaRustic data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "lengkung-krem" ? (
  <TemplateLengkungKrem data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "kelabu-bokeh" ? (
  <TemplateKelabuBokeh data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "atelier-zaitun" ? (
  <TemplateAtelierZaitun data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "galeri-monokrom" ? (
  <TemplateGaleriMonokrom data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "panggung-noir" ? (
  <TemplatePanggungNoir data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "editorial-gading" ? (
  <TemplateEditorialGading data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "monogram-sakinah" ? (
  <TemplateMonogramSakinah data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : v === "v4" ? (
  <TemplateV4 data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
) : (
  <TemplateV1 data={data} slug="demo-contoh" preview demo={demo} previewOpened={opened} onPreviewOpenedChange={onOpenedChange} coverOnly={coverOnly} />
)
  );
}

function stripInvitationPhotos(data: InvitationData): InvitationData {
  return {
    ...data,
    couple: {
      bride: { ...data.couple.bride, photo: "" },
      groom: { ...data.couple.groom, photo: "" },
    },
    media: {
      ...data.media,
      photoMode: "no-photo",
      heroVideo: "",
      openingPhoto: "",
      galleryVideo: "",
      quote: data.media.quote ? { ...data.media.quote, background: "" } : undefined,
      story: data.media.story.map((item) => ({ ...item, src: "" })),
      gallery: [],
    },
  };
}

/**
 * Undangan demo publik: dummy katalog (V1/V4 meniru undangan live
 * Fizah & Hanif / raymond-lusi — aset persis live, hanya nama, nomor
 * HP, bank, alamat/lokasi, dan IG yang dummy), mode pratinjau
 * sehingga RSVP/ucapan tidak pernah terkirim. Seluruh 27 template
 * menampilkan kartu amplop digital / wedding gift dummy fiktif (bank,
 * QRIS, dan alamat pengiriman). Template Tembus Ambang memainkan
 * animasi pembukanya sungguhan di demo; kartu katalog tetap statik-inert.
 */
export function DemoInvitation({
  version,
  onOpenedChange,
  noPhoto = false,
  demoMedia,
  hideDemoPill = false,
}: {
  version: string;
  onOpenedChange?: (opened: boolean) => void;
  noPhoto?: boolean;
  /** Mode Rekam bertoken admin: pill demo tidak dirender. */
  hideDemoPill?: boolean;
  /** Override media demo dari CMS (tab Media Demo); kosong = bawaan. */
  demoMedia?: DemoMediaEntry;
}) {
  const v = version.toLowerCase();
  const [opened, setOpened] = useState(false);
  const handleOpenedChange = (next: boolean) => {
    setOpened(next);
    onOpenedChange?.(next);
  };
  const [data] = useState<InvitationData>(() => {
    const dummy = dummyData(v, demoMedia);
    return noPhoto ? stripInvitationPhotos(dummy) : dummy;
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
      data-demo-stage="true"
      style={{
        maxWidth: 430,
        margin: "0 auto",
        position: "relative",
      }}
    >
      {renderTemplate(v, data, opened, handleOpenedChange, true)}
      {!hideDemoPill && (
      <div
        role="note"
        data-demo-pill="true"
        style={{
          // Pill demo bersama seluruh 27 template: tengah bawah seperti
          // template lain. Audit 2026-12-29 sempat memindahkannya ke
          // kanan atas, tetapi teks membungkus tiga baris, terlihat besar,
          // dan menimpa monogram cover tema baru. Lebar dibatasi 262px
          // satu baris ringkas agar tidak menimpa tombol Buka Undangan,
          // monogram, maupun nama mempelai.
          position: "fixed",
          left: "50%",
          transform: "translateX(-50%)",
          bottom: 10,
          zIndex: 9999,
          display: "flex",
          flexWrap: "nowrap",
          justifyContent: "center",
          columnGap: 8,
          alignItems: "center",
          width: "max-content",
          maxWidth: "calc(100vw - 16px)",
          whiteSpace: "nowrap",
          padding: "6px 12px",
          borderRadius: 999,
          background: "rgba(1, 57, 168, 0.94)",
          color: "#ffffff",
          fontSize: 10.5,
          fontWeight: 600,
          boxShadow: "0 10px 30px rgba(1, 40, 120, 0.35)",
          textAlign: "center",
          lineHeight: 1.35,
        }}
      >
        <span>
          {"Contoh · data fiktif · RSVP & ucapan tidak dikirim"}
        </span>
        <Link href="/katalog" style={{ color: "#ffffff", textDecoration: "underline", marginLeft: 8, flexShrink: 0 }}>
          Katalog
        </Link>
      </div>
      )}
    </div>
    </div>
  );
}

export default function CatalogPreview({
  version,
  immediate = false,
  frameless = false,
  coverOnly = false,
  fixedWidth,
  noPhoto = false,
  demoMedia,
}: {
  version: string;
  immediate?: boolean;
  frameless?: boolean;
  coverOnly?: boolean;
  fixedWidth?: number;
  noPhoto?: boolean;
  /** Override media demo dari CMS (tab Media Demo); kosong = bawaan. */
  demoMedia?: DemoMediaEntry;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(immediate);
  const [scale, setScale] = useState(() => (fixedWidth ? fixedWidth / STAGE_W : 0.72));
  const v = version.toLowerCase();
  const [data] = useState(() => dummyData(v, demoMedia));
  const previewData = useMemo(
    () => (noPhoto ? stripInvitationPhotos(data) : data),
    [data, noPhoto, v],
  );
  const computedScale = fixedWidth ? fixedWidth / STAGE_W : scale;

  // Mount the (heavy) template only when its card nears the viewport,
  // so the landing hero never pays for four invitation bundles.
  useEffect(() => {
    if (immediate) return;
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
  }, [immediate]);

  // Templates are designed for a ~390px phone column; render them at
  // that width and scale the stage to the card so typography keeps
  // phone proportions at every breakpoint.
  useEffect(() => {
    if (fixedWidth) return;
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
  }, [fixedWidth]);

  const screenNode = (
    <div className={styles.catalogScreen} ref={screenRef}>
      {visible ? (
        <div
          className={styles.catalogStage}
          inert
          style={{
            width: STAGE_W,
            height: STAGE_H,
            transform: `scale(${computedScale})`,
          }}
        >
          {renderTemplate(v, previewData, false, undefined, false, coverOnly)}
        </div>
      ) : (
        <div className={styles.catalogSkeleton}>
          <span className={styles.catalogSkeletonNames}>{(DUMMIES[v] ?? DUMMIES.v1).bride.short} &amp; {(DUMMIES[v] ?? DUMMIES.v1).groom.short}</span>
          <span className={styles.catalogSkeletonHint}>Memuat pratinjau…</span>
        </div>
      )}
    </div>
  );

  if (frameless) {
    return (
      <div className={styles.catalogScreenWrap} ref={frameRef} aria-hidden="true">
        {screenNode}
      </div>
    );
  }

  return (
    <div className={styles.catalogPhone} ref={frameRef} aria-hidden="true">
      {screenNode}
    </div>
  );
}
