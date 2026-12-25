"use client";

import React, { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import {
  contrastOnWhite,
  formatBytes,
  type BrandingRight,
} from "@/lib/entitlements";
import { useToast } from "../Toast";
import { storageWarningLevel } from "@/lib/member-plan-display";
import BrandLogo from "@/components/BrandLogo";

type StorageInfo = {
  planLabel: string;
  usedBytes: number;
  committedBytes: number;
  reservedBytes: number;
  legacyBytes: number;
  legacyCount: number;
  objectCount: number;
  quotaBytes: number | null;
  remainingBytes: number | null;
  schemaMissing: boolean;
};

type BrandingInfo = {
  profile: {
    brandName: string;
    logoUrl: string;
    accentColor: string;
    linkUrl: string;
  } | null;
  planLabel: string;
  right: BrandingRight;
  schemaMissing: boolean;
};

const RIGHT_TEXT: Record<BrandingRight, string> = {
  none:
    "Branding tampil di undangan vendor berplan. Selama trial, undangan memakai tanda trial Ulemika.",
  branded:
    "Plan ini boleh menampilkan logo + nama brand di undangan klien, berdampingan dengan kredit kecil \u201cDibuat dengan Ulemika\u201d.",
  white_label:
    "Plan ini white-label penuh: logo + nama brand menggantikan kredit Ulemika di undangan klien.",
};

/**
 * Panel dashboard Batch 2: pemakaian storage per akun (terpakai,
 * sisa, media legacy tidak terhitung) dan profil branding vendor.
 * Profil adalah sumber snapshot — mengubahnya tidak mengubah
 * undangan klien yang sudah dibuat.
 */
export default function StorageBrandingPanel({
  accountKind,
  readOnly = false,
  member = false,
}: {
  accountKind: "personal" | "vendor" | null;
  /** Viewer/editor staf & impersonasi: branding hanya dibaca. */
  readOnly?: boolean;
  /** Permukaan member (/dashboard/branding): meter besar + toast.
      Default false = tampilan/perilaku admin lama persis. */
  member?: boolean;
}) {
  const { showToast, toastNode } = useToast();
  const toast = (type: "success" | "error" | "warning", text: string) => {
    if (member) showToast(type, text);
  };
  const storageWarnedRef = React.useRef(false);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [branding, setBranding] = useState<BrandingInfo | null>(null);
  const [brandName, setBrandName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [accentColor, setAccentColor] = useState("#0156fc");
  const [linkUrl, setLinkUrl] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setStorage(await adminFetch<StorageInfo>("/api/account/storage"));
    } catch {
      setStorage(null);
    }
    if (accountKind === "vendor") {
      try {
        const info = await adminFetch<BrandingInfo>("/api/account/branding");
        setBranding(info);
        if (info.profile) {
          setBrandName(info.profile.brandName);
          setLogoUrl(info.profile.logoUrl);
          setAccentColor(info.profile.accentColor);
          setLinkUrl(info.profile.linkUrl);
        }
      } catch {
        setBranding(null);
      }
    }
  }, [accountKind]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!member || storageWarnedRef.current || !storage?.quotaBytes) return;
    const pct = Math.round((storage.usedBytes / storage.quotaBytes) * 100);
    const level = storageWarningLevel(pct);
    if (level > 0) {
      storageWarnedRef.current = true;
      showToast(
        "warning",
        level === 2
          ? `Storage hampir penuh (${pct}%). Unggahan baru bisa gagal — naikkan paket atau hapus media lama.`
          : `Storage sudah ${pct}% terpakai. Pertimbangkan naik paket sebelum penuh.`
      );
    }
  }, [member, storage, showToast]);

  async function uploadLogo(file: File) {
    setBusy("logo");
    setError("");
    setMessage("");
    try {
      const prepared = await prepareUploadFile(file, "branding");
      if (!prepared.ok) throw new Error(prepared.error);
      const formData = new FormData();
      formData.append("file", prepared.file);
      formData.append("path", `branding/branding/logo-${file.name}`);
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: await authHeaders(),
        body: formData,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "Gagal mengunggah logo");
      }
      setLogoUrl(payload.publicUrl);
      setMessage(
        `Logo terunggah (${formatBytes(payload.bytes || file.size)} setelah kompresi, dihitung storage akun ini). Simpan profil untuk memakainya.`
      );
      toast("success", "Logo terunggah. Simpan profil branding untuk memakainya.");
      void load();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal mengunggah logo";
      setError(text);
      toast("error", `Logo gagal diunggah: ${text}`);
    } finally {
      setBusy("");
    }
  }

  async function saveBranding() {
    setBusy("save");
    setError("");
    setMessage("");
    try {
      const info = await adminFetch<BrandingInfo>("/api/account/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandName, logoUrl, accentColor, linkUrl }),
      });
      setBranding(info);
      setMessage(
        "Profil branding tersimpan. Undangan baru yang memilih branding memakai snapshot profil ini; undangan lama tidak berubah."
      );
      toast("success", "Profil branding tersimpan.");
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal menyimpan branding";
      setError(text);
      toast("error", `Branding gagal disimpan: ${text}`);
    } finally {
      setBusy("");
    }
  }

  const contrast = contrastOnWhite(accentColor.toLowerCase());
  const percent =
    storage && storage.quotaBytes
      ? Math.min(100, Math.round((storage.usedBytes / storage.quotaBytes) * 100))
      : 0;
  const warnLevel = storageWarningLevel(percent);
  const contrastBad = contrast === null || contrast < 4.5;

  return (
    <>
      {member && toastNode}
      <div className={member ? "admin-card member-storage-card" : "admin-card"} style={{ marginBottom: 20 }}>
        <strong className={member ? "member-panel-title" : undefined} role={member ? "heading" : undefined} aria-level={member ? 2 : undefined}>
          {member && accountKind !== "vendor" ? "Storage Saya" : "Storage akun"}
        </strong>
        {!storage ? (
          <p className="admin-p" style={{ marginTop: 6 }}>Memuat pemakaian storage…</p>
        ) : storage.schemaMissing ? (
          <p className="admin-p" style={{ marginTop: 6 }}>
            {member
              ? "Pencatatan storage belum aktif. Undangan lama tetap tampil; unggahan baru menunggu aktivasi admin Ulemika."
              : "Pencatatan storage belum diaktifkan di server. Undangan lama tetap tampil; upload baru menunggu aktivasi admin Ulemika."}
          </p>
        ) : (
          <>
            <p className="admin-p" style={{ marginTop: 6 }}>
              {storage.planLabel ? `${storage.planLabel}: ` : ""}terpakai{" "}
              <strong>{formatBytes(storage.usedBytes)}</strong>
              {storage.quotaBytes !== null ? (
                <>
                  {" "}dari {formatBytes(storage.quotaBytes)} · sisa{" "}
                  <strong>{formatBytes(storage.remainingBytes ?? 0)}</strong>
                </>
              ) : (
                " · tanpa batas kuota"
              )}
              {" "}({storage.objectCount} file tercatat
              {storage.reservedBytes > 0
                ? `, ${formatBytes(storage.reservedBytes)} sedang diunggah`
                : ""}
              ).
            </p>
            {storage.quotaBytes !== null && (
              <div
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Storage terpakai ${percent} persen`}
                style={{
                  height: member ? 16 : 10,
                  borderRadius: 999,
                  background: "#e2e8f0",
                  overflow: "hidden",
                  marginTop: 10,
                }}
              >
                <div
                  style={{
                    width: `${percent}%`,
                    height: "100%",
                    background: member ? (percent >= 95 ? "#dc2626" : percent >= 80 ? "#d97706" : "#0156fc") : percent >= 90 ? "#dc2626" : "#0156fc",
                    transition: "width .3s ease",
                  }}
                />
              </div>
            )}
            {member && storage.quotaBytes !== null && (
              <p
                className={warnLevel > 0 ? "member-storage-warn" : "member-storage-ok"}
                role={warnLevel > 0 ? "alert" : "status"}
              >
                {warnLevel === 2
                  ? `Storage ${percent}% terpakai — hampir penuh. Unggahan baru bisa ditolak; naikkan paket/plan atau hapus media yang tidak dipakai.`
                  : warnLevel === 1
                    ? `Storage ${percent}% terpakai. Pertimbangkan naik paket/plan sebelum mencapai batas.`
                    : `Storage ${percent}% terpakai, masih aman.`}
              </p>
            )}
            <p className="admin-p" style={{ marginTop: 8, fontSize: 12 }}>
              {member
                ? "Yang dihitung adalah ukuran file setelah dikompresi otomatis. Media dari tautan luar tidak dihitung."
                : "Yang dihitung adalah ukuran file aktual setelah kompresi WebP. URL media eksternal tidak dihitung."}
              {storage.legacyCount > 0
                ? member
                  ? ` ${storage.legacyCount} media lama (${formatBytes(storage.legacyBytes)}) tidak dihitung ke kuota.`
                  : ` ${storage.legacyCount} media lama (${formatBytes(storage.legacyBytes)}) tercatat sebagai legacy dan tidak dihitung kuota.`
                : ""}
            </p>
          </>
        )}
      </div>

      {accountKind === "vendor" && (
        <div className={member ? "admin-card member-branding-card" : "admin-card"} style={{ marginBottom: 20 }}>
          <strong className={member ? "member-panel-title" : undefined} role={member ? "heading" : undefined} aria-level={member ? 2 : undefined}>Branding vendor</strong>
          {member && (
            <p className="admin-p" style={{ marginTop: 6 }}>
              Nama, logo, warna, dan tautan di sini dipakai undangan klien
              baru yang memilih branding. Mengubah profil tidak mengubah
              undangan klien yang sudah dibuat. Starter/Bronze menampilkan
              branding berdampingan kredit kecil Ulemika; Silver/Gold
              white-label penuh tanpa kredit Ulemika.
            </p>
          )}
          <p className="admin-p" style={{ marginTop: 6 }}>
            {branding ? RIGHT_TEXT[branding.right] : "Memuat profil branding…"}
          </p>
          {branding?.schemaMissing ? (
            <p className="admin-p" style={{ marginTop: 6 }}>
              {member
                ? "Branding belum aktif. Hubungi admin Ulemika untuk mengaktifkannya."
                : "Branding belum diaktifkan di server."}
            </p>
          ) : (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 14,
                  marginTop: 14,
                }}
              >
                <label style={{ display: "grid", gap: 6 }}>
                  <span className="admin-label">Nama brand</span>
                  <input disabled={readOnly}
                    className="admin-input"
                    value={brandName}
                    maxLength={60}
                    placeholder="Mis. Aruna Wedding Organizer"
                    onChange={(e) => setBrandName(e.target.value)}
                  />
                </label>
                <label style={{ display: "grid", gap: 6 }}>
                  <span className="admin-label">Warna aksen</span>
                  <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input disabled={readOnly}
                      type="color"
                      value={/^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : "#0156fc"}
                      onChange={(e) => setAccentColor(e.target.value)}
                      aria-label="Pilih warna aksen brand"
                      style={{ width: 44, height: 44, padding: 2 }}
                    />
                    <input disabled={readOnly}
                      className="admin-input"
                      value={accentColor}
                      maxLength={7}
                      onChange={(e) => setAccentColor(e.target.value)}
                      aria-label="Kode hex warna aksen"
                      aria-invalid={member && contrastBad ? true : undefined}
                      aria-describedby={member ? "branding-contrast-note" : undefined}
                    />
                  </span>
                  <span
                    id={member ? "branding-contrast-note" : undefined}
                    className={member && contrastBad ? "member-field-warning" : "admin-helper"}
                    role={member && contrastBad ? "alert" : undefined}
                  >
                    {contrast === null
                      ? "Format #rrggbb."
                      : contrast >= 4.5
                        ? `Kontras ${contrast.toFixed(1)}:1 di latar putih — terbaca.`
                        : `Kontras ${contrast.toFixed(1)}:1 — terlalu terang, minimal 4.5:1. Gelapkan warnanya.`}
                  </span>
                </label>
                <label style={{ display: "grid", gap: 6 }}>
                  <span className="admin-label">Tautan brand (opsional, https)</span>
                  <input disabled={readOnly}
                    className="admin-input"
                    value={linkUrl}
                    placeholder="https://instagram.com/brandkamu"
                    onChange={(e) => setLinkUrl(e.target.value)}
                  />
                </label>
                <div style={{ display: "grid", gap: 6 }}>
                  <span className="admin-label">Logo brand</span>
                  <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    {logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoUrl}
                        alt="Logo brand saat ini"
                        width={44}
                        height={44}
                        style={{ objectFit: "contain", borderRadius: 8, border: "1px solid #e2e8f0" }}
                      />
                    ) : null}
                    <label className={member ? "admin-btn admin-btn-ghost member-logo-upload" : "admin-btn admin-btn-ghost"} style={{ cursor: "pointer" }}>
                      {busy === "logo" ? "Mengunggah…" : logoUrl ? "Ganti Logo" : "Unggah Logo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        aria-label="Unggah logo brand"
                        className={member ? "member-file-sr" : undefined}
                        hidden={!member}
                        disabled={readOnly || busy !== ""}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadLogo(file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {logoUrl && (
                      <button disabled={readOnly}
                        type="button"
                        className="admin-btn admin-btn-ghost"
                        onClick={() => setLogoUrl("")}
                      >
                        Tanpa Logo
                      </button>
                    )}
                  </span>
                  <span className="admin-helper">
                    {member
                      ? "Logo dikompresi otomatis dan dihitung ke storage akun ini."
                      : "Logo dikompresi WebP dan dihitung storage akun ini."}
                  </span>
                </div>
              </div>

              {member && (
                <p className="admin-label" style={{ marginTop: 16 }}>
                  Pratinjau langsung di undangan tamu
                </p>
              )}
              {/* Pratinjau footer tamu persis seperti shell undangan. */}
              <div
                aria-label="Pratinjau branding di undangan tamu"
                style={{
                  marginTop: 16,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "7px 12px 7px 9px",
                  borderRadius: 14,
                  background: "#fff",
                  border: "1px solid rgba(15,42,92,0.14)",
                  borderLeft: `3px solid ${/^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : "#0156fc"}`,
                  boxShadow: "0 6px 20px rgba(15,23,42,0.12)",
                }}
              >
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="" width={22} height={22} style={{ objectFit: "contain", borderRadius: 6 }} />
                ) : null}
                <span>
                  <span style={{ display: "block", fontSize: 11, color: "#475569" }}>
                    Dibuat oleh
                  </span>
                  <span
                    style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 700,
                      color: /^#[0-9a-f]{6}$/i.test(accentColor) ? accentColor : "#0156fc",
                    }}
                  >
                    {brandName || "Nama Brand"}
                  </span>
                </span>
                {branding?.right !== "white_label" && (
                  <span style={{ fontSize: 11, color: "#475569", borderLeft: "1px solid #e2e8f0", paddingLeft: 10 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><BrandLogo variant="mark" tone="berwarna" height={20} alt="" />Dibuat dengan <strong style={{ color: "#0f2a5c" }}>ulemika</strong></span>
                  </span>
                )}
              </div>

              <div style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  disabled={readOnly || busy !== "" || brandName.trim().length < 2}
                  onClick={() => void saveBranding()}
                >
                  {readOnly ? "Branding baca-saja untuk peranmu" : busy === "save" ? "Menyimpan…" : "Simpan Profil Branding"}
                </button>
              </div>
            </>
          )}
          {message && (
            <p className="admin-p" role="status" style={{ marginTop: 10 }}>{message}</p>
          )}
          {error && (
            <p className="admin-p" role="alert" style={{ marginTop: 10, color: "#b91c1c" }}>
              {error}
            </p>
          )}
        </div>
      )}
    </>
  );
}
