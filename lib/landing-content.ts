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
 * kontak/sosial, masa aktif, dan ketentuan di sini BUKAN fakta final —
 * ganti di CMS sebelum dipromosikan sebagai penawaran asli. Nomor WhatsApp
 * sengaja dikosongkan agar tombol chat tidak mengarah ke nomor orang lain;
 * isi nomor asli di CMS (atau env NEXT_PUBLIC_WHATSAPP_NUMBER).
 */

import { sanitizeCmsBodyImages } from "./blog-seo.ts";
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
    badge: "Undangan digital pernikahan · 24 template pilihan",
    title: "Undangan pernikahan digital yang terasa seperti",
    titleAccent: "undangan sungguhan.",
    subtitle:
      "Pilih desain favoritmu, kirim data lewat WhatsApp, dan kami buatkan sampai siap dibagikan — lengkap dengan RSVP, ucapan, galeri, peta lokasi, dan amplop digital dalam satu tautan yang indah di ponsel tamu.",
    coupleNames: "Alya & Bima",
    eventLine: "Sabtu, 14 Februari 2026 · Jakarta",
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
      version: "v2",
      name: "Zamrud Klasik",
      character: "Tata letak klasik yang rapi dengan aksen hijau dalam.",
      badge: "",
      demoUrl: "/demo/v2",
    },
    {
      version: "v3",
      name: "Krem Minimalis",
      character: "Bersih dan ringan, fokus pada nama dan detail acara.",
      badge: "",
      demoUrl: "/demo/v3",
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
      name: "Paket Sederhana",
      price: "Rp 99.000",
      priceValue: 99000,
      period: "sekali bayar",
      description: "Untuk pasangan yang ingin undangan digital rapi dan siap bagikan tanpa ribet.",
      features: [
        "1 template pilihan dari katalog",
        "Masa aktif 6 bulan",
        "RSVP & ucapan tamu",
        "Galeri hingga 10 foto",
        "Amplop digital transfer & QRIS",
        "Musik latar pilihan",
        "Nama tamu di sampul undangan",
        "Peta lokasi & simpan ke kalender",
        "Revisi hingga 2 kali",
      ],
      highlighted: false,
    },
    {
      name: "Paket Favorit",
      price: "Rp 149.000",
      priceValue: 149000,
      period: "sekali bayar",
      description: "Paket paling lengkap untuk kebanyakan pasangan, dengan amplop digital dan musik latar.",
      features: [
        "Masa aktif 12 bulan",
        "Amplop digital transfer & QRIS",
        "Galeri hingga 30 foto + kisah cinta",
        "Musik latar pilihan",
        "Nama tamu di sampul undangan",
        "Revisi hingga 5 kali",
      ],
      highlighted: true,
    },
    {
      name: "Paket Premium",
      price: "Rp 249.000",
      priceValue: 249000,
      period: "sekali bayar",
      description: "Pengalaman paling sinematik dengan video latar dan prioritas pengerjaan.",
      features: [
        "Masa aktif 24 bulan",
        "Galeri hingga 50 foto + video latar",
        "Prioritas pengerjaan 1 hari kerja",
        "Revisi sepuasnya sebelum hari H",
        "Bantuan susun teks undangan",
      ],
      highlighted: false,
    },
  ],
  steps: [
    {
      title: "Pilih template",
      description:
        "Jelajahi katalog dan buka demo tiap desain. Rasakan animasi pembukanya, lalu tentukan yang paling cocok dengan tema acaramu.",
    },
    {
      title: "Chat & kirim data",
      description:
        "Hubungi kami lewat WhatsApp, lalu kirim nama mempelai, tanggal dan lokasi acara, foto pilihan, serta rekening atau QRIS bila memakai amplop digital.",
    },
    {
      title: "Kami buatkan",
      description:
        "Undanganmu dibuatkan dalam 1–2 hari kerja setelah data lengkap. Pratinjaunya dikirim untuk kamu periksa dari ponselmu sendiri.",
    },
    {
      title: "Revisi & bagikan",
      description:
        "Minta perbaikan bila ada yang kurang pas. Setelah final, satu tautan siap dibagikan ke seluruh tamu lewat WhatsApp.",
    },
  ],
  testimonials: [],
  faqs: [
    {
      category: "Pembuatan",
      question: "Berapa lama undangan saya aktif?",
      answer:
        "Tergantung paket yang dipilih: Paket Sederhana aktif 6 bulan, Paket Favorit 12 bulan, dan Paket Premium 24 bulan, terhitung sejak undangan selesai dibuat. Masa aktif bisa diperpanjang dengan menghubungi kami lewat WhatsApp.",
    },
    {
      category: "Pembuatan",
      question: "Berapa lama proses pembuatannya?",
      answer:
        "Umumnya 1–2 hari kerja setelah data dan foto lengkap kami terima. Paket Premium mendapat prioritas pengerjaan 1 hari kerja. Pratinjau selalu dikirim untuk kamu periksa sebelum undangan dibagikan.",
    },
    {
      category: "Fitur & Revisi",
      question: "Bisakah saya meminta revisi?",
      answer:
        "Bisa. Paket Sederhana mencakup revisi hingga 2 kali, Paket Favorit hingga 5 kali, dan Paket Premium revisi sepuasnya sebelum hari H. Revisi meliputi perbaikan teks, tanggal, lokasi, dan penggantian foto.",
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
    // Sengaja kosong: isi nomor WhatsApp asli di CMS agar tombol chat
    // tidak mengarah ke nomor dummy milik orang lain.
    whatsapp: "",
    email: "",
    instagram: "",
    tiktok: "",
    address: "",
    hours: "Senin–Sabtu · 09.00–21.00 WIB",
  },
  cta: {
    title: "Hari bahagiamu pantas diumumkan dengan indah.",
    subtitle:
      "Ceritakan tanggal, tema, dan kebutuhanmu lewat WhatsApp. Kami bantu pilihkan desain yang tepat dan buatkan undangannya sampai siap dibagikan ke tamu-tamumu.",
  },
  partner: {
    title: "Punya klien yang akan menikah? Tawarkan Nimantra.",
    subtitle:
      "Untuk wedding organizer, fotografer, MUA, dekorasi, percetakan, dan reseller undangan digital: tawarkan katalog Nimantra ke klienmu, kami yang membuatkan undangannya sampai siap dibagikan.",
    highlightsTitle: "Keuntungan menjadi mitra Nimantra",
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
        title: "Komisi yang jelas",
        description:
          "Komisi 20% dari harga paket untuk setiap pesanan yang berhasil, dibayarkan berkala via transfer.",
      },
    ],
    commission:
      "Komisi 20% dari harga paket untuk setiap pesanan Mitra Referral yang berhasil. Tanpa minimum pemesanan dan tanpa biaya pendaftaran.",
    commissionRate: 20,
    pathsTitle: "Dua jalur kemitraan, pilih yang cocok untuk usahamu",
    pathsSubtitle:
      "Keduanya tidak dipungut bersamaan pada pesanan yang sama: pilih dibantu tim Nimantra dengan komisi, atau membuat undangan sendiri dengan kredit prabayar.",
    referralTitle: "Mitra Referral",
    referralDescription:
      "Tanpa langganan. Klien membayar harga retail, tim Nimantra yang membuatkan undangannya, dan kamu menerima komisi 20% dari setiap pesanan yang berhasil.",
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
    pageTitle: "Kemitraan Vendor & Reseller Nimantra",
    pageSubtitle:
      "Halaman ini menjelaskan cara kerja sama, pembagian peran, dan hal-hal yang perlu disepakati sebelum kamu menawarkan undangan digital Nimantra ke klienmu.",
    sections: [
      {
        title: "Siapa yang bisa bergabung",
        body: "Kemitraan ini ditujukan untuk usaha dan perorangan yang rutin bertemu calon pengantin, misalnya:\n- Wedding organizer dan wedding planner\n- Fotografer, videografer, dan MUA\n- Dekorasi, catering, dan venue\n- Percetakan undangan dan suvenir\n- Reseller undangan digital yang sudah punya kanal penjualan sendiri\n\nTidak ada biaya pendaftaran dan tidak ada minimum pemesanan. Mitra dapat melayani klien dari seluruh Indonesia karena seluruh proses berjalan online lewat WhatsApp.",
      },
      {
        title: "Cara kerja sama berjalan",
        body: "1. Daftar lewat WhatsApp dan ceritakan usahamu.\n2. Sepakati skema kemitraan secara tertulis sebelum mulai menjual.\n3. Tawarkan katalog dan demo Nimantra ke klienmu.\n4. Kirim data klien yang sudah sepakat: nama mempelai, tanggal dan lokasi acara, foto pilihan, serta rekening atau QRIS bila memakai amplop digital.\n5. Undangan dibuatkan dalam 1–2 hari kerja dan pratinjaunya dikirim untuk diperiksa.\n6. Setelah revisi selesai, tautan undangan siap dibagikan ke tamu dan komisi tercatat atas namamu.",
      },
      {
        title: "Pembagian peran",
        body: "Agar klien mendapat pengalaman yang mulus, pembagian perannya sebagai berikut:\n- Mitra: menawarkan ke klien, mengumpulkan data dan foto, menagih pembayaran ke klien, dan menjadi penghubung pertama untuk pertanyaan klien.\n- Nimantra: membuatkan undangan dari data yang dikirim, menyiapkan pratinjau, menangani revisi sesuai paket, dan memperbaiki kendala teknis undangan.\n- Revisi dari klien disampaikan mitra melalui satu pintu WhatsApp agar tidak ada permintaan yang terlewat.\n\nKetentuan contoh ini bisa disesuaikan di CMS sebelum dipromosikan.",
      },
      {
        title: "Komisi, harga & pembayaran",
        body: "Skema kemitraan Nimantra:\n- Komisi 20% dari harga paket untuk setiap pesanan yang berhasil.\n- Harga jual ke klien mengikuti harga paket di halaman ini; mitra tidak menjual di bawah harga tersebut.\n- Komisi dibayarkan setiap tanggal 5 bulan berikutnya via transfer bank, disertai rekap pesanan.\n- Pesanan yang dibatalkan sebelum pengerjaan dimulai tidak menghasilkan komisi; pembatalan setelah undangan jadi mengikuti kesepakatan tertulis.\n- Masa aktif dan jumlah revisi pesanan mitra mengikuti paket yang dipilih klien.\n\nSemua angka di bagian ini dummy contoh — ganti di CMS setelah skema final ditetapkan.",
      },
      {
        title: "Syarat & ketentuan yang perlu disepakati",
        body: "Agar kerja sama berjalan rapi, mitra menyepakati hal berikut:\n- Undangan tampil dengan merek Nimantra; mitra boleh memakai materi promosi resmi yang disediakan.\n- Data dan foto klien hanya dipakai untuk pembuatan undangan dan tidak disebarluaskan.\n- Mitra bertanggung jawab atas kebenaran data yang dikirim atas nama klien.\n- Komisi hanya berlaku untuk pesanan yang tercatat melalui mitra terdaftar.\n- Kemitraan dapat diakhiri salah satu pihak dengan pemberitahuan tertulis; pesanan yang sedang berjalan tetap diselesaikan dan komisinya tetap dibayarkan.\n\nSyarat contoh ini bisa diubah di CMS.",
      },
      {
        title: "Cara mendaftar",
        body: "Chat WhatsApp kami dan siapkan informasi berikut:\n- Nama usaha dan nama penanggung jawab\n- Kota dan wilayah layanan\n- Jenis layanan yang kamu jalankan\n- Perkiraan jumlah klien per bulan\n- Kanal promosi yang biasa kamu pakai\n\nKami akan membalas dengan skema kemitraan yang berlaku dan mencatat usahamu sebagai mitra. Jangan mulai menjual atas nama Nimantra sebelum ada kesepakatan tertulis.",
      },
    ],
    faqs: [
      {
        category: "Komisi & Alur",
        question: "Berapa komisi untuk vendor atau reseller?",
        answer:
          "Untuk Mitra Referral, komisinya 20% dari harga paket untuk setiap pesanan yang berhasil. Vendor Self-Serve tidak menerima komisi karena menyimpan 100% harga jual ke kliennya.",
      },
      {
        category: "Ketentuan",
        question: "Apakah ada jumlah minimum pemesanan?",
        answer:
          "Tidak ada. Kamu bisa mulai dari satu pesanan klien pertamamu, tanpa biaya pendaftaran dan tanpa target bulanan.",
      },
      {
        category: "Komisi & Alur",
        question: "Siapa yang membuatkan undangannya?",
        answer:
          "Nimantra yang membuatkan undangan dari data klien yang kamu kirim lewat WhatsApp, lalu pratinjaunya dikirim untuk diperiksa sebelum dibagikan.",
      },
      {
        category: "Ketentuan",
        question: "Apakah undangan bisa memakai nama usaha saya?",
        answer:
          "Pada skema ini undangan tampil dengan merek Nimantra, dan kamu boleh memakai materi promosi resmi kami. ",
      },
      {
        category: "Komisi & Alur",
        question: "Bagaimana cara pembayaran komisinya?",
        answer:
          "Komisi direkap setiap bulan dan dibayarkan setiap tanggal 5 bulan berikutnya via transfer bank, disertai rincian pesanan yang menjadi dasar perhitungan.",
      },
      {
        category: "Ketentuan",
        question: "Apakah saya boleh menentukan harga sendiri?",
        answer:
          "Harga jual ke klien mengikuti harga paket di halaman ini agar penawaran tetap konsisten. Skema harga khusus vendor bisa disepakati tertulis dan dicatat di CMS.",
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
        body: "Template undangan pernikahan digital yang paling berkesan bukan yang paling ramai ornamennya, melainkan desain yang langsung mencerminkan suasana hari bahagia kalian.\n\n## Mulai dari Konsep Acara dan Lokasi\nSetiap rangkaian pernikahan memiliki karakter visual yang berbeda. Menentukan suasana acara terlebih dahulu akan langsung menyaring puluhan pilihan template menjadi beberapa kandidat yang paling pas.\n- Akad di masjid atau acara bernuansa syar'i cocok dengan tata letak tenang, tipografi kaligrafi lembut, dan palet putih-zamrud.\n- Pemberkatan di gereja atau garden party terasa serasi dengan tema floral botani, watercolor lembut, dan aksen kaca modern.\n- Resepsi adat Nusantara tampil gagah dengan ornamen ukiran daerah, tenun, serta warna marun, emas, atau cokelat hangat.\n\n## Sesuaikan dengan Foto yang Dimiliki\nTidak perlu memaksakan template berbingkai foto penuh apabila jumlah foto prewedding terbatas. Kualitas visual undangan tetap bisa optimal jika pemilihan desain mengikuti bahan foto yang sudah ada.\n- Foto beresolusi tinggi dengan pencahayaan seimbang ideal untuk template bergaya editorial majalah atau sinematik.\n- Jika hanya memiliki beberapa foto santai dari ponsel, pilih tema dengan ilustrasi, monogram inisial, atau bingkai potret berukuran sedang.\n\n## Uji Demo Langsung di Layar Ponsel\nMayoritas tamu membuka tautan undangan dari WhatsApp di ponsel. Karena itu, biasakan menguji pratinjau langsung sebelum menentukan pilihan final.\n1. Buka demo template dari ponsel, bukan sekadar melihat gambar kecil di katalog.\n2. Perhatikan animasi sampul dalam tiga detik pertama — apakah elegan, ringan digulir, dan teks nama tamu tetap jelas terbaca.\n3. Cek keterbacaan jadwal akad, peta Google Maps, kolom RSVP, serta tampilan amplop digital tanpa harus memperbesar layar.\n\n> Di katalog Nimantra, setiap kartu menampilkan pratinjau hidup dari template asli sehingga desain yang kalian pilih sama persis dengan pengalaman yang diterima tamu.\n\n## Putuskan Bersama dan Konsultasikan\nPilih dua hingga tiga desain favorit, lalu diskusikan bersama pasangan agar warna undangan selaras dengan palet dekorasi atau busana acara. Setelah sepakat, tim Nimantra siap menyusun seluruh detailnya hingga tautan siap dibagikan.",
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
          "Optimalkan fitur konfirmasi kehadiran online di undangan digital untuk menghitung porsi katering, jumlah kursi, hingga pembagian suvenir secara akurat.",
        date: "2 Desember 2026",
        body: "Menjelang hari H, salah satu pertanyaan terpenting bagi calon pengantin dan panitia keluarga adalah perkiraan jumlah tamu yang benar-benar akan hadir.\n\n## Keunggulan RSVP Terintegrasi di Undangan\nDaripada menanyakan kesediaan hadir lewat pesan pribadi yang menumpuk, tamu dapat mengisi status kehadiran langsung dari tautan undangan yang sama.\n- Tamu memilih status hadir atau berhalangan hadir hanya dalam beberapa ketukan tanpa memasang aplikasi.\n- Tersedia pilihan jumlah tamu atau rombongan yang ikut datang sehingga perhitungan porsi konsumsi lebih presisi.\n- Ucapan syukur dan doa restu tersimpan rapi bersama data konfirmasi di halaman pantau.\n\n## Langkah Efektif Mengelola Data RSVP\n1. Bagikan tautan undangan minimal 2 hingga 3 minggu sebelum acara agar tamu memiliki waktu luang untuk merespons.\n2. Pantau rekap angka kehadiran secara berkala melalui dashboard admin untuk menyesuaikan pesanan katering, meja VIP, dan suvenir.\n3. Kirim pengingat singkat H-5 kepada tamu prioritas atau kerabat dekat yang belum sempat mengisi form.\n\n> Tamu yang berhalangan hadir tetap bisa berpartisipasi secara hangat melalui kolom doa dan tanda kasih digital tanpa merasa canggung.",
      },
      {
        slug: "amplop-digital-qris",
        category: "Fitur",
        title: "Amplop Digital dan QRIS di Undangan Pernikahan: Cara Penyampaian yang Sopan",
        excerpt:
          "Panduan menghadirkan fitur amplop digital, kode QRIS, dan nomor rekening dengan tata bahasa yang santun agar tetap menjaga makna silaturahmi.",
        date: "25 November 2026",
        body: "Banyak tamu undangan kini lebih nyaman mengirimkan tanda kasih secara non-tunai, terutama kerabat yang berdomisili di luar kota atau memiliki jadwal bentrok saat hari acara.\n\n## Mengapa Amplop Digital Memudahkan Tamu\nDi undangan Nimantra, bagian tanda kasih disusun rapi agar tidak mendominasi keseluruhan desain undangan.\n- Kode QRIS tampil jelas dan dapat diunduh maupun dipindai langsung dari aplikasi pembayaran di ponsel.\n- Nomor rekening dilengkapi tombol salin satu ketuk untuk mencegah kesalahan input angka.\n- Nama pemilik rekening dan bank tampil transparan sebagai konfirmasi sebelum tamu mengirim.\n\n## Etika dan Hal yang Wajib Dicek Sebelum Sebar\n1. Gunakan bahasa pengantar yang halus dan menegaskan bahwa doa serta kehadiran tamu tetap menjadi kebahagiaan utama.\n2. Lakukan uji pindai kode QRIS dari ponsel lain dan pastikan nama merchant atau penerima sesuai.\n3. Periksa kembali setiap digit nomor rekening pada halaman pratinjau sebelum tautan dibagikan ke tamu pertama.\n\n> Penempatan bagian amplop digital umumnya diletakkan di paruh bawah setelah galeri dan buku ucapan agar alur membaca tetap terasa hangat dan elegan.",
      },
      {
        slug: "undangan-tanpa-foto-prewedding",
        category: "Inspirasi",
        title: "Belum Punya Foto Prewedding? Ini Cara Membuat Undangan Tetap Personal",
        excerpt:
          "Tips memilih undangan pernikahan digital tanpa foto wajah memakai monogram inisial, ilustrasi botani, dan tipografi klasik yang tetap mewah.",
        date: "18 November 2026",
        body: "Tidak semua pasangan memiliki waktu, anggaran, atau keinginan untuk melakukan sesi pemotretan prewedding. Kabar baiknya, undangan digital tanpa foto sering kali terlihat lebih bersih dan abadi.\n\n## Tiga Gaya Desain Andalan Tanpa Foto\n- Monogram Inisial: Menjadikan huruf pertama nama kedua mempelai sebagai lambang visual utama di sampul pembuka.\n- Ilustrasi Tematik: Menggambarkan nuansa pasangan lewat ilustrasi gedung bersejarah, arsitektur adat, atau rangkaian bunga pilihan.\n- Tipografi Editorial: Memadukan jenis huruf serif klasik dan jarak ruang putih yang lega sehingga nama kalian tampil seperti sampul buku eksklusif.\n\n## Cara Menjaga Kesan Personal Tetap Kuat\n1. Pilih palet warna yang selaras dengan konsep akad atau resepsi agar terasa terhubung.\n2. Tambahkan kisah singkat perjalanan bertemu atau kutipan bermakna di bagian cerita cinta.\n3. Jika ada satu atau dua foto kasual bersama keluarga, tampilkan seperlunya di bagian akhir alih-alih di sampul utama.\n\n> Jelajahi pilihan kategori Tanpa Foto dan Islami Syar'i di katalog Nimantra untuk melihat bagaimana ornamen, kaligrafi, dan tipografi membangun kesan mewah tanpa harus memasang foto wajah.",
      },
      {
        slug: "membagikan-undangan-ke-tamu",
        category: "Panduan Memilih",
        title: "Cara Membagikan Tautan Undangan Digital Agar Dibuka, Bukan Sekadar Diteruskan",
        excerpt:
          "Strategi menyusun kata pengantar WhatsApp yang personal, memanfaatkan fitur nama tamu otomatis, dan menentukan waktu kirim terbaik.",
        date: "10 November 2026",
        body: "Tautan undangan yang sama dapat terasa seperti panggilan hormat yang tulus atau seperti pesan berantai biasa—perbedaannya ada pada cara kalian menyapa penerimanya.\n\n## Manfaatkan Fitur Nama Tamu di Sampul\nDi Nimantra, satu halaman undangan mendukung kustomisasi parameter nama tamu sehingga sampul pembuka langsung menyebut nama penerima secara personal.\n- Hindari membagikan tautan mentah tanpa menyertakan sapaan di bagian atas pesan.\n- Pisahkan gaya bahasa pesan pengantar untuk keluarga besar, rekan kerja, dan sahabat sebaya.\n\n## Susunan Pesan WhatsApp yang Rapi dan Sopan\n1. Awali dengan salam dan sapaan personal menggunakan nama atau panggilan hormat tamu.\n2. Sebutkan maksud baik serta jadwal ringkas acara di badan pesan agar tamu langsung menangkap tanggal pentingnya.\n3. Sertakan tautan personal dengan instruksi singkat bagi tamu senior untuk menekan tombol Buka Undangan.\n4. Tutup dengan ucapan terima kasih dan permohonan doa restu.\n\n> Waktu terbaik mengirim undangan WhatsApp umumnya pukul 09.00–11.30 atau 19.00–20.30 saat penerima sedang santai memeriksa ponsel.",
      },
    ],
  },
  about: {
    title: "Undangan yang dibuatkan dengan sungguh-sungguh, untuk hari yang tidak terulang.",
    subtitle:
      "Nimantra membantu calon pengantin membagikan kabar bahagia lewat satu tautan yang indah di ponsel tamu — tanpa harus bisa desain, tanpa bolak-balik mengurus cetakan.",
    story:
      "Nimantra berangkat dari pengamatan sederhana: undangan adalah kesan pertama pernikahan kalian, tetapi mengurusnya sering menjadi beban terakhir di tengah persiapan yang sudah padat.\n\nKarena itu kami memilih jalan yang berbeda. Kalian memilih desain dari katalog yang bisa dilihat langsung demonya, mengirim data lewat WhatsApp, dan kami yang membuatkan undangannya sampai siap dibagikan — lengkap dengan RSVP, ucapan, galeri, peta lokasi, hitung mundur, dan amplop digital.\n\nSetiap template dirancang sebagai dunia kecilnya sendiri: satu adegan, satu benda ikonik, satu material. Ada gerbang kaca taman yang membuka, sulur yang terurai, sampai tenun dan ukiran adat — agar sampul undangan terasa seperti memasuki hari itu, bukan sekadar membuka halaman.\n\nTeks halaman ini contoh awal dan siap direvisi pemilik dari CMS.",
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
          "24 template dari adat sampai modern, masing-masing dengan adegan, ornamen, dan animasi pembuka khasnya sendiri.",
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
        body: "Wedding organizer, fotografer, MUA, dekorasi, dan reseller undangan digital dapat menawarkan katalog Nimantra ke kliennya, sementara kami yang membuatkan undangannya. Skema kemitraan dijelaskan terbuka di halaman Vendor & Reseller.",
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
  "https://tiktok.com/@nimantra.id",
]);

