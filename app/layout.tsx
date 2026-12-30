import type { Metadata } from "next";
import Link from "next/link";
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
import { SITE_URL } from "@/lib/blog-seo";
import { isLandingDraftPreview } from "@/lib/landing-server";
import { ToastProvider } from "./Toast";
import GoogleAnalytics from "./GoogleAnalytics";
import VisitorCounter from "./VisitorCounter";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Ulemika – Undangan Pernikahan Digital Premium",
    template: "%s | Ulemika"
  },
  description: "Abadikan momen terindah dengan undangan digital elegan. Desain premium dengan RSVP, ucapan, dan amplop digital.",
  // Google Search tidak menerima favicon SVG dan mewajibkan ikon persegi:
  // PNG 192/512 + ICO persegi dari monogram Ulemika (app/icon.png,
  // app/favicon.ico, app/apple-icon.png), bukan mark SVG 402x300.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Ulemika – Undangan Pernikahan Digital",
    description: "Buat undangan pernikahan digital premium dengan mudah dan cepat.",
    url: SITE_URL,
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDraftPreview = await isLandingDraftPreview();

  return (
    <html lang="id">
      <head>
        {isDraftPreview && <meta name="robots" content="noindex, nofollow" />}
      </head>
      <body>
        {isDraftPreview && (
          <div
            role="region"
            aria-label="Banner mode pratinjau draf"
            style={{
              position: "sticky",
              top: 0,
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.75rem",
              padding: "0.55rem 1rem",
              background: "#0b1b3a",
              color: "#ffffff",
              fontSize: "0.82rem",
              borderBottom: "2px solid #0156fc",
            }}
          >
            <span>
              <strong>Mode Pratinjau Draf</strong> — perubahan ini belum diterbitkan ke publik (noindex aktif).
            </span>
            <span style={{ display: "inline-flex", gap: "0.75rem", alignItems: "center" }}>
              <Link
                href="/admin/landing"
                style={{ color: "#93c5fd", textDecoration: "underline", fontWeight: 600 }}
              >
                Kembali ke Editor CMS
              </Link>
              <Link
                href="/api/admin/landing/preview?disable=1&next=/"
                prefetch={false}
                style={{
                  background: "#ffffff",
                  color: "#0b1b3a",
                  padding: "0.25rem 0.65rem",
                  borderRadius: 6,
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Keluar Pratinjau
              </Link>
            </span>
          </div>
        )}
        {!isDraftPreview && <GoogleAnalytics />}
        {!isDraftPreview && <VisitorCounter />}
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
