"use client";

import React, { useRef, useState } from "react";
import { useToast } from "@/app/Toast";
import { richResultsTestUrl, validatePageCanonicalManual } from "@/lib/article-seo";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import type {
  LandingContent,
  PageSeoEntry,
  SeoPageKey,
} from "@/lib/landing-content";
import {
  ABOUT_FAQS,
  BLOG_FAQS,
  CONTACT_FAQS,
  KATALOG_FAQS,
} from "@/lib/page-faqs";
import { resolvePageSeo } from "@/lib/page-seo";
import {
  buildBlogNode,
  buildPageJsonLd,
  type PageJsonLdOptions,
} from "@/lib/seo-schema";
import { evaluateFixedPageSeoScore } from "@/lib/seo-score";
import { SITE_URL } from "@/lib/site-url";

const PAGE_LABELS: Record<SeoPageKey, string> = {
  landing: "Beranda (/)",
  katalog: "Katalog (/katalog)",
  harga: "Harga (/harga)",
  contoh: "Contoh (/contoh)",
  vendor: "Vendor (/vendor)",
  blog: "Blog (/blog)",
  about: "About Us (/about-us)",
  contact: "Contact Us (/contact-us)",
  kontak: "Kontak Admin (/kontak)",
};

const BREADCRUMB_LABELS: Record<SeoPageKey, string> = {
  landing: "Beranda",
  katalog: "Katalog",
  harga: "Harga Undangan Digital",
  contoh: "Contoh Undangan Digital",
  vendor: "Vendor & Reseller",
  blog: "Blog",
  about: "About Us",
  contact: "Contact Us",
  kontak: "Kontak Admin",
};

/** Opsi graph yang sama persis dengan halaman publiknya. */
function pageJsonLdOptions(
  content: LandingContent,
  pageKey: SeoPageKey
): PageJsonLdOptions {
  const breadcrumb =
    pageKey === "landing"
      ? [{ name: "Beranda", path: "/" }]
      : [
          { name: "Beranda", path: "/" },
          {
            name: BREADCRUMB_LABELS[pageKey],
            path: content.pageSeo[pageKey].canonicalPath,
          },
        ];
  switch (pageKey) {
    case "landing":
      return { breadcrumb, includeProduct: true, faqs: content.faqs };
    case "katalog":
      return {
        breadcrumb,
        includeProduct: true,
        includeItemList: true,
        faqs: KATALOG_FAQS,
      };
    case "harga":
      return {
        breadcrumb,
        includeProduct: true,
        faqs: content.pricingPage.faqs,
      };
    case "contoh":
      return { breadcrumb, includeProduct: true, includeItemList: true };
    case "vendor":
      return { breadcrumb, faqs: content.partner.faqs };
    case "blog":
      return {
        breadcrumb,
        faqs: BLOG_FAQS,
        extraNodes: [buildBlogNode(content)],
      };
    case "about":
      return { breadcrumb, faqs: ABOUT_FAQS };
    case "contact":
      return { breadcrumb, faqs: CONTACT_FAQS };
    case "kontak":
      return { breadcrumb, includeProduct: true };
  }
}

function scoreBadgeClass(score: number) {
  if (score >= 85) return "admin-badge admin-badge-success";
  if (score >= 60) return "admin-badge admin-badge-amber";
  return "admin-badge admin-badge-danger";
}

