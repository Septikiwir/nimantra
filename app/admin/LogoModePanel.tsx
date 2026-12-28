"use client";

import React from "react";
import CoupleLogo from "@/components/CoupleLogo";
import { MONOGRAM_THEME, type LogoMode } from "@/lib/monogram";

export type { LogoMode };

/**
 * Pemilih sumber logo pasangan di form buat/edit (admin + member, komponen
 * yang sama). Mode tersimpan di content.media.logoMode; URL logo upload
 * tidak pernah dihapus saat berpindah mode.
 */
export function LogoModePanel({
  template,
  mode,
  logo,
  groomName,
  brideName,
  onModeChange,
  uploadControl,
  onPreviewLogo,
}: {
  template: string;
  mode: LogoMode;
  logo: string;
  groomName: string;
  brideName: string;
  onModeChange: (mode: LogoMode) => void;
  uploadControl: React.ReactNode;
  onPreviewLogo?: () => void;
}) {
  const theme = template === "v4" ? "v4" : template === "v1" ? "v1" : null;
  const optionStyle = (active: boolean): React.CSSProperties => ({
    flex: "1 1 140px",
    textAlign: "left",
    padding: "0.65rem 0.8rem",
    borderRadius: 12,
    border: active ? "2px solid #0156fc" : "1px solid #e2e8f0",
    background: active ? "#eff6ff" : "#fff",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "0.875rem",
    color: "#021d55",
  });
  return (
    <div>
      <span
        style={{
          display: "block",
          fontWeight: 600,
          fontSize: "0.875rem",
          marginBottom: "0.35rem",
          color: "#334155",
        }}
      >
        Logo Pasangan
      </span>
      <div
        role="radiogroup"
        aria-label="Sumber logo pasangan"
        style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}
      >
        <button
          type="button"
          role="radio"
          aria-checked={mode === "auto"}
          style={optionStyle(mode === "auto")}
          onClick={() => onModeChange("auto")}
        >
          Logo Otomatis
          <span className="admin-helper" style={{ display: "block", fontWeight: 400 }}>
            Monogram inisial nama mempelai
            {theme ? `, font ${MONOGRAM_THEME[theme].label}` : ""}
          </span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === "upload"}
          style={optionStyle(mode === "upload")}
          onClick={() => onModeChange("upload")}
        >
          Upload Logo
          <span className="admin-helper" style={{ display: "block", fontWeight: 400 }}>
            Pakai berkas logo sendiri
          </span>
        </button>
      </div>

      {mode === "auto" ? (
        <div
          style={{
            marginTop: 10,
            borderRadius: 12,
            padding: "14px 10px",
            textAlign: "center",
            background:
              theme === "v4"
                ? "linear-gradient(135deg,#4a0e1a,#2a0810)"
                : theme === "v1"
                  ? "linear-gradient(135deg,#7d8c74,#55624e)"
                  : "#334155",
          }}
        >
          <CoupleLogo
            mode="auto"
            groomName={groomName || "Pria"}
            brideName={brideName || "Wanita"}
            theme={theme ?? "v1"}
            height={64}
          />
          <span
            className="admin-helper"
            style={{ display: "block", marginTop: 8, color: "#e2e8f0" }}
          >
            {theme
              ? `Pratinjau monogram ${MONOGRAM_THEME[theme].label}`
              : "Template ini memakai monogram bawaannya sendiri; pilihan tersimpan bila berganti ke V1/V4."}
            {logo ? " Logo upload lama tetap tersimpan." : ""}
          </span>
        </div>
      ) : (
        <div style={{ marginTop: 10 }}>
          {uploadControl}
          {logo && (
            <button
              type="button"
              aria-label="Perbesar pratinjau"
              onClick={onPreviewLogo}
              style={{
                display: "block",
                width: "100%",
                marginTop: 10,
                backgroundColor: "#334155",
                padding: 8,
                borderRadius: 12,
                border: "none",
                cursor: onPreviewLogo ? "zoom-in" : "default",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logo}
                alt="Preview logo pasangan"
                loading="lazy"
                decoding="async"
                style={{ maxHeight: 96, width: "auto", maxWidth: "100%", objectFit: "contain" }}
              />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