function scrubContactValue(value: string): string {
  return DUMMY_CONTACT_VALUES.has(value.trim().toLowerCase()) ? "" : value;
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
          // Demo selalu undangan contoh fiktif /demo/<template>; tautan
          // CMS lama ke undangan pelanggan tidak pernah dipakai publik.
          demoUrl: `/demo/${resolvedVersion}`,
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
        priceValue: cleanNumber(item.priceValue, fallback.priceValue, 0, 100_000_000),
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
      whatsapp: cleanText(contact.whatsapp, d.contact.whatsapp, 30).replace(/[^0-9]/g, ""),
      email: cleanText(contact.email, d.contact.email, 160),
      instagram: cleanUrl(contact.instagram, d.contact.instagram),
      tiktok: cleanUrl(contact.tiktok, d.contact.tiktok),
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
        return {
          slug: slug || fallback.slug,
          category: cleanText(item.category, fallback.category, 80),
          title: cleanText(item.title, fallback.title, 240),
          excerpt: cleanText(item.excerpt, fallback.excerpt, MAX_LONG_TEXT),
          date: cleanText(item.date, fallback.date, 80),
          // Batas lebih besar agar beberapa foto isi artikel (baris
          // markdown URL storage) tidak terpotong; foto ber-host di luar
          // storage Nimantra dibuang saat normalisasi.
          body: sanitizeCmsBodyImages(cleanText(item.body, fallback.body, 20000)),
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

  // --- Pembersihan kepercayaan publik (lihat scrubDummyText) ---
  result.testimonials = result.testimonials.filter(
    (t) => !/\(contoh\)/i.test(`${t.name} ${t.detail} ${t.quote}`)
  );
  result.contact.email = scrubContactValue(result.contact.email);
  result.contact.instagram = scrubContactValue(result.contact.instagram);
  result.contact.tiktok = scrubContactValue(result.contact.tiktok);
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
  }
  return result;
}
