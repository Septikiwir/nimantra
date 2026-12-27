"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/app/Toast";
import { adminFetch } from "@/lib/admin-client";
import { buildCmsImageMarkdown, parseCmsBlocks } from "@/lib/blog-seo";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import {
  DEFAULT_LANDING_CONTENT,
  type LandingContent,
} from "@/lib/landing-content";
import {
  CMS_PAGES,
  CMS_PAGE_CHANGE_EVENT,
  parseCmsPageId,
  type CmsPageId,
} from "@/lib/landing-cms-pages";
import { templateLabel } from "@/lib/templates";

type Notice = { type: "success" | "error"; text: string } | null;
type LoadResult = {
  data: LandingContent;
  saved: boolean;
  setupRequired?: boolean;
  updatedAt?: string | null;
};

type SectionJumpItem = { id: string; label: string; count?: number };

const DEFAULT_OPEN_SECTIONS: Record<string, boolean> = {
  "landing-hero": true,
  "vendor-intro": true,
  "blog-articles": true,
  "about-story": true,
};

const PAGE_SECTION_KEYS: Partial<Record<CmsPageId, string[]>> = {
  landing: [
    "landing-hero",
    "landing-features",
    "landing-packages",
    "landing-steps",
    "landing-testimonials",
    "landing-faqs",
    "landing-partner",
    "landing-cta",
  ],
  vendor: [
    "vendor-intro",
    "vendor-paths",
    "vendor-highlights",
    "vendor-sections",
    "vendor-faqs",
  ],
  blog: ["blog-header", "blog-articles"],
  about: ["about-story", "about-values", "about-sections"],
};

const grid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "1.1rem 1.25rem",
  alignItems: "start",
};
const stack: React.CSSProperties = { display: "grid", gap: "1.15rem" };

function Field({
  label,
  value,
  onChange,
  placeholder,
  helper,
  textarea,
  optional,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helper?: string;
  textarea?: boolean;
  optional?: boolean;
  rows?: number;
}) {
  return (
    <label style={{ display: "grid", gap: "0.4rem" }}>
      <span className="admin-label">
        {label}
        {optional && (
          <span
            style={{
              fontWeight: 400,
              color: "var(--color-admin-text-muted, #64748b)",
            }}
          >
            {" "}
            (boleh kosong)
          </span>
        )}
      </span>
      {textarea ? (
        <textarea
          className="admin-input"
          value={value}
          placeholder={placeholder}
          rows={rows}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className="admin-input"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {helper && <span className="admin-helper">{helper}</span>}
    </label>
  );
}

function Section({
  id,
  title,
  description,
  children,
  action,
  show = true,
  collapsible = false,
  open = true,
  onToggle,
  badge,
}: {
  id?: string;
  title: string;
  description: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  show?: boolean;
  collapsible?: boolean;
  open?: boolean;
  onToggle?: () => void;
  badge?: string;
}) {
  if (!show) return null;
  const expanded = !collapsible || open;

  return (
    <section
      id={id}
      className="admin-card"
      style={{
        padding: expanded ? "1.35rem 1.5rem" : "1rem 1.35rem",
        scrollMarginTop: 84,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.85rem",
          flexWrap: "wrap",
          marginBottom: expanded ? "1.25rem" : 0,
          paddingBottom: expanded ? "0.95rem" : 0,
          borderBottom: expanded
            ? "1px solid var(--color-admin-border, #e3e9f5)"
            : "none",
        }}
      >
        <div style={{ flex: "1 1 280px", minWidth: 0 }}>
          {collapsible ? (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={onToggle}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.55rem",
                width: "100%",
                minHeight: 36,
                background: "none",
                border: "none",
                padding: 0,
                cursor: "pointer",
                textAlign: "left",
                font: "inherit",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 9999,
                  background: expanded
                    ? "var(--color-admin-primary-50, #eef4ff)"
                    : "var(--color-admin-bg, #f7f5f2)",
                  color: expanded
                    ? "var(--color-admin-primary, #0156fc)"
                    : "var(--color-admin-text-muted, #64748b)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  style={{
                    transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.18s ease",
                  }}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </span>
              <h2 className="admin-h2" style={{ margin: 0, fontSize: "1.02rem" }}>
                {title}
              </h2>
              {badge && <span className="admin-badge admin-badge-blue">{badge}</span>}
            </button>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
              <h2 className="admin-h2" style={{ margin: 0, fontSize: "1.02rem" }}>
                {title}
              </h2>
              {badge && <span className="admin-badge admin-badge-blue">{badge}</span>}
            </div>
          )}
          <p
            className="admin-p"
            style={{
              margin: collapsible ? "0.25rem 0 0 1.95rem" : "0.3rem 0 0",
              lineHeight: 1.5,
            }}
          >
            {description}
          </p>
        </div>
        {expanded && action && <div style={{ flexShrink: 0 }}>{action}</div>}
      </div>
      {expanded && <div style={stack}>{children}</div>}
    </section>
  );
}

function ItemBox({
  title,
  onRemove,
  children,
  collapsible,
  defaultOpen = true,
}: {
  title: string;
  onRemove?: () => void;
  children: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const expanded = !collapsible || open;
  return (
    <div
      style={{
        border: "1px solid var(--color-admin-border, #e3e9f5)",
        borderRadius: 14,
        background: "#fbfcfe",
        padding: "1rem 1.1rem",
        display: "grid",
        gap: "1rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.75rem",
        }}
      >
        {collapsible ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setOpen((v) => !v)}
            style={{
              background: "none",
              border: "none",
              padding: "0.25rem 0",
              minHeight: 36,
              cursor: "pointer",
              textAlign: "left",
              font: "inherit",
              flex: 1,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "baseline",
                gap: "0.5rem",
                fontSize: "0.9rem",
                fontWeight: 650,
                color: "var(--color-admin-text, #0b1b3a)",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  color: "var(--color-admin-text-muted, #64748b)",
                  fontSize: "0.75rem",
                }}
              >
                {expanded ? "▾" : "▸"}
              </span>
              {title}
            </span>
          </button>
        ) : (
          <span
            style={{
              fontSize: "0.9rem",
              fontWeight: 650,
              color: "var(--color-admin-text, #0b1b3a)",
            }}
          >
            {title}
          </span>
        )}
        {onRemove && (
          <button
            type="button"
            className="admin-btn admin-btn-danger"
            onClick={onRemove}
          >
            Hapus
          </button>
        )}
      </div>
      {expanded && children}
    </div>
  );
}

function Subhead({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: "1rem",
        flexWrap: "wrap",
        marginTop: "0.25rem",
      }}
    >
      <div style={{ maxWidth: 720 }}>
        <h3
          style={{
            margin: 0,
            fontSize: "0.92rem",
            fontWeight: 700,
            color: "var(--color-admin-text, #0b1b3a)",
          }}
        >
          {title}
        </h3>
        {description && (
          <p className="admin-p" style={{ margin: "0.2rem 0 0", lineHeight: 1.5 }}>
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="admin-btn admin-btn-ghost"
      style={{ justifySelf: "start" }}
      onClick={onClick}
    >
      + {label}
    </button>
  );
}

/**
 * Editor isi artikel blog dengan unggah foto di dalam isi (bukan cover).
 */
function BlogBodyEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { showToast, toastNode } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const bodyFocusedRef = useRef(false);
  const images = parseCmsBlocks(value).filter(
    (block): block is Extract<typeof block, { type: "image" }> =>
      block.type === "image"
  );

  async function uploadPhoto(file: File) {
    if (
      !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(
        file.type
      )
    ) {
      showToast("warning", "Foto artikel harus gambar JPG, PNG, WebP, atau AVIF.");
      return;
    }
    if (file.size === 0) {
      showToast("warning", "Foto kosong, pilih berkas lain.");
      return;
    }
    setUploading(true);
    try {
      const prepared = await prepareUploadFile(file, "blog");
      if (!prepared.ok) throw new Error(prepared.error);
      const formData = new FormData();
      formData.append("file", prepared.file);
      formData.append("path", `blog/blog/${file.name}`);
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: await authHeaders(),
        body: formData,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.publicUrl) {
        throw new Error(payload?.error || "Gagal mengunggah foto artikel.");
      }
      const fallbackAlt = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();
      const markdown = buildCmsImageMarkdown({
        src: payload.publicUrl,
        alt: alt.trim() || fallbackAlt,
        caption: caption.trim(),
      });
      const textarea = textareaRef.current;
      const cursor = bodyFocusedRef.current
        ? (textarea?.selectionStart ?? value.length)
        : value.length;
      const before = value.slice(0, cursor).replace(/\n*$/, "");
      const after = value.slice(cursor).replace(/^\n*/, "");
      const next = [before, markdown, after].filter(Boolean).join("\n\n");
      onChange(next);
      setAlt("");
      setCaption("");
      showToast(
        "success",
        "Foto terunggah dan disisipkan ke isi artikel. Simpan perubahan agar tampil di publik."
      );
      requestAnimationFrame(() => {
        textarea?.focus();
        const position = before
          ? before.length + 2 + markdown.length
          : markdown.length;
        textarea?.setSelectionRange(position, position);
      });
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal mengunggah foto artikel."
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function removeImage(src: string) {
    const next = value
      .split("\n")
      .filter((line) => !line.includes(`](${src}`))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    onChange(next);
    showToast(
      "success",
      "Foto dihapus dari isi artikel. Simpan perubahan agar tampil di publik."
    );
  }

  return (
    <div style={{ display: "grid", gap: "0.4rem" }}>
      {toastNode}
      <label style={{ display: "grid", gap: "0.4rem" }}>
        <span className="admin-label">Isi artikel</span>
        <textarea
          ref={textareaRef}
          className="admin-input"
          value={value}
          rows={7}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => {
            bodyFocusedRef.current = true;
          }}
        />
        <span className="admin-helper">
          Baris kosong memisah paragraf. Gunakan ## untuk subjudul, ### untuk
          sub-poin, - untuk daftar poin, 1. untuk daftar bernomor, dan &gt; untuk
          sorotan. Foto disisipkan lewat tombol di bawah, di posisi kursor.
        </span>
      </label>
      <div
        style={{
          border: "1px dashed var(--color-admin-border, #e3e9f5)",
          borderRadius: 12,
          padding: "0.9rem 1rem",
          display: "grid",
          gap: "0.75rem",
          background: "#fff",
        }}
      >
        <span
          style={{
            fontSize: "0.88rem",
            fontWeight: 650,
            color: "var(--color-admin-text, #0b1b3a)",
          }}
        >
          Foto di dalam artikel
        </span>
        <div style={grid}>
          <Field
            label="Teks alt foto"
            optional
            placeholder="Contoh: Dekorasi pelaminan bernuansa sage"
            helper="Dibaca pembaca layar dan mesin pencari."
            value={alt}
            onChange={setAlt}
          />
          <Field
            label="Caption foto"
            optional
            placeholder="Contoh: Contoh dekorasi untuk tema sage."
            helper="Tampil di bawah foto pada artikel publik."
            value={caption}
            onChange={setCaption}
          />
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            flexWrap: "wrap",
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            aria-label="Pilih foto artikel"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadPhoto(file);
            }}
          />
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? "Mengunggah…" : "Unggah foto ke isi artikel"}
          </button>
          <span className="admin-helper">
            JPG, PNG, WebP, atau AVIF. Otomatis dikompresi menjadi WebP.
          </span>
        </div>
        {images.length > 0 && (
          <div style={{ display: "grid", gap: "0.5rem" }}>
            <span className="admin-helper">
              {images.length} foto di isi artikel ini:
            </span>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              {images.map((image, index) => (
                <figure
                  key={`${image.src}-${index}`}
                  style={{ margin: 0, width: 128 }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.src}
                    alt={image.alt}
                    loading="lazy"
                    decoding="async"
                    style={{
                      width: 128,
                      height: 88,
                      objectFit: "cover",
                      borderRadius: 10,
                      border: "1px solid var(--color-admin-border, #e3e9f5)",
                      display: "block",
                    }}
                  />
                  <figcaption
                    className="admin-helper"
                    style={{ marginTop: "0.3rem", overflowWrap: "anywhere" }}
                  >
                    {image.caption || image.alt}
                  </figcaption>
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger"
                    style={{ marginTop: "0.3rem" }}
                    onClick={() => removeImage(image.src)}
                  >
                    Hapus foto
                  </button>
                </figure>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LandingCmsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activePage = parseCmsPageId(searchParams.get("page"));

  const [content, setContent] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [baseline, setBaseline] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [templateQuery, setTemplateQuery] = useState("");
  const [articleQuery, setArticleQuery] = useState("");
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    DEFAULT_OPEN_SECTIONS
  );

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(CMS_PAGE_CHANGE_EVENT, { detail: activePage })
    );
  }, [activePage]);

  useEffect(() => {
    let active = true;
    adminFetch<LoadResult>("/api/admin/landing")
      .then((result) => {
        if (!active) return;
        setContent(result.data);
        setBaseline(result.data);
        setSavedOnce(result.saved);
        setSetupRequired(Boolean(result.setupRequired));
      })
      .catch((error) => {
        if (!active) return;
        setNotice({
          type: "error",
          text:
            error instanceof Error
              ? error.message
              : "Gagal memuat konten website.",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminFetch<LoadResult>("/api/admin/landing");
      setContent(result.data);
      setBaseline(result.data);
      setSavedOnce(result.saved);
      setSetupRequired(Boolean(result.setupRequired));
      setNotice(null);
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memuat konten website.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  async function save() {
    setSaving(true);
    setNotice(null);
    try {
      const result = await adminFetch<LoadResult>("/api/admin/landing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      setContent(result.data);
      setBaseline(result.data);
      setSavedOnce(true);
      setSetupRequired(false);
      setNotice({
        type: "success",
        text: "Konten website tersimpan. Halaman publik memperbarui tampilannya dalam waktu sekitar satu menit.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan konten website.",
      });
    } finally {
      setSaving(false);
    }
  }

  const selectPage = (pageId: CmsPageId) => {
    router.replace(`/admin/landing?page=${pageId}`, { scroll: false });
    window.dispatchEvent(
      new CustomEvent(CMS_PAGE_CHANGE_EVENT, { detail: pageId })
    );
  };

  const isSectionOpen = (id: string) => Boolean(openSections[id]);
  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const jumpToSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: true }));
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (!el) return;
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  const patch = <K extends keyof LandingContent>(key: K, value: LandingContent[K]) =>
    setContent((prev) => ({ ...prev, [key]: value }));

  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const pageDirty = (page: CmsPageId): boolean => {
    switch (page) {
      case "landing":
        return !(
          same(content.hero, baseline.hero) &&
          same(content.features, baseline.features) &&
          same(content.packages, baseline.packages) &&
          same(content.steps, baseline.steps) &&
          same(content.testimonials, baseline.testimonials) &&
          same(content.faqs, baseline.faqs) &&
          same(content.cta, baseline.cta) &&
          content.partner.title === baseline.partner.title &&
          content.partner.subtitle === baseline.partner.subtitle
        );
      case "katalog":
        return !same(content.templates, baseline.templates);
      case "vendor":
        return !same(
          [
            content.partner.commission,
            content.partner.commissionRate,
            content.partner.highlightsTitle,
            content.partner.pathsTitle,
            content.partner.pathsSubtitle,
            content.partner.referralTitle,
            content.partner.referralDescription,
            content.partner.referralFit,
            content.partner.selfServeTitle,
            content.partner.selfServeDescription,
            content.partner.selfServeFit,
            content.partner.vendorPlans,
            content.partner.pageTitle,
            content.partner.pageSubtitle,
            content.partner.highlights,
            content.partner.sections,
            content.partner.faqs,
          ],
          [
            baseline.partner.commission,
            baseline.partner.commissionRate,
            baseline.partner.highlightsTitle,
            baseline.partner.pathsTitle,
            baseline.partner.pathsSubtitle,
            baseline.partner.referralTitle,
            baseline.partner.referralDescription,
            baseline.partner.referralFit,
            baseline.partner.selfServeTitle,
            baseline.partner.selfServeDescription,
            baseline.partner.selfServeFit,
            baseline.partner.vendorPlans,
            baseline.partner.pageTitle,
            baseline.partner.pageSubtitle,
            baseline.partner.highlights,
            baseline.partner.sections,
            baseline.partner.faqs,
          ]
        );
      case "blog":
        return !same(content.blog, baseline.blog);
      case "about":
        return !same(content.about, baseline.about);
      case "contact":
        return !same(content.contactPage, baseline.contactPage);
      case "umum":
        return !same(content.contact, baseline.contact);
    }
  };
  const dirty = CMS_PAGES.some((page) => pageDirty(page.id));
  const active = CMS_PAGES.find((page) => page.id === activePage) ?? CMS_PAGES[0];

  const sectionJumpItems: SectionJumpItem[] = (() => {
    if (activePage === "landing") {
      return [
        { id: "landing-hero", label: "Hero" },
        { id: "landing-features", label: "Fitur", count: content.features.length },
        { id: "landing-packages", label: "Paket & Harga", count: content.packages.length },
        { id: "landing-steps", label: "Cara Pesan", count: content.steps.length },
        { id: "landing-testimonials", label: "Testimoni", count: content.testimonials.length },
        { id: "landing-faqs", label: "FAQ", count: content.faqs.length },
        { id: "landing-partner", label: "Blok Vendor" },
        { id: "landing-cta", label: "CTA Penutup" },
      ];
    }
    if (activePage === "vendor") {
      return [
        { id: "vendor-intro", label: "Judul & Komisi" },
        { id: "vendor-paths", label: "Jalur & Kredit", count: content.partner.vendorPlans.length },
        { id: "vendor-highlights", label: "Sorotan", count: content.partner.highlights.length },
        { id: "vendor-sections", label: "Panduan", count: content.partner.sections.length },
        { id: "vendor-faqs", label: "FAQ Mitra", count: content.partner.faqs.length },
      ];
    }
    if (activePage === "about") {
      return [
        { id: "about-story", label: "Judul & Cerita" },
        { id: "about-values", label: "Nilai", count: content.about.values.length },
        { id: "about-sections", label: "Bagian Tambahan", count: content.about.sections.length },
      ];
    }
    if (activePage === "blog") {
      return [
        { id: "blog-header", label: "Judul Halaman" },
        { id: "blog-articles", label: "Artikel", count: content.blog.articles.length },
      ];
    }
    return [];
  })();

  const activeSectionKeys = PAGE_SECTION_KEYS[activePage] ?? [];
  const allExpanded =
    activeSectionKeys.length > 0 &&
    activeSectionKeys.every((key) => isSectionOpen(key));
  const toggleAllSections = () => {
    const nextOpen = !allExpanded;
    setOpenSections((prev) => {
      const next = { ...prev };
      for (const key of activeSectionKeys) next[key] = nextOpen;
      return next;
    });
  };

  if (loading) {
    return (
      <div className="animate-fade-in">
        <header className="admin-page-head">
          <div>
            <h1 className="admin-h1">Konten Website</h1>
            <p className="admin-p">Memuat konten tiap halaman website…</p>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ paddingBottom: "2rem" }}>
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1 flex items-center gap-2.5 flex-wrap">
            Konten Website
            <span className={`admin-badge ${dirty ? "admin-badge-amber" : "admin-badge-success"}`}>
              {dirty ? "Belum disimpan" : "Tersimpan"}
            </span>
          </h1>
          <p className="admin-p">
            Pilih halaman yang ingin diedit, buka bagian seperlunya, lalu simpan
            sekali di bawah.
          </p>
        </div>
        <div className="admin-head-actions">
          <a
            href={active.path}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-btn admin-btn-ghost"
          >
            Lihat {active.label}
          </a>
          {dirty && (
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={save}
              disabled={saving}
            >
              {saving ? "Menyimpan…" : "Simpan"}
            </button>
          )}
        </div>
      </header>

      {!savedOnce && (
        <div
          className="admin-alert"
          role="note"
          style={{
            background: "#fef9c3",
            borderColor: "#fde68a",
            color: "#713f12",
          }}
        >
          <span>
            Konten website belum pernah disimpan ke database — tampilan publik
            saat ini memakai data bawaan. Simpan sekali untuk mengaktifkan editor.
          </span>
        </div>
      )}

      {setupRequired && (
        <div className="admin-alert error" role="alert">
          <span>
            Tabel <code>landing_content</code> belum dibuat di Supabase. Jalankan
            SQL pada berkas <code>supabase/landing_content.sql</code> di Supabase
            SQL Editor, lalu simpan lagi.
          </span>
        </div>
      )}

      {notice && (
        <div
          className={`admin-alert ${notice.type}`}
          role="status"
          aria-live="polite"
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => setNotice(null)}
          >
            Tutup
          </button>
        </div>
      )}

      <nav aria-label="Pilih halaman yang diedit" className="admin-cms-tabs-card">
        <div className="admin-cms-tabs">
          {CMS_PAGES.map((page) => {
            const selected = page.id === activePage;
            return (
              <button
                key={page.id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectPage(page.id)}
                className={`admin-cms-tab ${selected ? "active" : ""}`}
              >
                <span>{page.label}</span>
                {pageDirty(page.id) && (
                  <span
                    className="admin-cms-tab-dot"
                    aria-label="ada perubahan belum disimpan"
                    title="Ada perubahan belum disimpan"
                  />
                )}
              </button>
            );
          })}
        </div>
        <div className="admin-cms-meta-bar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", flex: 1 }}>
            <span className="admin-cms-route-pill">
              {active.pathLabel ?? active.path}
            </span>
            <p className="admin-p" style={{ margin: 0 }}>
              {active.description}
            </p>
          </div>
          {activeSectionKeys.length > 1 && (
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              style={{ minHeight: 36, padding: "0.35rem 0.8rem", fontSize: "0.75rem" }}
              onClick={toggleAllSections}
            >
              {allExpanded ? "Ringkaskan semua" : "Buka semua bagian"}
            </button>
          )}
        </div>
      </nav>

      {sectionJumpItems.length > 0 && (
        <nav className="admin-cms-section-jump" aria-label="Lompat ke bagian halaman">
          <span className="text-[11px] font-bold uppercase tracking-wider text-admin-text-muted mr-1">
            Bagian:
          </span>
          {sectionJumpItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-cms-jump-chip ${isSectionOpen(item.id) ? "open" : ""}`}
              onClick={() => jumpToSection(item.id)}
            >
              <span>{item.label}</span>
              {typeof item.count === "number" && (
                <span className="text-[10px] font-bold opacity-75 tabular-nums">
                  ({item.count})
                </span>
              )}
            </button>
          ))}
        </nav>
      )}

      <div style={stack}>
        {/* ═══ PAGE: LANDING ═══ */}
        <Section
          id="landing-hero"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-hero")}
          onToggle={() => toggleSection("landing-hero")}
          title="1. Hero"
          description="Bagian teratas landing: judul besar dan mockup ponsel di sampingnya."
        >
          <div style={grid}>
            <Field
              label="Label kecil"
              helper="Tampil di atas judul, contoh: 22 template pilihan."
              value={content.hero.badge}
              onChange={(v) => patch("hero", { ...content.hero, badge: v })}
            />
            <Field
              label="Judul"
              value={content.hero.title}
              onChange={(v) => patch("hero", { ...content.hero, title: v })}
            />
            <Field
              label="Judul aksen"
              helper="Frasa penutup judul yang berganti gaya font setiap 1,5 detik."
              value={content.hero.titleAccent}
              onChange={(v) => patch("hero", { ...content.hero, titleAccent: v })}
            />
            <Field
              label="Nama mempelai di mockup"
              value={content.hero.coupleNames}
              onChange={(v) => patch("hero", { ...content.hero, coupleNames: v })}
              placeholder="Contoh: Alya & Bima"
            />
            <Field
              label="Tanggal & kota di mockup"
              value={content.hero.eventLine}
              onChange={(v) => patch("hero", { ...content.hero, eventLine: v })}
              placeholder="Contoh: Sabtu, 12 Desember 2026"
            />
          </div>
          <Field
            label="Subjudul"
            textarea
            value={content.hero.subtitle}
            onChange={(v) => patch("hero", { ...content.hero, subtitle: v })}
          />
        </Section>

        <Section
          id="landing-features"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-features")}
          onToggle={() => toggleSection("landing-features")}
          title="2. Fitur Unggulan"
          badge={`${content.features.length} fitur`}
          description="Kartu-kartu fitur di landing. Kartu pertama tampil lebih lebar dari yang lain."
          action={
            content.features.length < 9 ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() =>
                  patch("features", [
                    ...content.features,
                    { title: "Fitur baru", description: "" },
                  ])
                }
              >
                + Tambah Fitur
              </button>
            ) : undefined
          }
        >
          {content.features.map((feature, i) => (
            <ItemBox
              key={i}
              title={`Fitur ${i + 1}: ${feature.title || "Kosong"}`}
              collapsible
              defaultOpen={i === 0}
              onRemove={
                content.features.length > 1
                  ? () =>
                      patch(
                        "features",
                        content.features.filter((_, j) => j !== i)
                      )
                  : undefined
              }
            >
              <Field
                label="Judul fitur"
                value={feature.title}
                onChange={(v) =>
                  patch(
                    "features",
                    content.features.map((f, j) =>
                      j === i ? { ...f, title: v } : f
                    )
                  )
                }
              />
              <Field
                label="Penjelasan"
                textarea
                value={feature.description}
                onChange={(v) =>
                  patch(
                    "features",
                    content.features.map((f, j) =>
                      j === i ? { ...f, description: v } : f
                    )
                  )
                }
              />
            </ItemBox>
          ))}
        </Section>

        <Section
          id="landing-packages"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-packages")}
          onToggle={() => toggleSection("landing-packages")}
          title="3. Paket & Harga"
          badge={`${content.packages.length} paket`}
          description="Pilihan paket beserta harga, masa aktif, dan isi paketnya."
          action={
            content.packages.length < 4 ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() =>
                  patch("packages", [
                    ...content.packages,
                    {
                      name: "Paket baru",
                      price: "Rp 000.000",
                      priceValue: 0,
                      period: "",
                      description: "",
                      features: [""],
                      highlighted: false,
                    },
                  ])
                }
              >
                + Tambah Paket
              </button>
            ) : undefined
          }
        >
          {content.packages.map((pkg, i) => (
            <ItemBox
              key={i}
              title={pkg.name || `Paket ${i + 1}`}
              collapsible
              defaultOpen={i === 0}
              onRemove={
                content.packages.length > 1
                  ? () =>
                      patch(
                        "packages",
                        content.packages.filter((_, j) => j !== i)
                      )
                  : undefined
              }
            >
              <div style={grid}>
                <Field
                  label="Nama paket"
                  value={pkg.name}
                  onChange={(v) =>
                    patch(
                      "packages",
                      content.packages.map((p, j) =>
                        j === i ? { ...p, name: v } : p
                      )
                    )
                  }
                />
                <Field
                  label="Harga tampil"
                  value={pkg.price}
                  onChange={(v) =>
                    patch(
                      "packages",
                      content.packages.map((p, j) =>
                        j === i ? { ...p, price: v } : p
                      )
                    )
                  }
                  placeholder="Rp 149.000"
                />
                <Field
                  label="Harga untuk simulator (Rp)"
                  value={String(pkg.priceValue)}
                  onChange={(v) =>
                    patch(
                      "packages",
                      content.packages.map((p, j) =>
                        j === i
                          ? { ...p, priceValue: Number(v.replace(/[^0-9]/g, "")) || 0 }
                          : p
                      )
                    )
                  }
                  placeholder="149000"
                  helper="Angka murni tanpa titik, dipakai simulator komisi di halaman vendor."
                />
                <Field
                  label="Keterangan di bawah harga"
                  value={pkg.period}
                  onChange={(v) =>
                    patch(
                      "packages",
                      content.packages.map((p, j) =>
                        j === i ? { ...p, period: v } : p
                      )
                    )
                  }
                  placeholder="sekali bayar"
                />
              </div>
              <Field
                label="Deskripsi paket"
                textarea
                value={pkg.description}
                onChange={(v) =>
                  patch(
                    "packages",
                    content.packages.map((p, j) =>
                      j === i ? { ...p, description: v } : p
                    )
                  )
                }
              />
              <Field
                label="Isi paket (satu baris per poin)"
                textarea
                value={pkg.features.join("\n")}
                onChange={(v) =>
                  patch(
                    "packages",
                    content.packages.map((p, j) =>
                      j === i ? { ...p, features: v.split("\n") } : p
                    )
                  )
                }
                helper="Contoh baris: Masa aktif 1 tahun"
              />
              <label
                style={{
                  display: "flex",
                  gap: "0.6rem",
                  alignItems: "center",
                  padding: "0.7rem 0.9rem",
                  border: "1px solid var(--color-admin-border, #e3e9f5)",
                  borderRadius: 10,
                  background: "#ffffff",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                <input
                  type="checkbox"
                  checked={pkg.highlighted}
                  onChange={(e) =>
                    patch(
                      "packages",
                      content.packages.map((p, j) => ({
                        ...p,
                        highlighted:
                          j === i
                            ? e.target.checked
                            : e.target.checked
                              ? false
                              : p.highlighted,
                      }))
                    )
                  }
                />
                <span>Tonjolkan sebagai “Paling dipilih”</span>
              </label>
            </ItemBox>
          ))}
        </Section>

        <Section
          id="landing-steps"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-steps")}
          onToggle={() => toggleSection("landing-steps")}
          title="4. Cara Pesan"
          badge={`${content.steps.length} langkah`}
          description="Langkah-langkah pemesanan yang tampil berurutan di landing."
        >
          {content.steps.map((step, i) => (
            <ItemBox key={i} title={`Langkah ${i + 1}: ${step.title}`}>
              <Field
                label="Judul langkah"
                value={step.title}
                onChange={(v) =>
                  patch(
                    "steps",
                    content.steps.map((s, j) => (j === i ? { ...s, title: v } : s))
                  )
                }
              />
              <Field
                label="Penjelasan langkah"
                textarea
                value={step.description}
                onChange={(v) =>
                  patch(
                    "steps",
                    content.steps.map((s, j) =>
                      j === i ? { ...s, description: v } : s
                    )
                  )
                }
              />
            </ItemBox>
          ))}
        </Section>

        <Section
          id="landing-testimonials"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-testimonials")}
          onToggle={() => toggleSection("landing-testimonials")}
          title="5. Testimoni"
          badge={`${content.testimonials.length} testimoni`}
          description="Kutipan dari pasangan yang sudah memakai Ulemika. Tampilkan hanya yang asli dan sudah mendapat izin."
          action={
            content.testimonials.length < 9 ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() =>
                  patch("testimonials", [
                    ...content.testimonials,
                    { name: "", detail: "", quote: "" },
                  ])
                }
              >
                + Tambah Testimoni
              </button>
            ) : undefined
          }
        >
          {content.testimonials.map((t, i) => (
            <ItemBox
              key={i}
              title={`Testimoni ${i + 1}${t.name ? `: ${t.name}` : ""}`}
              onRemove={
                content.testimonials.length > 1
                  ? () =>
                      patch(
                        "testimonials",
                        content.testimonials.filter((_, j) => j !== i)
                      )
                  : undefined
              }
            >
              <div style={grid}>
                <Field
                  label="Nama pasangan"
                  value={t.name}
                  onChange={(v) =>
                    patch(
                      "testimonials",
                      content.testimonials.map((x, j) =>
                        j === i ? { ...x, name: v } : x
                      )
                    )
                  }
                />
                <Field
                  label="Kota & template"
                  value={t.detail}
                  onChange={(v) =>
                    patch(
                      "testimonials",
                      content.testimonials.map((x, j) =>
                        j === i ? { ...x, detail: v } : x
                      )
                    )
                  }
                  placeholder="Kota / template yang dipakai"
                />
              </div>
              <Field
                label="Kutipan testimoni"
                textarea
                value={t.quote}
                onChange={(v) =>
                  patch(
                    "testimonials",
                    content.testimonials.map((x, j) =>
                      j === i ? { ...x, quote: v } : x
                    )
                  )
                }
              />
            </ItemBox>
          ))}
        </Section>

        <Section
          id="landing-faqs"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-faqs")}
          onToggle={() => toggleSection("landing-faqs")}
          title="6. FAQ Landing"
          badge={`${content.faqs.length} FAQ`}
          description="Pertanyaan calon pelanggan, dikelompokkan per kategori tab."
          action={
            content.faqs.length < 12 ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() =>
                  patch("faqs", [
                    ...content.faqs,
                    { category: "Pembuatan", question: "", answer: "" },
                  ])
                }
              >
                + Tambah FAQ
              </button>
            ) : undefined
          }
        >
          {content.faqs.map((faq, i) => (
            <ItemBox
              key={i}
              collapsible
              defaultOpen={false}
              title={faq.question ? `FAQ ${i + 1}: ${faq.question}` : `FAQ ${i + 1}`}
              onRemove={
                content.faqs.length > 1
                  ? () =>
                      patch(
                        "faqs",
                        content.faqs.filter((_, j) => j !== i)
                      )
                  : undefined
              }
            >
              <Field
                label="Kategori"
                helper="Menentukan tab FAQ, contoh: Pembuatan atau Fitur & Revisi."
                value={faq.category}
                onChange={(v) =>
                  patch(
                    "faqs",
                    content.faqs.map((x, j) =>
                      j === i ? { ...x, category: v } : x
                    )
                  )
                }
              />
              <Field
                label="Pertanyaan"
                value={faq.question}
                onChange={(v) =>
                  patch(
                    "faqs",
                    content.faqs.map((x, j) =>
                      j === i ? { ...x, question: v } : x
                    )
                  )
                }
              />
              <Field
                label="Jawaban"
                textarea
                value={faq.answer}
                onChange={(v) =>
                  patch(
                    "faqs",
                    content.faqs.map((x, j) =>
                      j === i ? { ...x, answer: v } : x
                    )
                  )
                }
              />
            </ItemBox>
          ))}
        </Section>

        <Section
          id="landing-partner"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-partner")}
          onToggle={() => toggleSection("landing-partner")}
          title="7. Section Vendor di Landing"
          description="Blok kemitraan di halaman utama yang mengantar pengunjung ke /vendor. Isi lengkap halaman vendor ada di tab Vendor."
        >
          <Field
            label="Judul section"
            value={content.partner.title}
            onChange={(v) =>
              patch("partner", { ...content.partner, title: v })
            }
          />
          <Field
            label="Subjudul section"
            textarea
            value={content.partner.subtitle}
            onChange={(v) =>
              patch("partner", { ...content.partner, subtitle: v })
            }
          />
        </Section>

        <Section
          id="landing-cta"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-cta")}
          onToggle={() => toggleSection("landing-cta")}
          title="8. CTA Penutup"
          description="Panel ajakan besar di bagian bawah landing dan halaman lain."
        >
          <Field
            label="Judul"
            value={content.cta.title}
            onChange={(v) => patch("cta", { ...content.cta, title: v })}
          />
          <Field
            label="Subjudul"
            textarea
            value={content.cta.subtitle}
            onChange={(v) => patch("cta", { ...content.cta, subtitle: v })}
          />
        </Section>

        {/* ═══ PAGE: KATALOG ═══ */}
        <Section
          id="katalog-templates"
          show={activePage === "katalog"}
          title="Katalog Template"
          badge={`${content.templates.length} template`}
          description="Nama jual, label, dan tautan demo tiap template. Template yang sama tampil di katalog landing dan halaman /katalog."
        >
          <Field
            label="Cari template"
            value={templateQuery}
            onChange={setTemplateQuery}
            placeholder="Ketik nama template, contoh: Taman"
            helper="Klik nama template untuk membuka field-nya; yang lain tetap tertutup agar ringkas."
          />
          {content.templates
            .map((tpl, i) => ({ tpl, i }))
            .filter(({ tpl }) =>
              `${tpl.name} ${templateLabel(tpl.version)}`
                .toLowerCase()
                .includes(templateQuery.trim().toLowerCase())
            )
            .map(({ tpl, i }) => (
              <ItemBox
                key={tpl.version}
                title={tpl.name || templateLabel(tpl.version)}
                collapsible
                defaultOpen={false}
              >
                <div style={grid}>
                  <Field
                    label="Nama jual template"
                    value={tpl.name}
                    onChange={(v) =>
                      patch(
                        "templates",
                        content.templates.map((t, j) =>
                          j === i ? { ...t, name: v } : t
                        )
                      )
                    }
                  />
                  <Field
                    label="Label"
                    optional
                    value={tpl.badge}
                    onChange={(v) =>
                      patch(
                        "templates",
                        content.templates.map((t, j) =>
                          j === i ? { ...t, badge: v } : t
                        )
                      )
                    }
                    placeholder="Contoh: Baru"
                  />
                  <Field
                    label="Tautan demo"
                    value={tpl.demoUrl}
                    onChange={(v) =>
                      patch(
                        "templates",
                        content.templates.map((t, j) =>
                          j === i ? { ...t, demoUrl: v } : t
                        )
                      )
                    }
                    placeholder="/slug-contoh/v1"
                    helper="Undangan contoh yang aman dibuka publik."
                  />
                </div>
                <Field
                  label="Deskripsi karakter desain"
                  textarea
                  value={tpl.character}
                  onChange={(v) =>
                    patch(
                      "templates",
                      content.templates.map((t, j) =>
                        j === i ? { ...t, character: v } : t
                      )
                    )
                  }
                />
              </ItemBox>
            ))}
          {content.templates.every(
            (tpl) =>
              !`${tpl.name} ${templateLabel(tpl.version)}`
                .toLowerCase()
                .includes(templateQuery.trim().toLowerCase())
          ) && (
            <p className="admin-p">
              Tidak ada template yang cocok dengan pencarian itu.
            </p>
          )}
        </Section>

        {/* ═══ PAGE: VENDOR ═══ */}
        <Section
          id="vendor-intro"
          show={activePage === "vendor"}
          collapsible
          open={isSectionOpen("vendor-intro")}
          onToggle={() => toggleSection("vendor-intro")}
          title="1. Judul & Komisi Kemitraan"
          description="Judul atas halaman /vendor dan besaran komisi untuk simulator."
        >
          <Subhead title="Judul halaman" description="Tampil di bagian teratas halaman vendor." />
          <Field
            label="Judul"
            value={content.partner.pageTitle}
            onChange={(v) =>
              patch("partner", { ...content.partner, pageTitle: v })
            }
          />
          <Field
            label="Subjudul"
            textarea
            value={content.partner.pageSubtitle}
            onChange={(v) =>
              patch("partner", { ...content.partner, pageSubtitle: v })
            }
          />
          <Subhead
            title="Komisi kemitraan"
            description="Besaran komisi yang dijanjikan ke mitra dan angka untuk simulatornya."
          />
          <Field
            label="Teks komisi"
            textarea
            rows={4}
            value={content.partner.commission}
            onChange={(v) =>
              patch("partner", { ...content.partner, commission: v })
            }
            helper="Tampil di kotak komisi halaman vendor. Isi besaran dan syarat final setelah disepakati."
          />
          <Field
            label="Persen komisi simulator (%)"
            value={String(content.partner.commissionRate)}
            onChange={(v) =>
              patch("partner", {
                ...content.partner,
                commissionRate: Math.min(100, Number(v.replace(/[^0-9]/g, "")) || 0),
              })
            }
            placeholder="20"
            helper="Angka 0–100. Simulator membaca angka ini, bukan teks komisi di atas."
          />
        </Section>

        <Section
          id="vendor-paths"
          show={activePage === "vendor"}
          collapsible
          open={isSectionOpen("vendor-paths")}
          onToggle={() => toggleSection("vendor-paths")}
          title="2. Dua Jalur & Paket Kredit"
          badge={`${content.partner.vendorPlans.length} paket`}
          description="Kartu Mitra Referral, Vendor Self-Serve, dan harga paket kredit."
          action={
            content.partner.vendorPlans.length < 6 ? (
              <AddButton
                label="Tambah Paket Kredit"
                onClick={() =>
                  patch("partner", {
                    ...content.partner,
                    vendorPlans: [
                      ...content.partner.vendorPlans,
                      {
                        name: "Plan baru",
                        price: "Rp 0",
                        quota: "0 kredit · berlaku 12 bulan",
                      },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          <div style={grid}>
            <Field
              label="Judul dua jalur"
              value={content.partner.pathsTitle}
              onChange={(v) =>
                patch("partner", { ...content.partner, pathsTitle: v })
              }
            />
            <Field
              label="Label kecocokan referral"
              value={content.partner.referralFit}
              onChange={(v) =>
                patch("partner", { ...content.partner, referralFit: v })
              }
            />
          </div>
          <Field
            label="Subjudul dua jalur"
            textarea
            value={content.partner.pathsSubtitle}
            onChange={(v) =>
              patch("partner", { ...content.partner, pathsSubtitle: v })
            }
          />
          <div style={grid}>
            <Field
              label="Judul jalur referral"
              value={content.partner.referralTitle}
              onChange={(v) =>
                patch("partner", { ...content.partner, referralTitle: v })
              }
            />
            <Field
              label="Judul jalur self-serve"
              value={content.partner.selfServeTitle}
              onChange={(v) =>
                patch("partner", { ...content.partner, selfServeTitle: v })
              }
            />
          </div>
          <Field
            label="Penjelasan jalur referral"
            textarea
            value={content.partner.referralDescription}
            onChange={(v) =>
              patch("partner", { ...content.partner, referralDescription: v })
            }
            helper="Angka komisi besar di kartu mengikuti persen komisi simulator di atas."
          />
          <Field
            label="Penjelasan jalur self-serve"
            textarea
            value={content.partner.selfServeDescription}
            onChange={(v) =>
              patch("partner", { ...content.partner, selfServeDescription: v })
            }
          />
          <Field
            label="Label kecocokan self-serve"
            value={content.partner.selfServeFit}
            onChange={(v) =>
              patch("partner", { ...content.partner, selfServeFit: v })
            }
          />
          {content.partner.vendorPlans.map((plan, i) => (
            <ItemBox
              key={i}
              title={`Paket kredit ${i + 1}: ${plan.name}`}
              onRemove={
                content.partner.vendorPlans.length > 1
                  ? () =>
                      patch("partner", {
                        ...content.partner,
                        vendorPlans: content.partner.vendorPlans.filter(
                          (_, j) => j !== i
                        ),
                      })
                  : undefined
              }
            >
              <div style={grid}>
                <Field
                  label="Nama plan"
                  value={plan.name}
                  onChange={(v) =>
                    patch("partner", {
                      ...content.partner,
                      vendorPlans: content.partner.vendorPlans.map((x, j) =>
                        j === i ? { ...x, name: v } : x
                      ),
                    })
                  }
                />
                <Field
                  label="Harga paket kredit"
                  value={plan.price}
                  onChange={(v) =>
                    patch("partner", {
                      ...content.partner,
                      vendorPlans: content.partner.vendorPlans.map((x, j) =>
                        j === i ? { ...x, price: v } : x
                      ),
                    })
                  }
                  placeholder="Rp 449.000"
                  helper="Sekali bayar; masa berlaku kredit ditulis di kolom Kredit."
                />
                <Field
                  label="Kredit"
                  value={plan.quota}
                  onChange={(v) =>
                    patch("partner", {
                      ...content.partner,
                      vendorPlans: content.partner.vendorPlans.map((x, j) =>
                        j === i ? { ...x, quota: v } : x
                      ),
                    })
                  }
                  placeholder="15 kredit · berlaku 12 bulan"
                />
              </div>
            </ItemBox>
          ))}
        </Section>

        <Section
          id="vendor-highlights"
          show={activePage === "vendor"}
          collapsible
          open={isSectionOpen("vendor-highlights")}
          onToggle={() => toggleSection("vendor-highlights")}
          title="3. Sorotan Kemitraan"
          badge={`${content.partner.highlights.length} sorotan`}
          description="Kartu keunggulan kemitraan. Tiga sorotan pertama tampil sebagai checklist di hero."
          action={
            content.partner.highlights.length < 6 ? (
              <AddButton
                label="Tambah Sorotan"
                onClick={() =>
                  patch("partner", {
                    ...content.partner,
                    highlights: [
                      ...content.partner.highlights,
                      { title: "Sorotan baru", description: "" },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          <Field
            label="Judul grid sorotan"
            value={content.partner.highlightsTitle}
            onChange={(v) =>
              patch("partner", { ...content.partner, highlightsTitle: v })
            }
          />
          {content.partner.highlights.map((item, i) => (
            <ItemBox
              key={i}
              title={`Sorotan ${i + 1}: ${item.title || "Kosong"}`}
              onRemove={
                content.partner.highlights.length > 1
                  ? () =>
                      patch("partner", {
                        ...content.partner,
                        highlights: content.partner.highlights.filter(
                          (_, j) => j !== i
                        ),
                      })
                  : undefined
              }
            >
              <Field
                label="Judul"
                value={item.title}
                onChange={(v) =>
                  patch("partner", {
                    ...content.partner,
                    highlights: content.partner.highlights.map((x, j) =>
                      j === i ? { ...x, title: v } : x
                    ),
                  })
                }
              />
              <Field
                label="Penjelasan"
                textarea
                value={item.description}
                onChange={(v) =>
                  patch("partner", {
                    ...content.partner,
                    highlights: content.partner.highlights.map((x, j) =>
                      j === i ? { ...x, description: v } : x
                    ),
                  })
                }
              />
            </ItemBox>
          ))}
        </Section>

        <Section
          id="vendor-sections"
          show={activePage === "vendor"}
          collapsible
          open={isSectionOpen("vendor-sections")}
          onToggle={() => toggleSection("vendor-sections")}
          title="4. Panduan Bertahap"
          badge={`${content.partner.sections.length} bagian`}
          description="Bagian-bagian panduan yang dibuka lewat tab di halaman vendor."
          action={
            content.partner.sections.length < 10 ? (
              <AddButton
                label="Tambah Bagian"
                onClick={() =>
                  patch("partner", {
                    ...content.partner,
                    sections: [
                      ...content.partner.sections,
                      { title: "Bagian baru", body: "" },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          {content.partner.sections.map((section, i) => (
            <ItemBox
              key={i}
              collapsible
              defaultOpen={false}
              title={`Bagian ${i + 1}: ${section.title}`}
              onRemove={
                content.partner.sections.length > 1
                  ? () =>
                      patch("partner", {
                        ...content.partner,
                        sections: content.partner.sections.filter(
                          (_, j) => j !== i
                        ),
                      })
                  : undefined
              }
            >
              <Field
                label="Judul bagian"
                value={section.title}
                onChange={(v) =>
                  patch("partner", {
                    ...content.partner,
                    sections: content.partner.sections.map((x, j) =>
                      j === i ? { ...x, title: v } : x
                    ),
                  })
                }
              />
              <Field
                label="Isi bagian"
                textarea
                rows={7}
                value={section.body}
                onChange={(v) =>
                  patch("partner", {
                    ...content.partner,
                    sections: content.partner.sections.map((x, j) =>
                      j === i ? { ...x, body: v } : x
                    ),
                  })
                }
                helper="Satu baris per paragraf. Baris diawali '- ' tampil sebagai daftar poin."
              />
            </ItemBox>
          ))}
        </Section>

        <Section
          id="vendor-faqs"
          show={activePage === "vendor"}
          collapsible
          open={isSectionOpen("vendor-faqs")}
          onToggle={() => toggleSection("vendor-faqs")}
          title="5. FAQ Kemitraan"
          badge={`${content.partner.faqs.length} FAQ`}
          description="Pertanyaan calon mitra, dikelompokkan per kategori tab."
          action={
            content.partner.faqs.length < 12 ? (
              <AddButton
                label="Tambah FAQ Kemitraan"
                onClick={() =>
                  patch("partner", {
                    ...content.partner,
                    faqs: [
                      ...content.partner.faqs,
                      { category: "Komisi & Alur", question: "", answer: "" },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          {content.partner.faqs.map((faq, i) => (
            <ItemBox
              key={i}
              collapsible
              defaultOpen={false}
              title={
                faq.question
                  ? `FAQ kemitraan ${i + 1}: ${faq.question}`
                  : `FAQ kemitraan ${i + 1}`
              }
              onRemove={
                content.partner.faqs.length > 1
                  ? () =>
                      patch("partner", {
                        ...content.partner,
                        faqs: content.partner.faqs.filter((_, j) => j !== i),
                      })
                  : undefined
              }
            >
              <Field
                label="Kategori"
                helper="Menentukan tab FAQ, contoh: Komisi & Alur atau Ketentuan."
                value={faq.category}
                onChange={(v) =>
                  patch("partner", {
                    ...content.partner,
                    faqs: content.partner.faqs.map((x, j) =>
                      j === i ? { ...x, category: v } : x
                    ),
                  })
                }
              />
              <Field
                label="Pertanyaan"
                value={faq.question}
                onChange={(v) =>
                  patch("partner", {
                    ...content.partner,
                    faqs: content.partner.faqs.map((x, j) =>
                      j === i ? { ...x, question: v } : x
                    ),
                  })
                }
              />
              <Field
                label="Jawaban"
                textarea
                value={faq.answer}
                onChange={(v) =>
                  patch("partner", {
                    ...content.partner,
                    faqs: content.partner.faqs.map((x, j) =>
                      j === i ? { ...x, answer: v } : x
                    ),
                  })
                }
              />
            </ItemBox>
          ))}
        </Section>

        {/* ═══ PAGE: BLOG ═══ */}
        <Section
          id="blog-header"
          show={activePage === "blog"}
          collapsible
          open={isSectionOpen("blog-header")}
          onToggle={() => toggleSection("blog-header")}
          title="1. Judul Halaman Blog"
          description="Tampil di bagian teratas halaman /blog."
        >
          <Field
            label="Judul"
            value={content.blog.title}
            onChange={(v) => patch("blog", { ...content.blog, title: v })}
          />
          <Field
            label="Subjudul"
            textarea
            value={content.blog.subtitle}
            onChange={(v) => patch("blog", { ...content.blog, subtitle: v })}
          />
        </Section>

        <Section
          id="blog-articles"
          show={activePage === "blog"}
          collapsible
          open={isSectionOpen("blog-articles")}
          onToggle={() => toggleSection("blog-articles")}
          title="2. Daftar Artikel"
          badge={`${content.blog.articles.length} artikel`}
          description="Klik judul artikel untuk membuka editornya. Artikel pertama tampil menonjol di halaman blog."
          action={
            content.blog.articles.length < 24 ? (
              <AddButton
                label="Tambah Artikel"
                onClick={() =>
                  patch("blog", {
                    ...content.blog,
                    articles: [
                      ...content.blog.articles,
                      {
                        slug: `artikel-baru-${content.blog.articles.length + 1}`,
                        category: "Panduan",
                        title: "Judul artikel baru",
                        excerpt: "",
                        date: "",
                        body: "",
                      },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          <Field
            label="Cari artikel"
            value={articleQuery}
            onChange={setArticleQuery}
            placeholder="Ketik judul, kategori, atau slug artikel…"
          />
          {content.blog.articles
            .map((article, i) => ({ article, i }))
            .filter(({ article }) =>
              `${article.title} ${article.category} ${article.slug}`
                .toLowerCase()
                .includes(articleQuery.trim().toLowerCase())
            )
            .map(({ article, i }) => (
              <ItemBox
                key={i}
                collapsible
                defaultOpen={false}
                title={`Artikel ${i + 1}: ${article.title}`}
                onRemove={
                  content.blog.articles.length > 1
                    ? () =>
                        patch("blog", {
                          ...content.blog,
                          articles: content.blog.articles.filter(
                            (_, j) => j !== i
                          ),
                        })
                    : undefined
                }
              >
                <div style={grid}>
                  <Field
                    label="Slug"
                    helper="Alamat artikel, contoh: memilih-template-undangan."
                    value={article.slug}
                    onChange={(v) =>
                      patch("blog", {
                        ...content.blog,
                        articles: content.blog.articles.map((x, j) =>
                          j === i ? { ...x, slug: v } : x
                        ),
                      })
                    }
                  />
                  <Field
                    label="Kategori"
                    value={article.category}
                    onChange={(v) =>
                      patch("blog", {
                        ...content.blog,
                        articles: content.blog.articles.map((x, j) =>
                          j === i ? { ...x, category: v } : x
                        ),
                      })
                    }
                  />
                  <Field
                    label="Tanggal"
                    value={article.date}
                    onChange={(v) =>
                      patch("blog", {
                        ...content.blog,
                        articles: content.blog.articles.map((x, j) =>
                          j === i ? { ...x, date: v } : x
                        ),
                      })
                    }
                  />
                </div>
                <Field
                  label="Judul artikel"
                  value={article.title}
                  onChange={(v) =>
                    patch("blog", {
                      ...content.blog,
                      articles: content.blog.articles.map((x, j) =>
                        j === i ? { ...x, title: v } : x
                      ),
                    })
                  }
                />
                <Field
                  label="Ringkasan"
                  helper="Tampil di kartu artikel dan awal halaman artikel."
                  textarea
                  value={article.excerpt}
                  onChange={(v) =>
                    patch("blog", {
                      ...content.blog,
                      articles: content.blog.articles.map((x, j) =>
                        j === i ? { ...x, excerpt: v } : x
                      ),
                    })
                  }
                />
                <BlogBodyEditor
                  value={article.body}
                  onChange={(v) =>
                    patch("blog", {
                      ...content.blog,
                      articles: content.blog.articles.map((x, j) =>
                        j === i ? { ...x, body: v } : x
                      ),
                    })
                  }
                />
              </ItemBox>
            ))}
          {content.blog.articles.every(
            (article) =>
              !`${article.title} ${article.category} ${article.slug}`
                .toLowerCase()
                .includes(articleQuery.trim().toLowerCase())
          ) && (
            <p className="admin-p">
              Tidak ada artikel yang cocok dengan pencarian itu.
            </p>
          )}
        </Section>

        {/* ═══ PAGE: ABOUT ═══ */}
        <Section
          id="about-story"
          show={activePage === "about"}
          collapsible
          open={isSectionOpen("about-story")}
          onToggle={() => toggleSection("about-story")}
          title="1. Judul & Cerita Kami"
          description="Tampil di bagian atas dan cerita berdirinya Ulemika pada halaman /about-us."
        >
          <Field
            label="Judul"
            value={content.about.title}
            onChange={(v) => patch("about", { ...content.about, title: v })}
          />
          <Field
            label="Subjudul"
            textarea
            value={content.about.subtitle}
            onChange={(v) => patch("about", { ...content.about, subtitle: v })}
          />
          <Field
            label="Isi cerita"
            textarea
            rows={6}
            value={content.about.story}
            helper="Baris kosong memisah paragraf. Baris diawali - menjadi daftar."
            onChange={(v) => patch("about", { ...content.about, story: v })}
          />
        </Section>

        <Section
          id="about-values"
          show={activePage === "about"}
          collapsible
          open={isSectionOpen("about-values")}
          onToggle={() => toggleSection("about-values")}
          title="2. Nilai yang Dipegang"
          badge={`${content.about.values.length} nilai`}
          description="Kartu nilai di halaman about us. Tiga nilai pertama juga tampil sebagai checklist di hero."
          action={
            content.about.values.length < 8 ? (
              <AddButton
                label="Tambah Nilai"
                onClick={() =>
                  patch("about", {
                    ...content.about,
                    values: [
                      ...content.about.values,
                      { title: "Nilai baru", description: "" },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          <Field
            label="Judul grid nilai"
            value={content.about.valuesTitle}
            onChange={(v) =>
              patch("about", { ...content.about, valuesTitle: v })
            }
          />
          {content.about.values.map((item, i) => (
            <ItemBox
              key={i}
              title={`Nilai ${i + 1}: ${item.title || "Kosong"}`}
              onRemove={
                content.about.values.length > 1
                  ? () =>
                      patch("about", {
                        ...content.about,
                        values: content.about.values.filter((_, j) => j !== i),
                      })
                  : undefined
              }
            >
              <Field
                label="Judul"
                value={item.title}
                onChange={(v) =>
                  patch("about", {
                    ...content.about,
                    values: content.about.values.map((x, j) =>
                      j === i ? { ...x, title: v } : x
                    ),
                  })
                }
              />
              <Field
                label="Penjelasan"
                textarea
                value={item.description}
                onChange={(v) =>
                  patch("about", {
                    ...content.about,
                    values: content.about.values.map((x, j) =>
                      j === i ? { ...x, description: v } : x
                    ),
                  })
                }
              />
            </ItemBox>
          ))}
        </Section>

        <Section
          id="about-sections"
          show={activePage === "about"}
          collapsible
          open={isSectionOpen("about-sections")}
          onToggle={() => toggleSection("about-sections")}
          title="3. Bagian Tambahan"
          badge={`${content.about.sections.length} bagian`}
          description="Bagian lanjutan seperti cara kerja dan kemitraan, dibuka lewat tab."
          action={
            content.about.sections.length < 10 ? (
              <AddButton
                label="Tambah Bagian"
                onClick={() =>
                  patch("about", {
                    ...content.about,
                    sections: [
                      ...content.about.sections,
                      { title: "Bagian baru", body: "" },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          {content.about.sections.map((section, i) => (
            <ItemBox
              key={i}
              collapsible
              defaultOpen={false}
              title={`Bagian ${i + 1}: ${section.title}`}
              onRemove={
                content.about.sections.length > 1
                  ? () =>
                      patch("about", {
                        ...content.about,
                        sections: content.about.sections.filter(
                          (_, j) => j !== i
                        ),
                      })
                  : undefined
              }
            >
              <Field
                label="Judul bagian"
                value={section.title}
                onChange={(v) =>
                  patch("about", {
                    ...content.about,
                    sections: content.about.sections.map((x, j) =>
                      j === i ? { ...x, title: v } : x
                    ),
                  })
                }
              />
              <Field
                label="Isi bagian"
                textarea
                rows={7}
                value={section.body}
                helper="Baris kosong memisah paragraf. Gunakan ## untuk subjudul, ### untuk sub-poin, - untuk daftar poin, 1. untuk daftar bernomor, dan > untuk sorotan."
                onChange={(v) =>
                  patch("about", {
                    ...content.about,
                    sections: content.about.sections.map((x, j) =>
                      j === i ? { ...x, body: v } : x
                    ),
                  })
                }
              />
            </ItemBox>
          ))}
        </Section>

        {/* ═══ PAGE: CONTACT ═══ */}
        <Section
          id="contact-main"
          show={activePage === "contact"}
          title="Halaman Contact Us"
          description="Judul, checklist sebelum chat, dan catatan penutup. Kanal kontaknya diatur di tab Kontak & Sosmed."
        >
          <Subhead
            title="Judul halaman"
            description="Tampil di bagian teratas halaman contact us."
          />
          <Field
            label="Judul"
            value={content.contactPage.title}
            onChange={(v) =>
              patch("contactPage", { ...content.contactPage, title: v })
            }
          />
          <Field
            label="Subjudul"
            textarea
            value={content.contactPage.subtitle}
            onChange={(v) =>
              patch("contactPage", { ...content.contactPage, subtitle: v })
            }
          />
          <Subhead
            title="Checklist sebelum chat"
            description="Hal yang diminta disiapkan pengunjung sebelum menghubungi lewat WhatsApp."
            action={
              content.contactPage.checklist.length < 8 ? (
                <AddButton
                  label="Tambah Checklist"
                  onClick={() =>
                    patch("contactPage", {
                      ...content.contactPage,
                      checklist: [
                        ...content.contactPage.checklist,
                        { title: "Poin baru", description: "" },
                      ],
                    })
                  }
                />
              ) : undefined
            }
          />
          {content.contactPage.checklist.map((item, i) => (
            <ItemBox
              key={i}
              title={`Checklist ${i + 1}`}
              onRemove={
                content.contactPage.checklist.length > 1
                  ? () =>
                      patch("contactPage", {
                        ...content.contactPage,
                        checklist: content.contactPage.checklist.filter(
                          (_, j) => j !== i
                        ),
                      })
                  : undefined
              }
            >
              <Field
                label="Judul"
                value={item.title}
                onChange={(v) =>
                  patch("contactPage", {
                    ...content.contactPage,
                    checklist: content.contactPage.checklist.map((x, j) =>
                      j === i ? { ...x, title: v } : x
                    ),
                  })
                }
              />
              <Field
                label="Penjelasan"
                textarea
                value={item.description}
                onChange={(v) =>
                  patch("contactPage", {
                    ...content.contactPage,
                    checklist: content.contactPage.checklist.map((x, j) =>
                      j === i ? { ...x, description: v } : x
                    ),
                  })
                }
              />
            </ItemBox>
          ))}
          <Field
            label="Catatan penutup"
            textarea
            value={content.contactPage.note}
            onChange={(v) =>
              patch("contactPage", { ...content.contactPage, note: v })
            }
          />
        </Section>

        {/* ═══ PAGE: UMUM ═══ */}
        <Section
          id="umum-contact"
          show={activePage === "umum"}
          title="Kontak & Media Sosial"
          description="Dipakai di semua halaman: tombol WhatsApp, footer, dan halaman kontak."
        >
          <div style={grid}>
            <Field
              label="Nomor WhatsApp"
              value={content.contact.whatsapp}
              onChange={(v) =>
                patch("contact", { ...content.contact, whatsapp: v })
              }
              placeholder="6281234567890"
              helper="Format internasional tanpa tanda +, contoh 62812… Bila dikosongkan, nomor WhatsApp resmi Ulemika tetap dipakai."
            />
            <Field
              label="Email"
              value={content.contact.email}
              onChange={(v) => patch("contact", { ...content.contact, email: v })}
              placeholder="halo@contoh.id"
            />
            <Field
              label="Instagram"
              value={content.contact.instagram}
              onChange={(v) =>
                patch("contact", { ...content.contact, instagram: v })
              }
              placeholder="https://www.instagram.com/ulemika.id"
            />
            <Field
              label="TikTok"
              value={content.contact.tiktok}
              onChange={(v) =>
                patch("contact", { ...content.contact, tiktok: v })
              }
              placeholder="https://www.tiktok.com/@ulemika.id"
            />
            <Field
              label="Alamat"
              optional
              value={content.contact.address}
              onChange={(v) =>
                patch("contact", { ...content.contact, address: v })
              }
            />
            <Field
              label="Jam operasional"
              optional
              value={content.contact.hours}
              onChange={(v) =>
                patch("contact", { ...content.contact, hours: v })
              }
              placeholder="Senin–Sabtu 09.00–21.00 WIB"
            />
          </div>
        </Section>
      </div>

      <div className="admin-cms-savebar">
        <span className="admin-p" style={{ margin: 0 }} role="status">
          {dirty
            ? "Ada perubahan belum disimpan (tanda • di tab halaman). Simpan sekali untuk semua halaman."
            : "Semua perubahan sudah tersimpan."}
        </span>
        <span style={{ display: "flex", gap: "0.75rem" }}>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void reload()}
            disabled={saving}
          >
            Muat Ulang
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={save}
            disabled={saving}
          >
            {saving ? "Menyimpan…" : "Simpan Semua Perubahan"}
          </button>
        </span>
      </div>
    </div>
  );
}

export default function LandingCmsPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-fade-in">
          <header className="admin-page-head">
            <div>
              <h1 className="admin-h1">Konten Website</h1>
              <p className="admin-p">Memuat editor halaman…</p>
            </div>
          </header>
        </div>
      }
    >
      <LandingCmsPageInner />
    </Suspense>
  );
}
