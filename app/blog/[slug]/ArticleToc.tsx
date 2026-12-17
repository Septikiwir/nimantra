"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ArticleHeading } from "@/lib/blog-seo";
import styles from "../../page.module.css";

export default function ArticleToc({
  headings,
}: {
  headings: ArticleHeading[];
}) {
  const [activeId, setActiveId] = useState<string>(() => headings[0]?.id ?? "");
  const listRef = useRef<HTMLOListElement | null>(null);

  const numberedHeadings = useMemo(
    () =>
      headings.map((h, index) => ({
        ...h,
        sectionNumber:
          h.level === 2
            ? headings.slice(0, index + 1).filter((item) => item.level === 2)
                .length
            : null,
      })),
    [headings]
  );

  useEffect(() => {
    if (headings.length === 0) return;

    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const updateActiveFromScroll = () => {
      const offset = 150;
      let current = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= offset) {
          current = el.id;
        }
      }
      setActiveId((prev) => (prev === current ? prev : current));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          );
        if (visible.length > 0 && visible[0].target.id) {
          const nextId = visible[0].target.id;
          setActiveId((prev) => (prev === nextId ? prev : nextId));
        } else {
          updateActiveFromScroll();
        }
      },
      {
        rootMargin: "-100px 0px -60% 0px",
        threshold: [0, 1],
      }
    );

    for (const el of elements) observer.observe(el);
    window.addEventListener("scroll", updateActiveFromScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateActiveFromScroll);
    };
  }, [headings]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || list.scrollHeight <= list.clientHeight) return;
    const activeLink = list.querySelector<HTMLElement>(
      '[aria-current="location"]'
    );
    if (!activeLink) return;
    const targetTop =
      activeLink.offsetTop - list.clientHeight / 2 + activeLink.offsetHeight / 2;
    list.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }, [activeId]);

  if (headings.length === 0) return null;

  const activeIndex = Math.max(
    0,
    headings.findIndex((h) => h.id === activeId)
  );
  const progressPct = Math.round(((activeIndex + 1) / headings.length) * 100);

  return (
    <nav aria-label="Daftar Isi" className={styles.articleTocCard}>
      <div className={styles.articleTocHeader}>
        <h2 className={styles.articleTocTitle}>Daftar Isi</h2>
        <div className={styles.articleTocTrack} aria-hidden="true">
          <span
            className={styles.articleTocProgress}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <ol ref={listRef} className={styles.articleTocList}>
        {numberedHeadings.map((h) => {
          const isMajor = h.sectionNumber !== null;
          const isActive = h.id === activeId;

          return (
            <li
              key={h.id}
              className={
                isMajor ? styles.articleTocItem : styles.articleTocSubItem
              }
            >
              <a
                href={`#${h.id}`}
                onClick={() => setActiveId(h.id)}
                className={`${styles.articleTocLink} ${
                  isActive ? styles.articleTocLinkActive : ""
                }`}
                aria-current={isActive ? "location" : undefined}
              >
                {isMajor ? (
                  <span className={styles.articleTocNum} aria-hidden="true">
                    {h.sectionNumber}.
                  </span>
                ) : (
                  <span className={styles.articleTocSubDot} aria-hidden="true" />
                )}
                <span className={styles.articleTocText}>
                  {h.text.replace(/^\d+\.\s+/, "")}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
