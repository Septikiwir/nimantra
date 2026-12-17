"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "../../page.module.css";

export default function ArticleShareButton({
  title,
  url,
}: {
  title: string;
  url: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fallback to copy when share is dismissed or unsupported.
      }
    }
    await handleCopy();
  };

  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `${title}\n${url}`
  )}`;

  return (
    <div className={styles.articleShareBar}>
      <span className={styles.articleShareLabel}>Bagikan</span>
      <div className={styles.articleShareRow}>
        <button
          type="button"
          onClick={handleCopy}
          className={`${styles.articleSharePill} ${
            copied ? styles.articleSharePillCopied : ""
          }`}
          aria-live="polite"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            {copied ? (
              <path
                d="M3.2 8.4L6.4 11.6L12.8 4.8"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M6.6 9.4l2.8-2.8m-4.2.7L3.8 8.7a2.5 2.5 0 003.5 3.5l1.4-1.4m.5-5l1.4-1.4a2.5 2.5 0 013.5 3.5l-1.4 1.4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
          <span>{copied ? "Tersalin" : "Salin"}</span>
        </button>

        <a
          href={waShareHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.articleShareIconBtn}
          aria-label="Bagikan ke WhatsApp"
          title="Bagikan ke WhatsApp"
        >
          <Image
            src="/icons/whatsapp.svg"
            alt=""
            width={16}
            height={16}
            aria-hidden="true"
          />
        </a>

        <button
          type="button"
          onClick={handleShare}
          className={styles.articleShareIconBtn}
          aria-label="Bagikan tautan artikel"
          title="Bagikan"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="12" cy="3.5" r="1.8" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="4" cy="8" r="1.8" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="12" cy="12.5" r="1.8" stroke="currentColor" strokeWidth="1.4" />
            <path
              d="M5.6 7.1l4.8-2.7M5.6 8.9l4.8 2.7"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
