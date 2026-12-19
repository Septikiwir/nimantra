"use client";

/**
 * Kategori awal katalog dibaca di klien dari ?kategori= agar halaman
 * /katalog bisa statis/ISR (searchParams di server membuatnya
 * dinamis per kunjungan).
 */
import { useSearchParams } from "next/navigation";
import CatalogGrid from "../CatalogGrid";
import type { LandingTemplate } from "@/lib/landing-content";

export default function KatalogGridWithCategory({
  templates,
  whatsapp,
}: {
  templates: LandingTemplate[];
  whatsapp: string;
}) {
  const params = useSearchParams();
  return (
    <CatalogGrid
      templates={templates}
      whatsapp={whatsapp}
      initialCategory={params.get("kategori") || undefined}
    />
  );
}
