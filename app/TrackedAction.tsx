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
  const handleClick = () => {
    // UTM/halaman asal hanya untuk analitik internal, tidak ditempel
    // ke teks pesan WhatsApp customer.
    trackWebsiteInquiry({
      eventType,
      sourcePath,
      targetKey,
      utmSource: captureUtmSource(),
    });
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
