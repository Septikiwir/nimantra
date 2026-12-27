"use client";

/**
 * Kategori & mode foto awal katalog dibaca di klien dari ?kategori=,
 * ?foto=, atau ?harga= agar halaman /katalog tetap statis/ISR.
 */
import { useSearchParams } from "next/navigation";
import CatalogGrid, { type CatalogPhotoMode } from "../CatalogGrid";
import type { LandingTemplate } from "@/lib/landing-content";
import { parseCatalogCategoryQuery, parseTemplateTierSlug } from "@/lib/templates";

export default function KatalogGridWithCategory({
  templates,
  whatsapp,
}: {
  templates: LandingTemplate[];
  whatsapp: string;
}) {
  const params = useSearchParams();
  const rawCategory = params.get("kategori") || undefined;
  const rawFoto = params.get("foto");
  const rawHarga = parseTemplateTierSlug(params.get("harga"));
  const parsedCategory = parseCatalogCategoryQuery(rawCategory);

  const initialPhotoMode: CatalogPhotoMode =
    rawFoto === "0" || rawHarga === "standard" || parsedCategory.photoMode === "no-photo"
      ? "no-photo"
      : "with-photo";

  const initialCategory =
    parsedCategory.category ??
    (rawHarga === "premium"
      ? "Adat"
      : rawHarga === "signature"
        ? "Sinematik Video"
        : rawCategory);

  return (
    <CatalogGrid
      key={`${initialCategory ?? "default"}:${initialPhotoMode}`}
      templates={templates}
      whatsapp={whatsapp}
      initialCategory={initialCategory}
      initialPhotoMode={initialPhotoMode}
    />
  );
}
