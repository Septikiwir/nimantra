export type CmsPageId =
  | "landing"
  | "katalog"
  | "vendor"
  | "blog"
  | "about"
  | "contact"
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
    label: "Landing",
    navLabel: "Beranda (/)",
    path: "/",
    description:
      "Halaman utama: hero, fitur, harga, cara pesan, testimoni, FAQ, section vendor, dan CTA penutup.",
  },
  {
    id: "katalog",
    label: "Katalog",
    navLabel: "Katalog (/katalog)",
    path: "/katalog",
    description:
      "Nama jual, label, karakter desain, dan tautan demo tiap template. Template yang sama juga tampil di landing.",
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
      "Judul, checklist sebelum chat, dan catatan penutup halaman /contact-us.",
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
