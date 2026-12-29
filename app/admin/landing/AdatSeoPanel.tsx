"use client";

import React, { useRef, useState } from "react";
import { useToast } from "@/app/Toast";
import { richResultsTestUrl, validateAdatCanonicalManual } from "@/lib/article-seo";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import type { AdatPageEntry } from "@/lib/landing-content";
import { ADAT_DEFAULT_OG_IMAGE, resolveAdatSeo } from "@/lib/page-seo";
import { SITE_URL } from "@/lib/site-url";
import {
  evaluateAdatSeoScore,
  type SeoKeywordIndexEntry,
} from "@/lib/seo-score";

/**
 * Panel Meta & Google halaman adat (Fase 4), pola Fase 1–2:
 * pratinjau WhatsApp dari resolver yang sama dengan metadata publik,
 * penghitung karakter, dan Uji di Google sesudah diterbitkan.
 * Field OG kosong mengikuti meta title/description dan gambar adat
 * bawaan, jadi halaman live tidak berubah sebelum diisi.
 * PR2 menambah toggle tampil di pencarian + ikuti tautan dan URL
 * kanonis manual mode lanjutan (satu domain ulemika.id); ketiganya
 * hanya admin utama, ditegakkan juga di server.
 */
export default function AdatSeoPanel({
  value,
  baselineValue,
  canEditIndexing,
  keywordIndex,
  onChange,
}: {
  value: AdatPageEntry;
  baselineValue: AdatPageEntry | undefined;
  canEditIndexing: boolean;
  /** Indeks tabrakan kata kunci semua konten terbit dari halaman induk. */
  keywordIndex?: SeoKeywordIndexEntry[];
  onChange: (next: AdatPageEntry) => void;
}) {
  const { showToast, toastNode, confirmDialog } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [canonicalAdvancedOpen, setCanonicalAdvancedOpen] = useState(false);
  const seo = resolveAdatSeo(value);
  const audit = evaluateAdatSeoScore(value, { keywordIndex });
  const ogTitle = value.ogTitle ?? "";
  const ogDescription = value.ogDescription ?? "";
  const ogImage = value.ogImage ?? "";
  const hasUnpublishedChanges =
    !baselineValue || JSON.stringify(baselineValue) !== JSON.stringify(value);
  const canTestInGoogle = value.published && !hasUnpublishedChanges;
  const canonicalManual = value.canonicalManual ?? "";
  const canonicalCheck = validateAdatCanonicalManual(canonicalManual, value.slug);
  const canonicalError = canonicalCheck.ok ? "" : canonicalCheck.error;
  // Halaman yang sedang terbit + tampil di pencarian: menyembunyikannya
  // dari Google wajib konfirmasi eksplisit (dialog branded).
  const isCurrentlyIndexed =
    (baselineValue?.published ?? value.published) &&
    (baselineValue?.showInSearch ?? value.showInSearch) !== false;
  const ogRatioWarning =
    seo.ogImageWidth && seo.ogImageHeight
      ? Math.abs(seo.ogImageWidth / seo.ogImageHeight - 1.91) > 0.35
        ? `Gambar saat ini ${seo.ogImageWidth}×${seo.ogImageHeight}px, rasionya jauh dari anjuran 1200×630 (1.91:1).`
        : ""
      : "";

  async function handleUploadOg(file: File) {
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      showToast("warning", "Gambar saat dibagikan harus JPG, PNG, WebP, atau AVIF.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file).catch(() => null);
      if (bitmap) {
        const ratio = bitmap.width / bitmap.height;
        if (bitmap.width < 600 || bitmap.height < 315) {
          showToast("warning", `Gambar ${bitmap.width}×${bitmap.height}px di bawah minimum anjuran 600×315px.`);
        } else if (Math.abs(ratio - 1.91) > 0.35) {
          showToast("warning", `Rasio gambar ${bitmap.width}×${bitmap.height}px jauh dari anjuran 1200×630 (1.91:1).`);
        }
        bitmap.close();
      }
    } catch {
      // Pemeriksaan dimensi hanya peringatan, bukan penghalang unggah.
    }
    setUploading(true);
    try {
      const prepared = await prepareUploadFile(file, "blog");
      if (!prepared.ok) throw new Error(prepared.error);
      const fd = new FormData();
      fd.append("file", prepared.file);
      // Jalur unggah CMS yang sama dengan panel halaman Fase 2.
      fd.append("path", `blog/blog/${file.name}`);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: await authHeaders(),
        body: fd,
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.publicUrl) {
        throw new Error(payload?.error || "Gagal mengunggah gambar saat dibagikan.");
      }
      onChange({ ...value, ogImage: String(payload.publicUrl) });
      showToast("success", "Gambar saat dibagikan berhasil diunggah.");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal mengunggah gambar saat dibagikan."
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div
      style={{
        display: "grid",
        gap: "0.65rem",
        borderTop: "1px solid var(--color-admin-border)",
        paddingTop: "0.85rem",
      }}
    >
      {toastNode}
      <div>
        <span className="admin-label">Meta &amp; Google — Tampilan saat dibagikan</span>
        <p className="admin-helper" style={{ marginTop: 2 }}>
          Kosongkan bila ingin mengikuti judul dan deskripsi meta halaman
          adat ini. Kata kunci utama halaman mengikuti Focus Keyword di atas.
        </p>
        <p className="admin-helper" style={{ marginTop: 6 }}>
          Skor SEO {audit.score}/100 · {audit.grade}
          {audit.checks.some((c) => c.status === "gagal")
            ? ` — ${audit.checks.filter((c) => c.status === "gagal").map((c) => c.tip).join(" ")}`
            : " — semua cek tahap satu terpenuhi."}
        </p>
      </div>

      {/* Pratinjau WhatsApp */}
      <div
        aria-label="Pratinjau WhatsApp halaman adat"
        style={{
          border: "1px solid var(--color-admin-border)",
          borderRadius: 12,
          overflow: "hidden",
          background: "#fff",
          maxWidth: 520,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={seo.ogImage}
          alt={seo.ogTitle}
          style={{
            width: "100%",
            aspectRatio: "1.91 / 1",
            objectFit: "cover",
            display: "block",
          }}
        />
        <div style={{ padding: "0.65rem 0.8rem", display: "grid", gap: "0.2rem" }}>
          <span className="text-xs font-semibold text-[#0b1b3a]">{seo.ogTitle}</span>
          <span
            className="admin-helper"
            style={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {seo.ogDescription}
          </span>
          <span className="admin-helper">
            {SITE_URL.replace(/^https?:\/\//, "")}/{value.slug}
          </span>
        </div>
      </div>
      {ogRatioWarning && (
        <span className="admin-helper" style={{ color: "#b45309" }}>
          {ogRatioWarning}
        </span>
      )}

      <label style={{ display: "grid", gap: "0.35rem" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="admin-label">Judul saat dibagikan</span>
          <span className="admin-helper tabular-nums">{ogTitle.length}/70</span>
        </div>
        <input
          className="admin-input"
          value={ogTitle}
          placeholder={value.metaTitle}
          onChange={(e) => onChange({ ...value, ogTitle: e.target.value })}
        />
      </label>
      <label style={{ display: "grid", gap: "0.35rem" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="admin-label">Deskripsi saat dibagikan</span>
          <span className="admin-helper tabular-nums">{ogDescription.length}/160</span>
        </div>
        <textarea
          className="admin-input"
          rows={2}
          value={ogDescription}
          placeholder={value.metaDescription}
          onChange={(e) => onChange({ ...value, ogDescription: e.target.value })}
        />
      </label>
      <div style={{ display: "grid", gap: "0.35rem" }}>
        <span className="admin-label">Gambar saat dibagikan</span>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input
            className="admin-input"
            style={{ flex: "1 1 260px" }}
            value={ogImage}
            placeholder={ADAT_DEFAULT_OG_IMAGE}
            onChange={(e) => onChange({ ...value, ogImage: e.target.value })}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            aria-label="Unggah gambar saat dibagikan halaman adat"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadOg(f);
            }}
          />
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            style={{ minHeight: 44, whiteSpace: "nowrap" }}
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? "Mengunggah…" : "Unggah"}
          </button>
        </div>
        <span className="admin-helper">
          Anjuran 1200×630px, minimum 600×315px, rasio sekitar 1.91:1.
          Kosong memakai gambar adat bawaan.
        </span>
      </div>


      {/* Mesin pencari (Fase 4 PR2) */}
      <div
        style={{
          display: "grid",
          gap: "0.55rem",
          borderTop: "1px solid var(--color-admin-border)",
          paddingTop: "0.85rem",
        }}
      >
        <span className="admin-label">Mesin pencari</span>
        <label
          style={{
            display: "flex",
            gap: "0.6rem",
            alignItems: "flex-start",
            cursor: canEditIndexing ? "pointer" : "not-allowed",
          }}
        >
          <input
            type="checkbox"
            checked={value.showInSearch !== false}
            disabled={!canEditIndexing}
            onChange={async (e) => {
              if (!e.target.checked) {
                if (
                  isCurrentlyIndexed &&
                  !(await confirmDialog(
                    `Halaman adat "${value.title}" sedang terbit dan tampil di Google. Menyembunyikannya akan mengeluarkannya dari hasil pencarian dan sitemap. Halaman tetap bisa dibuka pengunjung selama diterbitkan. Lanjutkan?`,
                    { confirmLabel: "Sembunyikan dari Google", danger: true }
                  ))
                )
                  return;
                onChange({ ...value, showInSearch: false, canonicalManual: "" });
              } else {
                onChange({ ...value, showInSearch: true });
              }
            }}
          />
          <span>
            <span className="text-xs font-semibold text-[#0b1b3a] block">
              Boleh tampil di hasil pencarian
            </span>
            <span className="admin-helper">
              Halaman adat ini bisa ditemukan lewat Google dan masuk sitemap.
              Mematikannya tidak mematikan halaman untuk pengunjung.
            </span>
          </span>
        </label>
        <label
          style={{
            display: "flex",
            gap: "0.6rem",
            alignItems: "flex-start",
            cursor: canEditIndexing ? "pointer" : "not-allowed",
          }}
        >
          <input
            type="checkbox"
            checked={value.followLinks !== false}
            disabled={!canEditIndexing}
            onChange={(e) =>
              onChange({ ...value, followLinks: e.target.checked })
            }
          />
          <span>
            <span className="text-xs font-semibold text-[#0b1b3a] block">
              Boleh mengikuti tautan di halaman
            </span>
            <span className="admin-helper">
              Tautan di dalamnya ikut diperhitungkan mesin pencari.
            </span>
          </span>
        </label>
        {!canEditIndexing && (
          <span className="admin-helper">
            Hanya admin utama yang bisa mengubah pengaturan ini.
          </span>
        )}
        {value.showInSearch === false && (
          <span
            className="admin-badge admin-badge-amber"
            style={{ justifySelf: "start" }}
          >
            Tidak tampil di Google · keluar sitemap
          </span>
        )}
        {value.followLinks === false && (
          <span
            className="admin-badge admin-badge-amber"
            style={{ justifySelf: "start" }}
          >
            Tautan tidak diikuti
          </span>
        )}
      </div>

      {/* URL kanonis (Fase 4 PR2, mode lanjutan) */}
      <div
        style={{
          display: "grid",
          gap: "0.55rem",
          borderTop: "1px solid var(--color-admin-border)",
          paddingTop: "0.85rem",
        }}
      >
        <span className="admin-label">URL kanonis</span>
        <code className="admin-helper" style={{ wordBreak: "break-all" }}>
          {seo.canonicalUrl}
        </code>
        <span className="admin-helper">
          Alamat resmi halaman adat ini di Google. Terisi otomatis dari
          slug. Domain utama: {SITE_URL} (diatur lewat konfigurasi server).
        </span>
        {canEditIndexing && !canonicalAdvancedOpen && !canonicalManual && (
          <button
            type="button"
            className="text-xs font-semibold text-[#0156fc] hover:underline bg-transparent border-0 p-0 cursor-pointer"
            style={{ justifySelf: "start" }}
            onClick={() => setCanonicalAdvancedOpen(true)}
          >
            Isi alamat lengkap (mode lanjutan)
          </button>
        )}
        {(canonicalAdvancedOpen || canonicalManual) && (
          <div style={{ display: "grid", gap: "0.45rem" }}>
            <input
              className="admin-input"
              placeholder={`${SITE_URL}/undangan-digital-adat-jawa`}
              value={canonicalManual}
              disabled={!canEditIndexing || value.showInSearch === false}
              aria-label="URL kanonis manual halaman adat"
              onChange={(e) =>
                onChange({ ...value, canonicalManual: e.target.value })
              }
            />
            {value.showInSearch === false ? (
              <span className="admin-helper" style={{ color: "#b45309" }}>
                Kanonis manual tidak dipakai selama halaman disembunyikan
                dari pencarian.
              </span>
            ) : canonicalError ? (
              <span className="admin-helper" style={{ color: "#b91c1c" }}>
                {canonicalError}
              </span>
            ) : canonicalManual ? (
              <span className="admin-helper" style={{ color: "#b45309" }}>
                Peringatan: halaman adat ini akan dianggap salinan dari
                alamat tersebut, tidak tampil sendiri di Google, dan keluar
                dari sitemap. Hanya alamat domain{" "}
                {SITE_URL.replace(/^https?:\/\//, "")} yang diterima;
                domain lain ditolak server saat disimpan.
              </span>
            ) : (
              <span className="admin-helper">
                Hanya alamat lengkap domain{" "}
                {SITE_URL.replace(/^https?:\/\//, "")} yang diterima;
                domain lain ditolak server saat disimpan.
              </span>
            )}
            {canEditIndexing && (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                style={{ minHeight: 36, fontSize: "0.78rem", justifySelf: "start" }}
                onClick={() => {
                  onChange({ ...value, canonicalManual: "" });
                  setCanonicalAdvancedOpen(false);
                }}
              >
                Kembalikan ke otomatis
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
        {canTestInGoogle ? (
          <a
            href={richResultsTestUrl(seo.automaticUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-btn admin-btn-ghost"
            style={{ minHeight: 36, fontSize: "0.78rem" }}
          >
            Uji di Google
          </a>
        ) : (
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            style={{ minHeight: 36, fontSize: "0.78rem" }}
            disabled
          >
            Uji di Google
          </button>
        )}
        {!canTestInGoogle && (
          <span className="admin-helper">
            {value.published
              ? "Terbitkan dulu untuk menguji perubahan ini."
              : "Halaman adat ini belum diterbitkan."}
          </span>
        )}
      </div>
    </div>
  );
}
