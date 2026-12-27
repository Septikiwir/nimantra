import type { MetadataRoute } from "next";
import { loadLandingContentWithMeta } from "@/lib/landing-server";
import { buildPublicSitemapEntries } from "@/lib/seo-schema";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { content, updatedAt } = await loadLandingContentWithMeta();
  return buildPublicSitemapEntries(content, updatedAt);
}
