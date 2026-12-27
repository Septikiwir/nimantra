/**
 * Landing page content model + dummy defaults + validation.
 *
 * The landing page renders DEFAULT_LANDING_CONTENT until the admin saves real
 * content through the CMS (/admin/landing), which stores one JSON document in
 * the `landing_content` table.
 *
 * Semua default di bawah adalah DUMMY lengkap dan realistis yang diisi atas
 * permintaan pemilik agar tampilan landing utuh; pemilik merevisi
 * copywriting-nya sendiri dari CMS. Angka harga, komisi vendor, testimoni,
 * masa aktif, dan ketentuan di sini BUKAN fakta final — ganti di CMS
 * sebelum dipromosikan sebagai penawaran asli. Pengecualian: kontak resmi
 * Ulemika di bawah (WhatsApp, Instagram, TikTok) diberikan pemilik pada
 * 2026-12-26 dan menjadi default; CMS tetap dapat menggantinya.
 */

import { isAllowedCmsImageUrl, sanitizeCmsBodyImages } from "./blog-seo.ts";
import {
  CATALOG_CATEGORIES,
  CATALOG_CATEGORY_PRICE,
  isCatalogCategory,
  isTemplateId,
  type CatalogCategory,
  type CatalogCategoryPrices,
} from "./templates.ts";

/** Kontak resmi Ulemika dari pemilik (2026-12-26), satu sumber untuk
 *  floating WhatsApp, form CTA, footer, dan halaman kontak. */
export const OFFICIAL_WHATSAPP_NUMBER = "6285138863221";
export const OFFICIAL_INSTAGRAM_URL = "https://www.instagram.com/ulemika.id";
export const OFFICIAL_TIKTOK_URL = "https://www.tiktok.com/@ulemika.id";

export type LandingTemplate = {
  version: string;
  name: string;
  character: string;
  badge: string;
  demoUrl: string;
  category?: CatalogCategory;
};

export type LandingPackage = {
  name: string;
  price: string;
  /** Harga numerik (rupiah) untuk simulator; teks price hanya tampilan. */
  priceValue: number;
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
  /** Kategori tab FAQ, diedit di CMS (bukan dari urutan). */
  category: string;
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

/** Plan langganan Vendor Self-Serve di halaman /vendor, diedit di CMS. */
export type LandingVendorPlan = {
  name: string;
  price: string;
  quota: string;
};

export type LandingBlogArticle = {
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  date: string;
  body: string;
  coverImage?: string;
  coverAlt?: string;
  seoTitle?: string;
  seoDescription?: string;
  focusKeyword?: string;
  keywords?: string[];
  authorName?: string;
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
  catalogPrices: CatalogCategoryPrices;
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
    highlightsTitle: string;
    highlights: LandingFeature[];
    commission: string;
    /** Persen komisi numerik untuk simulator; teks commission hanya tampilan. */
    commissionRate: number;
    /** Dua jalur kemitraan di /vendor: Mitra Referral vs Vendor Self-Serve. */
    pathsTitle: string;
    pathsSubtitle: string;
    referralTitle: string;
    referralDescription: string;
    referralFit: string;
    selfServeTitle: string;
    selfServeDescription: string;
    selfServeFit: string;
    vendorPlans: LandingVendorPlan[];
    pageTitle: string;
    pageSubtitle: string;
    sections: LandingPartnerSection[];
    faqs: LandingFaq[];
  };
  // Halaman turunan (Blog, About Us, Contact Us) memakai dokumen CMS
  // yang sama agar copywriting-nya bisa direvisi pemilik dari
  // /admin/landing tanpa deploy. Default-nya dummy jujur siap ganti.
  blog: {
    title: string;
    subtitle: string;
    articles: LandingBlogArticle[];
  };
  about: {
    title: string;
    subtitle: string;
    story: string;
    valuesTitle: string;
    values: LandingFeature[];
    sections: LandingPartnerSection[];
  };
  contactPage: {
    title: string;
    subtitle: string;
    checklist: LandingFeature[];
    note: string;
  };
};

