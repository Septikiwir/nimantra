import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  LandingCta,
  LandingFaqSection,
  LandingFooter,
  LandingNav,
} from "../LandingChrome";
import styles from "../page.module.css";
import {
  SITE_URL,
  extractArticleStats,
  parseIndonesianDateToIso,
  resolveArticleCover,
  serializeJsonLd,
} from "@/lib/blog-seo";
import { isArticleIndexable, resolveArticleSeo } from "@/lib/article-seo";
import { BLOG_FAQS } from "@/lib/page-faqs";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import {
  buildBreadcrumbSchema,
  buildOrganizationSchema,
  buildPageMetadata,
  buildWebSiteSchema,
} from "@/lib/seo-schema";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadLandingContent();
  return buildPageMetadata(content, "blog", {
    keywords: [
      "blog undangan digital",
      "panduan undangan pernikahan online",
      "checklist pernikahan",
      "rsvp digital",
      "amplop qris pernikahan",
    ],
  });
}

export default async function BlogPage() {
  const content = await loadLandingContent();
  const { blog } = content;
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const [featured, ...rest] = blog.articles;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationSchema(content),
      buildWebSiteSchema(),
      {
        "@type": "Blog",
        "@id": `${SITE_URL}/blog#blog`,
        url: `${SITE_URL}/blog`,
        name: "Blog & Panduan Ulemika",
        description: blog.subtitle,
        inLanguage: "id-ID",
        publisher: {
          "@type": "Organization",
          name: "Ulemika",
          url: SITE_URL,
        },
        blogPost: blog.articles
          .map((article, idx) => ({ article, idx }))
          .filter(({ article }) => isArticleIndexable(article))
          .map(({ article, idx }) => {
            const seo = resolveArticleSeo(article, idx);
            return {
              "@type": "Article",
              headline: article.title,
              description: seo.metaDescription,
              url: seo.canonicalUrl,
              datePublished: seo.datePublishedIso,
              dateModified: seo.dateModifiedIso,
              image: seo.ogImageUrl,
              articleSection: article.category,
            };
          }),
      },
      buildBreadcrumbSchema([
        { name: "Beranda", path: "/" },
        { name: "Blog", path: "/blog" },
      ]),
    ],
  };

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />

        <section className={styles.subpageHeader}>
          <div className={styles.container}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowDot} /> Panduan &amp; Artikel
            </p>
            <h1 className={styles.displayHero}>{blog.title}</h1>
            <p className={styles.heroSub}>{blog.subtitle}</p>
          </div>
        </section>

        <section className={`${styles.section} ${styles.sectionWhite}`}>
          <div className={styles.container}>
            {featured && (() => {
              const featuredIso = parseIndonesianDateToIso(featured.date);
              const { readingMinutes } = extractArticleStats(featured.body);
              const featuredCover = resolveArticleCover(featured, 0);
              const featuredAlt = featured.coverAlt || featured.title;
              return (
                <Link href={`/blog/${featured.slug}`} className={styles.blogFeatured}>
                  <div className={styles.blogFeaturedContent}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <span className={styles.blogFeaturedBadge}>{featured.category}</span>
                      <time dateTime={featuredIso} className={styles.blogFeaturedDate}>
                        {featured.date}
                      </time>
                      <span className={styles.blogFeaturedDate}>· {readingMinutes} menit baca</span>
                    </div>
                    <h2 className={styles.blogFeaturedTitle}>{featured.title}</h2>
                    <p className={styles.blogFeaturedExcerpt}>{featured.excerpt}</p>
                    <span className={styles.blogFeaturedCta}>Baca artikel lengkap →</span>
                  </div>
                  <div className={styles.blogFeaturedMedia}>
                    {featuredCover.startsWith("https://") ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={featuredCover}
                        alt={featuredAlt}
                        className={styles.blogCoverImg}
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                      />
                    ) : (
                      <Image
                        src={featuredCover}
                        alt={featuredAlt}
                        fill
                        priority
                        sizes="(max-width: 1024px) 100vw, 45vw"
                        className={styles.blogCoverImg}
                      />
                    )}
                  </div>
                </Link>
              );
            })()}

            <div className={styles.blogGrid}>
              {rest.map((article, idx) => {
                const isoDate = parseIndonesianDateToIso(article.date);
                const { readingMinutes } = extractArticleStats(article.body);
                const cardCover = resolveArticleCover(article, idx + 1);
                const cardAlt = article.coverAlt || article.title;
                return (
                  <Link
                    key={article.slug}
                    href={`/blog/${article.slug}`}
                    className={styles.blogCard}
                  >
                    <div className={styles.blogThumb}>
                      {cardCover.startsWith("https://") ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={cardCover}
                          alt={cardAlt}
                          loading="lazy"
                          decoding="async"
                          className={styles.blogCoverImg}
                          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                        />
                      ) : (
                        <Image
                          src={cardCover}
                          alt={cardAlt}
                          fill
                          sizes="(max-width: 767px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className={styles.blogCoverImg}
                        />
                      )}
                      <span
                        className={`${styles.blogBadge} ${styles.blogThumbBadge} ${
                          idx % 2 === 1 ? styles.blogBadgeMint : ""
                        }`}
                      >
                        {article.category}
                      </span>
                    </div>
                    <div className={styles.blogCardBody}>
                      <div className={styles.blogMetaInline}>
                        <time dateTime={isoDate} className={styles.blogDate}>
                          {article.date}
                        </time>
                        <span className={styles.blogReadDot} aria-hidden="true">
                          ·
                        </span>
                        <span className={styles.blogDate}>{readingMinutes} mnt baca</span>
                      </div>
                      <h2 className={styles.blogTitle}>{article.title}</h2>
                      <p className={styles.blogExcerpt}>{article.excerpt}</p>
                      <span className={styles.blogReadLink}>Baca artikel →</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <LandingFaqSection
          id="faq-panduan"
          surface="beige"
          eyebrow="FAQ Panduan & Persiapan"
          title="Pertanyaan seputar panduan acara"
          subtitle="Hal yang sering ditanyakan calon pengantin saat menerapkan checklist persiapan dan cara sebar tautan."
          contactTitle="Butuh bantuan menyiapkan data?"
          contactSubtitle="Kirim data yang sudah siap lewat WhatsApp — tim kami bantu rapikan sampai siap dibagikan."
          whatsapp={whatsapp}
          whatsappMessage="Halo Ulemika, saya membaca panduan di blog dan ingin konsultasi persiapan undangan."
          faqs={BLOG_FAQS}
          showTabs={false}
        />

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
