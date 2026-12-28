import type { InvitationData, InvitationPayment } from "@/lib/invitation-data";

/**
 * Snapshot ringan data demo (Sogan Keraton + aset lokal V1) untuk
 * section Fitur Inti homepage.
 *
 * Sengaja modul data kecil terpisah dari `app/CatalogPreview.tsx`:
 * homepage tidak boleh menyeret registri 22 template + font template
 * hanya untuk empat kartu fitur (Lighthouse Tahap 1). Nilai di sini
 * harus sama persis dengan hasil `dummyData("sogan-keraton")` dan
 * `dummyData("v1")` di CatalogPreview; invariant test
 * `tests/lighthouse-tahap1.test.ts` menjaga kesamaannya.
 */

export interface DemoFeatureSnapshot {
  coupleLabel: string;
  event: InvitationData["event"];
  payment: InvitationPayment;
  qrisImage: string;
  story: { src: string; subtitle: string };
  gallery: { src: string; isLandscape: boolean }[];
  music: string;
  stats: { hadir: number; tidak: number };
  wishes: { id: string; name: string; message: string }[];
}

/** Hari acara demo Sogan Keraton relatif terhadap hari ini (sama dengan DummySpec.daysAhead). */
const SOGAN_DAYS_AHEAD = 91;

export function getDemoFeatureSnapshot(): DemoFeatureSnapshot {
  const date = new Date(Date.now() + SOGAN_DAYS_AHEAD * 864e5);
  const day = date.toLocaleDateString("id-ID", {
    weekday: "long",
    timeZone: "Asia/Jakarta",
  });
  const displayDate = date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  return {
    coupleLabel: "Raras & Galih",
    event: {
      date: date.toISOString().slice(0, 10),
      displayDate,
      day,
      locationName: "Pendopo Agung Tamansari",
      locationCity: "Yogyakarta",
      mapsUrl: "",
      akad: { time: "08.00 WIB - Selesai" },
      resepsi: { time: "11.00 - 13.00 WIB" },
      livestream: {
        time: "08.00 WIB - Selesai",
        url: "https://www.instagram.com/",
      },
    },
    payment: {
      id: "catalog-preview-payment",
      bank: "BCA",
      holderName: "Raras Ayu Kusumawati",
      accountNumber: "1234567890",
      isQris: false,
      isAddress: false,
      address: "",
      images: {},
    },
    qrisImage: "/fizah-hanif/Qris1.jpg",
    story: {
      src: "/fizah-hanif/1.webp",
      subtitle:
        "Yogyakarta, 8 Mei 2018, kota tempat pertama kali bertemu. Pertemanan sederhana yang berkembang menjadi sesuatu yang lebih dalam.",
    },
    gallery: [
      { src: "/fizah-hanif/gallery/1.webp", isLandscape: true },
      { src: "/fizah-hanif/gallery/2.webp", isLandscape: false },
      { src: "/fizah-hanif/gallery/3.webp", isLandscape: false },
    ],
    music: "/fizah-hanif/music.m4a",
    stats: { hadir: 12, tidak: 3 },
    wishes: [
      {
        id: "preview-1",
        name: "Keluarga Contoh",
        message: "Barakallahu lakuma, semoga lancar sampai hari bahagia.",
      },
      {
        id: "preview-2",
        name: "Sahabat Contoh",
        message: "Selamat! Tidak sabar merayakan bersama kalian.",
      },
    ],
  };
}
