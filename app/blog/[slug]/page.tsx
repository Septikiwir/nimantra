import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ArticleShareButton from "./ArticleShareButton";
import ArticleToc from "./ArticleToc";
import CmsBody from "../../CmsBody";
import { LandingCta, LandingFooter, LandingNav } from "../../LandingChrome";
import styles from "../../page.module.css";
import {
  SITE_URL,
  extractArticleStats,
  parseIndonesianDateToIso,
  resolveArticleCover,
  serializeJsonLd,
  toAbsoluteBlogImageUrl,
} from "@/lib/blog-seo";
import { ENV_WHATSAPP, loadLandingContent } from "@/lib/landing-server";
import BrandLogo from "@/components/BrandLogo";

export const revalidate = 60;
// Artikel CMS diprarender + ISR; slug baru tetap dilayani dinamis
// lalu ikut ter-cache (dynamicParams bawaan true).
export async function generateStaticParams() {
  const content = await loadLandingContent();
  return content.blog.articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const [{ slug }, content] = await Promise.all([params, loadLandingContent()]);
  const articleIdx = content.blog.articles.findIndex((a) => a.slug === slug);
  if (articleIdx === -1) return { title: "Artikel Tidak Ditemukan" };

  const article = content.blog.articles[articleIdx];
  const coverImage = resolveArticleCover(article, articleIdx);
  const absCoverUrl = toAbsoluteBlogImageUrl(coverImage);
  const seoTitle = article.seoTitle?.trim() || article.title;
  const seoDescription = article.seoDescription?.trim() || article.excerpt;
  const authorName = article.authorName?.trim() || "Tim Editorial Ulemika";
  const isoDate = parseIndonesianDateToIso(article.date);
  const canonicalPath = `/blog/${article.slug}`;
  const keywords = Array.from(
    new Set(
      [
        article.focusKeyword?.trim(),
        ...(article.keywords ?? []),
        article.category.toLowerCase(),
        "undangan pernikahan digital",
        "undangan digital",
        "ulemika",
      ].filter((kw): kw is string => Boolean(kw))
    )
  );

  return {
    title: seoTitle,
    description: seoDescription,
    keywords,
    authors: [{ name: authorName, url: `${SITE_URL}/about-us` }],
    alternates: {
      canonical: canonicalPath,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      type: "article",
      url: canonicalPath,
      title: seoTitle,
      description: seoDescription,
      siteName: "Ulemika",
      locale: "id_ID",
      publishedTime: isoDate,
      modifiedTime: isoDate,
      section: article.category,
      authors: [authorName],
      images: [
        {
          url: absCoverUrl,
          width: 1200,
          height: 675,
          alt: article.coverAlt?.trim() || `${article.title} — Ulemika`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDescription,
      images: [absCoverUrl],
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, content] = await Promise.all([params, loadLandingContent()]);
  const articleIdx = content.blog.articles.findIndex((a) => a.slug === slug);
  if (articleIdx === -1) notFound();

  const article = content.blog.articles[articleIdx];
  const coverImage = resolveArticleCover(article, articleIdx);
  const absCoverUrl = toAbsoluteBlogImageUrl(coverImage);
  const authorName = article.authorName?.trim() || "Tim Editorial Ulemika";
  const coverAlt =
    article.coverAlt?.trim() || `${article.title} — panduan undangan digital Ulemika`;
  const keywordsList = Array.from(
    new Set(
      [
        article.focusKeyword?.trim(),
        ...(article.keywords ?? []),
        article.category.toLowerCase(),
      ].filter((kw): kw is string => Boolean(kw))
    )
  );
  const isoDate = parseIndonesianDateToIso(article.date);
  const { headings, wordCount, readingMinutes } = extractArticleStats(article.body);
  const canonicalUrl = `${SITE_URL}/blog/${article.slug}`;
  const whatsapp = ENV_WHATSAPP || content.contact.whatsapp;
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(
        `Halo Ulemika, saya baru membaca panduan "${article.title}" dan ingin berkonsultasi tentang undangan digital.`
      )}`
    : "/contact-us";

  const related = content.blog.articles
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.slug !== slug)
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${canonicalUrl}#article`,
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": canonicalUrl,
        },
        headline: article.seoTitle?.trim() || article.title,
        description: article.seoDescription?.trim() || article.excerpt,
        image: [absCoverUrl],
        datePublished: isoDate,
        dateModified: isoDate,
        inLanguage: "id-ID",
        articleSection: article.category,
        ...(keywordsList.length > 0 ? { keywords: keywordsList.join(", ") } : {}),
        wordCount,
        timeRequired: `PT${readingMinutes}M`,
        author: {
          "@type": authorName === "Tim Editorial Ulemika" ? "Organization" : "Person",
          name: authorName,
          url: `${SITE_URL}/about-us`,
        },
        publisher: {
          "@type": "Organization",
          name: "Ulemika",
          url: SITE_URL,
          logo: {
            "@type": "ImageObject",
            url: `${SITE_URL}/brand/ulemika-berwarna.svg`,
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Beranda",
            item: SITE_URL,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Blog",
            item: `${SITE_URL}/blog`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: article.title,
            item: canonicalUrl,
          },
        ],
      },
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

        <section className={styles.section} style={{ paddingTop: 32 }}>
          <div className={styles.container}>
            <article className={styles.articleWrap}>
              <div className={styles.articleTopBar}>
                <nav aria-label="Breadcrumb" className={styles.articleBreadcrumb}>
                  <ol>
                    <li>
                      <Link href="/">Beranda</Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li>
                      <Link href="/blog">Blog</Link>
                    </li>
                    <li aria-hidden="true">/</li>
                    <li aria-current="page">{article.category}</li>
                  </ol>
                </nav>
                <Link href="/blog" className={styles.articleBackLink}>
                  ← Kembali ke Blog
                </Link>
              </div>

              <header className={styles.articleHero}>
                <div className={styles.articleHeroContent}>
                  <div className={styles.articleMetaRow}>
                    <span className={styles.blogBadge}>{article.category}</span>
                    {article.date && (
                      <time dateTime={isoDate} className={styles.blogDate}>
                        {article.date}
                      </time>
                    )}
                    <span className={styles.articleReadTime}>
                      · {readingMinutes} menit baca
                    </span>
                  </div>

                  <h1 className={styles.articleTitle}>{article.title}</h1>
                  <p className={styles.articleLead}>{article.excerpt}</p>

                  <div className={styles.articleByline}>
                    <span className={styles.articleAuthorBadge} aria-hidden="true">
                      <BrandLogo variant="mark" tone="putih" height={24} alt="" />
                    </span>
                    <div>
                      <span className={styles.articleAuthorName}>{authorName}</span>
                      <span className={styles.articleAuthorRole}>
                        Panduan Resmi Undangan Digital
                      </span>
                    </div>
                  </div>
                </div>

                <figure className={styles.articleHeroFigure}>
                  <div className={styles.articleHeroMedia}>
                    {coverImage.startsWith("https://") ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={coverImage}
                        alt={coverAlt}
                        className={styles.blogCoverImg}
                        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                      />
                    ) : (
                      <Image
                        src={coverImage}
                        alt={coverAlt}
                        fill
                        priority
                        sizes="(max-width: 1024px) 100vw, 45vw"
                        className={styles.blogCoverImg}
                      />
                    )}
                  </div>
                  <figcaption className={styles.articleFigcaption}>
                    {article.coverAlt?.trim() || `Ilustrasi tema ${article.category.toLowerCase()} Ulemika`}
                  </figcaption>
                </figure>
              </header>

              <div className={styles.articleContentGrid}>
                <div className={styles.articleMainCol}>
                  <aside
                    aria-label="Intisari Artikel"
                    className={styles.articleTakeaway}
                  >
                    <p className={styles.articleTakeawayLabel}>Ringkasan Singkat</p>
                    <p className={styles.articleTakeawayText}>{article.excerpt}</p>
                  </aside>

                  <div className={styles.articleBody}>
                    <CmsBody body={article.body} />
                  </div>

                  <footer className={styles.articleAuthorBox}>
                    <div className={styles.articleAuthorInfo}>
                      <span className={styles.articleAuthorBadge} aria-hidden="true">
                        <BrandLogo variant="mark" tone="putih" height={24} alt="" />
                      </span>
                      <div>
                        <p className={styles.articleAuthorBoxTitle}>
                          Ditulis oleh {authorName}
                        </p>
                        <p className={styles.articleAuthorBoxDesc}>
                          Tim desainer dan spesialis undangan pernikahan digital yang membantu
                          calon pengantin menyiapkan tautan undangan siap sebar.
                        </p>
                      </div>
                    </div>
                    <div className={styles.articleAuthorActions}>
                      <Link href="/katalog" className={styles.btnPrimary}>
                        Lihat Katalog Tema
                      </Link>
                      <a
                        href={waHref}
                        target={whatsapp ? "_blank" : undefined}
                        rel={whatsapp ? "noopener noreferrer" : undefined}
                        className={styles.btnOutline}
                      >
                        Konsultasi WhatsApp
                      </a>
                    </div>
                  </footer>
                </div>

                <aside className={styles.articleSidebar} aria-label="Navigasi Artikel">
                  <ArticleToc headings={headings} />

                  <ArticleShareButton title={article.title} url={canonicalUrl} />

                  <div className={styles.articleSideCta}>
                    <p className={styles.articleSideCtaEyebrow}>Siap pilih desain?</p>
                    <h2 className={styles.articleSideCtaTitle}>
                      Uji coba 24 tema undangan langsung dari ponselmu.
                    </h2>
                    <Link href="/katalog" className={styles.articleSideCtaBtn}>
                      Jelajahi Katalog →
                    </Link>
                  </div>
                </aside>
              </div>
            </article>

            {related.length > 0 && (
              <section
                aria-labelledby="related-articles-heading"
                className={styles.articleRelatedSection}
              >
                <div className={styles.articleRelatedHead}>
                  <h2 id="related-articles-heading" className={styles.sectionTitle}>
                    Artikel lainnya
                  </h2>
                  <Link href="/blog" className={styles.btnOutline}>
                    Semua Artikel →
                  </Link>
                </div>
                <div className={styles.blogGrid} style={{ marginTop: 24 }}>
                  {related.map(({ item, idx }) => {
                    const itemIsoDate = parseIndonesianDateToIso(item.date);
                    const { readingMinutes: mins } = extractArticleStats(item.body);
                    const relCover = resolveArticleCover(item, idx);
                    const relAlt = item.coverAlt?.trim() || item.title;
                    return (
                      <Link
                        key={item.slug}
                        href={`/blog/${item.slug}`}
                        className={styles.blogCard}
                      >
                        <div className={styles.blogThumb}>
                          {relCover.startsWith("https://") ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={relCover}
                              alt={relAlt}
                              loading="lazy"
                              decoding="async"
                              className={styles.blogCoverImg}
                              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                            />
                          ) : (
                            <Image
                              src={relCover}
                              alt={relAlt}
                              fill
                              sizes="(max-width: 767px) 100vw, (max-width: 1024px) 50vw, 33vw"
                              className={styles.blogCoverImg}
                            />
                          )}
                          <span className={`${styles.blogBadge} ${styles.blogThumbBadge}`}>
                            {item.category}
                          </span>
                        </div>
                        <div className={styles.blogCardBody}>
                          <div className={styles.blogMetaInline}>
                            <time dateTime={itemIsoDate} className={styles.blogDate}>
                              {item.date}
                            </time>
                            <span className={styles.blogReadDot} aria-hidden="true">
                              ·
                            </span>
                            <span className={styles.blogDate}>{mins} mnt baca</span>
                          </div>
                          <h3 className={styles.blogTitle}>{item.title}</h3>
                          <p className={styles.blogExcerpt}>{item.excerpt}</p>
                          <span className={styles.blogReadLink}>Baca artikel →</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </section>

        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
