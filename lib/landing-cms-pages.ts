export type CmsPageId =
  | "landing"
  | "katalog"
  | "media-demo"
  | "harga"
  | "contoh"
  | "adat"
  | "vendor"
  | "blog"
  | "about"
  | "contact"
  | "kontak"
  | "umum";

export type CmsPageMeta = {
  id: CmsPageId;
  label: string;
  navLabel: string;
  path: string;
  pathLabel?: string;
  description: string;
};

export const CMS_PAGE_CHANGE_EVENT = "ulemika:cms-page-change";

export const CMS_PAGES: CmsPageMeta[] = [
  {
    id: "landing",
    label: "Harga & Beranda",
    navLabel: "Harga & Beranda (/)",
    path: "/",
    description:
      "Atur harga katalog tema per kategori untuk katalog, form pesanan, dan simulator vendor, serta CTA penutup subhalaman.",
  },
  {
    id: "katalog",
    label: "Katalog",
    navLabel: "Katalog (/katalog)",
    path: "/katalog",
    description:
      "Atur nama jual dan label badge tiap template. Tarif tiap kategori diatur di menu Harga & Beranda.",
  },
  {
    id: "media-demo",
    label: "Media Demo",
    navLabel: "Media Demo",
    path: "/katalog",
    pathLabel: "Demo & katalog",
    description:
      "Ganti foto, video, dan musik demo tiap tema agar tidak sama antar tema. Slot kosong memakai media bawaan; perubahan tampil di demo dan kartu katalog setelah diterbitkan.",
  },
  {
    id: "harga",
    label: "Harga",
    navLabel: "Harga (/harga)",
    path: "/harga",
    description:
      "Halaman khusus transparansi tarif, tabel perbandingan layanan, FAQ harga, dan SEO /harga.",
  },
  {
    id: "contoh",
    label: "Contoh",
    navLabel: "Contoh (/contoh)",
    path: "/contoh",
    description:
      "Direktori 27 contoh undangan siap coba dengan tautan live demo per template & SEO /contoh.",
  },
  {
    id: "adat",
    label: "Halaman Adat",
    navLabel: "Halaman Adat",
    path: "/undangan-digital-adat-jawa",
    pathLabel: "/undangan-digital-adat-*",
    description:
      "Halaman panduan dan demo undangan adat Nusantara (Jawa, Sunda, Minang, Bali, Batak, Melayu, Tionghoa).",
  },
  {
    id: "vendor",
    label: "Vendor",
    navLabel: "Vendor (/vendor)",
    path: "/vendor",
    description:
      "Halaman kemitraan /vendor: judul, komisi, paket kredit, sorotan, panduan bertahap, dan FAQ.",
  },
  {
    id: "blog",
    label: "Blog",
    navLabel: "Blog (/blog)",
    path: "/blog",
    description: "Judul halaman blog dan daftar artikel SEO/edukasi.",
  },
  {
    id: "about",
    label: "About Us",
    navLabel: "About Us (/about-us)",
    path: "/about-us",
    description: "Cerita, nilai yang dipegang, dan bagian tambahan halaman /about-us.",
  },
  {
    id: "contact",
    label: "Contact Us",
    navLabel: "Contact Us (/contact-us)",
    path: "/contact-us",
    description:
      "Judul dan subjudul hero halaman /contact-us. Saluran WhatsApp, email, dan medsos diatur di Kontak & Sosmed.",
  },
  {
    id: "kontak",
    label: "Kontak Admin",
    navLabel: "Kontak Admin (/kontak)",
    path: "/kontak",
    description:
      "Landing tautan bio /kontak: arahkan ke chat admin WhatsApp dan katalog. Isi fitur/langkah mengikuti beranda, saluran diatur di Kontak & Sosmed.",
  },
  {
    id: "umum",
    label: "Kontak & Sosmed",
    navLabel: "Kontak & Sosmed",
    path: "/",
    pathLabel: "Semua halaman",
    description:
      "Nomor WhatsApp, email, media sosial, alamat, dan jam kerja untuk footer & tombol WA semua halaman.",
  },
];

export function parseCmsPageId(value: string | null | undefined): CmsPageId {
  const match = CMS_PAGES.find((page) => page.id === value);
  return match ? match.id : "landing";
}
