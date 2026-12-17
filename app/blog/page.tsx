import type { Metadata } from "next";
import Link from "next/link";
import { LandingCta, LandingFooter, LandingNav } from "../LandingChrome";
import styles from "../page.module.css";
import { loadLandingContent } from "@/lib/landing-server";

// Halaman Blog: artikel dummy realistis seputar undangan digital dari
// dokumen CMS yang sama (content.blog), siap diganti pemilik dari
// /admin/landing. Navbar, CTA penutup, dan footer bersama landing.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Blog — Nimantra",
  description:
    "Panduan memilih template, menyiapkan data, RSVP digital, amplop QRIS, dan cara membagikan undangan pernikahan digital.",
};

export default async function BlogPage() {
  const content = await loadLandingContent();
  const { blog } = content;
  const [featured, ...rest] = blog.articles;

  return (
    <div className={styles.root}>
      <LandingNav content={content} />
      <main>
        <section className={styles.section} style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className={styles.container}>
            <div className={styles.catalogPageHead}>
              <p className={styles.eyebrow}>Blog</p>
              <h1 className={styles.sectionTitle}>{blog.title}</h1>
              <p className={styles.sectionSub}>{blog.subtitle}</p>
            </div>

            {featured && (
              <Link href={`/blog/${featured.slug}`} className={styles.blogFeatured}>
                <span className={styles.blogCardMeta}>
                  <span className={styles.blogCategory}>{featured.category}</span>
                  <span>{featured.date}</span>
                </span>
                <span className={styles.blogFeaturedTitle}>{featured.title}</span>
                <span className={styles.blogCardExcerpt}>{featured.excerpt}</span>
                <span className={styles.blogReadMore}>
                  Baca artikel <span aria-hidden="true">›</span>
                </span>
              </Link>
            )}

            <div className={styles.blogGrid}>
              {rest.map((article) => (
                <Link key={article.slug} href={`/blog/${article.slug}`} className={styles.blogCard}>
                  <span className={styles.blogCardMeta}>
                    <span className={styles.blogCategory}>{article.category}</span>
                    <span>{article.date}</span>
                  </span>
                  <span className={styles.blogCardTitle}>{article.title}</span>
                  <span className={styles.blogCardExcerpt}>{article.excerpt}</span>
                  <span className={styles.blogReadMore}>
                    Baca artikel <span aria-hidden="true">›</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <LandingCta content={content} />
      </main>
      <LandingFooter content={content} />
    </div>
  );
}
