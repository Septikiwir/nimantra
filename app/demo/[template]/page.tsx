import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DemoView from "./DemoView";
import { loadLandingContent } from "@/lib/landing-server";
import {
  buildBreadcrumbSchema,
  buildOrganizationSchema,
  buildWebSiteSchema,
  serializeJsonLd,
} from "@/lib/seo-schema";
import { resolveDemoOgCover } from "@/lib/page-seo";
import { absoluteBrandTitle } from "@/lib/page-title";
import { SITE_URL } from "@/lib/site-url";
import { recordModeSecret, verifyRecordToken } from "@/lib/record-mode";
import {
  formatRupiah,
  getTemplateMeta,
  isTemplateId,
  resolveTemplateCategory,
  templateLabel,
} from "@/lib/templates";

export const revalidate = 60;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ template: string }>;
  searchParams: Promise<{ rekam?: string }>;
}): Promise<Metadata> {
  const { template } = await params;
  const { rekam } = await searchParams;
  const version = template.toLowerCase();
  if (!isTemplateId(version)) return {};

  const content = await loadLandingContent();
  const cmsTemplate = content.templates.find((t) => t.version === version);
  const meta = getTemplateMeta(version);
  const displayName = cmsTemplate?.name?.trim() || templateLabel(version);
  const category = resolveTemplateCategory({
    version,
    category: cmsTemplate?.category,
  });
  const price = content.catalogPrices[category]?.price;
  const priceSuffix = price ? ` (${formatRupiah(price)})` : "";
  const descriptionSource =
    meta?.character?.trim() ||
    cmsTemplate?.character?.trim() ||
    `Pratinjau langsung undangan pernikahan digital ${displayName} kategori ${category}.`;
  const description = `${descriptionSource} Demo interaktif Ulemika kategori ${category}${priceSuffix}, lengkap RSVP & amplop digital.`.slice(
    0,
    240
  );
  const title = `Demo ${displayName} — Undangan Digital ${category} | Ulemika`;
  // Fase 4 PR1: gambar berbagi memakai cover asli tema ini
  // (thumbnail katalog 320×569), bukan gambar OG umum.
  const ogCover = resolveDemoOgCover(version);

  return {
    title: absoluteBrandTitle(title),
    description,
    alternates: { canonical: `/demo/${version}` },
    // URL Mode Rekam tidak boleh terindeks; demo biasa tetap index.
    robots: rekam ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: `/demo/${version}`,
      type: "website",
      locale: "id_ID",
      siteName: "Ulemika",
      images: [
        {
          url: ogCover.ogImageUrl,
          width: ogCover.ogImageWidth,
          height: ogCover.ogImageHeight,
          alt: `Demo tema ${displayName}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogCover.ogImageUrl],
    },
  };
}

/**
 * Demo katalog terindeks: undangan contoh per template dengan canonical bersih
 * tanpa parameter `?foto=0`. Mode demo membuat kiriman RSVP/ucapan tamu mati dan
 * amplop digital memakai data contoh non-sensitif.
 */
export default async function DemoPage({
  params,
  searchParams,
}: {
  params: Promise<{ template: string }>;
  searchParams: Promise<{ foto?: string; rekam?: string }>;
}) {
  const { template } = await params;
  const { foto, rekam } = await searchParams;
  const version = template.toLowerCase();
  if (!isTemplateId(version)) notFound();
  // Mode Rekam hanya aktif dengan token admin sah untuk tema ini;
  // token salah/kedaluwarsa = demo publik biasa (pill + WA tampil).
  const recordMode = verifyRecordToken(rekam, version, recordModeSecret());
  const content = await loadLandingContent();
  const cmsTemplate = content.templates.find((t) => t.version === version);
  const displayName = cmsTemplate?.name?.trim() || templateLabel(version);
  const meta = getTemplateMeta(version);
  const category = resolveTemplateCategory({
    version,
    category: cmsTemplate?.category,
  });
  const price = content.catalogPrices[category]?.price;
  const character =
    meta?.character?.trim() ||
    cmsTemplate?.character?.trim() ||
    `Tema undangan pernikahan digital kategori ${category}.`;
  // Keputusan eksplisit Fase 2: demo tetap tampil di pencarian
  // (index, follow), canonical bersih /demo/<template>, masuk sitemap.
  const demoUrl = `${SITE_URL}/demo/${version}`;
  const ogCover = resolveDemoOgCover(version);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationSchema(content),
      buildWebSiteSchema(),
      {
        "@type": "WebPage",
        "@id": `${demoUrl}#webpage`,
        url: demoUrl,
        name: cmsTemplate?.name?.trim() || templateLabel(version),
        isPartOf: { "@id": `${SITE_URL}#website` },
        inLanguage: "id-ID",
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: ogCover.ogImageUrl,
          width: ogCover.ogImageWidth,
          height: ogCover.ogImageHeight,
        },
        breadcrumb: { "@id": `${demoUrl}#breadcrumb` },
      },
      {
        ...buildBreadcrumbSchema([
          { name: "Beranda", path: "/" },
          { name: "Contoh Undangan Digital", path: "/contoh" },
          { name: cmsTemplate?.name?.trim() || templateLabel(version), path: `/demo/${version}` },
        ]),
        "@id": `${demoUrl}#breadcrumb`,
      },
    ],
  };

  return (
    <main
      aria-label={`Demo tema ${displayName}`}
      style={{ maxWidth: "none", width: "100%", margin: 0 }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      {/*
        Ringkasan aksesibel yang dirender server. Template demo dimuat
        ssr:false dan cover-nya terkunci sampai tombol Buka Undangan
        ditekan, jadi tanpa blok ini HTML awal demo hampir tanpa teks
        (penyebab "Crawled - currently not indexed" di Search Console
        untuk demo baru). Blok ini menjelaskan halaman yang sama untuk
        pembaca layar dan crawler tanpa mengubah tampilan visual demo.
      */}
      <section
        aria-label={`Tentang demo ${displayName}`}
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        <h1>
          Demo {displayName} — Undangan Digital {category}
        </h1>
        <p>
          {character} Demo interaktif tema {displayName} kategori {category}
          {price ? ` seharga ${formatRupiah(price)} sekali bayar` : ""} ini
          memakai data contoh fiktif: nama mempelai, jadwal, foto, musik,
          RSVP, ucapan, dan amplop digital akan diganti penuh dengan data
          acara pemesan. Tekan tombol Buka Undangan pada sampul untuk
          melihat isi undangannya.
        </p>
        <nav aria-label="Jelajahi Ulemika">
          <Link href="/katalog">Katalog tema undangan digital</Link>
          <Link href="/contoh">Contoh demo tema lainnya</Link>
          <Link href="/harga">Harga undangan digital</Link>
        </nav>
      </section>
      <DemoView version={version} content={content} noPhoto={foto === "0"} recordMode={recordMode} />
    </main>
  );
}
