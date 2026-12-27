import type { Metadata } from "next";
import LandingClient from "./LandingClient";
import { loadLandingContent } from "@/lib/landing-server";
import {
  buildCatalogProductSchema,
  buildOrganizationSchema,
  buildPageMetadata,
  buildWebSiteSchema,
  serializeJsonLd,
} from "@/lib/seo-schema";

// CMS edits appear within a minute without a redeploy.
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "landing");
}

export default async function Home() {
  const content = await loadLandingContent();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationSchema(content),
      buildWebSiteSchema(),
      buildCatalogProductSchema(content),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <LandingClient content={content} />
    </>
  );
}
