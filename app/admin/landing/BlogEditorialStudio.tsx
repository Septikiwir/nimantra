"use client";

import React, { useMemo, useRef, useState } from "react";
import { useToast } from "@/app/Toast";
import {
  ARTICLE_CATEGORIES,
  ARTICLE_COVER_IMAGES,
  EDITORIAL_TEMPLATES,
  SITE_URL,
  buildCmsImageMarkdown,
  formatIndonesianDate,
  parseCmsBlocks,
  parseInlineCms,
  resolveArticleCover,
  slugifyArticleTitle,
  toDateInputValue,
} from "@/lib/blog-seo";
import {
  buildArticleKeywordIndex,
  evaluateArticleSeoScore,
  type SeoKeywordIndexEntry,
} from "@/lib/seo-score";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import {
  DEFAULT_LANDING_CONTENT,
  type LandingBlogArticle,
  type LandingContent,
} from "@/lib/landing-content";
import {
  buildArticleJsonLd,
  resolveArticleSeo,
  richResultsTestUrl,
  validateCanonicalManual,
} from "@/lib/article-seo";
import {
  buildPublicLinkDirectory,
  filterInternalLinks,
  type InternalLinkItem,
} from "@/lib/internal-links";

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
  baselineArticles,
  contact,
  canEditIndexing,
  internalLinks,
  keywordIndex,
  onChange,
}: {
  blog: BlogState;
  savedSlugs: Set<string>;
  baselineArticles?: LandingBlogArticle[];
  contact?: LandingContent["contact"];
  canEditIndexing?: boolean;
  internalLinks?: InternalLinkItem[];
  /** Indeks tabrakan kata kunci semua konten terbit dari halaman induk. */
  keywordIndex?: SeoKeywordIndexEntry[];
  onChange: (next: BlogState) => void;
}) {
  const { showToast, toastNode, confirmDialog } = useToast();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [studioTab, setStudioTab] = useState<"write" | "preview">("write");
  const [railTab, setRailTab] = useState<"seo" | "audit" | "cover">("seo");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [onlyHiddenFromGoogle, setOnlyHiddenFromGoogle] = useState(false);
  const [canonicalAdvancedOpen, setCanonicalAdvancedOpen] = useState(false);
  const [jsonPreviewOpen, setJsonPreviewOpen] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);
  const ogFileRef = useRef<HTMLInputElement>(null);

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
  const [linkSearch, setLinkSearch] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkHref, setLinkHref] = useState("/katalog");

  const resolvedKeywordIndex = useMemo(
    () => keywordIndex ?? buildArticleKeywordIndex(blog.articles),
    [keywordIndex, blog.articles]
  );

  const resolvedInternalLinks = useMemo(
    () =>
      internalLinks ??
      buildPublicLinkDirectory({
        ...DEFAULT_LANDING_CONTENT,
        blog,
      }),
    [internalLinks, blog]
  );

  const filteredInternalLinks = useMemo(
    () => filterInternalLinks(resolvedInternalLinks, linkSearch).slice(0, 18),
    [resolvedInternalLinks, linkSearch]
  );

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

  async function handleUploadOgImage(file: File) {
    if (activeIndex < 0) return;
    // Peringatan rasio/ukuran dibaca dari berkas sebelum unggah; dimensi
    // tidak disimpan ke dokumen CMS.
    try {
      const bitmap = await createImageBitmap(file).catch(() => null);
      if (bitmap) {
        const ratio = bitmap.width / Math.max(1, bitmap.height);
        if (bitmap.width < 600 || bitmap.height < 315 || Math.abs(ratio - 1.91) > 0.35) {
          showToast(
            "warning",
            `Gambar ${bitmap.width}×${bitmap.height}px. Anjuran tampilan berbagi 1200×630px (rasio 1.91:1), minimum 600×315px.`
          );
        }
        bitmap.close();
      }
    } catch {
      // Abaikan bila browser tidak bisa membaca dimensi.
    }
    setUploadingOg(true);
    try {
      const publicUrl = await uploadImageToBlogFolder(file);
      if (!publicUrl) return;
      patchArticle(activeIndex, (prev) => ({ ...prev, ogImage: publicUrl }));
      showToast("success", "Gambar saat dibagikan berhasil diunggah.");
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal mengunggah gambar berbagi."
      );
    } finally {
      setUploadingOg(false);
      if (ogFileRef.current) ogFileRef.current.value = "";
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

  async function applyEditorialTemplate(templateId: string) {
    const tpl = EDITORIAL_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl || activeIndex < 0 || !activeArticle) return;
    if (
      activeArticle.body.trim().length > 40 &&
      !(await confirmDialog(
        "Ganti isi artikel saat ini dengan kerangka editorial tersebut?",
        { confirmLabel: "Ganti isi", danger: true }
      ))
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
    const seo = evaluateArticleSeoScore(activeArticle, activeIndex, {
      keywordIndex: resolvedKeywordIndex,
      selfId: `artikel:${activeIndex}:${activeArticle.slug}`,
    });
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
    const articleSeo = resolveArticleSeo(activeArticle, activeIndex);
    const articleJsonLd = buildArticleJsonLd(
      activeArticle,
      activeIndex,
      contact ?? DEFAULT_LANDING_CONTENT.contact
    );
    const canonicalCheck = validateCanonicalManual(
      activeArticle.canonicalManual,
      activeArticle.slug
    );
    const canonicalError = canonicalCheck.ok ? "" : canonicalCheck.error;
    const baselineArticle = baselineArticles?.find((a) => a.slug === activeArticle.slug);
    const canTestInGoogle =
      canViewLive &&
      Boolean(baselineArticle) &&
      JSON.stringify({ ...baselineArticle, updatedAt: undefined }) ===
        JSON.stringify({ ...activeArticle, updatedAt: undefined });
    const failedChecks = seo.checks.filter((c) => c.status === "gagal");
    const passedChecks = seo.checks.filter((c) => c.status !== "gagal");

    const handleQuickFixCheck = (checkId: string) => {
      if (checkId === "internal-links") {
        setStudioTab("write");
        setLinkPanelOpen(true);
        setPhotoPanelOpen(false);
        return;
      }
      if (checkId === "gambar-khusus") {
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
                <div style={{ display: "grid", gap: "0.4rem" }}>
                  <div className="flex items-center justify-between gap-2">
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
                <div style={{ display: "grid", gap: "0.4rem" }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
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
                  {canViewLive && (
                    <span className="admin-helper" style={{ color: "#b45309" }}>
                      Slug ini sudah terbit. Mengubahnya membuat alamat lama tidak ditemukan kecuali dibuatkan pengalihan (redirect) terpisah.
                    </span>
                  )}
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

                  <div className="admin-blog-editor-shell">
                    {/* Formatting Toolbar */}
                    <div className="admin-blog-toolbar" role="toolbar" aria-label="Alat format tulisan artikel">
                      <div className="admin-blog-tool-groups">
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
                          className="admin-blog-tool-btn admin-blog-tool-btn-square"
                          title="Teks tebal"
                          aria-label="Teks tebal"
                          onClick={() => insertTextAtCursor("", { wrap: ["**", "**"], placeholder: "teks penting" })}
                        >
                          <strong>B</strong>
                        </button>
                        <button
                          type="button"
                          className="admin-blog-tool-btn admin-blog-tool-btn-square"
                          title="Teks miring"
                          aria-label="Teks miring"
                          onClick={() => insertTextAtCursor("", { wrap: ["*", "*"], placeholder: "teks miring" })}
                        >
                          <em style={{ fontFamily: "Georgia, serif" }}>I</em>
                        </button>
                        <span className="admin-blog-tool-sep" aria-hidden="true" />
                        <button
                          type="button"
                          className="admin-blog-tool-btn"
                          title="Daftar poin"
                          onClick={() => insertTextAtCursor("- Poin pembahasan", { newLineBlock: true })}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="9" y1="6" x2="20" y2="6" />
                            <line x1="9" y1="12" x2="20" y2="12" />
                            <line x1="9" y1="18" x2="20" y2="18" />
                            <circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none" />
                            <circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
                            <circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none" />
                          </svg>
                          Poin
                        </button>
                        <button
                          type="button"
                          className="admin-blog-tool-btn"
                          title="Daftar bernomor"
                          onClick={() => insertTextAtCursor("1. Langkah pertama", { newLineBlock: true })}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="10" y1="6" x2="21" y2="6" />
                            <line x1="10" y1="12" x2="21" y2="12" />
                            <line x1="10" y1="18" x2="21" y2="18" />
                            <path d="M4 6h1v4" />
                            <path d="M4 10h2" />
                            <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
                          </svg>
                          Urutan
                        </button>
                        <button
                          type="button"
                          className="admin-blog-tool-btn"
                          title="Kotak sorotan / kutipan"
                          onClick={() => insertTextAtCursor("> Tips editorial: ", { newLineBlock: true })}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M10 11H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a4 4 0 0 1-4 4" />
                            <path d="M20 11h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a4 4 0 0 1-4 4" />
                          </svg>
                          Kutipan
                        </button>
                      </div>
                      <div className="admin-blog-tool-inserts">
                        <button
                          type="button"
                          className={`admin-blog-tool-btn admin-blog-tool-btn-accent ${linkPanelOpen ? "active" : ""}`}
                          aria-expanded={linkPanelOpen}
                          onClick={() => {
                            setLinkPanelOpen((v) => !v);
                            setPhotoPanelOpen(false);
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                          </svg>
                          Tautan SEO
                        </button>
                        <button
                          type="button"
                          className={`admin-blog-tool-btn admin-blog-tool-btn-accent ${photoPanelOpen ? "active" : ""}`}
                          aria-expanded={photoPanelOpen}
                          onClick={() => {
                            setPhotoPanelOpen((v) => !v);
                            setLinkPanelOpen(false);
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                          </svg>
                          + Foto
                        </button>
                      </div>
                    </div>

                  {/* Inline Link Builder Popover */}
                  {linkPanelOpen && (
                    <div className="admin-blog-popover">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-xs text-[#0b1b3a]">
                          Pemilih Tautan Internal (Cari Halaman / Adat / Artikel)
                        </strong>
                        <button
                          type="button"
                          className="text-xs text-slate-500 hover:text-slate-800 bg-transparent border-0 cursor-pointer"
                          onClick={() => setLinkPanelOpen(false)}
                        >
                          Tutup
                        </button>
                      </div>
                      <label className="grid gap-1">
                        <span className="admin-label">Cari Halaman Publik atau Artikel</span>
                        <input
                          className="admin-input"
                          placeholder="Ketik judul halaman, /harga, adat jawa, atau artikel..."
                          value={linkSearch}
                          onChange={(e) => setLinkSearch(e.target.value)}
                        />
                      </label>
                      <div
                        className="flex flex-col gap-1 max-h-44 overflow-y-auto border border-slate-200 rounded-lg p-1.5 bg-slate-50"
                        role="listbox"
                        aria-label="Daftar tautan internal Ulemika"
                      >
                        {filteredInternalLinks.map((preset) => (
                          <button
                            key={`${preset.group}-${preset.href}`}
                            type="button"
                            className="flex items-center justify-between gap-2 text-left px-2.5 py-1.5 rounded-md hover:bg-blue-50 bg-white border border-slate-100 cursor-pointer text-xs"
                            onClick={() => {
                              if (!linkLabel.trim()) setLinkLabel(preset.title);
                              setLinkHref(preset.href);
                            }}
                          >
                            <span className="font-semibold text-[#0b1b3a] truncate">
                              {preset.title}
                            </span>
                            <span className="text-[11px] text-slate-500 shrink-0">
                              {preset.group} · <code>{preset.href}</code>
                            </span>
                          </button>
                        ))}
                        {filteredInternalLinks.length === 0 && (
                          <span className="text-xs text-slate-500 px-2 py-2">
                            Tidak ada halaman yang cocok — kamu tetap bisa mengetik path manual di bawah.
                          </span>
                        )}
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

                    <div className="admin-blog-editor-footer">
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
                  </div>

                  {bodyImages.length > 0 && (
                    <div
                      style={{
                        display: "grid",
                        gap: "0.55rem",
                        paddingTop: "0.75rem",
                        borderTop: "1px solid var(--color-admin-border)",
                      }}
                    >
                      <span className="admin-helper">
                        {bodyImages.length} foto terpasang di isi artikel:
                      </span>
                      <div className="flex gap-3 flex-wrap">
                        {bodyImages.map((img, i) => (
                          <figure
                            key={`${img.src}-${i}`}
                            style={{ margin: 0, width: 120, display: "grid", gap: "0.3rem" }}
                          >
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
                            <figcaption className="admin-helper truncate" title={img.alt}>
                              {img.alt}
                            </figcaption>
                            <button
                              type="button"
                              className="admin-btn admin-btn-danger"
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
              <div className="admin-blog-seo-summary">
                <div className="admin-blog-seo-header">
                  <span className="text-xs font-bold uppercase tracking-wider text-admin-text-muted">
                    Ringkasan SEO
                  </span>
                  <div className="admin-blog-seo-score-wrap">
                    <span className={tone.badge} style={{ fontSize: "0.7rem", padding: "0.18rem 0.55rem" }}>
                      {seo.grade}
                    </span>
                    <span className="admin-blog-seo-score" style={{ color: tone.text }}>
                      {seo.score}
                      <small>/100</small>
                    </span>
                  </div>
                </div>
                <div className="admin-blog-meter-track" aria-hidden="true">
                  <div
                    className="admin-blog-meter-fill"
                    style={{ width: `${seo.score}%`, background: tone.bar }}
                  />
                </div>
                <div className="admin-blog-stat-grid">
                  {[
                    { label: "Kata", value: seo.stats.wordCount },
                    { label: "H2", value: seo.stats.h2Count },
                    { label: "Link", value: seo.stats.internalLinks },
                    { label: "FAQ", value: seo.stats.faqCount },
                  ].map((stat) => (
                    <div key={stat.label} className="admin-blog-stat-tile">
                      <span className="admin-blog-stat-val">{stat.value}</span>
                      <span className="admin-blog-stat-label">{stat.label}</span>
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
                                  {/* Mesin pencari */}
                  <div style={{ display: "grid", gap: "0.55rem", borderTop: "1px solid var(--color-admin-border)", paddingTop: "0.85rem" }}>
                    <span className="admin-label">Mesin pencari</span>
                    <label style={{ display: "flex", gap: "0.6rem", alignItems: "flex-start", cursor: canEditIndexing ? "pointer" : "not-allowed" }}>
                      <input
                        type="checkbox"
                        checked={activeArticle.showInSearch !== false}
                        disabled={!canEditIndexing}
                        onChange={async (e) => {
                          if (!e.target.checked) {
                            if (!(await confirmDialog("Artikel ini akan hilang dari hasil pencarian Google. Lanjutkan?", { confirmLabel: "Sembunyikan", danger: true }))) return;
                            patchArticle(activeIndex, (prev) => ({ ...prev, showInSearch: false, canonicalManual: undefined }));
                          } else {
                            patchArticle(activeIndex, (prev) => ({ ...prev, showInSearch: undefined }));
                          }
                        }}
                      />
                      <span>
                        <span className="text-xs font-semibold text-[#0b1b3a] block">Boleh tampil di hasil pencarian</span>
                        <span className="admin-helper">Artikel ini bisa ditemukan lewat Google.</span>
                      </span>
                    </label>
                    <label style={{ display: "flex", gap: "0.6rem", alignItems: "flex-start", cursor: canEditIndexing ? "pointer" : "not-allowed" }}>
                      <input
                        type="checkbox"
                        checked={activeArticle.followLinks !== false}
                        disabled={!canEditIndexing}
                        onChange={(e) =>
                          patchArticle(activeIndex, (prev) => ({
                            ...prev,
                            followLinks: e.target.checked ? undefined : false,
                          }))
                        }
                      />
                      <span>
                        <span className="text-xs font-semibold text-[#0b1b3a] block">Boleh mengikuti tautan di artikel</span>
                        <span className="admin-helper">Tautan di dalamnya ikut diperhitungkan.</span>
                      </span>
                    </label>
                    {!canEditIndexing && (
                      <span className="admin-helper">Hanya admin utama yang bisa mengubah pengaturan ini.</span>
                    )}
                    {activeArticle.showInSearch === false && (
                      <span className="admin-badge admin-badge-amber" style={{ justifySelf: "start" }}>
                        Tidak tampil di Google
                      </span>
                    )}
                  </div>

                  {/* Tampilan saat dibagikan */}
                  <div style={{ display: "grid", gap: "0.55rem", borderTop: "1px solid var(--color-admin-border)", paddingTop: "0.85rem" }}>
                    <span className="admin-label">Tampilan saat dibagikan</span>
                    <div style={{ border: "1px solid var(--color-admin-border)", borderRadius: 12, overflow: "hidden", background: "#fff" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={articleSeo.ogImage} alt={articleSeo.ogImageAlt} style={{ width: "100%", aspectRatio: "1.91 / 1", objectFit: "cover", display: "block" }} />
                      <div style={{ padding: "0.65rem 0.8rem", display: "grid", gap: "0.2rem" }}>
                        <span className="text-xs font-semibold text-[#0b1b3a]">{articleSeo.ogTitle || "Judul artikel"}</span>
                        <span className="admin-helper" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {articleSeo.ogDescription || "Deskripsi artikel akan tampil di sini."}
                        </span>
                        <span className="admin-helper">{SITE_URL.replace(/^https?:\/\//, "")}</span>
                      </div>
                    </div>
                    <span className="admin-helper">Kosongkan bila ingin mengikuti judul dan ringkasan artikel.</span>
                    <label style={{ display: "grid", gap: "0.35rem" }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="admin-label">Judul saat dibagikan</span>
                        <span className="admin-helper tabular-nums">{(activeArticle.ogTitle ?? "").length}/70</span>
                      </div>
                      <input
                        className="admin-input"
                        placeholder={articleSeo.metaTitle || "Otomatis ikuti judul"}
                        value={activeArticle.ogTitle ?? ""}
                        onChange={(e) => patchArticle(activeIndex, (prev) => ({ ...prev, ogTitle: e.target.value }))}
                      />
                    </label>
                    <label style={{ display: "grid", gap: "0.35rem" }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="admin-label">Deskripsi saat dibagikan</span>
                        <span className="admin-helper tabular-nums">{(activeArticle.ogDescription ?? "").length}/160</span>
                      </div>
                      <textarea
                        className="admin-input"
                        rows={2}
                        placeholder={articleSeo.metaDescription || "Otomatis ikuti ringkasan"}
                        value={activeArticle.ogDescription ?? ""}
                        onChange={(e) => patchArticle(activeIndex, (prev) => ({ ...prev, ogDescription: e.target.value }))}
                      />
                    </label>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      <input
                        ref={ogFileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        aria-label="Unggah gambar saat dibagikan"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadOgImage(file);
                        }}
                      />
                      <button type="button" className="admin-btn admin-btn-ghost" style={{ minHeight: 40, fontSize: "0.78rem" }} disabled={uploadingOg} onClick={() => ogFileRef.current?.click()}>
                        {uploadingOg ? "Mengunggah…" : "Unggah Gambar Berbagi"}
                      </button>
                      {activeArticle.ogImage && (
                        <button type="button" className="admin-btn admin-btn-ghost" style={{ minHeight: 40, fontSize: "0.78rem" }} onClick={() => patchArticle(activeIndex, (prev) => ({ ...prev, ogImage: "" }))}>
                          Ikuti Sampul
                        </button>
                      )}
                    </div>
                    <span className="admin-helper">Anjuran gambar 1200×630px, minimum 600×315px.</span>
                  </div>

                  {/* URL kanonis */}
                  <div style={{ display: "grid", gap: "0.55rem", borderTop: "1px solid var(--color-admin-border)", paddingTop: "0.85rem" }}>
                    <span className="admin-label">URL kanonis</span>
                    <code className="admin-helper" style={{ wordBreak: "break-all" }}>{articleSeo.canonicalUrl}</code>
                    <span className="admin-helper">Alamat resmi artikel ini di Google. Terisi otomatis. Domain utama: {SITE_URL} (diatur lewat konfigurasi server).</span>
                    {canEditIndexing && !canonicalAdvancedOpen && !activeArticle.canonicalManual && (
                      <button type="button" className="text-xs font-semibold text-[#0156fc] hover:underline bg-transparent border-0 p-0 cursor-pointer" style={{ justifySelf: "start" }} onClick={() => setCanonicalAdvancedOpen(true)}>
                        Isi alamat lengkap
                      </button>
                    )}
                    {(canonicalAdvancedOpen || activeArticle.canonicalManual) && (
                      <div style={{ display: "grid", gap: "0.45rem" }}>
                        <input
                          className="admin-input"
                          placeholder="https://contoh.com/blog/artikel-asli"
                          value={activeArticle.canonicalManual ?? ""}
                          disabled={!canEditIndexing}
                          aria-label="URL kanonis manual"
                          onChange={(e) => patchArticle(activeIndex, (prev) => ({ ...prev, canonicalManual: e.target.value }))}
                        />
                        {canonicalError ? (
                          <span className="admin-helper" style={{ color: "#b91c1c" }}>{canonicalError}</span>
                        ) : activeArticle.canonicalManual ? (
                          <span className="admin-helper" style={{ color: "#b45309" }}>
                            Artikel ini akan dianggap salinan dari alamat tersebut dan tidak tampil sendiri di Google.
                          </span>
                        ) : null}
                        {canEditIndexing && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-ghost"
                            style={{ minHeight: 36, fontSize: "0.78rem", justifySelf: "start" }}
                            onClick={() => {
                              patchArticle(activeIndex, (prev) => ({ ...prev, canonicalManual: undefined }));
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
                  <div style={{ display: "grid", gap: "0.55rem", borderTop: "1px solid var(--color-admin-border)", paddingTop: "0.85rem" }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="admin-label">Structured data (JSON-LD)</span>
                      <span className="admin-badge admin-badge-success">Otomatis</span>
                    </div>
                    <span className="admin-helper">
                      Data ini dibaca Google supaya artikelmu bisa tampil lebih lengkap di hasil pencarian. Dibuat otomatis dari isi artikel, tidak perlu diisi sendiri.
                    </span>
                    <ul className="admin-blog-seo-list">
                      {articleSeo.completeness.map((item) => (
                        <li key={item.id} className={item.passed ? "passed" : "pending"}>
                          <span className="seo-dot" aria-hidden="true">{item.passed ? "✓" : "!"}</span>
                          <div className="text-xs font-medium text-[#0b1b3a] min-w-0">{item.label}</div>
                        </li>
                      ))}
                    </ul>
                    {articleJsonLd ? (
                      <>
                        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                          <button type="button" className="admin-btn admin-btn-ghost" style={{ minHeight: 36, fontSize: "0.78rem" }} onClick={() => setJsonPreviewOpen((v) => !v)}>
                            {jsonPreviewOpen ? "Tutup Pratinjau JSON" : "Lihat Pratinjau JSON"}
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-ghost"
                            style={{ minHeight: 36, fontSize: "0.78rem" }}
                            onClick={() => {
                              void navigator.clipboard
                                ?.writeText(JSON.stringify(articleJsonLd, null, 2))
                                .then(() => showToast("success", "Structured data tersalin."))
                                .catch(() => showToast("error", "Gagal menyalin structured data."));
                            }}
                          >
                            Salin
                          </button>
                          {canTestInGoogle ? (
                            <a
                              href={richResultsTestUrl(`${SITE_URL}/blog/${activeArticle.slug}`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="admin-btn admin-btn-ghost"
                              style={{ minHeight: 36, fontSize: "0.78rem" }}
                            >
                              Uji di Google
                            </a>
                          ) : (
                            <button type="button" className="admin-btn admin-btn-ghost" style={{ minHeight: 36, fontSize: "0.78rem" }} disabled>
                              Uji di Google
                            </button>
                          )}
                        </div>
                        {!canTestInGoogle && (
                          <span className="admin-helper">Terbitkan dulu untuk menguji perubahan ini.</span>
                        )}
                        {jsonPreviewOpen && (
                          <pre style={{ maxHeight: 320, overflow: "auto", fontSize: 11, lineHeight: 1.5, background: "#0b1b3a", color: "#e2e8f0", borderRadius: 12, padding: "0.8rem", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                            {JSON.stringify(articleJsonLd, null, 2)}
                          </pre>
                        )}
                      </>
                    ) : (
                      <span className="admin-helper">
                        Artikel tidak boleh tampil di hasil pencarian, jadi structured data promosi dimatikan.
                      </span>
                    )}
                  </div>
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
                                check.id === "gambar-khusus") && (
                                <button
                                  type="button"
                                  className="text-[11px] font-semibold text-[#0156fc] hover:underline bg-transparent border-0 p-0 mt-1 cursor-pointer"
                                  onClick={() => handleQuickFixCheck(check.id)}
                                >
                                  {check.id === "internal-links"
                                    ? "Sisipkan tautan →"
                                    : check.id === "gambar-khusus"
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
      if (onlyHiddenFromGoogle && article.showInSearch !== false) return false;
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
          <label style={{ display: "flex", alignItems: "center", gap: "0.45rem", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={onlyHiddenFromGoogle}
              onChange={(e) => setOnlyHiddenFromGoogle(e.target.checked)}
            />
            <span className="text-xs font-semibold text-[#0b1b3a]">Tidak tampil di Google</span>
          </label>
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
        <div className="admin-blog-list-grid">
          {filteredArticles.map(({ article, idx }) => {
            const seo = evaluateArticleSeoScore(article, idx, {
              keywordIndex: resolvedKeywordIndex,
              selfId: `artikel:${idx}:${article.slug}`,
            });
            const tone = scoreTone(seo.score);
            const cover = resolveArticleCover(article, idx);
            const liveReady = Boolean(article.slug) && savedSlugs.has(article.slug);
            const readingMinutes = Math.max(1, Math.round(seo.stats.wordCount / 200));

            return (
              <article key={`${article.slug}-${idx}`} className="admin-card admin-blog-list-card">
                <div className="admin-blog-list-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cover} alt={article.coverAlt || article.title || "Sampul"} />
                  <div className="admin-blog-card-badges">
                    <div className="admin-blog-card-badges-left">
                      {idx === 0 && (
                        <span className="admin-badge admin-badge-amber">Unggulan</span>
                      )}
                      <span className="admin-badge admin-blog-card-cat-badge">
                        {article.category || "Panduan"}
                      </span>
                      {article.showInSearch === false && (
                        <span className="admin-badge admin-badge-amber">Tidak tampil di Google</span>
                      )}
                      {article.followLinks === false && (
                        <span className="admin-badge admin-badge-amber">Tautan tidak diikuti</span>
                      )}
                    </div>
                    <span className={tone.badge}>
                      SEO {seo.score}/100
                    </span>
                  </div>
                </div>
                <div className="admin-blog-card-body">
                  <div className="admin-blog-card-meta">
                    <span>{article.date || "Belum bertanggal"}</span>
                    <span>
                      {seo.stats.wordCount} kata · {seo.stats.h2Count} H2 · {readingMinutes} mnt
                    </span>
                  </div>
                  <h3 className="admin-blog-card-title">
                    {article.title || "(Artikel belum diberi judul)"}
                  </h3>
                  <p className="admin-blog-card-excerpt">
                    {article.excerpt || "Belum ada ringkasan meta description."}
                  </p>
                  <div className="admin-blog-card-slug-row">
                    <code className="admin-blog-card-slug">/blog/{article.slug}</code>
                    {article.focusKeyword && (
                      <span className="admin-blog-card-kw">KW: {article.focusKeyword}</span>
                    )}
                  </div>
                </div>
                <footer className="admin-blog-card-footer">
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary admin-blog-card-edit-btn"
                    onClick={() => {
                      setEditingIndex(idx);
                      setStudioTab("write");
                    }}
                  >
                    Edit Artikel
                  </button>
                  <div className="admin-blog-list-actions">
                    {idx > 0 && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-ghost admin-blog-card-btn"
                        onClick={() => promoteFeatured(idx)}
                        title="Jadikan artikel unggulan pertama di /blog"
                        aria-label="Jadikan artikel utama"
                      >
                        Utama
                      </button>
                    )}
                    {liveReady && (
                      <a
                        href={`/blog/${article.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-btn admin-btn-ghost admin-blog-card-btn"
                      >
                        Lihat
                      </a>
                    )}
                    {blog.articles.length > 1 && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-danger admin-blog-card-btn admin-blog-card-delete-btn"
                        onClick={() => removeArticle(idx)}
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
