/**
 * Landing page content model + dummy defaults + validation.
 *
 * The landing page renders DEFAULT_LANDING_CONTENT until the admin saves real
 * content through the CMS (/admin/landing), which stores one JSON document in
 * the `landing_content` table. Every default below is clearly-marked dummy
 * data: no invented claims, ratings, or customer counts. Replace it in the
 * CMS before promoting the page.
 */

import { isTemplateId } from "./templates.ts";

export type LandingTemplate = {
  version: string;
  name: string;
  character: string;
  badge: string;
  demoUrl: string;
};

export type LandingPackage = {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  highlighted: boolean;
};

export type LandingTestimonial = {
  name: string;
  detail: string;
  quote: string;
};

export type LandingFaq = {
  question: string;
  answer: string;
};

export type LandingStep = {
  title: string;
  description: string;
};

export type LandingFeature = {
  title: string;
  description: string;
};

export type LandingPartnerSection = {
  title: string;
  body: string;
};

export type LandingContent = {
  hero: {
    badge: string;
    title: string;
    titleAccent: string;
    subtitle: string;
    coupleNames: string;
    eventLine: string;
  };
  templates: LandingTemplate[];
  features: LandingFeature[];
  packages: LandingPackage[];
  steps: LandingStep[];
  testimonials: LandingTestimonial[];
  faqs: LandingFaq[];
  contact: {
    whatsapp: string;
    email: string;
    instagram: string;
    tiktok: string;
    address: string;
    hours: string;
  };
  cta: {
    title: string;
    subtitle: string;
  };
  partner: {
    title: string;
    subtitle: string;
    highlights: LandingFeature[];
    commission: string;
    pageTitle: string;
    pageSubtitle: string;
    sections: LandingPartnerSection[];
    faqs: LandingFaq[];
  };
};