export default function PageSeoPanel({
  pageKey,
  value,
  content,
  baselineContent,
  canEditIndexing,
  onChange,
}: {
  pageKey: SeoPageKey;
  value: PageSeoEntry;
  content: LandingContent;
  baselineContent: LandingContent;
  canEditIndexing: boolean;
  onChange: (next: PageSeoEntry) => void;
}) {
  const { showToast, toastNode, confirmDialog } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [canonicalAdvancedOpen, setCanonicalAdvancedOpen] = useState(false);
  const [jsonPreviewOpen, setJsonPreviewOpen] = useState(false);
  const audit = evaluateFixedPageSeoScore(
    { ...content, pageSeo: { ...content.pageSeo, [pageKey]: value } },
    pageKey
  );
  const seo = resolvePageSeo(content, pageKey);
  const jsonLd = buildPageJsonLd(content, pageKey, pageJsonLdOptions(content, pageKey));
  const canonicalCheck = validatePageCanonicalManual(
    value.canonicalManual,
    value.canonicalPath
  );
  const canonicalError = canonicalCheck.ok ? "" : canonicalCheck.error;
  const hasUnpublishedSeoChanges =
    JSON.stringify(baselineContent.pageSeo[pageKey]) !== JSON.stringify(value);
  const canTestInGoogle = Boolean(jsonLd) && !hasUnpublishedSeoChanges;
  const previewTitle = value.title.trim() || PAGE_LABELS[pageKey];
  const previewDesc =
    value.description.trim() || "Deskripsi meta halaman akan tampil di sini.";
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
    <div style={{ display: "grid", gap: "1rem" }}>
      {toastNode}

      <div
        className="admin-blog-seo-summary"
        style={{
          padding: "0.85rem 1rem",
          borderRadius: 12,
          background: "#fbfaf7",
          border: "1px solid var(--color-admin-border)",
        }}
      >
        <div className="admin-blog-seo-header">
          <span className="text-xs font-bold uppercase tracking-wider text-admin-text-muted">
            Skor SEO {PAGE_LABELS[pageKey]}
          </span>
          <div className="admin-blog-seo-score-wrap">
            <span className={scoreBadgeClass(audit.score)}>{audit.grade}</span>
            <span
              className="admin-blog-seo-score"
              style={{
                color:
                  audit.score >= 85
                    ? "#15803d"
                    : audit.score >= 60
                      ? "#b45309"
                      : "#b91c1c",
              }}
            >
              {audit.score}
              <small>/100</small>
            </span>
          </div>
        </div>
        <div className="admin-blog-meter-track" aria-hidden="true">
          <div
            className="admin-blog-meter-fill"
            style={{
              width: `${audit.score}%`,
              background:
                audit.score >= 85
                  ? "#15803d"
                  : audit.score >= 60
                    ? "#d97706"
                    : "#dc2626",
            }}
          />
        </div>
        <p className="admin-helper" style={{ margin: 0 }}>
          Meta, tampilan saat dibagikan, URL kanonis, dan structured data
          dibuat otomatis dari isi halaman ini.
        </p>
        {value.noIndex && (
          <span
            className="admin-badge admin-badge-amber"
            style={{ justifySelf: "start", marginTop: 8 }}
          >
            Tidak tampil di Google
          </span>
        )}
      </div>

      <label style={{ display: "grid", gap: "0.4rem" }}>
        <span className="admin-label">Kata Kunci Utama</span>
        <input
          className="admin-input"
          value={value.focusKeyword}
          placeholder="Mis. undangan pernikahan digital"
          onChange={(e) => onChange({ ...value, focusKeyword: e.target.value })}
        />
        <span className="admin-helper">
          Target utama pencarian Google untuk halaman ini.
        </span>
      </label>

      <label style={{ display: "grid", gap: "0.4rem" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="admin-label">Judul Meta</span>
          <span className="admin-helper tabular-nums">
            {value.title.trim().length} karakter (target 45–65)
          </span>
        </div>
        <input
          className="admin-input"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </label>

      <label style={{ display: "grid", gap: "0.4rem" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="admin-label">Deskripsi Meta</span>
          <span className="admin-helper tabular-nums">
            {value.description.trim().length} karakter (target 130–165)
          </span>
        </div>
        <textarea
          className="admin-input"
          rows={3}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
        />
      </label>

      <div style={{ display: "grid", gap: "0.4rem" }}>
        <span className="admin-label">Pratinjau Hasil Pencarian Google</span>
        <div className="admin-blog-serp">
          <div className="serp-url">{seo.canonicalUrl}</div>
          <div className="serp-title">{previewTitle.slice(0, 68)}</div>
          <div className="serp-desc">{previewDesc.slice(0, 165)}</div>
        </div>
      </div>

      <ul className="admin-blog-seo-list" aria-label="Checklist SEO halaman">
        {audit.checks.map((c) => (
          <li key={c.id} className={c.passed ? "passed" : "pending"}>
            <span className="seo-dot" aria-hidden="true">
              {c.passed ? "✓" : "!"}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#0b1b3a]">{c.label}</div>
              <div className="text-[11px] text-admin-text-sub">{c.status === "gagal" ? c.tip : `${c.points}/${c.maxPoints} poin · ${c.field}`}</div>
            </div>
          </li>
        ))}
      </ul>

      {/* Mesin pencari */}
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
            checked={!value.noIndex}
            disabled={!canEditIndexing}
            onChange={async (e) => {
              if (!e.target.checked) {
                if (
                  !(await confirmDialog(
                    "Halaman ini akan hilang dari hasil pencarian Google. Lanjutkan?",
                    { confirmLabel: "Sembunyikan", danger: true }
                  ))
                )
                  return;
                onChange({ ...value, noIndex: true, canonicalManual: "" });
              } else {
                onChange({ ...value, noIndex: false });
              }
            }}
          />
          <span>
            <span className="text-xs font-semibold text-[#0b1b3a] block">
              Boleh tampil di hasil pencarian
            </span>
            <span className="admin-helper">
              Halaman ini bisa ditemukan lewat Google.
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
              Tautan di dalamnya ikut diperhitungkan.
            </span>
          </span>
        </label>
        {!canEditIndexing && (
          <span className="admin-helper">
            Hanya admin utama yang bisa mengubah pengaturan ini.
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

      {/* Tampilan saat dibagikan */}
      <div
        style={{
          display: "grid",
          gap: "0.65rem",
          borderTop: "1px solid var(--color-admin-border)",
          paddingTop: "0.85rem",
        }}
      >
        <div>
          <span className="admin-label">Tampilan saat dibagikan</span>
          <p className="admin-helper" style={{ marginTop: 2 }}>
            Kosongkan bila ingin mengikuti judul dan deskripsi meta halaman.
          </p>
        </div>
        <div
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
            <span className="text-xs font-semibold text-[#0b1b3a]">
              {seo.ogTitle || PAGE_LABELS[pageKey]}
            </span>
            <span
              className="admin-helper"
              style={{
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {seo.ogDescription || previewDesc}
            </span>
            <span className="admin-helper">
              {SITE_URL.replace(/^https?:\/\//, "")}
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
            <span className="admin-helper tabular-nums">
              {value.ogTitle.length}/70
            </span>
          </div>
          <input
            className="admin-input"
            value={value.ogTitle}
            placeholder={value.title}
            onChange={(e) => onChange({ ...value, ogTitle: e.target.value })}
          />
        </label>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="admin-label">Deskripsi saat dibagikan</span>
            <span className="admin-helper tabular-nums">
              {value.ogDescription.length}/160
            </span>
          </div>
          <textarea
            className="admin-input"
            rows={2}
            value={value.ogDescription}
            placeholder={value.description}
            onChange={(e) =>
              onChange({ ...value, ogDescription: e.target.value })
            }
          />
        </label>
        <div style={{ display: "grid", gap: "0.35rem" }}>
          <span className="admin-label">Gambar saat dibagikan</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <input
              className="admin-input"
              style={{ flex: "1 1 260px" }}
              value={value.ogImage}
              placeholder="/opengraph-image.jpg"
              onChange={(e) => onChange({ ...value, ogImage: e.target.value })}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              aria-label="Unggah gambar saat dibagikan"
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
          </span>
        </div>
      </div>

      {/* URL kanonis */}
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
          Alamat resmi halaman ini di Google. Terisi otomatis. Domain utama:{" "}
          {SITE_URL} (diatur lewat konfigurasi server).
        </span>
        {canEditIndexing && !canonicalAdvancedOpen && !value.canonicalManual && (
          <button
            type="button"
            className="text-xs font-semibold text-[#0156fc] hover:underline bg-transparent border-0 p-0 cursor-pointer"
            style={{ justifySelf: "start" }}
            onClick={() => setCanonicalAdvancedOpen(true)}
          >
            Isi alamat lengkap
          </button>
        )}
        {(canonicalAdvancedOpen || value.canonicalManual) && (
          <div style={{ display: "grid", gap: "0.45rem" }}>
            <input
              className="admin-input"
              placeholder="https://contoh.com/halaman-asli"
              value={value.canonicalManual}
              disabled={!canEditIndexing}
              aria-label="URL kanonis manual halaman"
              onChange={(e) =>
                onChange({ ...value, canonicalManual: e.target.value })
              }
            />
            {canonicalError ? (
              <span className="admin-helper" style={{ color: "#b91c1c" }}>
                {canonicalError}
              </span>
            ) : value.canonicalManual ? (
              <span className="admin-helper" style={{ color: "#b45309" }}>
                Halaman ini akan dianggap salinan dari alamat tersebut dan
                tidak tampil sendiri di Google.
              </span>
            ) : null}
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

      {/* Structured data */}
      <div
        style={{
          display: "grid",
          gap: "0.55rem",
          borderTop: "1px solid var(--color-admin-border)",
          paddingTop: "0.85rem",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="admin-label">Structured data (JSON-LD)</span>
          <span className="admin-badge admin-badge-success">Otomatis</span>
        </div>
        <span className="admin-helper">
          Data ini dibaca Google supaya halamanmu bisa tampil lebih lengkap
          di hasil pencarian. Dibuat otomatis dari isi halaman, tidak perlu
          diisi sendiri.
        </span>
        <ul className="admin-blog-seo-list">
          {seo.completeness.map((item) => (
            <li key={item.id} className={item.passed ? "passed" : "pending"}>
              <span className="seo-dot" aria-hidden="true">
                {item.passed ? "✓" : "!"}
              </span>
              <div className="text-xs font-medium text-[#0b1b3a] min-w-0">
                {item.label}
              </div>
            </li>
          ))}
        </ul>
        {jsonLd ? (
          <>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                style={{ minHeight: 36, fontSize: "0.78rem" }}
                onClick={() => setJsonPreviewOpen((v) => !v)}
              >
                {jsonPreviewOpen ? "Tutup Pratinjau JSON" : "Lihat Pratinjau JSON"}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                style={{ minHeight: 36, fontSize: "0.78rem" }}
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(JSON.stringify(jsonLd, null, 2))
                    .then(() => showToast("success", "Structured data tersalin."))
                    .catch(() => showToast("error", "Gagal menyalin structured data."));
                }}
              >
                Salin
              </button>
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
            </div>
            {!canTestInGoogle && (
              <span className="admin-helper">
                Terbitkan dulu untuk menguji perubahan ini.
              </span>
            )}
            {jsonPreviewOpen && (
              <pre
                style={{
                  maxHeight: 320,
                  overflow: "auto",
                  fontSize: 11,
                  lineHeight: 1.5,
                  background: "#0b1b3a",
                  color: "#e2e8f0",
                  borderRadius: 12,
                  padding: "0.8rem",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {JSON.stringify(jsonLd, null, 2)}
              </pre>
            )}
          </>
        ) : (
          <span className="admin-helper">
            Halaman tidak boleh tampil di hasil pencarian, jadi structured
            data promosi dimatikan.
          </span>
        )}
      </div>
    </div>
  );
}
