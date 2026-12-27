import type { Metadata } from "next";
import type React from "react";

export const metadata: Metadata = {
  title: "The Wedding of Fizah & Hanif — Undangan Contoh",
  robots: { index: false, follow: false },
};

/**
 * Halaman undangan contoh / klien statis: tidak diindeks mesin pencari
 * dan tidak masuk sitemap agar menjaga privasi serta kualitas indeks situs utama.
 */
export default function FizahHanifLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
