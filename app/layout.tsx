import type { Metadata } from "next";
// Font di-self-host lewat paket Fontsource (file woff2 ikut node_modules)
// agar build tidak bergantung pada unduhan Google Fonts saat deployment.
// Keluarga, weight, dan nama variabel CSS sama persis seperti sebelumnya;
// variabel didefinisikan di globals.css.
import "@fontsource-variable/fraunces";
import "@fontsource-variable/eb-garamond";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/plus-jakarta-sans/wght-italic.css";
import "@fontsource/cormorant-sc/latin-300.css";
import "@fontsource/cormorant-sc/latin-400.css";
import "@fontsource/cormorant-sc/latin-500.css";
import "@fontsource-variable/jost";
import "@fontsource-variable/jost/wght-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://nimantra.vercel.app"),
  title: {
    default: "Nimantra – Undangan Pernikahan Digital Premium",
    template: "%s | Nimantra"
  },
  description: "Abadikan momen terindah dengan undangan digital elegan. Desain premium dengan RSVP, ucapan, dan amplop digital.",
  icons: {
    icon: "/Nimantra S - White.png",
    shortcut: "/Nimantra S - White.png",
    apple: "/Nimantra S - White.png",
  },
  openGraph: {
    title: "Nimantra – Undangan Pernikahan Digital",
    description: "Buat undangan pernikahan digital premium dengan mudah dan cepat.",
    url: "https://nimantra.vercel.app",
    siteName: "Nimantra",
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
    title: "Nimantra – Undangan Pernikahan Digital",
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
