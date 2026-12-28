"use client";

import React from "react";
import type { PhotoMode } from "@/lib/photo-mode";

export type { PhotoMode };

export function PhotoModePanel({
  mode,
  onModeChange,
}: {
  mode: PhotoMode;
  onModeChange: (mode: PhotoMode) => void;
}) {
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
      <span style={{ display: "block", fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.35rem", color: "#334155" }}>
        Tampilan Foto
      </span>
      <div role="radiogroup" aria-label="Mode foto undangan" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        <button type="button" role="radio" aria-checked={mode === "with-photo"} style={optionStyle(mode === "with-photo")} onClick={() => onModeChange("with-photo")}>
          Dengan Foto
          <span className="admin-helper" style={{ display: "block", fontWeight: 400 }}>Foto mempelai, galeri, dan video tampil</span>
        </button>
        <button type="button" role="radio" aria-checked={mode === "no-photo"} style={optionStyle(mode === "no-photo")} onClick={() => onModeChange("no-photo")}>
          Tanpa Foto
          <span className="admin-helper" style={{ display: "block", fontWeight: 400 }}>Monogram/ilustrasi tema; foto tersimpan tidak dihapus</span>
        </button>
      </div>
    </div>
  );
}
