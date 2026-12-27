import type { Metadata } from "next";
import LandingClient from "./LandingClient";
import { loadLandingContent } from "@/lib/landing-server";
import {
  buildPageJsonLd,
  buildPageMetadata,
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
  const jsonLd = buildPageJsonLd(content, "landing", {
    includeProduct: true,
    faqs: content.faqs,
  });

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
      <LandingClient content={content} />
    </>
  );
}