export const DEFAULT_LANDING_CONTENT: LandingContent = {
  hero: {
    badge: "Undangan digital pernikahan",
    title: "Undangan pernikahan digital yang terasa seperti",
    titleAccent: "undangan sungguhan.",
    subtitle:
      "Pilih desain, kirim data lewat WhatsApp, kami buatkan sampai siap dibagikan — lengkap dengan RSVP, ucapan, dan amplop digital.",
    coupleNames: "Alya & Bima",
    eventLine: "Contoh tampilan — nama & tanggal dummy",
  },
  templates: [
    {
      version: "v1",
      name: "Sage Romantis",
      character: "Foto besar dan nuansa lembut untuk kesan hangat dan personal.",
      badge: "",
      demoUrl: "/raymond-lusi/v1",
    },
    {
      version: "v2",
      name: "Zamrud Klasik",
      character: "Tata letak klasik yang rapi dengan aksen hijau dalam.",
      badge: "",
      demoUrl: "/raymond-lusi/v2",
    },
    {
      version: "v3",
      name: "Krem Minimalis",
      character: "Bersih dan ringan, fokus pada nama dan detail acara.",
      badge: "",
      demoUrl: "/raymond-lusi/v3",
    },
    {
      version: "v4",
      name: "Emerald Premium",
      character: "Video latar dan tipografi besar untuk nuansa mewah yang tenang.",
      badge: "Contoh",
      demoUrl: "/raymond-lusi/v4",
    },
    {
      version: "editorial-gading",
      name: "Editorial Gading",
      character: "Majalah pernikahan modern: latar gading, garis tipis, dan galeri editorial. Perlu foto.",
      badge: "",
      demoUrl: "/raymond-lusi/editorial-gading",
    },
    {
      version: "monogram-sakinah",
      name: "Monogram Sakinah",
      character: "Syar'i tanpa foto wajah: monogram, lengkung, dan tipografi yang tenang.",
      badge: "",
      demoUrl: "/raymond-lusi/monogram-sakinah",
    },
    {
      version: "sogan-keraton",
      name: "Sogan Keraton",
      character: "Adat Jawa klasik: cokelat sogan, krem, emas, pola kawung geometri. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/sogan-keraton",
    },
    {
      version: "priangan-teduh",
      name: "Priangan Teduh",
      character: "Adat Sunda lembut: hijau pegunungan dan bukit berlapis. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/priangan-teduh",
    },
    {
      version: "songket-minang",
      name: "Songket Minang",
      character: "Adat Minangkabau megah: marun-emas dan siluet atap gonjong. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/songket-minang",
    },
    {
      version: "kamboja-bali",
      name: "Kamboja Bali",
      character: "Bali tropis yang hormat: putih pasir, hijau daun, bunga kamboja. Perlu foto.",
      badge: "",
      demoUrl: "/raymond-lusi/kamboja-bali",
    },
    {
      version: "ulos-danau",
      name: "Ulos Danau",
      character: "Adat Batak kontemporer: merah ulos, garis tenun, aksen biru danau. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/ulos-danau",
    },
    {
      version: "pucuk-melayu",
      name: "Pucuk Melayu",
      character: "Adat Melayu anggun: zamrud, emas, motif pucuk rebung. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/pucuk-melayu",
    },
    {
      version: "mihrab-zamrud",
      name: "Mihrab Zamrud",
      character: "Islami modern: lengkung mihrab zamrud dan lentera gantung. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/mihrab-zamrud",
    },
    {
      version: "hong-emas",
      name: "Hong Emas",
      character: "Tionghoa kontemporer: merah-emas, medali ganda, dan lampion. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/hong-emas",
    },
    {
      version: "surat-sepia",
      name: "Surat Sepia",
      character: "Vintage surat cinta: kertas sepia, perangko, dan segel lilin. Foto opsional.",
      badge: "",
      demoUrl: "/raymond-lusi/surat-sepia",
    },
    {
      version: "kapel-putih",
      name: "Kapel Putih",
      character: "Pemberkatan terang: jendela kapel dan kaca patri lembut. Perlu foto.",
      badge: "",
      demoUrl: "/raymond-lusi/kapel-putih",
    },
    {
      version: "angin-samudra",
      name: "Angin Samudra",
      character: "Pantai modern: ombak berlapis dan perahu layar. Perlu foto.",
      badge: "",
      demoUrl: "/raymond-lusi/angin-samudra",
    },
    {
      version: "ilustrasi-berdua",
      name: "Ilustrasi Berdua",
      character: "Playful tanpa foto: ilustrasi pasangan orisinal dan stiker warna.",
      badge: "",
      demoUrl: "/raymond-lusi/ilustrasi-berdua",
    },
    {
      version: "taman-sage",
      name: "Taman Sage",
      character: "Taman pagi terang: gerbang sulur sage dan bunga kecil. Perlu foto.",
      badge: "Baru",
      demoUrl: "/raymond-lusi/taman-sage",
    },
    {
      version: "noir-sinematik",
      name: "Noir Sinematik",
      character: "Film malam premium: hitam pekat, champagne, dan sorot lampu. Perlu foto/video.",
      badge: "Baru",
      demoUrl: "/raymond-lusi/noir-sinematik",
    },
    {
      version: "beludru-burgundy",
      name: "Beludru Burgundy",
      character: "Klasik mewah: tirai beludru burgundy dan chandelier emas. Perlu foto.",
      badge: "Baru",
      demoUrl: "/raymond-lusi/beludru-burgundy",
    },
    {
      version: "pastel-seoul",
      name: "Pastel Seoul",
      character: "Korean pastel ramah: putih susu, pink-biru lembut, kartu foto sakura. Perlu foto.",
      badge: "Baru",
      demoUrl: "/raymond-lusi/pastel-seoul",
    },
    {
      version: "taman-kaca",
      name: "Taman Kaca",
      character: "Fairytale floral: rumah kaca terang, tanaman gantung, kupu-kupu. Perlu foto.",
      badge: "Baru",
      demoUrl: "/raymond-lusi/taman-kaca",
    },
    {
      version: "terakota-rustic",
      name: "Terakota Rustic",
      character: "Rustic hangat: lengkung tanah liat, pampas, dan vas gerabah. Perlu foto.",
      badge: "Baru",
      demoUrl: "/raymond-lusi/terakota-rustic",
    },
  ],
  features: [
    {
      title: "Tahu siapa yang datang",
      description:
        "Tamu mengisi RSVP langsung dari undangan, dan kamu bisa memantau daftar kehadiran dari halaman admin.",
    },
    {
      title: "Ucapan yang terkumpul rapi",
      description:
        "Doa dan ucapan dari tamu tampil di undangan dan tersimpan, tidak tenggelam di chat.",
    },
    {
      title: "Amplop digital",
      description:
        "Tamu bisa mengirim tanda kasih lewat transfer atau QRIS tanpa harus bertanya nomor rekening.",
    },
    {
      title: "Galeri foto & video",
      description:
        "Ceritakan perjalanan kalian lewat foto, kisah cinta, dan video latar yang sinematik.",
    },
    {
      title: "Peta & kalender",
      description:
        "Tombol petunjuk arah dan simpan ke kalender membantu tamu datang tepat waktu.",
    },
    {
      title: "Satu tautan untuk semua tamu",
      description:
        "Bagikan satu tautan lewat WhatsApp atau media sosial, lengkap dengan nama tamu bila diinginkan.",
    },
  ],
  packages: [
    {
      name: "Paket Contoh A",
      price: "Rp 000.000",
      period: "harga dummy",
      description: "Ganti nama, harga, dan isi paket ini di CMS admin.",
      features: ["1 template pilihan", "RSVP & ucapan", "Masa aktif: isi di CMS"],
      highlighted: false,
    },
    {
      name: "Paket Contoh B",
      price: "Rp 000.000",
      period: "harga dummy",
      description: "Paket unggulan contoh — sesuaikan dengan penawaran aslimu.",
      features: [
        "Semua fitur Paket A",
        "Amplop digital QRIS",
        "Galeri foto & video",
        "Revisi: isi di CMS",
      ],
      highlighted: true,
    },
    {
      name: "Paket Contoh C",
      price: "Rp 000.000",
      period: "harga dummy",
      description: "Paket tertinggi contoh — hapus bila hanya ada dua paket.",
      features: ["Semua fitur Paket B", "Prioritas pengerjaan", "Masa aktif: isi di CMS"],
      highlighted: false,
    },
  ],
  steps: [
    {
      title: "Pilih template",
      description: "Lihat demo tiap desain, lalu tentukan yang paling cocok dengan tema acaramu.",
    },
    {
      title: "Chat & kirim data",
      description:
        "Hubungi kami lewat WhatsApp dan kirim nama, tanggal, lokasi, serta foto yang ingin ditampilkan.",
    },
    {
      title: "Kami buatkan",
      description: "Undangan dibuatkan untukmu dan pratinjaunya dikirim untuk kamu periksa.",
    },
    {
      title: "Revisi & bagikan",
      description: "Minta perbaikan bila ada yang kurang pas, lalu tautan siap dibagikan ke tamu.",
    },
  ],
  testimonials: [
    {
      name: "Nama Pasangan (contoh)",
      detail: "Kota — testimoni dummy",
      quote:
        "Ini testimoni contoh. Ganti dengan testimoni asli yang sudah mendapat izin tampil lewat CMS admin.",
    },
    {
      name: "Nama Pasangan (contoh)",
      detail: "Kota — testimoni dummy",
      quote:
        "Ini testimoni contoh. Ganti dengan testimoni asli yang sudah mendapat izin tampil lewat CMS admin.",
    },
    {
      name: "Nama Pasangan (contoh)",
      detail: "Kota — testimoni dummy",
      quote:
        "Ini testimoni contoh. Ganti dengan testimoni asli yang sudah mendapat izin tampil lewat CMS admin.",
    },
  ],
  faqs: [
    {
      question: "Berapa lama undangan saya aktif?",
      answer: "Isi jawaban masa aktif yang sebenarnya di CMS admin.",
    },
    {
      question: "Bisakah saya meminta revisi?",
      answer: "Isi ketentuan revisi yang sebenarnya di CMS admin.",
    },
    {
      question: "Data apa saja yang perlu saya siapkan?",
      answer:
        "Nama kedua mempelai, tanggal dan lokasi acara, foto pilihan, serta nomor rekening atau QRIS bila ingin memakai amplop digital.",
    },
    {
      question: "Bagaimana tamu membuka undangannya?",
      answer:
        "Tamu cukup mengetuk tautan yang kamu bagikan; undangan terbuka di browser ponsel tanpa perlu memasang aplikasi.",
    },
    {
      question: "Bagaimana cara pembayarannya?",
      answer: "Isi metode pembayaran yang sebenarnya di CMS admin.",
    },
  ],
  contact: {
    whatsapp: "",
    email: "",
    instagram: "",
    tiktok: "",
    address: "",
    hours: "",
  },
  cta: {
    title: "Hari bahagiamu pantas diumumkan dengan indah.",
    subtitle: "Ceritakan kebutuhanmu lewat WhatsApp, kami bantu pilihkan desain yang tepat.",
  },
  partner: {
    title: "Punya klien yang akan menikah? Tawarkan Nimantra.",
    subtitle:
      "Untuk wedding organizer, fotografer, MUA, dekorasi, percetakan, dan reseller undangan digital: tawarkan katalog Nimantra ke klienmu, kami yang membuatkan undangannya sampai siap dibagikan.",
    highlights: [
      {
        title: "Katalog siap ditunjukkan",
        description:
          "24 template dengan pratinjau dan demo langsung, dari adat sampai modern, jadi klien bisa memilih desainnya sendiri.",
      },
      {
        title: "Dibuatkan sampai jadi",
        description:
          "Kamu cukup mengirim data klien lewat WhatsApp. Undangan dibuatkan dan pratinjaunya dikirim untuk diperiksa sebelum dibagikan.",
      },
      {
        title: "Fitur yang mudah dijual",
        description:
          "RSVP, ucapan, amplop digital QRIS, galeri foto & video, serta peta dan kalender dalam satu tautan.",
      },
    ],
    commission:
      "Besaran komisi atau harga khusus vendor belum ditetapkan di halaman ini. Isi ketentuan finalnya di CMS admin setelah disepakati — jangan menjanjikan angka ke calon mitra sebelum tertulis di sini.",
    pageTitle: "Kemitraan Vendor & Reseller Nimantra",
    pageSubtitle:
      "Halaman ini menjelaskan cara kerja sama, pembagian peran, dan hal-hal yang perlu disepakati sebelum kamu menawarkan undangan digital Nimantra ke klienmu.",
    sections: [
      {
        title: "Siapa yang bisa bergabung",
        body: "Kemitraan ini ditujukan untuk usaha dan perorangan yang rutin bertemu calon pengantin, misalnya:\n- Wedding organizer dan wedding planner\n- Fotografer, videografer, dan MUA\n- Dekorasi, catering, dan venue\n- Percetakan undangan dan suvenir\n- Reseller undangan digital yang sudah punya kanal penjualan sendiri\n\nWilayah layanan, jumlah minimum pemesanan, dan syarat pendaftaran final: isi di CMS setelah ditetapkan.",
      },
      {
        title: "Cara kerja sama berjalan",
        body: "1. Daftar lewat WhatsApp dan ceritakan usahamu.\n2. Sepakati skema kemitraan secara tertulis sebelum mulai menjual.\n3. Tawarkan katalog dan demo Nimantra ke klienmu.\n4. Kirim data klien yang sudah sepakat: nama mempelai, tanggal dan lokasi acara, foto pilihan, serta rekening atau QRIS bila memakai amplop digital.\n5. Undangan dibuatkan dan pratinjaunya dikirim untuk diperiksa.\n6. Setelah revisi selesai, tautan undangan siap dibagikan ke tamu.",
      },
      {
        title: "Pembagian peran",
        body: "Gambaran awal pembagian peran — konfirmasi dan sesuaikan di CMS sebelum dipromosikan:\n- Mitra: menawarkan ke klien, mengumpulkan data dan foto, menjadi penghubung pertama untuk pertanyaan klien.\n- Nimantra: membuatkan undangan dari data yang dikirim, menyiapkan pratinjau, dan menangani perbaikan teknis undangan.\n- Hal yang perlu ditegaskan dalam kesepakatan: siapa yang menagih pembayaran ke klien, siapa yang menyampaikan revisi, dan batas jumlah revisi tiap pesanan.",
      },
      {
        title: "Komisi, harga & pembayaran",
        body: "Bagian ini sengaja belum berisi angka karena skemanya belum ditetapkan. Hal yang perlu diisi di CMS setelah diputuskan:\n- Besaran komisi per pesanan atau harga khusus vendor\n- Harga jual ke klien dan apakah mitra boleh menentukan harga sendiri\n- Cara dan jadwal pembayaran komisi\n- Ketentuan bila pesanan dibatalkan atau dikembalikan\n- Masa aktif undangan dan ketentuan revisi untuk pesanan mitra",
      },
      {
        title: "Syarat & ketentuan yang perlu disepakati",
        body: "Sebelum kemitraan dipromosikan, sepakati dan tulis di CMS:\n- Penggunaan nama, logo, dan materi promosi Nimantra oleh mitra\n- Apakah undangan tampil dengan merek Nimantra atau merek mitra\n- Kerahasiaan data klien dan foto yang dikirim\n- Tanggung jawab atas data yang salah kirim\n- Cara mengakhiri kemitraan dan nasib pesanan yang sedang berjalan",
      },
      {
        title: "Cara mendaftar",
        body: "Chat WhatsApp kami dan siapkan informasi berikut:\n- Nama usaha dan nama penanggung jawab\n- Kota dan wilayah layanan\n- Jenis layanan yang kamu jalankan\n- Perkiraan jumlah klien per bulan\n- Kanal promosi yang biasa kamu pakai\n\nKami akan membalas dengan skema kemitraan yang berlaku saat itu. Jangan mulai menjual atas nama Nimantra sebelum ada kesepakatan tertulis.",
      },
    ],
    faqs: [
      {
        question: "Berapa komisi untuk vendor atau reseller?",
        answer: "Isi besaran komisi atau harga khusus yang sebenarnya di CMS admin setelah ditetapkan.",
      },
      {
        question: "Apakah ada jumlah minimum pemesanan?",
        answer: "Isi ketentuan minimum pemesanan yang sebenarnya di CMS admin, atau tulis bahwa tidak ada minimum bila memang begitu.",
      },
      {
        question: "Siapa yang membuatkan undangannya?",
        answer:
          "Nimantra yang membuatkan undangan dari data klien yang kamu kirim lewat WhatsApp, lalu pratinjaunya dikirim untuk diperiksa sebelum dibagikan.",
      },
      {
        question: "Apakah undangan bisa memakai nama usaha saya?",
        answer: "Isi ketentuan merek yang sebenarnya di CMS admin setelah diputuskan.",
      },
      {
        question: "Bagaimana cara pembayaran komisinya?",
        answer: "Isi cara dan jadwal pembayaran komisi yang sebenarnya di CMS admin setelah ditetapkan.",
      },
    ],
  },
};

