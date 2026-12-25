import React from "react";
import BrandLogo from "@/components/BrandLogo";
import {
  watermarkFor,
  type BrandingSnapshot,
  type PlanKey,
} from "@/lib/entitlements";

/**
 * Shell tamu Batch 2: kredit Ulemika dan/atau branding vendor.
 *
 * Diterapkan di wrapper route, BUKAN di komponen template, sehingga
 * V1–V4 tidak diubah. Pil kecil di kiri bawah dengan safe-area:
 * tidak menutupi nama, cover terkunci, maupun tombol Buka Undangan
 * (tengah) dan tombol musik (umumnya kanan bawah). Trial tidak
 * menambah kredit di sini karena tanda trial sudah tampil di atas.
 */
export default function GuestShell({
  plan,
  branding,
  children,
}: {
  plan: PlanKey;
  branding: BrandingSnapshot | null;
  children: React.ReactNode;
}) {
  const watermark = watermarkFor(plan, branding);
  const showCredit = watermark === "nimantra_credit";
  if (!branding && !showCredit) return <>{children}</>;

  const accent = branding?.accentColor || "#0156fc";
  const brandLine = branding ? (
    <>
      {branding.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={branding.logoUrl}
          alt=""
          width={22}
          height={22}
          style={{
            width: 22,
            height: 22,
            objectFit: "contain",
            borderRadius: 6,
            flexShrink: 0,
          }}
        />
      ) : null}
      <span style={{ minWidth: 0 }}>
        <span
          style={{
            display: "block",
            fontSize: 11,
            lineHeight: 1.25,
            color: "#475569",
          }}
        >
          Dibuat oleh
        </span>
        <span
          style={{
            display: "block",
            fontSize: 13,
            fontWeight: 700,
            lineHeight: 1.25,
            color: accent,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {branding.brandName}
        </span>
      </span>
    </>
  ) : null;

  const inner = (
    <>
      {brandLine}
      {showCredit && (
        <span
          style={{
            fontSize: 11,
            lineHeight: 1.3,
            color: "#475569",
            borderLeft: branding ? "1px solid #e2e8f0" : undefined,
            paddingLeft: branding ? 10 : undefined,
            whiteSpace: "nowrap",
          }}
        >
          <BrandLogo variant="mark" tone="berwarna" height={22} alt="" />
          Dibuat dengan{" "}
          <strong style={{ color: "#0f2a5c" }}>ulemika</strong>
        </span>
      )}
    </>
  );

  const shellStyle: React.CSSProperties = {
    position: "fixed",
    left: "max(10px, env(safe-area-inset-left))",
    bottom: "max(10px, env(safe-area-inset-bottom))",
    zIndex: 9998,
    display: "flex",
    alignItems: "center",
    gap: 10,
    maxWidth: "min(78vw, 340px)",
    padding: "7px 12px 7px 9px",
    borderRadius: 14,
    background: "rgba(255,255,255,0.94)",
    border: "1px solid rgba(15,42,92,0.14)",
    borderLeft: `3px solid ${accent}`,
    boxShadow: "0 6px 20px rgba(15,23,42,0.16)",
    fontFamily: "sans-serif",
    textDecoration: "none",
  };

  return (
    <>
      {children}
      <footer aria-label="Kredit pembuat undangan">
        {branding?.linkUrl ? (
          <a
            href={branding.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Kunjungi ${branding.brandName}`}
            style={shellStyle}
          >
            {inner}
          </a>
        ) : (
          <div style={shellStyle}>{inner}</div>
        )}
      </footer>
    </>
  );
}
