"use client";

import Link from "next/link";
import { captureUtmSource, trackWebsiteInquiry, type InquiryEventType } from "@/lib/website-inquiry";

export function TrackedLink({
  href,
  eventType,
  targetKey,
  sourcePath,
  className,
  style,
  children,
}: {
  href: string;
  eventType: InquiryEventType;
  targetKey: string;
  sourcePath?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      style={style}
      onClick={() =>
        trackWebsiteInquiry({
          eventType,
          sourcePath,
          targetKey,
        })
      }
    >
      {children}
    </Link>
  );
}

export function TrackedExternalAnchor({
  href,
  eventType,
  targetKey,
  sourcePath,
  appendUtmToWaText,
  className,
  style,
  children,
}: {
  href: string;
  eventType: InquiryEventType;
  targetKey: string;
  sourcePath?: string;
  appendUtmToWaText?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const utm = captureUtmSource();
    trackWebsiteInquiry({
      eventType,
      sourcePath,
      targetKey,
      utmSource: utm,
    });
    if (appendUtmToWaText && utm && href.includes("wa.me/") && !href.includes("utm%3A")) {
      const sep = href.includes("text=") ? encodeURIComponent(` [utm:${utm}]`) : "";
      if (sep) {
        e.currentTarget.href = `${href}${sep}`;
      }
    }
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      style={style}
      onClick={handleClick}
    >
      {children}
    </a>
  );
}
