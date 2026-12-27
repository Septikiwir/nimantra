import type { MetadataRoute } from "next";
import {
  SITE_URL,
  parseIndonesianDateToIso,
  resolveArticleCover,
  toAbsoluteBlogImageUrl,
} from "@/lib/blog-seo";
import { loadLandingContent } from "@/lib/landing-server";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await loadLandingContent();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date("2026-12-17T08:00:00+07:00"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/katalog`,
      lastModified: new Date("2026-12-17T08:00:00+07:00"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: new Date("2026-12-17T08:00:00+07:00"),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/vendor`,
      lastModified: new Date("2026-12-17T08:00:00+07:00"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/about-us`,
      lastModified: new Date("2026-12-17T08:00:00+07:00"),
      changeFrequency: "monthly",
      priority: 0.65,
    },
    {
      url: `${SITE_URL}/contact-us`,
      lastModified: new Date("2026-12-17T08:00:00+07:00"),
      changeFrequency: "monthly",
      priority: 0.65,
    },
    {
      url: `${SITE_URL}/fizah-hanif`,
      lastModified: new Date("2026-12-17T08:00:00+07:00"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  const articleRoutes: MetadataRoute.Sitemap = content.blog.articles.map(
    (article, idx) => ({
      url: `${SITE_URL}/blog/${article.slug}`,
      lastModified: new Date(parseIndonesianDateToIso(article.date)),
      changeFrequency: "monthly",
      priority: 0.8,
      images: [toAbsoluteBlogImageUrl(resolveArticleCover(article, idx))],
    })
  );

  return [...staticRoutes, ...articleRoutes];
}
