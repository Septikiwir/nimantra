import type { Metadata } from "next";
// Font di-self-host lewat paket Fontsource (file woff2 ikut node_modules)
// agar build tidak bergantung pada unduhan Google Fonts saat deployment.
// Keluarga, weight, dan nama variabel CSS sama persis seperti sebelumnya;
// variabel didefinisikan di globals.css.
// Batch 4: root hanya font UI. Font display/template dimuat per
// permukaan (lib/display-fonts, lib/template-fonts) agar login,
// admin, dan onboarding tidak membayar font undangan.
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/plus-jakarta-sans/wght-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://nimantra.vercel.app"),
  title: {
    default: "Ulemika – Undangan Pernikahan Digital Premium",
    template: "%s | Ulemika"
  },
  description: "Abadikan momen terindah dengan undangan digital elegan. Desain premium dengan RSVP, ucapan, dan amplop digital.",
  icons: {
    icon: "/brand/ulemika-mark-berwarna.svg",
    shortcut: "/brand/ulemika-mark-berwarna.svg",
    apple: "/brand/ulemika-mark-berwarna.svg",
  },
  openGraph: {
    title: "Ulemika – Undangan Pernikahan Digital",
    description: "Buat undangan pernikahan digital premium dengan mudah dan cepat.",
    url: "https://nimantra.vercel.app",
    siteName: "Ulemika",
    images: [
      {
        url: "/opengraph-image.jpg",
        width: 1200,
        height: 630,
      },
    ],
    locale: "id_ID",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ulemika – Undangan Pernikahan Digital",
    description: "Buat undangan pernikahan digital premium dengan mudah dan cepat.",
    images: ["/opengraph-image.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>

      </head>
      <body>{children}</body>
    </html>
  );
}