export const DEFAULT_LANDING_CONTENT: LandingContent = {
  hero: {
    badge: "Undangan Digital Adat Nusantara",
    title: "Undangan pernikahan digital,",
    titleAccent: "dibuatkan sampai siap dibagikan.",
    subtitle:
      "Pilih desain favoritmu, lalu tentukan caranya: dibuatkan tim Ulemika sampai siap dibagikan, atau buat sendiri dari dashboard. Keduanya lengkap dengan RSVP, ucapan, galeri, peta lokasi, dan amplop digital dalam satu tautan yang indah di ponsel tamu.",
    coupleNames: "Alya & Bima",
    eventLine: "Sabtu, 14 Februari 2026 · Jakarta",
  },
  catalogPrices: {
    Minimalis: { ...CATALOG_CATEGORY_PRICE.Minimalis },
    Adat: { ...CATALOG_CATEGORY_PRICE.Adat },
    Mewah: { ...CATALOG_CATEGORY_PRICE.Mewah },
    "Sinematik Video": { ...CATALOG_CATEGORY_PRICE["Sinematik Video"] },
  },
  templates: [
    {
      version: "v1",
      name: "Sage Romantis",
      character: "Foto besar dan nuansa lembut untuk kesan hangat dan personal.",
      badge: "",
      demoUrl: "/demo/v1",
    },
    {
      version: "v4",
      name: "Emerald Premium",
      character: "Video latar dan tipografi besar untuk nuansa mewah yang tenang.",
      badge: "",
      demoUrl: "/demo/v4",
    },
    {
      version: "editorial-gading",
      name: "Editorial Gading",
      character: "Majalah pernikahan modern: latar gading, garis tipis, dan galeri editorial. Perlu foto.",
      badge: "",
      demoUrl: "/demo/editorial-gading",
    },
    {
      version: "monogram-sakinah",
      name: "Monogram Sakinah",
      character: "Syar'i tanpa foto wajah: monogram, lengkung, dan tipografi yang tenang.",
      badge: "",
      demoUrl: "/demo/monogram-sakinah",
    },
    {
      version: "sogan-keraton",
      name: "Sogan Keraton",
      character: "Adat Jawa klasik: cokelat sogan, krem, emas, pola kawung geometri. Foto opsional.",
      badge: "",
      demoUrl: "/demo/sogan-keraton",
    },
    {
      version: "priangan-teduh",
      name: "Priangan Teduh",
      character: "Adat Sunda lembut: hijau pegunungan dan bukit berlapis. Foto opsional.",
      badge: "",
      demoUrl: "/demo/priangan-teduh",
    },
    {
      version: "songket-minang",
      name: "Songket Minang",
      character: "Adat Minangkabau megah: marun-emas dan siluet atap gonjong. Foto opsional.",
      badge: "",
      demoUrl: "/demo/songket-minang",
    },
    {
      version: "kamboja-bali",
      name: "Kamboja Bali",
      character: "Bali tropis yang hormat: putih pasir, hijau daun, bunga kamboja. Perlu foto.",
      badge: "",
      demoUrl: "/demo/kamboja-bali",
    },
    {
      version: "ulos-danau",
      name: "Ulos Danau",
      character: "Adat Batak kontemporer: merah ulos, garis tenun, aksen biru danau. Foto opsional.",
      badge: "",
      demoUrl: "/demo/ulos-danau",
    },
    {
      version: "pucuk-melayu",
      name: "Pucuk Melayu",
      character: "Adat Melayu anggun: zamrud, emas, motif pucuk rebung. Foto opsional.",
      badge: "",
      demoUrl: "/demo/pucuk-melayu",
    },
    {
      version: "mihrab-zamrud",
      name: "Mihrab Zamrud",
      character: "Islami modern: lengkung mihrab zamrud dan lentera gantung. Foto opsional.",
      badge: "",
      demoUrl: "/demo/mihrab-zamrud",
    },
    {
      version: "hong-emas",
      name: "Hong Emas",
      character: "Tionghoa kontemporer: merah-emas, medali ganda, dan lampion. Foto opsional.",
      badge: "",
      demoUrl: "/demo/hong-emas",
    },
    {
      version: "surat-sepia",
      name: "Surat Sepia",
      character: "Vintage surat cinta: kertas sepia, perangko, dan segel lilin. Foto opsional.",
      badge: "",
      demoUrl: "/demo/surat-sepia",
    },
    {
      version: "kapel-putih",
      name: "Kapel Putih",
      character: "Pemberkatan terang: jendela kapel dan kaca patri lembut. Perlu foto.",
      badge: "",
      demoUrl: "/demo/kapel-putih",
    },
    {
      version: "angin-samudra",
      name: "Angin Samudra",
      character: "Pantai modern: ombak berlapis dan perahu layar. Perlu foto.",
      badge: "",
      demoUrl: "/demo/angin-samudra",
    },
    {
      version: "ilustrasi-berdua",
      name: "Ilustrasi Berdua",
      character: "Playful tanpa foto: ilustrasi pasangan orisinal dan stiker warna.",
      badge: "",
      demoUrl: "/demo/ilustrasi-berdua",
    },
    {
      version: "taman-sage",
      name: "Taman Sage",
      character: "Taman pagi terang: gerbang sulur sage dan bunga kecil. Perlu foto.",
      badge: "Baru",
      demoUrl: "/demo/taman-sage",
    },
    {
      version: "noir-sinematik",
      name: "Noir Sinematik",
      character: "Film malam premium: hitam pekat, champagne, dan sorot lampu. Perlu foto/video.",
      badge: "Baru",
      demoUrl: "/demo/noir-sinematik",
    },
    {
      version: "beludru-burgundy",
      name: "Beludru Burgundy",
      character: "Klasik mewah: tirai beludru burgundy dan chandelier emas. Perlu foto.",
      badge: "Baru",
      demoUrl: "/demo/beludru-burgundy",
    },
    {
      version: "pastel-seoul",
      name: "Pastel Seoul",
      character: "Korean pastel ramah: putih susu, pink-biru lembut, kartu foto sakura. Perlu foto.",
      badge: "Baru",
      demoUrl: "/demo/pastel-seoul",
    },
    {
      version: "taman-kaca",
      name: "Taman Kaca",
      character: "Fairytale floral: rumah kaca terang, tanaman gantung, kupu-kupu. Perlu foto.",
      badge: "Baru",
      demoUrl: "/demo/taman-kaca",
    },
    {
      version: "terakota-rustic",
      name: "Terakota Rustic",
      character: "Rustic hangat: lengkung tanah liat, pampas, dan vas gerabah. Perlu foto.",
      badge: "Baru",
      demoUrl: "/demo/terakota-rustic",
    },
  ],
  features: [
    {
      title: "Tahu siapa yang datang",
      description:
        "Tamu mengisi RSVP langsung dari undangan — hadir atau berhalangan — dan kamu bisa memantau daftar kehadirannya kapan pun, tanpa rekap manual dari chat yang tenggelam.",
    },
    {
      title: "Ucapan yang terkumpul rapi",
      description:
        "Doa dan ucapan dari keluarga serta sahabat tampil di undangan dan tersimpan rapi, jadi bisa dibaca ulang setelah hari bahagia berlalu.",
    },
    {
      title: "Amplop digital",
      description:
        "Tamu yang ingin mengirim tanda kasih bisa transfer atau memindai QRIS langsung dari undangan, tanpa perlu bertanya nomor rekening.",
    },
    {
      title: "Galeri foto & video",
      description:
        "Ceritakan perjalanan kalian lewat galeri foto, kisah cinta, musik latar, dan video sinematik yang menyambut tamu saat undangan dibuka.",
    },
    {
      title: "Peta & kalender",
      description:
        "Tombol petunjuk arah dan simpan ke kalender membantu tamu menemukan lokasi dan mengingat tanggalnya, mengurangi pertanyaan berulang menjelang hari H.",
    },
    {
      title: "Satu tautan untuk semua tamu",
      description:
        "Bagikan satu tautan lewat WhatsApp atau media sosial, lengkap dengan nama tamu di sampulnya agar terasa personal untuk setiap penerima.",
    },
  ],
  packages: [
    {
      name: "Tanpa Foto",
      price: "Rp 99.000",
      priceValue: 99000,
      period: "untuk 1 undangan",
      description: "Khusus tema syar'i & ilustrasi tanpa foto wajah, siap jadi tanpa foto prewedding.",
      features: [
        "Pilih 1 dari 2 tema khusus tanpa foto",
        "Tampil rapi tanpa foto mempelai / prewedding",
        "Aktif selamanya",
        "Bebas minta ubah sebelum hari H*",
      ],
      highlighted: false,
    },
    {
      name: "Favorit",
      price: "Rp 149.000",
      priceValue: 149000,
      period: "untuk 1 undangan",
      description: "Pilihan tema berfoto adat & modern untuk 1 undangan lengkap dengan cerita cinta.",
      features: [
        "Pilih 1 dari 17 tema (15 berfoto + 2 tanpa foto)",
        "Galeri 30 foto + cerita cinta kalian",
        "Aktif selamanya",
        "Bebas minta ubah sebelum hari H*",
      ],
      highlighted: true,
    },
    {
      name: "Premium",
      price: "Rp 249.000",
      priceValue: 249000,
      period: "untuk 1 undangan",
      description: "Bebas pilih dari seluruh 22 tema termasuk 5 tema Signature dengan video latar.",
      features: [
        "Pilih 1 dari semua 22 tema (termasuk 5 Signature)",
        "Galeri 50 foto kenangan",
        "Video pembuka + 1 video galeri",
        "Aktif selamanya",
        "Bebas minta ubah sebelum hari H*",
        "Pengerjaan prioritas, jadi 1 hari kerja*",
      ],
      highlighted: false,
    },
  ],
  steps: [
    {
      title: "Pilih tema & paket",
      description:
        "Buka demo tema yang kamu suka, lalu tentukan paketnya. Harga sekali bayar mulai Rp99.000.",
    },
    {
      title: "Kirim data acaramu",
      description:
        "Kirim nama mempelai, tanggal dan lokasi acara, foto pilihan, serta rekening atau QRIS bila memakai amplop digital.",
    },
    {
      title: "Periksa, revisi, bagikan",
      description:
        "Undangan jadi 1–2 hari kerja dan pratinjaunya kamu periksa dulu. Setelah final, satu tautan siap dibagikan ke seluruh tamu.",
    },
  ],
  testimonials: [],
  faqs: [
    {
      category: "Pembuatan",
      question: "Apa beda dibuatkan tim dan buat sendiri?",
      answer:
        "Dibuatkan tim berarti kamu mengirim data, memeriksa pratinjau, dan meminta revisi sesuai paket. Buat sendiri berarti kamu mengatur undangan dari dashboard akun pribadi dengan paket yang sama; untuk vendor, jalur ini memakai kredit Vendor Self-Serve dan harga jual ke klien ditentukan sendiri. Ketentuan revisi hanya berlaku untuk jalur dibuatkan tim.",
    },
    {
      category: "Pembuatan",
      question: "Berapa lama undangan saya aktif?",
      answer:
        "Semua kategori undangan (Tanpa Foto, Favorit, dan Premium) aktif selamanya sejak undangan selesai dibuat, tanpa biaya perpanjangan.",
    },
    {
      category: "Pembuatan",
      question: "Berapa lama proses pembuatannya?",
      answer:
        "Umumnya 1–2 hari kerja setelah data dan foto lengkap kami terima. Pilihan Premium mendapat prioritas pengerjaan 1 hari kerja. Pratinjau selalu dikirim untuk kamu periksa sebelum undangan dibagikan.",
    },
    {
      category: "Fitur & Revisi",
      question: "Bisakah saya meminta revisi?",
      answer:
        "Bisa. Semua kategori undangan bebas meminta revisi sebelum hari H (perbaikan teks, tanggal, lokasi, dan penggantian foto sebelum hari pernikahan).",
    },
    {
      category: "Pembuatan",
      question: "Data apa saja yang perlu saya siapkan?",
      answer:
        "Nama kedua mempelai beserta nama orang tua, tanggal dan lokasi akad/resepsi, foto pilihan, serta nomor rekening atau QRIS bila ingin memakai amplop digital. Bila belum lengkap, kamu bisa mengirimnya menyusul lewat WhatsApp.",
    },
    {
      category: "Fitur & Revisi",
      question: "Bagaimana tamu membuka undangannya?",
      answer:
        "Tamu cukup mengetuk tautan yang kamu bagikan. Undangan terbuka langsung di browser ponsel tanpa perlu memasang aplikasi, dan nama tamu bisa tampil di sampulnya agar terasa personal.",
    },
    {
      category: "Pembuatan",
      question: "Bagaimana cara pembayarannya?",
      answer:
        "Pembayaran dilakukan sekali bayar lewat transfer bank atau QRIS setelah kamu memilih paket. Pengerjaan dimulai setelah pembayaran terkonfirmasi, dan tidak ada biaya bulanan selama masa aktif paketmu.",
    },
    {
      category: "Fitur & Revisi",
      question: "Saya tidak punya foto prewedding, bisa tetap pesan?",
      answer:
        "Bisa. Beberapa template dirancang tanpa foto wajah, misalnya Monogram Sakinah dan Ilustrasi Berdua, dan template lain tetap tampil indah dengan foto sederhana dari ponsel.",
    },
    {
      category: "Fitur & Revisi",
      question: "Bisakah mengganti template setelah undangan jadi?",
      answer:
        "Bisa, selama masih dalam masa revisi paketmu. Sampaikan template pengganti yang kamu inginkan lewat WhatsApp, dan kami pindahkan isi undanganmu ke desain baru tersebut.",
    },
  ],
  contact: {
    // Kontak resmi Ulemika; CMS dapat menggantinya bila berubah.
    whatsapp: OFFICIAL_WHATSAPP_NUMBER,
    email: "",
    instagram: OFFICIAL_INSTAGRAM_URL,
    tiktok: OFFICIAL_TIKTOK_URL,
    address: "",
    hours: "Senin–Sabtu · 09.00–21.00 WIB",
  },
  cta: {
    title: "Hari bahagiamu pantas diumumkan dengan indah.",
    subtitle:
      "Ceritakan tanggal, tema, dan kebutuhanmu lewat WhatsApp. Kami bantu pilihkan desain yang tepat dan buatkan undangannya sampai siap dibagikan ke tamu-tamumu.",
  },
  partner: {
    title: "Punya klien yang akan menikah? Tawarkan Ulemika.",
    subtitle:
      "Untuk wedding organizer, fotografer, MUA, dekorasi, percetakan, dan reseller undangan digital: pilih Mitra Referral bila ingin tim Ulemika yang membuatkan dan menerima komisi, atau Vendor Self-Serve bila ingin membuat undangan klien sendiri dengan kredit prabayar.",
    highlightsTitle: "Keuntungan menjadi mitra Ulemika",
    highlights: [
      {
        title: "Katalog siap ditunjukkan",
        description:
          "22 template dengan pratinjau dan demo langsung, dari adat sampai modern, jadi klien bisa memilih desainnya sendiri.",
      },
      {
        title: "Dua cara melayani klien",
        description:
          "Dibuatkan tim sebagai Mitra Referral, atau buat sendiri sebagai Vendor Self-Serve dari dashboard vendor.",
      },
      {
        title: "Penghasilan yang jelas",
        description:
          "Komisi Mitra Referral, atau 100% harga jual Vendor Self-Serve. Keduanya tidak dipungut bersamaan pada pesanan yang sama.",
      },
    ],
    commission:
      "Komisi 20% dari harga paket untuk setiap pesanan Mitra Referral yang berhasil. Tanpa minimum pemesanan dan tanpa biaya pendaftaran.",
    commissionRate: 20,
    pathsTitle: "Dua jalur kemitraan, pilih yang cocok untuk usahamu",
    pathsSubtitle:
      "Keduanya tidak dipungut bersamaan pada pesanan yang sama: pilih dibantu tim Ulemika dengan komisi, atau membuat undangan sendiri dengan kredit prabayar.",
    referralTitle: "Mitra Referral",
    referralDescription:
      "Tanpa langganan. Klien membayar harga retail, tim Ulemika yang membuatkan undangannya, dan kamu menerima komisi 20% dari setiap pesanan yang berhasil.",
    referralFit: "Cocok untuk 1–3 undangan per bulan",
    selfServeTitle: "Vendor Self-Serve",
    selfServeDescription:
      "Beli kredit undangan prabayar yang berlaku 12 bulan dan tidak hangus bulanan. Kamu membuat undangan sendiri untuk klienmu dan menyimpan 100% harga jualnya, tanpa komisi tambahan. Setiap undangan klien aktif 12 bulan dengan galeri 50 foto.",
    selfServeFit: "Mulai sekitar 4 undangan per bulan, jalur ini mengalahkan komisi",
    vendorPlans: [
      { name: "Starter", price: "Rp 199.000", quota: "5 kredit · berlaku 12 bulan" },
      { name: "Bronze", price: "Rp 449.000", quota: "15 kredit · berlaku 12 bulan" },
      { name: "Silver", price: "Rp 799.000", quota: "30 kredit · berlaku 12 bulan" },
      { name: "Gold", price: "Rp 1.199.000", quota: "50 kredit · berlaku 12 bulan" },
    ],
    pageTitle: "Kemitraan Vendor & Reseller Ulemika",
    pageSubtitle:
      "Bandingkan dua cara menawarkan Ulemika ke klienmu: dibantu tim dengan komisi, atau membuat sendiri dengan kredit prabayar dan harga jual yang kamu tentukan.",
    sections: [
      {
        title: "Siapa yang bisa bergabung",
        body: "Kemitraan ini ditujukan untuk usaha dan perorangan yang rutin bertemu calon pengantin, misalnya:\n- Wedding organizer dan wedding planner\n- Fotografer, videografer, dan MUA\n- Dekorasi, catering, dan venue\n- Percetakan undangan dan suvenir\n- Reseller undangan digital yang sudah punya kanal penjualan sendiri\n\nAda dua jalur: Mitra Referral bila ingin tim Ulemika yang membuatkan undangan klienmu, atau Vendor Self-Serve bila ingin membuat undangan klien sendiri dari dashboard. Seluruh proses berjalan online dan klien dapat dilayani dari seluruh Indonesia.",
      },
      {
        title: "Dua cara kerja sama berjalan",
        body: "## Mitra Referral\n1. Isi form kemitraan dan ceritakan usahamu.\n2. Sepakati skema kemitraan secara tertulis sebelum mulai menjual.\n3. Tawarkan katalog dan demo Ulemika ke klienmu.\n4. Kirim data klien yang sudah sepakat: nama mempelai, tanggal dan lokasi acara, foto pilihan, serta rekening atau QRIS bila memakai amplop digital.\n5. Undangan dibuatkan dalam 1–2 hari kerja dan pratinjaunya dikirim untuk diperiksa.\n6. Setelah revisi selesai, tautan undangan siap dibagikan ke tamu dan komisi tercatat atas namamu.\n\n## Vendor Self-Serve\n1. Pilih paket kredit yang sesuai volume klienmu.\n2. Akun vendor aktif setelah pembayaran terkonfirmasi.\n3. Buat undangan klien sendiri dari dashboard vendor, atur branding sesuai plan.\n4. Bagikan tautan ke klien dan pantau RSVP serta ucapan dari dashboard.",
      },
      {
        title: "Pembagian peran di tiap jalur",
        body: "## Mitra Referral\n- Mitra: menawarkan ke klien, mengumpulkan data dan foto, menagih pembayaran ke klien, dan menjadi penghubung pertama untuk pertanyaan klien.\n- Ulemika: membuatkan undangan dari data yang dikirim, menyiapkan pratinjau, menangani revisi sesuai paket, dan memperbaiki kendala teknis undangan.\n\n## Vendor Self-Serve\n- Vendor: membuat dan memperbarui undangan kliennya sendiri, menentukan harga jual, dan melayani kliennya langsung.\n- Ulemika: menyediakan platform, template, dashboard, dan dukungan teknis platform.",
      },
      {
        title: "Komisi, kredit, harga & pembayaran",
        body: "## Mitra Referral\n- Komisi 20% dari harga paket untuk setiap pesanan yang berhasil.\n- Harga jual ke klien mengikuti harga paket/retail yang berlaku.\n- Komisi direkap dan dibayarkan berkala via transfer bank, disertai rincian pesanan.\n- Masa aktif dan jumlah revisi mengikuti paket yang dipilih klien.\n\n## Vendor Self-Serve\n- Kredit prabayar berlaku 12 bulan dan tidak hangus bulanan.\n- Satu kredit untuk satu undangan klien aktif 12 bulan dengan galeri 50 foto.\n- Vendor menentukan harga jual ke klien dan menyimpan 100% hasilnya; tidak ada komisi pada pesanan self-serve.",
      },
      {
        title: "Merek, data & ketentuan",
        body: "Agar kerja sama berjalan rapi, mitra menyepakati hal berikut:\n- Mitra Referral: undangan tampil dengan merek Ulemika; mitra boleh memakai materi promosi resmi yang disediakan.\n- Vendor Self-Serve Starter dan Bronze: logo dan nama usaha vendor dapat tampil, kredit Ulemika tetap ada.\n- Vendor Self-Serve Silver dan Gold: branding white-label penuh.\n- Data dan foto klien hanya dipakai untuk pembuatan undangan dan tidak disebarluaskan.\n- Mitra/vendor bertanggung jawab atas kebenaran data yang dikirim atas nama klien.\n- Komisi hanya berlaku untuk pesanan Mitra Referral yang tercatat; kredit self-serve mengikuti masa berlaku paket kredit.",
      },
      {
        title: "Cara mulai di tiap jalur",
        body: "## Mitra Referral\nIsi form kemitraan, ceritakan usaha dan perkiraan klienmu, lalu sepakati skema tertulis sebelum menjual atas nama Ulemika.\n\n## Vendor Self-Serve\nPilih paket kredit di halaman ini bila pendaftaran dibuka; bila belum, isi form kemitraan dan sebutkan minat Vendor Self-Serve.\n\nInformasi yang disiapkan: nama usaha, penanggung jawab, kota layanan, jenis layanan, perkiraan klien per bulan, dan kanal promosi.",
      },
    ],
    faqs: [
      {
        category: "Komisi & Alur",
        question: "Apa beda Mitra Referral dan Vendor Self-Serve?",
        answer:
          "Mitra Referral menawarkan Ulemika ke klien, lalu tim Ulemika yang membuatkan undangannya dan mitra menerima komisi dari pesanan yang berhasil. Vendor Self-Serve membeli kredit undangan prabayar, membuat undangan kliennya sendiri dari dashboard, dan menyimpan 100% harga jualnya tanpa komisi tambahan. Keduanya tidak dipungut bersamaan pada pesanan yang sama.",
      },
      {
        category: "Komisi & Alur",
        question: "Siapa yang membuatkan undangan klien saya?",
        answer:
          "Pada Mitra Referral, tim Ulemika membuatkan undangan dari data klien yang kamu kirim, lalu pratinjaunya dikirim untuk diperiksa. Pada Vendor Self-Serve, kamu membuat dan memperbarui undangan klienmu sendiri dari dashboard vendor.",
      },
      {
        category: "Komisi & Alur",
        question: "Berapa komisi untuk vendor atau reseller?",
        answer:
          "Komisi hanya berlaku untuk Mitra Referral: 20% dari harga paket untuk setiap pesanan yang berhasil, direkap dan dibayarkan berkala via transfer. Vendor Self-Serve tidak menerima komisi karena menentukan harga jualnya sendiri dan menyimpan 100% hasil penjualannya.",
      },
      {
        category: "Ketentuan",
        question: "Apakah ada jumlah minimum pemesanan atau biaya langganan?",
        answer:
          "Mitra Referral dapat mulai dari satu pesanan klien tanpa langganan dan tanpa target bulanan. Vendor Self-Serve tidak memakai langganan bulanan, tetapi membeli paket kredit prabayar terlebih dahulu; kredit berlaku 12 bulan dan tidak hangus bulanan.",
      },
      {
        category: "Ketentuan",
        question: "Apakah saya boleh menentukan harga sendiri?",
        answer:
          "Pada Mitra Referral, harga ke klien mengikuti harga paket/retail yang berlaku agar penawaran konsisten. Pada Vendor Self-Serve, kamu menentukan harga jual ke klienmu sendiri dan menyimpan 100% hasilnya; yang dibayar ke Ulemika adalah paket kredit undangannya.",
      },
      {
        category: "Ketentuan",
        question: "Apakah undangan bisa memakai nama dan logo usaha saya?",
        answer:
          "Pada Mitra Referral, undangan tampil dengan merek Ulemika. Pada Vendor Self-Serve Starter dan Bronze, logo dan nama usahamu dapat tampil dengan kredit Ulemika yang tetap ada. Pada Silver dan Gold, branding bersifat white-label penuh sehingga kredit Ulemika digantikan merek usahamu.",
      },
      {
        category: "Komisi & Alur",
        question: "Bagaimana cara mulai di masing-masing jalur?",
        answer:
          "Untuk Mitra Referral, isi form kemitraan dan sepakati skema kerja samanya sebelum mulai menjual. Untuk Vendor Self-Serve, pilih paket kredit yang sesuai volume klienmu; bila tombol pendaftaran belum tampil, isi form kemitraan dan sebutkan bahwa kamu berminat pada Vendor Self-Serve.",
      },
    ],
  },
  blog: {
    title: "Catatan untuk hari yang tidak terulang.",
    subtitle:
      "Panduan praktis memilih desain undangan pernikahan digital, menyiapkan data mempelai, mengelola RSVP online, amplop QRIS, dan etika membagikan tautan ke tamu.",
    articles: [
      {
        slug: "memilih-template-undangan-digital",
        category: "Panduan Memilih",
        title: "Cara Memilih Template Undangan Digital yang Terasa Seperti Kalian",
        excerpt:
          "Adat, modern minimalis, atau floral? Pelajari cara memilih tema undangan pernikahan digital berdasarkan konsep acara, ketersediaan foto, dan kenyamanan tamu.",
        date: "12 Desember 2026",
        body: "Template undangan pernikahan digital yang paling berkesan bukan yang paling ramai ornamennya, melainkan desain yang langsung mencerminkan suasana hari bahagia kalian.\n\n## Mulai dari Konsep Acara dan Lokasi\nSetiap rangkaian pernikahan memiliki karakter visual yang berbeda. Menentukan suasana acara terlebih dahulu akan langsung menyaring puluhan pilihan template menjadi beberapa kandidat yang paling pas.\n- Akad di masjid atau acara bernuansa syar'i cocok dengan tata letak tenang, tipografi kaligrafi lembut, dan palet putih-zamrud.\n- Pemberkatan di gereja atau garden party terasa serasi dengan tema floral botani, watercolor lembut, dan aksen kaca modern.\n- Resepsi adat Nusantara tampil gagah dengan ornamen ukiran daerah, tenun, serta warna marun, emas, atau cokelat hangat.\n\n## Sesuaikan dengan Foto yang Dimiliki\nTidak perlu memaksakan template berbingkai foto penuh apabila jumlah foto prewedding terbatas. Kualitas visual undangan tetap bisa optimal jika pemilihan desain mengikuti bahan foto yang sudah ada.\n- Foto beresolusi tinggi dengan pencahayaan seimbang ideal untuk template bergaya editorial majalah atau sinematik.\n- Jika hanya memiliki beberapa foto santai dari ponsel, pilih tema dengan ilustrasi, monogram inisial, atau bingkai potret berukuran sedang.\n\n## Uji Demo Langsung di Layar Ponsel\nMayoritas tamu membuka tautan undangan dari WhatsApp di ponsel. Karena itu, biasakan menguji pratinjau langsung sebelum menentukan pilihan final.\n1. Buka demo template dari ponsel, bukan sekadar melihat gambar kecil di katalog.\n2. Perhatikan animasi sampul dalam tiga detik pertama — apakah elegan, ringan digulir, dan teks nama tamu tetap jelas terbaca.\n3. Cek keterbacaan jadwal akad, peta Google Maps, kolom RSVP, serta tampilan amplop digital tanpa harus memperbesar layar.\n\n> Di katalog Ulemika, setiap kartu menampilkan pratinjau hidup dari template asli sehingga desain yang kalian pilih sama persis dengan pengalaman yang diterima tamu.\n\n## Putuskan Bersama dan Konsultasikan\nPilih dua hingga tiga desain favorit, lalu diskusikan bersama pasangan agar warna undangan selaras dengan palet dekorasi atau busana acara. Setelah sepakat, tim Ulemika siap menyusun seluruh detailnya hingga tautan siap dibagikan.",
      },
      {
        slug: "data-yang-perlu-disiapkan",
        category: "Persiapan",
        title: "Checklist Data Sebelum Memesan Undangan Digital Agar Lebih Cepat Selesai",
        excerpt:
          "Daftar lengkap data mempelai, jadwal acara, tautan Google Maps, foto resolusi asli, dan rekening amplop digital untuk memangkas revisi.",
        date: "8 Desember 2026",
        body: "Undangan pernikahan digital idealnya bisa rampung dalam 1 hingga 2 hari kerja. Hal yang paling sering membuat proses mundur bukanlah pembuatannya, melainkan data acara yang masih dikirim secara terpisah.\n\n## Identitas Kedua Mempelai dan Orang Tua\nPastikan ejaan nama lengkap beserta gelar akademik maupun gelar adat sudah disepakati oleh kedua keluarga sebelum dikirim.\n- Nama panggilan dan nama lengkap kedua mempelai untuk sampul dan bagian profil.\n- Urutan penyebutan nama orang tua pria dan wanita sesuai kesepakatan keluarga.\n- Nama sapaan khusus atau kutipan ayat maupun doa pembuka bila diinginkan.\n\n## Jadwal dan Tautan Peta Lokasi Akurat\nTamu sangat bergantung pada tombol arah peta saat menuju lokasi acara, terutama untuk gedung baru atau area perumahan.\n- Hari, tanggal lengkap, dan zona waktu acara (WIB, WITA, atau WIT) untuk akad, pemberkatan, hingga resepsi.\n- Alamat lengkap gedung atau rumah beserta pin tautan resmi dari Google Maps yang sudah diuji rute mengemudinya.\n- Catatan dress code, sesi tamu, atau info parkir bila acara terbagi ke dalam beberapa jam kedatangan.\n\n## Foto Resolusi Asli dan Musik Latar\nKirim file gambar langsung melalui dokumen agar detail foto tidak pecah di layar ponsel beresolusi tinggi.\n- Foto orientasi potret dan lanskap dalam file asli, hindari hasil tangkapan layar aplikasi chat.\n- Tautan atau judul lagu pengiring pernikahan bila ingin memakai musik latar khusus.\n\n## Detail Amplop Digital atau QRIS\n- Nama bank atau e-wallet beserta nomor rekening dan nama pemilik rekening yang tertera persis.\n- Gambar kode QRIS beresolusi tajam yang sebelumnya sudah diuji pindai terlebih dahulu.\n\n> Kumpulkan seluruh komponen di atas dalam satu pesan terstruktur agar desainer bisa langsung menyusun draf utuh dan minim revisi.",
      },
      {
        slug: "rsvp-digital-untuk-tamu",
        category: "Fitur",
        title: "RSVP Digital: Cara Memantau Kehadiran Tamu Tanpa Rekap Chat Satu per Satu",
        excerpt:
          "Optimalkan fitur konfirmasi kehadiran online di undangan digital untuk memantau siapa yang hadir dan siapa yang berhalangan, tanpa rekap chat satu per satu.",
        date: "2 Desember 2026",
        body: "Menjelang hari H, salah satu pertanyaan terpenting bagi calon pengantin dan panitia keluarga adalah perkiraan jumlah tamu yang benar-benar akan hadir.\n\n## Keunggulan RSVP Terintegrasi di Undangan\nDaripada menanyakan kesediaan hadir lewat pesan pribadi yang menumpuk, tamu dapat mengisi status kehadiran langsung dari tautan undangan yang sama.\n- Tamu memilih status hadir atau berhalangan hadir hanya dalam beberapa ketukan tanpa memasang aplikasi.\n- Ucapan syukur dan doa restu tersimpan rapi bersama data konfirmasi di halaman pantau.\n\n## Langkah Efektif Mengelola Data RSVP\n1. Bagikan tautan undangan minimal 2 hingga 3 minggu sebelum acara agar tamu memiliki waktu luang untuk merespons.\n2. Pantau rekap kehadiran secara berkala melalui dashboard untuk membantu perkiraan katering, meja, dan suvenir.\n3. Kirim pengingat singkat H-5 kepada tamu prioritas atau kerabat dekat yang belum sempat mengisi form.\n\n> Tamu yang berhalangan hadir tetap bisa berpartisipasi secara hangat melalui kolom doa dan tanda kasih digital tanpa merasa canggung.",
      },
      {
        slug: "amplop-digital-qris",
        category: "Fitur",
        title: "Amplop Digital dan QRIS di Undangan Pernikahan: Cara Penyampaian yang Sopan",
        excerpt:
          "Panduan menghadirkan fitur amplop digital, kode QRIS, dan nomor rekening dengan tata bahasa yang santun agar tetap menjaga makna silaturahmi.",
        date: "25 November 2026",
        body: "Banyak tamu undangan kini lebih nyaman mengirimkan tanda kasih secara non-tunai, terutama kerabat yang berdomisili di luar kota atau memiliki jadwal bentrok saat hari acara.\n\n## Mengapa Amplop Digital Memudahkan Tamu\nDi undangan Ulemika, bagian tanda kasih disusun rapi agar tidak mendominasi keseluruhan desain undangan.\n- Kode QRIS tampil jelas dan dapat diunduh maupun dipindai langsung dari aplikasi pembayaran di ponsel.\n- Nomor rekening dilengkapi tombol salin satu ketuk untuk mencegah kesalahan input angka.\n- Nama pemilik rekening dan bank tampil transparan sebagai konfirmasi sebelum tamu mengirim.\n\n## Etika dan Hal yang Wajib Dicek Sebelum Sebar\n1. Gunakan bahasa pengantar yang halus dan menegaskan bahwa doa serta kehadiran tamu tetap menjadi kebahagiaan utama.\n2. Lakukan uji pindai kode QRIS dari ponsel lain dan pastikan nama merchant atau penerima sesuai.\n3. Periksa kembali setiap digit nomor rekening pada halaman pratinjau sebelum tautan dibagikan ke tamu pertama.\n\n> Penempatan bagian amplop digital umumnya diletakkan di paruh bawah setelah galeri dan buku ucapan agar alur membaca tetap terasa hangat dan elegan.",
      },
      {
        slug: "undangan-tanpa-foto-prewedding",
        category: "Inspirasi",
        title: "Belum Punya Foto Prewedding? Ini Cara Membuat Undangan Tetap Personal",
        excerpt:
          "Tips memilih undangan pernikahan digital tanpa foto wajah memakai monogram inisial, ilustrasi botani, dan tipografi klasik yang tetap mewah.",
        date: "18 November 2026",
        body: "Tidak semua pasangan memiliki waktu, anggaran, atau keinginan untuk melakukan sesi pemotretan prewedding. Kabar baiknya, undangan digital tanpa foto sering kali terlihat lebih bersih dan abadi.\n\n## Tiga Gaya Desain Andalan Tanpa Foto\n- Monogram Inisial: Menjadikan huruf pertama nama kedua mempelai sebagai lambang visual utama di sampul pembuka.\n- Ilustrasi Tematik: Menggambarkan nuansa pasangan lewat ilustrasi gedung bersejarah, arsitektur adat, atau rangkaian bunga pilihan.\n- Tipografi Editorial: Memadukan jenis huruf serif klasik dan jarak ruang putih yang lega sehingga nama kalian tampil seperti sampul buku eksklusif.\n\n## Cara Menjaga Kesan Personal Tetap Kuat\n1. Pilih palet warna yang selaras dengan konsep akad atau resepsi agar terasa terhubung.\n2. Tambahkan kisah singkat perjalanan bertemu atau kutipan bermakna di bagian cerita cinta.\n3. Jika ada satu atau dua foto kasual bersama keluarga, tampilkan seperlunya di bagian akhir alih-alih di sampul utama.\n\n> Jelajahi pilihan kategori Tanpa Foto dan Islami Syar'i di katalog Ulemika untuk melihat bagaimana ornamen, kaligrafi, dan tipografi membangun kesan mewah tanpa harus memasang foto wajah.",
      },
      {
        slug: "membagikan-undangan-ke-tamu",
        category: "Panduan Memilih",
        title: "Cara Membagikan Tautan Undangan Digital Agar Dibuka, Bukan Sekadar Diteruskan",
        excerpt:
          "Strategi menyusun kata pengantar WhatsApp yang personal, memanfaatkan fitur nama tamu otomatis, dan menentukan waktu kirim terbaik.",
        date: "10 November 2026",
        body: "Tautan undangan yang sama dapat terasa seperti panggilan hormat yang tulus atau seperti pesan berantai biasa—perbedaannya ada pada cara kalian menyapa penerimanya.\n\n## Manfaatkan Fitur Nama Tamu di Sampul\nDi Ulemika, satu halaman undangan mendukung kustomisasi parameter nama tamu sehingga sampul pembuka langsung menyebut nama penerima secara personal.\n- Hindari membagikan tautan mentah tanpa menyertakan sapaan di bagian atas pesan.\n- Pisahkan gaya bahasa pesan pengantar untuk keluarga besar, rekan kerja, dan sahabat sebaya.\n\n## Susunan Pesan WhatsApp yang Rapi dan Sopan\n1. Awali dengan salam dan sapaan personal menggunakan nama atau panggilan hormat tamu.\n2. Sebutkan maksud baik serta jadwal ringkas acara di badan pesan agar tamu langsung menangkap tanggal pentingnya.\n3. Sertakan tautan personal dengan instruksi singkat bagi tamu senior untuk menekan tombol Buka Undangan.\n4. Tutup dengan ucapan terima kasih dan permohonan doa restu.\n\n> Waktu terbaik mengirim undangan WhatsApp umumnya pukul 09.00–11.30 atau 19.00–20.30 saat penerima sedang santai memeriksa ponsel.",
      },
    ],
  },
  about: {
    title: "Undangan yang dibuatkan dengan sungguh-sungguh, untuk hari yang tidak terulang.",
    subtitle:
      "Ulemika membantu calon pengantin membagikan kabar bahagia lewat satu tautan yang indah di ponsel tamu — tanpa harus bisa desain, tanpa bolak-balik mengurus cetakan.",
    story:
      "Ulemika berangkat dari pengamatan sederhana: undangan adalah kesan pertama pernikahan kalian, tetapi mengurusnya sering menjadi beban terakhir di tengah persiapan yang sudah padat.\n\nKarena itu kami memilih jalan yang berbeda. Kalian memilih desain dari katalog yang bisa dilihat langsung demonya, mengirim data lewat WhatsApp, dan kami yang membuatkan undangannya sampai siap dibagikan — lengkap dengan RSVP, ucapan, galeri, peta lokasi, hitung mundur, dan amplop digital.\n\nSetiap template dirancang sebagai dunia kecilnya sendiri: satu adegan, satu benda ikonik, satu material. Ada gerbang kaca taman yang membuka, sulur yang terurai, sampai tenun dan ukiran adat — agar sampul undangan terasa seperti memasuki hari itu, bukan sekadar membuka halaman.\n\nTeks halaman ini contoh awal dan siap direvisi pemilik dari CMS.",
    valuesTitle: "Yang kami pegang",
    values: [
      {
        title: "Dibuatkan sampai jadi",
        description:
          "Kalian tidak ditinggalkan dengan editor yang membingungkan. Kirim data, periksa pratinjau, minta revisi, lalu bagikan tautannya.",
      },
      {
        title: "Desain yang punya dunia",
        description:
          "22 template dari adat sampai modern, masing-masing dengan adegan, ornamen, dan animasi pembuka khasnya sendiri.",
      },
      {
        title: "Jujur soal harga",
        description:
          "Satu harga sekali bayar dengan isi paket yang tertulis jelas. Tanpa biaya tersembunyi selama masa aktif paket.",
      },
      {
        title: "Tamu dimudahkan",
        description:
          "Satu tautan berisi semua yang tamu butuhkan: jadwal, peta, RSVP, ucapan, dan amplop digital, ringan dibuka di ponsel.",
      },
    ],
    sections: [
      {
        title: "Cara kami bekerja",
        body: "1. Kalian memilih template dari katalog dan membuka demonya.\n2. Data dikirim lewat WhatsApp: nama, jadwal, lokasi, foto, dan rekening atau QRIS bila memakai amplop digital.\n3. Undangan dibuatkan dan pratinjaunya dikirim untuk diperiksa.\n4. Revisi dikerjakan sesuai paket, lalu tautan final siap dibagikan ke tamu.\n\nSeluruh proses berjalan online, jadi kami bisa melayani pasangan dari seluruh Indonesia.",
      },
      {
        title: "Untuk vendor dan reseller",
        body: "Wedding organizer, fotografer, MUA, dekorasi, dan reseller undangan digital dapat menawarkan katalog Ulemika ke kliennya, sementara kami yang membuatkan undangannya. Skema kemitraan dijelaskan terbuka di halaman Vendor & Reseller.",
      },
    ],
  },
  contactPage: {
    title: "Ceritakan hari bahagiamu, kami bantu wujudkan undangannya.",
    subtitle:
      "Tanya dulu juga boleh. Sampaikan tanggal, tema, dan kebutuhanmu lewat WhatsApp — kami bantu pilihkan template yang tepat dan jelaskan langkah berikutnya tanpa kewajiban memesan.",
    checklist: [
      {
        title: "Tanggal dan kota acara",
        description: "Agar kami bisa memastikan jadwal pengerjaan dan masa aktif paket yang cocok.",
      },
      {
        title: "Template yang kamu sukai",
        description: "Sebutkan nama desain dari katalog, atau ceritakan suasana yang kamu inginkan bila belum memilih.",
      },
      {
        title: "Foto dan data yang sudah ada",
        description: "Foto berdua, nama lengkap, dan lokasi acara bila sudah siap — belum lengkap pun tidak apa-apa.",
      },
      {
        title: "Kebutuhan khusus",
        description: "Amplop digital QRIS, musik latar pilihan, dua bahasa, atau permintaan lain yang ingin kamu tanyakan.",
      },
    ],
    note: "Jam layanan dan alamat di halaman ini mengikuti data kontak di CMS. Nomor WhatsApp hanya ditampilkan bila sudah diisi pemilik di CMS, agar tombol chat tidak mengarah ke nomor yang salah.",
  },
};