const MAX_TEXT = 600;
const MAX_LONG_TEXT = 2000;

function cleanText(value: unknown, fallback: string, max = MAX_TEXT): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, max);
  return trimmed;
}

function cleanUrl(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, 500);
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:" || url.protocol === "http:") return trimmed;
  } catch {
    return fallback;
  }
  return fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanList<T>(
  value: unknown,
  fallback: T[],
  max: number,
  map: (item: Record<string, unknown>, index: number) => T
): T[] {
  if (!Array.isArray(value)) return fallback;
  const items = value.slice(0, max).map((item, index) => map(asRecord(item), index));
  return items.length > 0 ? items : fallback;
}

/** Latest released batch — the only templates allowed a "Baru" badge. */
const LATEST_TEMPLATE_IDS = new Set([
  "taman-sage",
  "noir-sinematik",
  "beludru-burgundy",
  "pastel-seoul",
  "taman-kaca",
  "terakota-rustic",
]);

/**
 * Merge untrusted stored/submitted content over the dummy defaults, dropping
 * anything malformed. Used for both CMS saves and landing reads so a partial
 * or outdated document can never break the page.
 */
export function normalizeLandingContent(input: unknown): LandingContent {
  const root = asRecord(input);
  const d = DEFAULT_LANDING_CONTENT;
  const hero = asRecord(root.hero);
  const contact = asRecord(root.contact);
  const cta = asRecord(root.cta);
  const partner = asRecord(root.partner);

  return {
    hero: {
      badge: cleanText(hero.badge, d.hero.badge, 120),
      title: cleanText(hero.title, d.hero.title, 200),
      titleAccent: cleanText(hero.titleAccent, d.hero.titleAccent, 200),
      subtitle: cleanText(hero.subtitle, d.hero.subtitle, MAX_LONG_TEXT),
      coupleNames: cleanText(hero.coupleNames, d.hero.coupleNames, 120),
      eventLine: cleanText(hero.eventLine, d.hero.eventLine, 200),
    },
    templates: (() => {
      // Template IDs come from the registry (legacy v1–v4 + semantic IDs);
      // CMS edits names/badges/demo links, never invents IDs. Registry
      // templates missing from a saved CMS document (e.g. pilots added
      // after the last save) are appended from defaults so new templates
      // reach the catalog without wiping the admin's edits.
      const cleaned = cleanList(root.templates, d.templates, 24, (item, index) => {
        const fallback = d.templates[index] ?? d.templates[0];
        const version = cleanText(item.version, fallback.version, 40).toLowerCase();
        const byVersion = d.templates.find((t) => t.version === version);
        const resolvedVersion = isTemplateId(version) ? version : fallback.version;
        const rawBadge = cleanText(item.badge, "", 40);
        return {
          version: resolvedVersion,
          name: cleanText(item.name, byVersion?.name ?? fallback.name, 120),
          character: cleanText(item.character, byVersion?.character ?? fallback.character, MAX_LONG_TEXT),
          // "Baru" belongs to the latest released batch only; retire it
          // from older templates even in previously saved CMS documents.
          badge:
            rawBadge.toLowerCase() === "baru" && !LATEST_TEMPLATE_IDS.has(resolvedVersion)
              ? ""
              : rawBadge,
          demoUrl: cleanUrl(item.demoUrl, byVersion?.demoUrl ?? fallback.demoUrl),
        };
      });
      const seen = new Set<string>();
      const deduped = cleaned.filter((t) => (seen.has(t.version) ? false : (seen.add(t.version), true)));
      for (const fallback of d.templates) {
        if (!seen.has(fallback.version)) deduped.push(fallback);
      }
      return deduped.slice(0, 24);
    })(),
    features: cleanList(root.features, d.features, 9, (item, index) => {
      const fallback = d.features[index] ?? d.features[0];
      return {
        title: cleanText(item.title, fallback.title, 160),
        description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
      };
    }),
    packages: cleanList(root.packages, d.packages, 4, (item, index) => {
      const fallback = d.packages[index] ?? d.packages[0];
      const features = Array.isArray(item.features)
        ? item.features
            .filter((f): f is string => typeof f === "string")
            .map((f) => f.trim().slice(0, 200))
            .filter(Boolean)
            .slice(0, 12)
        : fallback.features;
      return {
        name: cleanText(item.name, fallback.name, 120),
        price: cleanText(item.price, fallback.price, 60),
        period: cleanText(item.period, fallback.period, 80),
        description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
        features: features.length > 0 ? features : fallback.features,
        highlighted: item.highlighted === true,
      };
    }),
    steps: cleanList(root.steps, d.steps, 6, (item, index) => {
      const fallback = d.steps[index] ?? d.steps[0];
      return {
        title: cleanText(item.title, fallback.title, 160),
        description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
      };
    }),
    testimonials: cleanList(root.testimonials, d.testimonials, 9, (item, index) => {
      const fallback = d.testimonials[index] ?? d.testimonials[0];
      return {
        name: cleanText(item.name, fallback.name, 120),
        detail: cleanText(item.detail, fallback.detail, 160),
        quote: cleanText(item.quote, fallback.quote, MAX_LONG_TEXT),
      };
    }),
    faqs: cleanList(root.faqs, d.faqs, 12, (item, index) => {
      const fallback = d.faqs[index] ?? d.faqs[0];
      return {
        question: cleanText(item.question, fallback.question, 300),
        answer: cleanText(item.answer, fallback.answer, MAX_LONG_TEXT),
      };
    }),
    contact: {
      whatsapp: cleanText(contact.whatsapp, "", 30).replace(/[^0-9]/g, ""),
      email: cleanText(contact.email, "", 160),
      instagram: cleanUrl(contact.instagram, ""),
      tiktok: cleanUrl(contact.tiktok, ""),
      address: cleanText(contact.address, "", 300),
      hours: cleanText(contact.hours, "", 160),
    },
    cta: {
      title: cleanText(cta.title, d.cta.title, 240),
      subtitle: cleanText(cta.subtitle, d.cta.subtitle, MAX_LONG_TEXT),
    },
    // Dokumen CMS lama belum punya field partner: normalisasi mengisinya
    // dari default, jadi section vendor tampil tanpa perlu simpan ulang.
    partner: {
      title: cleanText(partner.title, d.partner.title, 240),
      subtitle: cleanText(partner.subtitle, d.partner.subtitle, MAX_LONG_TEXT),
      highlights: cleanList(partner.highlights, d.partner.highlights, 6, (item, index) => {
        const fallback = d.partner.highlights[index] ?? d.partner.highlights[0];
        return {
          title: cleanText(item.title, fallback.title, 160),
          description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
        };
      }),
      commission: cleanText(partner.commission, d.partner.commission, MAX_LONG_TEXT),
      pageTitle: cleanText(partner.pageTitle, d.partner.pageTitle, 240),
      pageSubtitle: cleanText(partner.pageSubtitle, d.partner.pageSubtitle, MAX_LONG_TEXT),
      sections: cleanList(partner.sections, d.partner.sections, 10, (item, index) => {
        const fallback = d.partner.sections[index] ?? d.partner.sections[0];
        return {
          title: cleanText(item.title, fallback.title, 200),
          body: cleanText(item.body, fallback.body, 4000),
        };
      }),
      faqs: cleanList(partner.faqs, d.partner.faqs, 12, (item, index) => {
        const fallback = d.partner.faqs[index] ?? d.partner.faqs[0];
        return {
          question: cleanText(item.question, fallback.question, 300),
          answer: cleanText(item.answer, fallback.answer, MAX_LONG_TEXT),
        };
      }),
    },
  };
}
