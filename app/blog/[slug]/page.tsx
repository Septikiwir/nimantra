import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CmsBody from "../../CmsBody";
import { LandingCta, LandingFooter, LandingNav } from "../../LandingChrome";
import styles from "../../page.module.css";
import { loadLandingContent } from "@/lib/landing-server";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const [{ slug }, content] = await Promise.all([params, loadLandingContent()]);
  const article = content.blog.articles.find((a) => a.slug === slug);
  if (!article) return { title: "Blog — Nimantra" };
  return {
    title: `${article.title} — Blog Nimantra`,
    description: article.excerpt,
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, content] = await Promise.all([params, loadLandingContent()]);
  const article = content.blog.articles.find((a) => a.slug === slug);
  if (!article) notFound();
  const related = content.blog.articles.filter((a) => a.slug !== slug).slice(0, 3);

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.section} style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className={styles.container}>
            <article className={styles.articleWrap}>
              <Link href="/blog" className={styles.catalogPageBack}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
                Kembali ke Blog
              </Link>
              <p className={styles.blogCardMeta}>
                <span className={styles.blogCategory}>{article.category}</span>
                <span>{article.date}</span>
              </p>
              <h1 className={styles.articleTitle}>{article.title}</h1>
              <p className={styles.articleExcerpt}>{article.excerpt}</p>
              <div className={styles.articleBody}>
                <CmsBody body={article.body} />
              </div>
            </article>

            {related.length > 0 && (
              <div className={styles.blogRelated}>
                <h2 className={styles.sectionTitle}>Baca juga.</h2>
                <div className={styles.blogGrid}>
                  {related.map((item) => (
                    <Link key={item.slug} href={`/blog/${item.slug}`} className={styles.blogCard}>
                      <span className={styles.blogCardMeta}>
                        <span className={styles.blogCategory}>{item.category}</span>
                        <span>{item.date}</span>
                      </span>
                      <span className={styles.blogCardTitle}>{item.title}</span>
                      <span className={styles.blogCardExcerpt}>{item.excerpt}</span>
                      <span className={styles.blogReadMore}>
                        Baca artikel <span aria-hidden="true">›</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
