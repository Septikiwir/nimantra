"use client";

import React, { useMemo, useRef, useState } from "react";
import { useToast } from "@/app/Toast";
import {
  ARTICLE_CATEGORIES,
  ARTICLE_COVER_IMAGES,
  EDITORIAL_TEMPLATES,
  SITE_URL,
  buildCmsImageMarkdown,
  evaluateArticleSeo,
  formatIndonesianDate,
  parseCmsBlocks,
  parseInlineCms,
  resolveArticleCover,
  slugifyArticleTitle,
  toDateInputValue,
} from "@/lib/blog-seo";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import type { LandingBlogArticle, LandingContent } from "@/lib/landing-content";

type BlogState = LandingContent["blog"];

function InlinePreview({ text }: { text: string }) {
  return (
    <>
      {parseInlineCms(text).map((token, idx) => {
        if (token.type === "bold") return <strong key={idx}>{token.text}</strong>;
        if (token.type === "italic") return <em key={idx}>{token.text}</em>;
        if (token.type === "link") {
          return (
            <span
              key={idx}
              className="underline decoration-[#0156fc] text-[#0156fc] font-medium"
              title={token.href}
            >
              {token.label}
            </span>
          );
        }
        return <React.Fragment key={idx}>{token.text}</React.Fragment>;
      })}
    </>
  );
}

function scoreTone(score: number): {
  badge: string;
  bar: string;
  text: string;
} {
  if (score >= 80) {
    return {
      badge: "admin-badge admin-badge-success",
      bar: "#15803d",
      text: "#15803d",
    };
  }
  if (score >= 60) {
    return {
      badge: "admin-badge admin-badge-amber",
      bar: "#d97706",
      text: "#b45309",
    };
  }
  return {
    badge: "admin-badge admin-badge-danger",
    bar: "#dc2626",
    text: "#b91c1c",
  };
}

