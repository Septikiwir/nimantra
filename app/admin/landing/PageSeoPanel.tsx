"use client";

import React, { useRef, useState } from "react";
import { useToast } from "@/app/Toast";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import type { PageSeoEntry, SeoPageKey } from "@/lib/landing-content";
import { evaluatePageSeo } from "@/lib/seo-schema";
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
};

function scoreBadgeClass(score: number) {
  if (score >= 85) return "admin-badge admin-badge-success";
  if (score >= 60) return "admin-badge admin-badge-amber";
  return "admin-badge admin-badge-danger";
}

export default function PageSeoPanel({
  pageKey,
  value,
  autoSchemaSummary,
  onChange,
}: {
  pageKey: SeoPageKey;
  value: PageSeoEntry;
  autoSchemaSummary: string;
  onChange: (next: PageSeoEntry) => void;
}) {
  const { showToast, toastNode } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const audit = evaluatePageSeo(value);

  const canonicalUrl = `${SITE_URL}${value.canonicalPath === "/" ? "" : value.canonicalPath}`;
  const previewTitle = value.title.trim() || PAGE_LABELS[pageKey];
  const previewDesc = value.description.trim() || "Deskripsi meta halaman akan tampil di sini.";

  async function handleUploadOg(file: File) {
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      showToast("warning", "Gambar OG harus JPG, PNG, WebP, atau AVIF.");
      return;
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
        throw new Error(payload?.error || "Gagal mengunggah gambar OG.");
      }
      onChange({ ...value, ogImage: String(payload.publicUrl) });
      showToast("success", "Gambar Open Graph berhasil diunggah.");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal mengunggah gambar OG."
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {toastNode}

      {/* Top SEO Meter + Score */}
      <div className="admin-blog-seo-summary" style={{ padding: "0.85rem 1rem", borderRadius: 12, background: "#fbfaf7", border: "1px solid var(--color-admin-border)" }}>
        <div className="admin-blog-seo-header">
          <span className="text-xs font-bold uppercase tracking-wider text-admin-text-muted">
            Skor SEO {PAGE_LABELS[pageKey]}
          </span>
          <div className="admin-blog-seo-score-wrap">
            <span className={scoreBadgeClass(audit.score)}>{audit.grade}</span>
            <span className="admin-blog-seo-score" style={{ color: audit.score >= 85 ? "#15803d" : audit.score >= 60 ? "#b45309" : "#b91c1c" }}>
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
              background: audit.score >= 85 ? "#15803d" : audit.score >= 60 ? "#d97706" : "#dc2626",
            }}
          />
        </div>
        <p className="admin-helper" style={{ margin: 0 }}>
          {autoSchemaSummary}
        </p>
      </div>

      {/* Main Meta Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1rem" }}>
        <label style={{ display: "grid", gap: "0.4rem" }}>
          <span className="admin-label">Kata Kunci Utama (Focus Keyword)</span>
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

        <div style={{ display: "grid", gap: "0.4rem" }}>
          <span className="admin-label">Canonical URL (Terkunci Halaman Inti)</span>
          <div className="admin-blog-permalink-wrap">
            <span className="admin-blog-permalink-prefix">Canonical</span>
            <input
              className="admin-input admin-blog-permalink-input"
              value={canonicalUrl}
              readOnly
              aria-label="Canonical URL halaman"
            />
          </div>
          <span className="admin-helper">
            Mengikuti domain kanonik aktif tanpa parameter tracking.
          </span>
        </div>
      </div>

      <label style={{ display: "grid", gap: "0.4rem" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="admin-label">Judul Meta (Meta Title)</span>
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
          <span className="admin-label">Deskripsi Meta (Meta Description)</span>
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

      {/* Google SERP Live Preview */}
      <div style={{ display: "grid", gap: "0.4rem" }}>
        <span className="admin-label">Pratinjau Hasil Pencarian Google</span>
        <div className="admin-blog-serp">
          <div className="serp-url">{canonicalUrl}</div>
          <div className="serp-title">{previewTitle.slice(0, 68)}</div>
          <div className="serp-desc">{previewDesc.slice(0, 165)}</div>
        </div>
      </div>

      {/* Checklist SEO */}
      <ul className="admin-blog-seo-list" aria-label="Checklist SEO halaman">
        {audit.checks.map((c) => (
          <li key={c.id} className={c.passed ? "passed" : "pending"}>
            <span className="seo-dot" aria-hidden="true">
              {c.passed ? "✓" : "!"}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#0b1b3a]">{c.label}</div>
              <div className="text-[11px] text-admin-text-sub">{c.detail}</div>
            </div>
          </li>
        ))}
      </ul>

      {/* Open Graph (WhatsApp / Instagram Share Card) */}
      <div style={{ display: "grid", gap: "0.85rem", paddingTop: "0.85rem", borderTop: "1px solid var(--color-admin-border)" }}>
        <div>
          <strong className="text-sm text-[#0b1b3a]">Open Graph (Pratinjau Share WhatsApp / Sosmed)</strong>
          <p className="admin-helper" style={{ marginTop: 2 }}>
            Kosongkan judul/deskripsi OG untuk otomatis mengikuti Meta Title &amp; Meta Description di atas.
          </p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "0.85rem" }}>
          <label style={{ display: "grid", gap: "0.35rem" }}>
            <span className="admin-label">Judul Open Graph (OG Title)</span>
            <input
              className="admin-input"
              value={value.ogTitle}
              placeholder={value.title}
              onChange={(e) => onChange({ ...value, ogTitle: e.target.value })}
            />
          </label>
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <span className="admin-label">Gambar Open Graph (URL atau Unggah)</span>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                className="admin-input"
                value={value.ogImage}
                placeholder="/opengraph-image.jpg"
                onChange={(e) => onChange({ ...value, ogImage: e.target.value })}
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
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
          </div>
        </div>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span className="admin-label">Deskripsi Open Graph (OG Description)</span>
          <textarea
            className="admin-input"
            rows={2}
            value={value.ogDescription}
            placeholder={value.description}
            onChange={(e) => onChange({ ...value, ogDescription: e.target.value })}
          />
        </label>
      </div>

      {/* Noindex Toggle */}
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.65rem",
          minHeight: 44,
          padding: "0.65rem 0.9rem",
          borderRadius: 12,
          border: value.noIndex ? "1px solid #fecaca" : "1px solid var(--color-admin-border)",
          background: value.noIndex ? "#fff5f5" : "#fbfaf7",
          cursor: "pointer",
        }}
      >
        <input
          type="checkbox"
          checked={value.noIndex}
          onChange={(e) => onChange({ ...value, noIndex: e.target.checked })}
        />
        <span className="text-xs font-semibold text-[#0b1b3a]">
          Sembunyikan dari Google (<code>noindex</code> &amp; kecualikan dari sitemap)
        </span>
      </label>
    </div>
  );
}
