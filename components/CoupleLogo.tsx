"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { coupleInitials, MONOGRAM_THEME, resolveLogoMode, type LogoMode } from "@/lib/monogram";

/**
 * Logo pasangan V1/V4. Logo upload manual selalu menang; bila kosong,
 * monogram inisial tergenerate otomatis: dua huruf tumpuk offset tanpa
 * bingkai, tanpa &, putih, tanpa latar, font sesuai tema.
 */
export default function CoupleLogo({
  logo,
  mode,
  groomName,
  brideName,
  theme,
  height = 64,
  className,
  style,
}: {
  logo?: string;
  mode?: LogoMode;
  groomName?: string;
  brideName?: string;
  theme: "v1" | "v4";
  height?: number;
  className?: string;
  style?: CSSProperties;
}) {
  if (logo && resolveLogoMode(mode, logo) === "upload") {
    return (
      <Image
        src={logo}
        alt="Logo"
        width={0}
        height={0}
        sizes="160px"
        className={className}
        style={{ height: `${height}px`, width: "auto", objectFit: "contain", ...style }}
      />
    );
  }
  const [first, second] = coupleInitials(groomName, brideName);
  if (!first && !second) return null;
  const fontSize = height * 0.84;
  return (
    <span
      role="img"
      aria-label={`Logo monogram ${first}${second}`}
      data-monogram-theme={theme}
      className={className}
      style={{
        position: "relative",
        display: "inline-block",
        width: height * 1.18,
        height,
        color: "#fff",
        fontFamily: MONOGRAM_THEME[theme].fontFamily,
        lineHeight: 1,
        textShadow: "0 1px 10px rgba(0,0,0,0.35)",
        ...style,
      }}
    >
      <span aria-hidden="true" style={{ position: "absolute", left: 0, top: -height * 0.04, fontSize }}>{first}</span>
      <span aria-hidden="true" style={{ position: "absolute", right: 0, bottom: -height * 0.2, fontSize }}>{second}</span>
    </span>
  );
}