export default function BlogEditorialStudio({
  blog,
  savedSlugs,
  onChange,
}: {
  blog: BlogState;
  savedSlugs: Set<string>;
  onChange: (next: BlogState) => void;
}) {
  const { showToast, toastNode } = useToast();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [studioTab, setStudioTab] = useState<"write" | "preview">("write");
  const [railTab, setRailTab] = useState<"seo" | "audit" | "cover">("seo");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua");

  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const bodyFocusedRef = useRef(false);
  const bodyFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const [photoPanelOpen, setPhotoPanelOpen] = useState(false);
  const [photoAlt, setPhotoAlt] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploadingBodyPhoto, setUploadingBodyPhoto] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [linkPanelOpen, setLinkPanelOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkHref, setLinkHref] = useState("/katalog");

  const categories = useMemo(() => {
    const unique = new Set<string>(ARTICLE_CATEGORIES);
    for (const a of blog.articles) {
      if (a.category.trim()) unique.add(a.category.trim());
    }
    return ["Semua", ...Array.from(unique)];
  }, [blog.articles]);

  const activeArticle =
    editingIndex !== null && blog.articles[editingIndex]
      ? blog.articles[editingIndex]
      : null;

  const activeIndex = editingIndex !== null && activeArticle ? editingIndex : -1;

  function patchArticle(index: number, updater: (prev: LandingBlogArticle) => LandingBlogArticle) {
    onChange({
      ...blog,
      articles: blog.articles.map((item, idx) => (idx === index ? updater(item) : item)),
    });
  }

  function createArticle() {
    if (blog.articles.length >= 24) {
      showToast("warning", "Batas maksimal 24 artikel tercapai.");
      return;
    }
    let counter = blog.articles.length + 1;
    let candidateSlug = `artikel-baru-${counter}`;
    const existing = new Set(blog.articles.map((a) => a.slug));
    while (existing.has(candidateSlug)) {
      counter += 1;
      candidateSlug = `artikel-baru-${counter}`;
    }
    const todayId = formatIndonesianDate(new Date());
    const draft: LandingBlogArticle = {
      slug: candidateSlug,
      category: "Panduan",
      title: "",
      excerpt: "",
      date: todayId,
      body: "",
      authorName: "Tim Editorial Ulemika",
    };
    const nextArticles = [...blog.articles, draft];
    onChange({ ...blog, articles: nextArticles });
    setEditingIndex(nextArticles.length - 1);
    setStudioTab("write");
    setPhotoPanelOpen(false);
    setLinkPanelOpen(false);
  }

  function promoteFeatured(index: number) {
    if (index <= 0 || index >= blog.articles.length) return;
    const picked = blog.articles[index];
    const next = [picked, ...blog.articles.filter((_, idx) => idx !== index)];
    onChange({ ...blog, articles: next });
    if (editingIndex === index) setEditingIndex(0);
    showToast("success", `"${picked.title || picked.slug}" dipindah menjadi artikel unggulan pertama.`);
  }

  function removeArticle(index: number) {
    if (blog.articles.length <= 1) {
      showToast("warning", "Sisakan minimal 1 artikel di blog.");
      return;
    }
    onChange({
      ...blog,
      articles: blog.articles.filter((_, idx) => idx !== index),
    });
    if (editingIndex === index) setEditingIndex(null);
    else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
  }

  function insertTextAtCursor(
    snippet: string,
    options?: { wrap?: [string, string]; placeholder?: string; newLineBlock?: boolean }
  ) {
    if (!activeArticle || activeIndex < 0) return;
    const textarea = bodyRef.current;
    const val = activeArticle.body;
    const start = bodyFocusedRef.current
      ? (textarea?.selectionStart ?? val.length)
      : val.length;
    const end = bodyFocusedRef.current ? (textarea?.selectionEnd ?? start) : start;
    const selected = val.slice(start, end);

    let inserted = snippet;
    if (options?.wrap) {
      const [prefix, suffix] = options.wrap;
      const inner = selected || options.placeholder || "teks";
      inserted = `${prefix}${inner}${suffix}`;
    } else if (options?.newLineBlock) {
      const needLeading = start > 0 && val[start - 1] !== "\n" ? "\n\n" : "";
      const needTrailing = end < val.length && val[end] !== "\n" ? "\n" : "";
      inserted = `${needLeading}${snippet}${needTrailing}`;
    }

    const next = val.slice(0, start) + inserted + val.slice(end);
    patchArticle(activeIndex, (prev) => ({ ...prev, body: next }));
    requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      bodyFocusedRef.current = true;
      const cursorPos = start + inserted.length;
      textarea.setSelectionRange(cursorPos, cursorPos);
    });
  }

  async function uploadImageToBlogFolder(file: File): Promise<string | null> {
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      showToast("warning", "Gambar harus format JPG, PNG, WebP, atau AVIF.");
      return null;
    }
    if (file.size === 0) {
      showToast("warning", "Berkas gambar kosong.");
      return null;
    }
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
      throw new Error(payload?.error || "Gagal mengunggah gambar.");
    }
    return String(payload.publicUrl);
  }

  async function handleUploadBodyPhoto(file: File) {
    if (activeIndex < 0) return;
    setUploadingBodyPhoto(true);
    try {
      const publicUrl = await uploadImageToBlogFolder(file);
      if (!publicUrl) return;
      const fallbackAlt = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();
      const markdown = buildCmsImageMarkdown({
        src: publicUrl,
        alt: photoAlt.trim() || fallbackAlt,
        caption: photoCaption.trim(),
      });
      insertTextAtCursor(markdown, { newLineBlock: true });
      setPhotoAlt("");
      setPhotoCaption("");
      setPhotoPanelOpen(false);
      showToast(
        "success",
        "Foto berhasil dikompresi WebP dan disisipkan ke isi artikel."
      );
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal mengunggah foto artikel."
      );
    } finally {
      setUploadingBodyPhoto(false);
      if (bodyFileRef.current) bodyFileRef.current.value = "";
    }
  }

  async function handleUploadCover(file: File) {
    if (activeIndex < 0) return;
    setUploadingCover(true);
    try {
      const publicUrl = await uploadImageToBlogFolder(file);
      if (!publicUrl) return;
      patchArticle(activeIndex, (prev) => ({
        ...prev,
        coverImage: publicUrl,
        coverAlt:
          prev.coverAlt?.trim() ||
          (prev.title ? `${prev.title} — panduan Ulemika` : "Sampul artikel Ulemika"),
      }));
      showToast("success", "Gambar sampul artikel berhasil diunggah.");
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal mengunggah gambar sampul."
      );
    } finally {
      setUploadingCover(false);
      if (coverFileRef.current) coverFileRef.current.value = "";
    }
  }

  function removeBodyImage(src: string) {
    if (!activeArticle || activeIndex < 0) return;
    const next = activeArticle.body
      .split("\n")
      .filter((line) => !line.includes(`](${src}`))
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    patchArticle(activeIndex, (prev) => ({ ...prev, body: next }));
    showToast("success", "Foto dihapus dari isi artikel.");
  }

  function applyEditorialTemplate(templateId: string) {
    const tpl = EDITORIAL_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl || activeIndex < 0 || !activeArticle) return;
    if (
      activeArticle.body.trim().length > 40 &&
      !window.confirm(
        "Ganti isi artikel saat ini dengan kerangka editorial tersebut?"
      )
    ) {
      return;
    }
    patchArticle(activeIndex, (prev) => ({
      ...prev,
      category: prev.category || tpl.category,
      title: prev.title.trim() ? prev.title : tpl.title,
      excerpt: prev.excerpt.trim() ? prev.excerpt : tpl.excerpt,
      focusKeyword: prev.focusKeyword?.trim() ? prev.focusKeyword : tpl.focusKeyword,
      body: tpl.body,
      slug:
        prev.slug.startsWith("artikel-baru-") || !prev.slug
          ? slugifyArticleTitle(prev.title.trim() || tpl.title) || prev.slug
          : prev.slug,
    }));
    showToast("success", `Kerangka "${tpl.label}" diterapkan.`);
  }

  // ════════════════════════════════════════════════════════════════
  // VIEW 2: FOCUSED EDITORIAL STUDIO (LEFT WRITING + RIGHT SEO RAIL)
  // ════════════════════════════════════════════════════════════════
  if (activeArticle && activeIndex >= 0) {
    const seo = evaluateArticleSeo(activeArticle);
    const tone = scoreTone(seo.score);
    const coverSrc = resolveArticleCover(activeArticle, activeIndex);
    const parsedBlocks = parseCmsBlocks(activeArticle.body);
    const bodyImages = parsedBlocks.filter(
      (b): b is Extract<typeof b, { type: "image" }> => b.type === "image"
    );
    const effectiveTitle = (activeArticle.seoTitle || activeArticle.title || "Judul Artikel").trim();
    const effectiveDesc = (
      activeArticle.seoDescription ||
      activeArticle.excerpt ||
      "Ringkasan artikel akan tampil di hasil pencarian Google dan kartu pratinjau media sosial."
    ).trim();
    const duplicateSlug = blog.articles.some(
      (other, idx) => idx !== activeIndex && other.slug === activeArticle.slug
    );
    const canViewLive = Boolean(activeArticle.slug) && savedSlugs.has(activeArticle.slug);
    const failedChecks = seo.checks.filter((c) => !c.passed);
    const passedChecks = seo.checks.filter((c) => c.passed);

    const handleQuickFixCheck = (checkId: string) => {
      if (checkId === "internal-links") {
        setStudioTab("write");
        setLinkPanelOpen(true);
        setPhotoPanelOpen(false);
        return;
      }
      if (checkId === "media-alt") {
        setRailTab("cover");
        return;
      }
      setRailTab("seo");
    };

    return (
      <div className="admin-blog-studio">
        {toastNode}

        {/* Top Studio Bar */}
        <div className="admin-blog-studio-bar">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              style={{ minHeight: 40, padding: "0.4rem 0.9rem" }}
              onClick={() => setEditingIndex(null)}
            >
              ← Daftar Artikel
            </button>
            <span className="text-xs font-semibold text-admin-text-muted">
              Artikel #{activeIndex + 1}
              {activeIndex === 0 ? " (Unggulan Utama)" : ""}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className={tone.badge}>
              SEO {seo.score}/100 · {seo.grade}
            </span>
            <div className="admin-blog-mode-switch" role="tablist" aria-label="Mode editor artikel">
              <button
                type="button"
                role="tab"
                aria-selected={studioTab === "write"}
                className={`admin-blog-mode-btn ${studioTab === "write" ? "active" : ""}`}
                onClick={() => setStudioTab("write")}
              >
                Tulis
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={studioTab === "preview"}
                className={`admin-blog-mode-btn ${studioTab === "preview" ? "active" : ""}`}
                onClick={() => setStudioTab("preview")}
              >
                Pratinjau
              </button>
            </div>
            {canViewLive && (
              <a
                href={`/blog/${activeArticle.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-btn admin-btn-ghost"
                style={{ minHeight: 40, padding: "0.4rem 0.85rem", fontSize: "0.8rem" }}
              >
                Buka Artikel
              </a>
            )}
          </div>
        </div>

        <div className="admin-blog-studio-grid">
          {/* LEFT: Main Writing / Preview Column */}
          <div className="admin-card" style={{ padding: "1.35rem" }}>
            {studioTab === "write" ? (
              <div style={{ display: "grid", gap: "1.15rem" }}>
                {/* Headline H1 */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="blog-title-input" className="admin-label">
                      Judul Artikel (H1)
                    </label>
                    <span className="admin-helper tabular-nums">
                      {activeArticle.title.trim().length} karakter (ideal 45–65)
                    </span>
                  </div>
                  <input
                    id="blog-title-input"
                    className="admin-input admin-blog-headline-input"
                    placeholder="Contoh: Panduan Lengkap Memilih Tema Undangan Digital Minimalis"
                    value={activeArticle.title}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      patchArticle(activeIndex, (prev) => {
                        const shouldAutoSlug =
                          !savedSlugs.has(prev.slug) &&
                          (prev.slug.startsWith("artikel-baru-") ||
                            prev.slug === slugifyArticleTitle(prev.title));
                        return {
                          ...prev,
                          title: nextTitle,
                          slug: shouldAutoSlug
                            ? slugifyArticleTitle(nextTitle) || prev.slug
                            : prev.slug,
                        };
                      });
                    }}
                  />
                </div>

                {/* Slug & Permalink */}
                <div>
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                    <label htmlFor="blog-slug-input" className="admin-label">
                      Permalink / URL Slug
                    </label>
                    <button
                      type="button"
                      className="text-xs font-semibold text-[#0156fc] hover:underline bg-transparent border-0 cursor-pointer p-0"
                      onClick={() => {
                        const nextSlug = slugifyArticleTitle(activeArticle.title);
                        if (!nextSlug) {
                          showToast("warning", "Isi judul artikel terlebih dahulu.");
                          return;
                        }
                        patchArticle(activeIndex, (prev) => ({ ...prev, slug: nextSlug }));
                      }}
                    >
                      Buat dari judul
                    </button>
                  </div>
                  <div className="admin-blog-permalink-wrap">
                    <span className="admin-blog-permalink-prefix">{SITE_URL}/blog/</span>
                    <input
                      id="blog-slug-input"
                      className="admin-input admin-blog-permalink-input"
                      value={activeArticle.slug}
                      placeholder="panduan-memilih-undangan-digital"
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          slug: slugifyArticleTitle(e.target.value),
                        }))
                      }
                    />
                  </div>
                  {duplicateSlug && (
                    <span className="admin-helper" style={{ color: "#b91c1c" }}>
                      Peringatan: slug ini sudah dipakai artikel lain. Ubah agar URL unik.
                    </span>
                  )}
                </div>

                {/* Excerpt */}
                <label style={{ display: "grid", gap: "0.4rem" }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="admin-label">Ringkasan / Paragraf Pembuka</span>
                    <span className="admin-helper tabular-nums">
                      {activeArticle.excerpt.trim().length} karakter
                    </span>
                  </div>
                  <textarea
                    className="admin-input"
                    rows={3}
                    placeholder="Tulis ringkasan singkat isi artikel (tampil di kartu daftar blog & kotak intisari)..."
                    value={activeArticle.excerpt}
                    onChange={(e) =>
                      patchArticle(activeIndex, (prev) => ({
                        ...prev,
                        excerpt: e.target.value,
                      }))
                    }
                  />
                </label>

                {/* Editorial Body + Toolbar */}
                <div style={{ display: "grid", gap: "0.5rem" }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="admin-label">Konten Artikel</span>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Terapkan kerangka artikel SEO"
                        className="admin-input"
                        style={{
                          minHeight: 36,
                          padding: "0.3rem 0.65rem",
                          fontSize: "0.78rem",
                          width: "auto",
                        }}
                        value=""
                        onChange={(e) => {
                          if (e.target.value) applyEditorialTemplate(e.target.value);
                        }}
                      >
                        <option value="">+ Pakai Kerangka Artikel SEO</option>
                        {EDITORIAL_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Formatting Toolbar */}
                  <div className="admin-blog-toolbar" role="toolbar" aria-label="Alat format tulisan artikel">
                    <button
                      type="button"
                      className="admin-blog-tool-btn"
                      title="Subjudul utama (H2)"
                      onClick={() => insertTextAtCursor("## Subjudul Bagian", { newLineBlock: true })}
                    >
                      H2
                    </button>
                    <button
                      type="button"
                      className="admin-blog-tool-btn"
                      title="Sub-poin (H3)"
                      onClick={() => insertTextAtCursor("### Sub-poin", { newLineBlock: true })}
                    >
                      H3
                    </button>
                    <span className="admin-blog-tool-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className="admin-blog-tool-btn"
                      title="Teks tebal"
                      onClick={() => insertTextAtCursor("", { wrap: ["**", "**"], placeholder: "teks penting" })}
                    >
                      <strong>B</strong>
                    </button>
                    <button
                      type="button"
                      className="admin-blog-tool-btn"
                      title="Teks miring"
                      onClick={() => insertTextAtCursor("", { wrap: ["*", "*"], placeholder: "teks miring" })}
                    >
                      <em>I</em>
                    </button>
                    <span className="admin-blog-tool-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className="admin-blog-tool-btn"
                      title="Daftar poin"
                      onClick={() => insertTextAtCursor("- Poin pembahasan", { newLineBlock: true })}
                    >
                      • Poin
                    </button>
                    <button
                      type="button"
                      className="admin-blog-tool-btn"
                      title="Daftar bernomor"
                      onClick={() => insertTextAtCursor("1. Langkah pertama", { newLineBlock: true })}
                    >
                      1. Urutan
                    </button>
                    <button
                      type="button"
                      className="admin-blog-tool-btn"
                      title="Kotak sorotan / kutipan"
                      onClick={() => insertTextAtCursor("> Tips editorial: ", { newLineBlock: true })}
                    >
                      “ Kutipan
                    </button>
                    <span className="admin-blog-tool-sep" aria-hidden="true" />
                    <button
                      type="button"
                      className={`admin-blog-tool-btn ${linkPanelOpen ? "active" : ""}`}
                      aria-expanded={linkPanelOpen}
                      onClick={() => {
                        setLinkPanelOpen((v) => !v);
                        setPhotoPanelOpen(false);
                      }}
                    >
                      Tautan SEO
                    </button>
                    <button
                      type="button"
                      className={`admin-blog-tool-btn ${photoPanelOpen ? "active" : ""}`}
                      aria-expanded={photoPanelOpen}
                      onClick={() => {
                        setPhotoPanelOpen((v) => !v);
                        setLinkPanelOpen(false);
                      }}
                    >
                      + Foto
                    </button>
                  </div>

                  {/* Inline Link Builder Popover */}
                  {linkPanelOpen && (
                    <div className="admin-blog-popover">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-xs text-[#0b1b3a]">
                          Sisipkan Tautan Internal / Referensi
                        </strong>
                        <button
                          type="button"
                          className="text-xs text-slate-500 hover:text-slate-800 bg-transparent border-0 cursor-pointer"
                          onClick={() => setLinkPanelOpen(false)}
                        >
                          Tutup
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: "Katalog Tema", href: "/katalog" },
                          { label: "Program Vendor", href: "/vendor" },
                          { label: "Semua Blog", href: "/blog" },
                          { label: "Konsultasi WA", href: "/contact-us" },
                          ...blog.articles
                            .filter((a, idx) => idx !== activeIndex && Boolean(a.slug))
                            .slice(0, 3)
                            .map((a) => ({
                              label: a.title ? a.title.slice(0, 26) : a.slug,
                              href: `/blog/${a.slug}`,
                            })),
                        ].map((preset) => (
                          <button
                            key={preset.href}
                            type="button"
                            className="admin-cms-jump-chip"
                            onClick={() => {
                              if (!linkLabel.trim()) setLinkLabel(preset.label);
                              setLinkHref(preset.href);
                            }}
                          >
                            {preset.label} ({preset.href})
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <label className="grid gap-1">
                          <span className="admin-label">Teks Tautan</span>
                          <input
                            className="admin-input"
                            placeholder="Contoh: lihat katalog tema"
                            value={linkLabel}
                            onChange={(e) => setLinkLabel(e.target.value)}
                          />
                        </label>
                        <label className="grid gap-1">
                          <span className="admin-label">Tujuan (/path atau https://...)</span>
                          <input
                            className="admin-input"
                            placeholder="/katalog"
                            value={linkHref}
                            onChange={(e) => setLinkHref(e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className="admin-btn admin-btn-primary"
                          style={{ minHeight: 38, padding: "0.35rem 0.9rem" }}
                          onClick={() => {
                            const text = linkLabel.trim() || "baca selengkapnya";
                            const target = linkHref.trim() || "/katalog";
                            insertTextAtCursor(`[${text}](${target})`);
                            setLinkLabel("");
                            setLinkPanelOpen(false);
                          }}
                        >
                          Sisipkan Tautan
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Photo Upload Popover */}
                  {photoPanelOpen && (
                    <div className="admin-blog-popover">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-xs text-[#0b1b3a]">
                          Unggah Foto ke Isi Artikel (WebP otomatis)
                        </strong>
                        <button
                          type="button"
                          className="text-xs text-slate-500 hover:text-slate-800 bg-transparent border-0 cursor-pointer"
                          onClick={() => setPhotoPanelOpen(false)}
                        >
                          Tutup
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <label className="grid gap-1">
                          <span className="admin-label">Alt Text Foto (SEO)</span>
                          <input
                            className="admin-input"
                            placeholder="Contoh: Tampilan undangan minimalis Ulemika di ponsel"
                            value={photoAlt}
                            onChange={(e) => setPhotoAlt(e.target.value)}
                          />
                        </label>
                        <label className="grid gap-1">
                          <span className="admin-label">Caption Foto (opsional)</span>
                          <input
                            className="admin-input"
                            placeholder="Tampil di bawah gambar"
                            value={photoCaption}
                            onChange={(e) => setPhotoCaption(e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <input
                          ref={bodyFileRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          aria-label="Pilih foto untuk disisipkan ke artikel"
                          style={{ display: "none" }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadBodyPhoto(file);
                          }}
                        />
                        <button
                          type="button"
                          className="admin-btn admin-btn-primary"
                          style={{ minHeight: 38, padding: "0.35rem 0.9rem" }}
                          disabled={uploadingBodyPhoto}
                          onClick={() => bodyFileRef.current?.click()}
                        >
                          {uploadingBodyPhoto ? "Mengompresi & Mengunggah…" : "Pilih Gambar & Sisipkan"}
                        </button>
                        <span className="admin-helper">
                          JPG/PNG/WebP/AVIF — disimpan ke folder blog terenkripsi akun admin.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Body Textarea */}
                  <textarea
                    ref={bodyRef}
                    spellCheck={false}
                    className="admin-input admin-blog-body-input"
                    rows={18}
                    placeholder="Mulai tulis artikel di sini, atau pilih kerangka artikel SEO di kanan atas..."
                    value={activeArticle.body}
                    onChange={(e) =>
                      patchArticle(activeIndex, (prev) => ({
                        ...prev,
                        body: e.target.value,
                      }))
                    }
                    onFocus={() => {
                      bodyFocusedRef.current = true;
                    }}
                  />

                  <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-admin-text-muted">
                    <span>
                      Format: <code>## Subjudul</code>, <code>### Sub-poin</code>,{" "}
                      <code>**tebal**</code>, <code>*miring*</code>,{" "}
                      <code>[teks](/katalog)</code>, <code>- poin</code>,{" "}
                      <code>1. langkah</code>, <code>&gt; kutipan</code>
                    </span>
                    <span className="tabular-nums font-medium">
                      {seo.stats.wordCount} kata · ~{seo.stats.readingMinutes} mnt baca
                    </span>
                  </div>

                  {bodyImages.length > 0 && (
                    <div className="pt-2 border-t border-[var(--color-admin-border)]">
                      <span className="admin-helper block mb-2">
                        {bodyImages.length} foto terpasang di isi artikel:
                      </span>
                      <div className="flex gap-3 flex-wrap">
                        {bodyImages.map((img, i) => (
                          <figure key={`${img.src}-${i}`} style={{ margin: 0, width: 120 }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.src}
                              alt={img.alt}
                              style={{
                                width: 120,
                                height: 76,
                                objectFit: "cover",
                                borderRadius: 10,
                                border: "1px solid var(--color-admin-border)",
                              }}
                            />
                            <figcaption className="admin-helper truncate mt-1" title={img.alt}>
                              {img.alt}
                            </figcaption>
                            <button
                              type="button"
                              className="admin-btn admin-btn-danger mt-1"
                              style={{ minHeight: 32, padding: "0.2rem 0.5rem", fontSize: "0.72rem" }}
                              onClick={() => removeBodyImage(img.src)}
                            >
                              Hapus
                            </button>
                          </figure>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Editorial Live Preview */
              <article className="admin-blog-preview">
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className="admin-badge admin-badge-blue">
                    {activeArticle.category || "Panduan"}
                  </span>
                  <span className="text-xs text-admin-text-muted">
                    {activeArticle.date || "Belum diatur"} · {seo.stats.readingMinutes} menit baca
                  </span>
                </div>
                <h2 className="admin-blog-preview-title">
                  {activeArticle.title || "Judul Artikel Belum Diisi"}
                </h2>
                <p className="admin-blog-preview-lead">
                  {activeArticle.excerpt || "Ringkasan artikel belum diisi."}
                </p>
                <div className="admin-blog-preview-cover">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverSrc}
                    alt={activeArticle.coverAlt || activeArticle.title || "Sampul artikel"}
                  />
                </div>
                <div className="admin-blog-preview-body">
                  {parsedBlocks.length === 0 ? (
                    <p className="admin-p">Isi artikel masih kosong.</p>
                  ) : (
                    parsedBlocks.map((block, i) => {
                      if (block.type === "h2") return <h3 key={i} className="preview-h2">{block.text}</h3>;
                      if (block.type === "h3") return <h4 key={i} className="preview-h3">{block.text}</h4>;
                      if (block.type === "blockquote") {
                        return (
                          <blockquote key={i} className="preview-quote">
                            <p><InlinePreview text={block.text} /></p>
                          </blockquote>
                        );
                      }
                      if (block.type === "ul") {
                        return (
                          <ul key={i} className="preview-list">
                            {block.items.map((item, j) => (
                              <li key={j}><InlinePreview text={item} /></li>
                            ))}
                          </ul>
                        );
                      }
                      if (block.type === "ol") {
                        return (
                          <ol key={i} className="preview-list ordered">
                            {block.items.map((item, j) => (
                              <li key={j}><InlinePreview text={item} /></li>
                            ))}
                          </ol>
                        );
                      }
                      if (block.type === "image") {
                        return (
                          <figure key={i} className="preview-figure">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={block.src} alt={block.alt} />
                            {block.caption && <figcaption>{block.caption}</figcaption>}
                          </figure>
                        );
                      }
                      return (
                        <p key={i}>
                          <InlinePreview text={block.text} />
                        </p>
                      );
                    })
                  )}
                </div>
              </article>
            )}
          </div>

          {/* RIGHT RAIL: Unified Compact Tabbed Inspector */}
          <aside className="admin-blog-rail" aria-label="Asisten SEO & Pengaturan Artikel">
            <section className="admin-card" style={{ padding: "1.15rem", display: "grid", gap: "0.9rem" }}>
              {/* Compact SEO Score Header */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-admin-text-muted">
                    Ringkasan SEO
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={tone.badge} style={{ fontSize: "0.7rem", padding: "0.15rem 0.55rem" }}>
                      {seo.grade}
                    </span>
                    <span className="font-bold text-base tabular-nums" style={{ color: tone.text }}>
                      {seo.score}/100
                    </span>
                  </div>
                </div>
                <div className="admin-blog-meter-track" aria-hidden="true">
                  <div
                    className="admin-blog-meter-fill"
                    style={{ width: `${seo.score}%`, background: tone.bar }}
                  />
                </div>
                <div className="grid grid-cols-4 gap-1.5 mt-2.5 text-center">
                  {[
                    { label: "Kata", value: seo.stats.wordCount },
                    { label: "H2", value: seo.stats.h2Count },
                    { label: "Link", value: seo.stats.internalLinks },
                    { label: "Foto", value: seo.stats.bodyImages },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-lg py-1.5 px-1 bg-[#f7f5f2] border border-[var(--color-admin-border)]"
                    >
                      <div className="text-sm font-bold text-[#0b1b3a] tabular-nums leading-tight">
                        {stat.value}
                      </div>
                      <div className="text-[10px] font-semibold text-admin-text-muted uppercase">
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3 Inspector Tabs */}
              <div className="admin-blog-rail-tabs" role="tablist" aria-label="Panel pengaturan artikel">
                <button
                  type="button"
                  role="tab"
                  aria-selected={railTab === "seo"}
                  className={`admin-blog-rail-tab ${railTab === "seo" ? "active" : ""}`}
                  onClick={() => setRailTab("seo")}
                >
                  Meta &amp; Google
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={railTab === "audit"}
                  className={`admin-blog-rail-tab ${railTab === "audit" ? "active" : ""}`}
                  onClick={() => setRailTab("audit")}
                >
                  {failedChecks.length > 0 ? `Audit (${failedChecks.length})` : "Audit ✓"}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={railTab === "cover"}
                  className={`admin-blog-rail-tab ${railTab === "cover" ? "active" : ""}`}
                  onClick={() => setRailTab("cover")}
                >
                  Sampul &amp; Info
                </button>
              </div>

              {/* TAB 1: META SEO & SERP PREVIEW */}
              {railTab === "seo" && (
                <div style={{ display: "grid", gap: "0.85rem" }}>
                  <label style={{ display: "grid", gap: "0.35rem" }}>
                    <span className="admin-label">Focus Keyword Utama</span>
                    <input
                      className="admin-input"
                      placeholder="Contoh: undangan pernikahan digital"
                      value={activeArticle.focusKeyword ?? ""}
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          focusKeyword: e.target.value,
                        }))
                      }
                    />
                  </label>

                  <div className="admin-blog-serp">
                    <div className="serp-url">
                      {SITE_URL.replace(/^https?:\/\//, "")} › blog › {activeArticle.slug || "slug-artikel"}
                    </div>
                    <div className="serp-title">{effectiveTitle.slice(0, 68)}</div>
                    <div className="serp-desc">{effectiveDesc.slice(0, 165)}</div>
                  </div>

                  <label style={{ display: "grid", gap: "0.35rem" }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="admin-label">SEO Title (opsional)</span>
                      <span className="admin-helper tabular-nums">
                        {(activeArticle.seoTitle || activeArticle.title).length}/68
                      </span>
                    </div>
                    <input
                      className="admin-input"
                      placeholder={activeArticle.title || "Otomatis ikuti Judul Artikel"}
                      value={activeArticle.seoTitle ?? ""}
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          seoTitle: e.target.value,
                        }))
                      }
                    />
                  </label>

                  <label style={{ display: "grid", gap: "0.35rem" }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="admin-label">Meta Description SEO</span>
                      <span className="admin-helper tabular-nums">
                        {(activeArticle.seoDescription || activeArticle.excerpt).length}/165
                      </span>
                    </div>
                    <textarea
                      className="admin-input"
                      rows={3}
                      placeholder={
                        activeArticle.excerpt ||
                        "Otomatis ikuti Ringkasan jika dikosongkan"
                      }
                      value={activeArticle.seoDescription ?? ""}
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          seoDescription: e.target.value,
                        }))
                      }
                    />
                  </label>

                  <label style={{ display: "grid", gap: "0.35rem" }}>
                    <span className="admin-label">Tag Kata Kunci Tambahan</span>
                    <input
                      className="admin-input"
                      placeholder="rsvp online, amplop qris, tips wedding"
                      value={(activeArticle.keywords ?? []).join(", ")}
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          keywords: e.target.value
                            .split(",")
                            .map((k) => k.trim())
                            .filter(Boolean)
                            .slice(0, 12),
                        }))
                      }
                    />
                    <span className="admin-helper">Pisahkan dengan koma (maks 12 tag).</span>
                  </label>
                </div>
              )}

              {/* TAB 2: SEO AUDIT CHECKLIST */}
              {railTab === "audit" && (
                <div style={{ display: "grid", gap: "0.85rem" }}>
                  {failedChecks.length > 0 && (
                    <div style={{ display: "grid", gap: "0.45rem" }}>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                        Perlu Optimasi ({failedChecks.length})
                      </div>
                      <ul className="admin-blog-seo-list">
                        {failedChecks.map((check) => (
                          <li key={check.id} className="pending">
                            <span className="seo-dot" aria-hidden="true">!</span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[#0b1b3a]">
                                {check.label}
                              </div>
                              <div className="text-[11px] text-admin-text-sub leading-snug mt-0.5">
                                {check.tip}
                              </div>
                              {(check.id.startsWith("kw-") ||
                                check.id === "title-len" ||
                                check.id === "desc-len" ||
                                check.id === "internal-links" ||
                                check.id === "media-alt") && (
                                <button
                                  type="button"
                                  className="text-[11px] font-semibold text-[#0156fc] hover:underline bg-transparent border-0 p-0 mt-1 cursor-pointer"
                                  onClick={() => handleQuickFixCheck(check.id)}
                                >
                                  {check.id === "internal-links"
                                    ? "Sisipkan tautan →"
                                    : check.id === "media-alt"
                                      ? "Atur sampul & alt →"
                                      : "Lengkapi di Meta SEO →"}
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {passedChecks.length > 0 && (
                    <div style={{ display: "grid", gap: "0.45rem" }}>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Sudah Terpenuhi ({passedChecks.length})
                      </div>
                      <ul className="admin-blog-seo-list">
                        {passedChecks.map((check) => (
                          <li key={check.id} className="passed">
                            <span className="seo-dot" aria-hidden="true">✓</span>
                            <div className="text-xs font-medium text-[#0b1b3a] min-w-0">
                              {check.label}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: COVER IMAGE & PUBLISHING INFO */}
              {railTab === "cover" && (
                <div style={{ display: "grid", gap: "0.85rem" }}>
                  <div className="admin-blog-cover-box">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverSrc}
                      alt={activeArticle.coverAlt || activeArticle.title || "Sampul"}
                    />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      ref={coverFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      aria-label="Unggah gambar sampul artikel"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadCover(file);
                      }}
                    />
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost flex-1"
                      style={{ minHeight: 40, fontSize: "0.78rem" }}
                      disabled={uploadingCover}
                      onClick={() => coverFileRef.current?.click()}
                    >
                      {uploadingCover ? "Mengunggah…" : "Unggah Sampul"}
                    </button>
                    {activeArticle.coverImage && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-ghost"
                        style={{ minHeight: 40, fontSize: "0.78rem" }}
                        onClick={() =>
                          patchArticle(activeIndex, (prev) => ({
                            ...prev,
                            coverImage: "",
                          }))
                        }
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div>
                    <span className="admin-helper block mb-1.5">
                      Atau pilih ilustrasi bawaan:
                    </span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {ARTICLE_COVER_IMAGES.map((preset) => {
                        const chosen = activeArticle.coverImage === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-label={`Pilih sampul ${preset}`}
                            aria-pressed={chosen}
                            onClick={() =>
                              patchArticle(activeIndex, (prev) => ({
                                ...prev,
                                coverImage: preset,
                              }))
                            }
                            style={{
                              padding: 0,
                              borderRadius: 8,
                              overflow: "hidden",
                              border: chosen
                                ? "2px solid #0156fc"
                                : "1px solid var(--color-admin-border)",
                              cursor: "pointer",
                              aspectRatio: "16/10",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={preset}
                              alt=""
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <label style={{ display: "grid", gap: "0.35rem" }}>
                    <span className="admin-label">Alt Text Gambar Sampul</span>
                    <input
                      className="admin-input"
                      placeholder="Contoh: Ilustrasi tema undangan pernikahan minimalis"
                      value={activeArticle.coverAlt ?? ""}
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          coverAlt: e.target.value,
                        }))
                      }
                    />
                  </label>

                  <hr style={{ border: 0, borderTop: "1px solid var(--color-admin-border)", margin: "0.2rem 0" }} />

                  <label style={{ display: "grid", gap: "0.35rem" }}>
                    <span className="admin-label">Kategori</span>
                    <input
                      list="blog-category-options"
                      className="admin-input"
                      value={activeArticle.category}
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          category: e.target.value,
                        }))
                      }
                    />
                    <datalist id="blog-category-options">
                      {ARTICLE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat} />
                      ))}
                    </datalist>
                  </label>
                  <div style={{ display: "grid", gap: "0.35rem" }}>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="blog-date-picker" className="admin-label">
                        Tanggal Publikasi
                      </label>
                      <button
                        type="button"
                        className="text-xs font-semibold text-[#0156fc] hover:underline bg-transparent border-0 cursor-pointer p-0"
                        onClick={() =>
                          patchArticle(activeIndex, (prev) => ({
                            ...prev,
                            date: formatIndonesianDate(new Date()),
                          }))
                        }
                      >
                        Hari ini
                      </button>
                    </div>
                    <input
                      id="blog-date-picker"
                      type="date"
                      className="admin-input"
                      value={toDateInputValue(activeArticle.date)}
                      onChange={(e) => {
                        const formatted = e.target.value
                          ? formatIndonesianDate(e.target.value)
                          : "";
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          date: formatted,
                        }));
                      }}
                    />
                    <span className="admin-helper">
                      Tampil di publik: <strong>{activeArticle.date || "—"}</strong>
                    </span>
                  </div>
                  <label style={{ display: "grid", gap: "0.35rem" }}>
                    <span className="admin-label">Penulis (Byline)</span>
                    <input
                      className="admin-input"
                      placeholder="Tim Editorial Ulemika"
                      value={activeArticle.authorName ?? ""}
                      onChange={(e) =>
                        patchArticle(activeIndex, (prev) => ({
                          ...prev,
                          authorName: e.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════
  // VIEW 1: EDITORIAL LIST VIEW
  // ════════════════════════════════════════════════════════════════
  const filteredArticles = blog.articles
    .map((article, idx) => ({ article, idx }))
    .filter(({ article }) => {
      const catOk =
        categoryFilter === "Semua" ||
        article.category.trim().toLowerCase() === categoryFilter.toLowerCase();
      if (!catOk) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return `${article.title} ${article.category} ${article.slug} ${article.focusKeyword ?? ""}`
        .toLowerCase()
        .includes(q);
    });

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {toastNode}

      {/* Top Editorial Toolbar */}
      <div className="admin-card" style={{ padding: "1rem 1.15rem", display: "grid", gap: "0.85rem" }}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="admin-h2" style={{ fontSize: "1.02rem" }}>
              Studio Editorial Artikel ({blog.articles.length})
            </h2>
            <p className="admin-p">
              Tulis artikel dengan struktur heading SEO, pratinjau Google, dan gambar sampul. Artikel pertama menjadi unggulan di /blog.
            </p>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={createArticle}
            disabled={blog.articles.length >= 24}
          >
            + Tulis Artikel Baru
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="text"
              className="admin-input"
              placeholder="Cari judul, keyword, atau slug artikel…"
              aria-label="Cari artikel"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            className="admin-input"
            aria-label="Filter kategori artikel"
            style={{ width: "auto", minWidth: 160 }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "Semua" ? "Semua Kategori" : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Article Cards */}
      {filteredArticles.length === 0 ? (
        <div className="admin-card" style={{ padding: "2rem", textAlign: "center" }}>
          <p className="admin-p" style={{ marginBottom: 12 }}>
            Tidak ada artikel yang cocok dengan pencarian/kategori tersebut.
          </p>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => {
              setSearchQuery("");
              setCategoryFilter("Semua");
            }}
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "0.75rem" }}>
          {filteredArticles.map(({ article, idx }) => {
            const seo = evaluateArticleSeo(article);
            const tone = scoreTone(seo.score);
            const cover = resolveArticleCover(article, idx);
            const liveReady = Boolean(article.slug) && savedSlugs.has(article.slug);

            return (
              <article key={`${article.slug}-${idx}`} className="admin-card admin-blog-list-card">
                <div className="admin-blog-list-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cover} alt={article.coverAlt || article.title || "Sampul"} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    {idx === 0 && (
                      <span className="admin-badge admin-badge-amber">Unggulan Utama</span>
                    )}
                    <span className="admin-badge admin-badge-blue">
                      {article.category || "Panduan"}
                    </span>
                    <span className={tone.badge}>
                      SEO {seo.score}/100
                    </span>
                    {article.date && (
                      <span className="text-xs text-admin-text-muted">{article.date}</span>
                    )}
                  </div>
                  <h3 className="text-[15px] font-bold text-[#0b1b3a] leading-snug mb-1 truncate">
                    {article.title || "(Artikel belum diberi judul)"}
                  </h3>
                  <p className="text-xs text-admin-text-sub line-clamp-2 mb-2">
                    {article.excerpt || "Belum ada ringkasan meta description."}
                  </p>
                  <div className="flex items-center gap-3 flex-wrap text-[11px] text-admin-text-muted">
                    <code>/blog/{article.slug}</code>
                    <span>· {seo.stats.wordCount} kata</span>
                    <span>· {seo.stats.h2Count} subjudul</span>
                    {article.focusKeyword && <span>· Keyword: {article.focusKeyword}</span>}
                  </div>
                </div>
                <div className="admin-blog-list-actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    style={{ minHeight: 40, padding: "0.4rem 0.9rem", fontSize: "0.8rem" }}
                    onClick={() => {
                      setEditingIndex(idx);
                      setStudioTab("write");
                    }}
                  >
                    Edit Artikel
                  </button>
                  {idx > 0 && (
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost"
                      style={{ minHeight: 40, padding: "0.4rem 0.8rem", fontSize: "0.78rem" }}
                      onClick={() => promoteFeatured(idx)}
                      title="Jadikan artikel unggulan pertama di /blog"
                    >
                      Jadikan Utama
                    </button>
                  )}
                  {liveReady && (
                    <a
                      href={`/blog/${article.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-btn admin-btn-ghost"
                      style={{ minHeight: 40, padding: "0.4rem 0.8rem", fontSize: "0.78rem" }}
                    >
                      Lihat
                    </a>
                  )}
                  {blog.articles.length > 1 && (
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger"
                      style={{ minHeight: 40, padding: "0.4rem 0.8rem", fontSize: "0.78rem" }}
                      onClick={() => removeArticle(idx)}
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
