import Image from "next/image";
import type { CSSProperties } from "react";
import { BRAND_LOGO, BRAND_MARK, type BrandTone } from "@/lib/brand";

/**
 * Logo ulemika nomor 1. `mark` hanya monogram U + cincin (navbar/sidebar),
 * `full` monogram + wordmark + tagline (penutup undangan, footer).
 */
export default function BrandLogo({
  variant = "full",
  tone = "berwarna",
  height = 72,
  className,
  style,
  alt = "Logo ulemika",
}: {
  variant?: "full" | "mark";
  tone?: BrandTone;
  height?: number;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}) {
  const src = variant === "mark" ? BRAND_MARK[tone] : BRAND_LOGO[tone];
  const ratio = variant === "mark" ? 402 / 300 : 402 / 499;
  return (
    <Image
      src={src}
      alt={alt}
      width={Math.round(height * ratio)}
      height={height}
      className={className}
      style={{ height, width: "auto", objectFit: "contain", display: "block", ...style }}
      unoptimized
    />
  );
}
