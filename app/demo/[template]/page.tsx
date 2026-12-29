import type { Metadata } from "next";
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
import { SITE_URL } from "@/lib/site-url";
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
}: {
  params: Promise<{ template: string }>;
}): Promise<Metadata> {
  const { template } = await params;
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
    title,
    description,
    alternates: { canonical: `/demo/${version}` },
    robots: { index: true, follow: true },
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
          alt: `Demo template ${displayName}`,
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
  searchParams: Promise<{ foto?: string }>;
}) {
  const { template } = await params;
  const { foto } = await searchParams;
  const version = template.toLowerCase();
  if (!isTemplateId(version)) notFound();
  const content = await loadLandingContent();
  const cmsTemplate = content.templates.find((t) => t.version === version);
  const displayName = cmsTemplate?.name?.trim() || templateLabel(version);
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
      aria-label={`Demo template ${displayName}`}
      style={{ maxWidth: "none", width: "100%", margin: 0 }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <DemoView version={version} content={content} noPhoto={foto === "0"} />
    </main>
  );
}