const MAX_TEXT = 600;
const MAX_LONG_TEXT = 2000;

function cleanText(value: unknown, fallback: string, max = MAX_TEXT): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, max);
  return trimmed;
}

function cleanNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(/[^0-9.]/g, "")) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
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


/**
 * Batch 1 kepercayaan publik: teks penanda dummy dari dokumen CMS lama
 * tidak boleh tampil sebagai fakta publik. Kalimat internal ("bisa
 * diubah di CMS", "dummy contoh", dst.) dibuang saat normalisasi,
 * testimoni bertanda "(contoh)" disembunyikan sampai pemilik mengisi
 * testimoni asli, dan kontak dummy bawaan dikosongkan.
 */
const DUMMY_SENTENCE =
  /[^.!?\n]*(?:bisa diubah di CMS|bisa disesuaikan di CMS|dummy contoh|contoh awal|di CMS)[^.!?\n]*[.!?]?/gi;

function scrubDummyText(value: string): string {
  return value
    .replace(DUMMY_SENTENCE, "")
    .replace(/Skema contoh kemitraan/g, "Skema kemitraan")
    .replace(/Pada skema contoh ini/g, "Pada skema ini")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const DUMMY_CONTACT_VALUES = new Set([
  "halo@nimantra.id",
  "https://instagram.com/nimantra.id",
  "https://www.instagram.com/nimantra.id",
  "https://tiktok.com/@nimantra.id",
  "https://www.tiktok.com/@nimantra.id",
]);

/** Jumlah template berubah 24 -> 22 saat V2/V3 dihapus (2026-12-24);
 *  copy CMS lama yang menyebut angka lama disamakan saat dibaca. */
function fixTemplateCount(value: string): string {
  return value
    .replace(/\b24 (template|desain|Tema)\b/g, "22 $1")
    .replace(/\b19 desain\b/g, "17 desain");
}

function scrubContactValue(value: string): string {
  return DUMMY_CONTACT_VALUES.has(value.trim().toLowerCase()) ? "" : value;
}

/** Rebranding 2026-12-25: dokumen CMS lama yang masih menyebut nama
 *  lama disamakan ke ulemika saat dibaca, tanpa simpan ulang. Host dan
 *  handle lama (nimantra.vercel.app / nimantra.id) dipertahankan sampai
 *  domain dan akun resmi diganti pemiliknya. */
function rebrandText(value: string): string {
  return value
    .replace(/Nimantra(?!\.id|\.vercel\.app)/g, "Ulemika")
    .replace(/nimantra(?!\.id|\.vercel\.app)/g, "ulemika");
}

function rebrandDeep<T>(value: T): T {
  if (typeof value === "string") return rebrandText(value) as T;
  if (Array.isArray(value)) return value.map(rebrandDeep) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, k === "contact" ? v : rebrandDeep(v)])
    ) as T;
  }
  return value;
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
  const blog = asRecord(root.blog);
  const about = asRecord(root.about);
  const contactPage = asRecord(root.contactPage);

  const result: LandingContent = {
    hero: {
      badge: fixTemplateCount(cleanText(hero.badge, d.hero.badge, 120)),
      title: cleanText(hero.title, d.hero.title, 200),
      titleAccent: cleanText(hero.titleAccent, d.hero.titleAccent, 200),
      subtitle: cleanText(hero.subtitle, d.hero.subtitle, MAX_LONG_TEXT),
      coupleNames: cleanText(hero.coupleNames, d.hero.coupleNames, 120),
      eventLine: cleanText(hero.eventLine, d.hero.eventLine, 200),
    },
    catalogPrices: (() => {
      const raw = asRecord(root.catalogPrices);
      const out = {} as CatalogCategoryPrices;
      for (const cat of CATALOG_CATEGORIES) {
        const fallback = d.catalogPrices[cat];
        const entry = asRecord(raw[cat]);
        out[cat] = {
          price: cleanNumber(entry.price, fallback.price, 0, 50_000_000),
          compareAt: cleanNumber(entry.compareAt, fallback.compareAt, 0, 50_000_000),
          discountPercent: cleanNumber(entry.discountPercent, fallback.discountPercent, 0, 99),
        };
      }
      return out;
    })(),
    templates: (() => {
      // Template IDs come from the registry (legacy v1–v4 + semantic IDs);
      // CMS edits names/badges/demo links, never invents IDs. Registry
      // templates missing from a saved CMS document (e.g. pilots added
      // after the last save) are appended from defaults so new templates
      // reach the catalog without wiping the admin's edits.
      const cleaned = cleanList(root.templates, d.templates, 22, (item, index) => {
        const fallback = d.templates[index] ?? d.templates[0];
        const version = cleanText(item.version, fallback.version, 40).toLowerCase();
        const byVersion = d.templates.find((t) => t.version === version);
        // Versi yang sudah dihapus dari registry (v2/v3) atau tidak
        // dikenal dibuang; template registry yang hilang ditambahkan
        // kembali dari default di bawah.
        if (!isTemplateId(version)) return null;
        const resolvedVersion = version;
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
          // Demo selalu undangan contoh fiktif /demo/<template>; tautan
          // CMS lama ke undangan pelanggan tidak pernah dipakai publik.
          demoUrl: `/demo/${resolvedVersion}`,
          ...(isCatalogCategory(item.category)
            ? { category: item.category }
            : {}),
        };
      });
      const seen = new Set<string>();
      const deduped = cleaned.filter(
        (t): t is NonNullable<typeof t> =>
          t !== null && (seen.has(t.version) ? false : (seen.add(t.version), true))
      );
      for (const fallback of d.templates) {
        if (!seen.has(fallback.version)) deduped.push(fallback);
      }
      return deduped.slice(0, 22);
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
        priceValue: cleanNumber(item.priceValue, fallback.priceValue, 0, 100_000_000),
        period: cleanText(item.period, fallback.period, 80),
        description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
        features: (features.length > 0 ? features : fallback.features).map(fixTemplateCount),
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
      const fallback = d.testimonials[index] ?? { name: "", detail: "", quote: "" };
      return {
        name: cleanText(item.name, fallback.name, 120),
        detail: cleanText(item.detail, fallback.detail, 160),
        quote: cleanText(item.quote, fallback.quote, MAX_LONG_TEXT),
      };
    }),
    faqs: cleanList(root.faqs, d.faqs, 12, (item, index) => {
      const fallback = d.faqs[index] ?? d.faqs[0];
      return {
        category: cleanText(item.category, fallback.category, 80) || fallback.category,
        question: cleanText(item.question, fallback.question, 300),
        answer: cleanText(item.answer, fallback.answer, MAX_LONG_TEXT),
      };
    }),
    contact: {
      // Dokumen CMS lama yang kontaknya masih kosong memakai kontak
      // resmi, agar floating WhatsApp, form CTA, footer, dan halaman
      // kontak langsung aktif tanpa simpan ulang. Nilai lain yang
      // tersimpan di CMS tetap dipertahankan.
      whatsapp:
        cleanText(contact.whatsapp, d.contact.whatsapp, 30).replace(/[^0-9]/g, "") ||
        d.contact.whatsapp,
      email: cleanText(contact.email, d.contact.email, 160),
      instagram: cleanUrl(contact.instagram, d.contact.instagram) || d.contact.instagram,
      tiktok: cleanUrl(contact.tiktok, d.contact.tiktok) || d.contact.tiktok,
      address: cleanText(contact.address, d.contact.address, 300),
      hours: cleanText(contact.hours, d.contact.hours, 160),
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
      highlightsTitle: cleanText(partner.highlightsTitle, d.partner.highlightsTitle, 200) || d.partner.highlightsTitle,
      highlights: cleanList(partner.highlights, d.partner.highlights, 6, (item, index) => {
        const fallback = d.partner.highlights[index] ?? d.partner.highlights[0];
        return {
          title: cleanText(item.title, fallback.title, 160),
          description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
        };
      }),
      commission: cleanText(partner.commission, d.partner.commission, MAX_LONG_TEXT),
      commissionRate: cleanNumber(partner.commissionRate, d.partner.commissionRate, 0, 100),
      // Dokumen CMS lama belum punya dua jalur kemitraan: terisi default
      // model gabungan yang disetujui pemilik, tanpa simpan ulang.
      pathsTitle: cleanText(partner.pathsTitle, d.partner.pathsTitle, 240) || d.partner.pathsTitle,
      pathsSubtitle: cleanText(partner.pathsSubtitle, d.partner.pathsSubtitle, MAX_LONG_TEXT) || d.partner.pathsSubtitle,
      referralTitle: cleanText(partner.referralTitle, d.partner.referralTitle, 120) || d.partner.referralTitle,
      referralDescription: cleanText(partner.referralDescription, d.partner.referralDescription, MAX_LONG_TEXT) || d.partner.referralDescription,
      referralFit: cleanText(partner.referralFit, d.partner.referralFit, 200) || d.partner.referralFit,
      selfServeTitle: cleanText(partner.selfServeTitle, d.partner.selfServeTitle, 120) || d.partner.selfServeTitle,
      selfServeDescription: cleanText(partner.selfServeDescription, d.partner.selfServeDescription, MAX_LONG_TEXT) || d.partner.selfServeDescription,
      selfServeFit: cleanText(partner.selfServeFit, d.partner.selfServeFit, 200) || d.partner.selfServeFit,
      vendorPlans: cleanList(partner.vendorPlans, d.partner.vendorPlans, 6, (item, index) => {
        const fallback = d.partner.vendorPlans[index] ?? d.partner.vendorPlans[0];
        return {
          name: cleanText(item.name, fallback.name, 80) || fallback.name,
          price: (cleanText(item.price, fallback.price, 60) || fallback.price).replace(/\s*\/\s*bulan\s*$/i, ""),
          quota: cleanText(item.quota, fallback.quota, 80) || fallback.quota,
        };
      }),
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
          category: cleanText(item.category, fallback.category, 80) || fallback.category,
        question: cleanText(item.question, fallback.question, 300),
          answer: cleanText(item.answer, fallback.answer, MAX_LONG_TEXT),
        };
      }),
    },
    // Dokumen CMS lama belum punya blog/about/contactPage: normalisasi
    // mengisinya dari default dummy, tanpa migrasi dan tanpa simpan ulang.
    blog: {
      title: cleanText(blog.title, d.blog.title, 240),
      subtitle: cleanText(blog.subtitle, d.blog.subtitle, MAX_LONG_TEXT),
      articles: cleanList(blog.articles, d.blog.articles, 24, (item, index) => {
        const fallback = d.blog.articles[index] ?? d.blog.articles[0];
        const slug = cleanText(item.slug, fallback.slug, 120)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        const rawCover = cleanText(item.coverImage, "", 500);
        const coverImage =
          rawCover && isAllowedCmsImageUrl(rawCover) ? rawCover : "";
        const coverAlt = cleanText(item.coverAlt, "", 160);
        const seoTitle = cleanText(item.seoTitle, "", 120);
        const seoDescription = cleanText(item.seoDescription, "", 240);
        const focusKeyword = cleanText(item.focusKeyword, "", 80);
        const authorName = cleanText(item.authorName, "", 80);
        const keywords = Array.isArray(item.keywords)
          ? item.keywords
              .map((kw) => cleanText(kw, "", 50))
              .filter(Boolean)
              .slice(0, 12)
          : typeof item.keywords === "string"
            ? item.keywords
                .split(",")
                .map((kw) => kw.trim().slice(0, 50))
                .filter(Boolean)
                .slice(0, 12)
            : [];
        return {
          slug: slug || fallback.slug,
          category: cleanText(item.category, fallback.category, 80),
          title: cleanText(item.title, fallback.title, 240),
          excerpt: cleanText(item.excerpt, fallback.excerpt, MAX_LONG_TEXT),
          date: cleanText(item.date, fallback.date, 80),
          // Batas lebih besar agar beberapa foto isi artikel (baris
          // markdown URL storage) tidak terpotong; foto ber-host di luar
          // storage Ulemika dibuang saat normalisasi.
          body: sanitizeCmsBodyImages(cleanText(item.body, fallback.body, 20000)),
          ...(coverImage ? { coverImage } : {}),
          ...(coverAlt ? { coverAlt } : {}),
          ...(seoTitle ? { seoTitle } : {}),
          ...(seoDescription ? { seoDescription } : {}),
          ...(focusKeyword ? { focusKeyword } : {}),
          ...(keywords.length > 0 ? { keywords } : {}),
          ...(authorName ? { authorName } : {}),
        };
      }),
    },
    about: {
      title: cleanText(about.title, d.about.title, 300),
      subtitle: cleanText(about.subtitle, d.about.subtitle, MAX_LONG_TEXT),
      story: cleanText(about.story, d.about.story, 8000),
      valuesTitle: cleanText(about.valuesTitle, d.about.valuesTitle, 200) || d.about.valuesTitle,
      values: cleanList(about.values, d.about.values, 8, (item, index) => {
        const fallback = d.about.values[index] ?? d.about.values[0];
        return {
          title: cleanText(item.title, fallback.title, 160),
          description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
        };
      }),
      sections: cleanList(about.sections, d.about.sections, 10, (item, index) => {
        const fallback = d.about.sections[index] ?? d.about.sections[0];
        return {
          title: cleanText(item.title, fallback.title, 200),
          body: cleanText(item.body, fallback.body, 4000),
        };
      }),
    },
    contactPage: {
      title: cleanText(contactPage.title, d.contactPage.title, 300),
      subtitle: cleanText(contactPage.subtitle, d.contactPage.subtitle, MAX_LONG_TEXT),
      checklist: cleanList(contactPage.checklist, d.contactPage.checklist, 8, (item, index) => {
        const fallback = d.contactPage.checklist[index] ?? d.contactPage.checklist[0];
        return {
          title: cleanText(item.title, fallback.title, 160),
          description: cleanText(item.description, fallback.description, MAX_LONG_TEXT),
        };
      }),
      note: cleanText(contactPage.note, d.contactPage.note, MAX_LONG_TEXT),
    },
  };

  // --- Batch 3 flow & copy: migrasi dokumen CMS lama ---
  // Copy lama yang hanya menjelaskan jalur dibuatkan/referral (atau fitur
  // paket tidak kumulatif) diganti copy dua jalur yang benar, hanya bila
  // teks tersimpan masih memuat penanda lama yang dikenal. Editan pemilik
  // yang sudah berbeda tidak ditimpa.
  const OLD_PARTNER_MARKERS =
    /Ulemika yang membuatkan|tampil dengan merek Ulemika|mengikuti harga paket di halaman ini|tanggal 5 bulan berikutnya|Dibuatkan sampai jadi|Komisi yang jelas|kami yang membuatkan undangannya|Halaman ini menjelaskan cara kerja sama/;
  if (OLD_PARTNER_MARKERS.test(result.partner.subtitle)) result.partner.subtitle = d.partner.subtitle;
  if (OLD_PARTNER_MARKERS.test(result.partner.pageSubtitle)) result.partner.pageSubtitle = d.partner.pageSubtitle;
  if (result.partner.highlights.some((h) => OLD_PARTNER_MARKERS.test(`${h.title} ${h.description}`))) {
    result.partner.highlights = d.partner.highlights;
  }
  if (result.partner.sections.some((sec) => OLD_PARTNER_MARKERS.test(`${sec.title} ${sec.body}`))) {
    result.partner.sections = d.partner.sections;
  }
  if (result.partner.faqs.some((f) => OLD_PARTNER_MARKERS.test(`${f.question} ${f.answer}`))) {
    result.partner.faqs = d.partner.faqs;
  }
  // FAQ pembeda dua model selalu ada di landing.
  if (!result.faqs.some((f) => f.question === d.faqs[0].question)) {
    result.faqs = [d.faqs[0], ...result.faqs].slice(0, 12);
  }
  // Langkah lama yang mengunci model dibuatkan.
  result.steps = result.steps.map((step, index) =>
    step.title === "Kami buatkan" || step.title === "Chat & kirim data"
      ? (d.steps[index] ?? step)
      : step
  );
  // Fitur paket lama tidak kumulatif dan tanpa tier template.
  const OLD_PACKAGE_FEATURE = /1 template pilihan dari katalog|Galeri hingga 50 foto \+ video latar|Paket paling lengkap/;
  result.packages = result.packages.map((pkg, index) => {
    const fallback = d.packages.find((x) => x.name === pkg.name) ?? d.packages[index];
    if (!fallback) return pkg;
    const stale = OLD_PACKAGE_FEATURE.test(
      `${pkg.description} ${pkg.features.join(" ")}`
    );
    return stale ? { ...pkg, description: fallback.description, features: fallback.features } : pkg;
  });
  // Janji RSVP lama (jumlah tamu) disamakan dengan form Hadir/Berhalangan.
  for (const article of result.blog.articles) {
    if (article.slug !== "rsvp-digital-untuk-tamu") continue;
    article.body = article.body.replace(
      /- Tersedia pilihan jumlah tamu[^\n]*\n?/g,
      ""
    );
    if (/menghitung porsi katering, jumlah kursi, hingga pembagian suvenir secara akurat/.test(article.excerpt)) {
      article.excerpt = d.blog.articles.find((a) => a.slug === article.slug)?.excerpt ?? article.excerpt;
    }
  }

  // --- Pembersihan kepercayaan publik (lihat scrubDummyText) ---
  result.testimonials = result.testimonials.filter(
    (t) => !/\(contoh\)/i.test(`${t.name} ${t.detail} ${t.quote}`)
  );
  result.contact.email = scrubContactValue(result.contact.email);
  // Handle lama era dummy diganti akun resmi Ulemika, bukan dikosongkan.
  result.contact.instagram =
    scrubContactValue(result.contact.instagram) || OFFICIAL_INSTAGRAM_URL;
  result.contact.tiktok =
    scrubContactValue(result.contact.tiktok) || OFFICIAL_TIKTOK_URL;
  if (/dummy/i.test(result.contact.address)) result.contact.address = "";
  result.about.story = scrubDummyText(result.about.story);
  for (const section of [...result.partner.sections, ...result.about.sections]) {
    section.body = scrubDummyText(section.body);
  }
  for (const faq of [...result.faqs, ...result.partner.faqs]) {
    faq.answer = scrubDummyText(faq.answer);
  }
  // Selama nomor WhatsApp belum diisi, copy publik tidak menjanjikan
  // jalur WhatsApp; arahkan ke form konsultasi yang benar-benar ada.
  const whatsappReady =
    result.contact.whatsapp ||
    (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");
  if (!whatsappReady) {
    const honest = (value: string) =>
      value
        .replace(/lewat WhatsApp/g, "lewat form konsultasi")
        .replace(/via WhatsApp/g, "via form konsultasi")
        .replace(/melalui WhatsApp/g, "melalui form konsultasi")
        .replace(/satu pintu WhatsApp/g, "satu pintu form konsultasi")
        .replace(/Chat WhatsApp kami/g, "Isi form kemitraan");
    result.hero.subtitle = honest(result.hero.subtitle);
    result.cta.subtitle = honest(result.cta.subtitle);
    result.about.story = honest(result.about.story);
    for (const step of result.steps) step.description = honest(step.description);
    for (const faq of [...result.faqs, ...result.partner.faqs]) faq.answer = honest(faq.answer);
    for (const section of [...result.partner.sections, ...result.about.sections]) {
      section.body = honest(section.body);
    }
    for (const highlight of result.partner.highlights) {
      highlight.description = honest(highlight.description);
    }
    result.partner.subtitle = honest(result.partner.subtitle);
    result.partner.pageSubtitle = honest(result.partner.pageSubtitle);
    result.partner.pathsSubtitle = honest(result.partner.pathsSubtitle);
    result.partner.referralDescription = honest(result.partner.referralDescription);
    result.partner.selfServeDescription = honest(result.partner.selfServeDescription);
  }
  // --- Brief landing 2026-12-25: migrasi dokumen CMS lama ---
  if (/22 template pilihan/.test(result.hero.badge)) result.hero.badge = d.hero.badge;
  if (/terasa seperti/.test(result.hero.title)) {
    result.hero.title = d.hero.title;
    result.hero.titleAccent = d.hero.titleAccent;
  }
  // Isi fitur & penamaan kategori harga: dokumen CMS lama yang masih
  // memuat label paket lama atau fitur lama dimigrasi ke nama & copy baru.
  const OLD_PACKAGE_NAME: Record<string, string> = {
    "Paket Sederhana": "Tanpa Foto",
    "Paket Favorit": "Favorit",
    "Paket Premium": "Premium",
  };
  const STALE_PACKAGE_FEATURES =
    /Masa aktif (6|12|24) bulan|Storage akun|Kredit kecil|Tanpa watermark|Semua fitur Paket|Template Standard \(8 desain\)|Revisi hingga|Dibantu susun kata-kata undangan|8 tema dasar siap pakai|Galeri 10 foto kenangan|17 tema dasar & premium|Semua 22 tema, termasuk Signature/;
  const STALE_PACKAGE_DESCRIPTION =
    /pilihan kebanyakan pasangan|undangan digital rapi dan siap bagikan tanpa ribet|17 tema dasar & premium, galeri 30 foto|paling sinematik dengan video latar dan prioritas pengerjaan/i;
  result.packages = result.packages.map((pkg, index) => {
    const mappedName = OLD_PACKAGE_NAME[pkg.name] ?? pkg.name;
    const fallback = d.packages.find((x) => x.name === mappedName) ?? d.packages[index];
    if (!fallback) return { ...pkg, name: mappedName };
    return {
      ...pkg,
      name: mappedName,
      period: !pkg.period || pkg.period === "sekali bayar" ? fallback.period : pkg.period,
      description: STALE_PACKAGE_DESCRIPTION.test(pkg.description)
        ? fallback.description
        : pkg.description,
      features: STALE_PACKAGE_FEATURES.test(pkg.features.join(" "))
        ? fallback.features
        : pkg.features,
    };
  });
  if (result.steps.length !== 3 || result.steps.some((x) => /dibagikan lewat form konsultasi/.test(x.description))) {
    result.steps = d.steps;
  }
  return rebrandDeep(result);
}
