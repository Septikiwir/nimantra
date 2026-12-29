"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { adminFetch } from "@/lib/admin-client";
import { useToast } from "../../Toast";
import {
  countFaqWords,
  DEFAULT_LANDING_CONTENT,
  FAQ_IDEAL_MAX_WORDS,
  FAQ_IDEAL_MIN_WORDS,
  filterVisibleFaqs,
  type LandingContent,
} from "@/lib/landing-content";
import {
  CMS_PAGES,
  CMS_PAGE_CHANGE_EVENT,
  parseCmsPageId,
  type CmsPageId,
} from "@/lib/landing-cms-pages";
import {
  CATALOG_CATEGORIES,
  computeRoundedCompareAt,
  formatRupiah,
  getTemplateMeta,
  isCatalogCategory,
  photoRequirementLabel,
  resolveTemplateCategory,
  TEMPLATES,
  templateLabel,
  type CatalogCategory,
} from "@/lib/templates";
import AdatSeoPanel from "./AdatSeoPanel";
import BlogEditorialStudio from "./BlogEditorialStudio";
import PageSeoPanel from "./PageSeoPanel";
import { buildPublicSitemapEntries } from "@/lib/seo-schema";
import {
  buildSeoKeywordIndex,
  evaluateFixedPageSeoScore,
} from "@/lib/seo-score";
import {
  detectSensitiveChanges,
  type SensitiveChangeItem,
} from "@/lib/landing-versions";
import { buildPublicLinkDirectory, filterInternalLinks } from "@/lib/internal-links";
import { SITE_URL } from "@/lib/site-url";

type Notice = { type: "success" | "error"; text: string } | null;
type LoadResult = {
  data: LandingContent;
  saved: boolean;
  setupRequired?: boolean;
  updatedAt?: string | null;
  hasDraft?: boolean;
  draftData?: LandingContent | null;
  draftUpdatedAt?: string | null;
  draftUpdatedByEmail?: string | null;
  stage9SetupRequired?: boolean;
  canEditIndexing?: boolean;
};

type RevisionEntry = {
  id: string;
  actor_email: string;
  actor_role: string;
  action_type: "publish" | "restore";
  section_summary: string;
  created_at: string;
};

type SectionJumpItem = { id: string; label: string; count?: number };

const DEFAULT_OPEN_SECTIONS: Record<string, boolean> = {
  "landing-catalog-prices": true,
  "katalog-templates": true,
  "harga-copy": true,
  "contoh-copy": true,
  "adat-pages": true,
  "vendor-intro": true,
  "blog-articles": true,
  "about-story": true,
  "contact-main": true,
  "umum-contact": true,
};

const PAGE_SECTION_KEYS: Partial<Record<CmsPageId, string[]>> = {
  landing: [
    "landing-catalog-prices",
    "landing-packages",
    "landing-faqs",
    "landing-cta",
    "landing-seo",
  ],
  katalog: ["katalog-templates", "katalog-seo"],
  harga: ["harga-copy", "harga-faqs", "harga-seo"],
  contoh: ["contoh-copy", "contoh-seo"],
  adat: ["adat-pages"],
  vendor: [
    "vendor-intro",
    "vendor-paths",
    "vendor-highlights",
    "vendor-sections",
    "vendor-faqs",
    "vendor-seo",
  ],
  blog: ["blog-header", "blog-articles", "blog-seo"],
  about: ["about-story", "about-values", "about-sections", "about-seo"],
  contact: ["contact-main", "contact-seo"],
  kontak: ["kontak-seo"],
  umum: ["umum-contact", "umum-seo-teknis"],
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

function InternalLinkQuickCopy({ content }: { content: LandingContent }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [copiedHref, setCopiedHref] = useState<string | null>(null);
  const links = filterInternalLinks(buildPublicLinkDirectory(content), query).slice(0, 12);

  return (
    <div
      style={{
        border: "1px dashed var(--color-admin-border, #cbd5e1)",
        borderRadius: 10,
        padding: "0.7rem 0.9rem",
        background: "#f8fafc",
      }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#0b1b3a" }}>
          Pemilih Tautan Internal Cepat (salin format Markdown)
        </span>
        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          style={{ minHeight: 32, padding: "0.2rem 0.7rem", fontSize: "0.78rem" }}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Tutup Daftar Tautan" : "Cari & Salin Tautan Internal"}
        </button>
      </div>
      {open && (
        <div style={{ marginTop: "0.65rem", display: "grid", gap: "0.5rem" }}>
          <input
            className="admin-input"
            placeholder="Ketik judul halaman, adat, /harga, atau artikel blog..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div style={{ display: "grid", gap: "0.35rem", maxHeight: 200, overflowY: "auto" }}>
            {links.map((item) => (
              <button
                key={`${item.group}-${item.href}`}
                type="button"
                className="flex items-center justify-between gap-2 text-left px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:bg-blue-50 cursor-pointer text-xs"
                onClick={() => {
                  const md = `[${item.title}](${item.href})`;
                  void navigator.clipboard?.writeText(md);
                  setCopiedHref(item.href);
                }}
              >
                <span className="font-semibold text-[#0b1b3a] truncate">{item.title}</span>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {copiedHref === item.href ? "Tersalin!" : `${item.group} · ${item.href}`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function LandingCmsPageInner() {
  const searchParams = useSearchParams();
  const activePage = parseCmsPageId(searchParams.get("page"));

  const [content, setContent] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const { showToast } = useToast();
  useEffect(() => {
    if (notice) showToast(notice.type, notice.text);
  }, [notice, showToast]);
  const [setupRequired, setSetupRequired] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [baseline, setBaseline] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [templateQuery, setTemplateQuery] = useState("");
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<"Semua" | CatalogCategory>("Semua");
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    DEFAULT_OPEN_SECTIONS
  );
  const [hasDraft, setHasDraft] = useState(false);
  const [draftContent, setDraftContent] = useState<LandingContent | null>(null);
  const [draftUpdatedAt, setDraftUpdatedAt] = useState<string | null>(null);
  const [stage9SetupRequired, setStage9SetupRequired] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewLinkReady, setPreviewLinkReady] = useState<string | null>(null);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisionsLoading, setRevisionsLoading] = useState(false);
  const [revisions, setRevisions] = useState<RevisionEntry[]>([]);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [canEditIndexing, setCanEditIndexing] = useState(false);
  const [pendingSensitiveChanges, setPendingSensitiveChanges] = useState<
    SensitiveChangeItem[] | null
  >(null);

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
        setHasDraft(Boolean(result.hasDraft));
        setDraftContent(result.draftData ?? null);
        setDraftUpdatedAt(result.draftUpdatedAt ?? null);
        setStage9SetupRequired(Boolean(result.stage9SetupRequired));
        setCanEditIndexing(Boolean(result.canEditIndexing));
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
      setHasDraft(Boolean(result.hasDraft));
      setDraftContent(result.draftData ?? null);
      setDraftUpdatedAt(result.draftUpdatedAt ?? null);
      setStage9SetupRequired(Boolean(result.stage9SetupRequired));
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

  const loadRevisions = useCallback(async () => {
    setRevisionsLoading(true);
    try {
      const res = await adminFetch<{
        revisions: RevisionEntry[];
        setupRequired?: boolean;
      }>("/api/admin/landing/revisions");
      setRevisions(res.revisions ?? []);
      if (res.setupRequired) setStage9SetupRequired(true);
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memuat riwayat versi.",
      });
    } finally {
      setRevisionsLoading(false);
    }
  }, []);

  async function executePublish() {
    setSaving(true);
    setPendingSensitiveChanges(null);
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
      setHasDraft(false);
      setDraftContent(null);
      setDraftUpdatedAt(null);
      if (revisionsOpen) void loadRevisions();
      setNotice({
        type: "success",
        text: "Perubahan berhasil diterbitkan ke halaman publik dan dicatat ke riwayat versi.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menerbitkan konten website.",
      });
    } finally {
      setSaving(false);
    }
  }

  function requestPublish() {
    const sensitive = detectSensitiveChanges(baseline, content);
    if (sensitive.length > 0) {
      setPendingSensitiveChanges(sensitive);
      return;
    }
    void executePublish();
  }

  async function saveDraft() {
    setSavingDraft(true);
    setNotice(null);
    try {
      const result = await adminFetch<{
        ok: boolean;
        data: LandingContent;
        updatedAt: string;
      }>("/api/admin/landing/draft", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      setHasDraft(true);
      setDraftContent(result.data);
      setDraftUpdatedAt(result.updatedAt);
      setStage9SetupRequired(false);
      setNotice({
        type: "success",
        text: "Draf tersimpan tanpa mengubah tampilan publik. Klik Pratinjau untuk melihat hasilnya sebelum terbit.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan draf konten.",
      });
    } finally {
      setSavingDraft(false);
    }
  }

  async function discardDraft() {
    try {
      await adminFetch("/api/admin/landing/draft", { method: "DELETE" });
      setHasDraft(false);
      setDraftContent(null);
      setDraftUpdatedAt(null);
      setContent(baseline);
      setNotice({
        type: "success",
        text: "Draf dibuang dan editor dikembalikan ke versi terbit aktif.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error ? error.message : "Gagal membuang draf.",
      });
    }
  }

  async function openPreview() {
    setPreviewing(true);
    setNotice(null);
    setPreviewLinkReady(null);
    try {
      const result = await adminFetch<{ ok: boolean; previewUrl: string }>(
        "/api/admin/landing/preview",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, path: active.path }),
        }
      );
      setHasDraft(true);
      setDraftContent(content);
      setDraftUpdatedAt(new Date().toISOString());
      setPreviewLinkReady(result.previewUrl);
      const win = window.open(result.previewUrl, "_blank", "noopener");
      if (!win) {
        setNotice({
          type: "success",
          text: `Mode pratinjau aktif untuk ${result.previewUrl}. Izinkan pop-up atau klik tautan pratinjau di atas.`,
        });
      }
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal membuka pratinjau draf.",
      });
    } finally {
      setPreviewing(false);
    }
  }

  async function restoreRevision(rev: RevisionEntry) {
    setRestoringId(rev.id);
    setNotice(null);
    try {
      const result = await adminFetch<LoadResult>("/api/admin/landing/revisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revisionId: rev.id }),
      });
      setContent(result.data);
      setBaseline(result.data);
      setHasDraft(false);
      setDraftContent(null);
      setDraftUpdatedAt(null);
      void loadRevisions();
      setNotice({
        type: "success",
        text: `Berhasil memulihkan versi dari ${new Date(rev.created_at).toLocaleString("id-ID")}.`,
      });
    } catch (error) {
      setNotice({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memulihkan versi konten.",
      });
    } finally {
      setRestoringId(null);
    }
  }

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
  const dirty = !same(content, baseline);
  const active = CMS_PAGES.find((page) => page.id === activePage) ?? CMS_PAGES[0];

  useEffect(() => {
    if (!dirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  const visibleLandingFaqCount = filterVisibleFaqs(content.faqs).length;

  const sectionJumpItems: SectionJumpItem[] = (() => {
    if (activePage === "landing") {
      return [
        { id: "landing-catalog-prices", label: "Harga Katalog", count: CATALOG_CATEGORIES.length },
        { id: "landing-packages", label: "Paket Form & Simulator", count: content.packages.length },
        { id: "landing-faqs", label: "FAQ Beranda", count: visibleLandingFaqCount },
        { id: "landing-cta", label: "CTA Subhalaman" },
        { id: "landing-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "katalog") {
      return [
        { id: "katalog-templates", label: "Katalog Template", count: content.templates.length },
        { id: "katalog-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "harga") {
      return [
        { id: "harga-copy", label: "Header & Jawaban" },
        { id: "harga-faqs", label: "FAQ Harga", count: content.pricingPage.faqs.length },
        { id: "harga-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "contoh") {
      return [
        { id: "contoh-copy", label: "Header & Jawaban" },
        { id: "contoh-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "adat") {
      return [
        { id: "adat-pages", label: "Daftar Halaman Adat", count: content.adatPages.length },
      ];
    }
    if (activePage === "vendor") {
      return [
        { id: "vendor-intro", label: "Judul & Komisi" },
        { id: "vendor-paths", label: "Jalur & Kredit", count: content.partner.vendorPlans.length },
        { id: "vendor-highlights", label: "Sorotan", count: content.partner.highlights.length },
        { id: "vendor-sections", label: "Panduan", count: content.partner.sections.length },
        { id: "vendor-faqs", label: "FAQ Mitra", count: content.partner.faqs.length },
        { id: "vendor-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "about") {
      return [
        { id: "about-story", label: "Judul & Cerita" },
        { id: "about-values", label: "Nilai", count: content.about.values.length },
        { id: "about-sections", label: "Bagian Tambahan", count: content.about.sections.length },
        { id: "about-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "blog") {
      return [
        { id: "blog-header", label: "Judul Halaman" },
        { id: "blog-articles", label: "Artikel", count: content.blog.articles.length },
        { id: "blog-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "contact") {
      return [
        { id: "contact-main", label: "Hero Contact Us" },
        { id: "contact-seo", label: "Meta & Google" },
      ];
    }
    if (activePage === "kontak") {
      return [{ id: "kontak-seo", label: "Meta & Google" }];
    }
    if (activePage === "umum") {
      return [
        { id: "umum-contact", label: "Kontak & Sosmed" },
        { id: "umum-seo-teknis", label: "SEO Teknis" },
      ];
    }
    return [];
  })();

  const sitemapPreview = buildPublicSitemapEntries(content, null);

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
            {active.label}
            <span className="admin-cms-route-pill">
              {active.pathLabel ?? active.path}
            </span>
            <span className={`admin-badge ${dirty ? "admin-badge-amber" : "admin-badge-success"}`}>
              {dirty ? "Belum disimpan" : "Tersimpan"}
            </span>
          </h1>
          <p className="admin-p">{active.description}</p>
        </div>
        <div className="admin-head-actions">
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => {
              const nextOpen = !revisionsOpen;
              setRevisionsOpen(nextOpen);
              if (nextOpen) void loadRevisions();
            }}
          >
            {revisionsOpen ? "Tutup Riwayat" : "Riwayat Versi"}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void openPreview()}
            disabled={previewing || saving}
          >
            {previewing ? "Membuka Pratinjau…" : `Pratinjau ${active.label}`}
          </button>
          <a
            href={active.path}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-btn admin-btn-ghost"
          >
            Lihat Live
          </a>
          {dirty && (
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={requestPublish}
              disabled={saving}
            >
              {saving ? "Menerbitkan…" : "Terbitkan Perubahan"}
            </button>
          )}
        </div>
      </header>

      {hasDraft && (
        <div
          className="admin-alert"
          role="note"
          style={{
            background: "#eef4ff",
            borderColor: "#bfdbfe",
            color: "#1e3a8a",
          }}
        >
          <span>
            Ada <strong>draf tersimpan</strong>{" "}
            {draftUpdatedAt ? `(${new Date(draftUpdatedAt).toLocaleString("id-ID")})` : ""} yang belum diterbitkan ke publik.
            {previewLinkReady && (
              <>
                {" "}
                <a
                  href={previewLinkReady}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontWeight: 700, textDecoration: "underline", color: "#0156fc" }}
                >
                  Buka tab pratinjau ↗
                </a>
              </>
            )}
          </span>
          <span style={{ display: "inline-flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {draftContent && !same(content, draftContent) && (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() => {
                  setContent(draftContent);
                  setNotice({
                    type: "success",
                    text: "Draf dimuat ke editor. Periksa lalu klik Pratinjau atau Terbitkan Perubahan.",
                  });
                }}
              >
                Muat Draf ke Editor
              </button>
            )}
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              onClick={() => void discardDraft()}
            >
              Buang Draf
            </button>
          </span>
        </div>
      )}

      {revisionsOpen && (
        <section
          className="admin-card"
          aria-label="Riwayat versi konten website"
          style={{ padding: "1.15rem 1.35rem", marginBottom: "1rem" }}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
            <div>
              <h2 className="admin-h2" style={{ margin: 0, fontSize: "1rem" }}>
                Riwayat Versi Konten
              </h2>
              <p className="admin-p" style={{ margin: "0.2rem 0 0" }}>
                Setiap publikasi menyimpan snapshot otomatis agar aman dipulihkan satu klik.
              </p>
            </div>
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              onClick={() => void loadRevisions()}
              disabled={revisionsLoading}
            >
              {revisionsLoading ? "Memuat…" : "Segarkan"}
            </button>
          </div>
          {stage9SetupRequired ? (
            <p className="admin-p" style={{ margin: 0 }}>
              Jalankan migrasi <code>supabase/stage9_cms_revisions_and_inquiry.sql</code> untuk mengaktifkan penyimpanan draf &amp; riwayat versi.
            </p>
          ) : revisions.length === 0 ? (
            <p className="admin-p" style={{ margin: 0 }}>
              {revisionsLoading
                ? "Memuat daftar versi tersimpan…"
                : "Belum ada riwayat tersimpan. Snapshot pertama tercatat saat kamu menekan Terbitkan Perubahan."}
            </p>
          ) : (
            <div style={{ display: "grid", gap: "0.55rem", maxHeight: 320, overflowY: "auto" }}>
              {revisions.map((rev, idx) => (
                <div
                  key={rev.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                    padding: "0.7rem 0.9rem",
                    borderRadius: 10,
                    background: "#fbfcfe",
                    border: "1px solid var(--color-admin-border, #e3e9f5)",
                  }}
                >
                  <div style={{ minWidth: 220 }}>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="admin-badge admin-badge-blue">
                        {rev.action_type === "restore" ? "Pemulihan" : "Terbit"}
                      </span>
                      <strong style={{ fontSize: "0.86rem" }}>
                        {new Date(rev.created_at).toLocaleString("id-ID")}
                      </strong>
                      {idx === 0 && (
                        <span className="admin-badge admin-badge-success">Terbaru</span>
                      )}
                    </div>
                    <div className="admin-p" style={{ margin: "0.2rem 0 0", fontSize: "0.8rem" }}>
                      {rev.section_summary || "Perubahan konten"} · oleh{" "}
                      <code>{rev.actor_email || "admin"}</code> ({rev.actor_role || "admin"})
                    </div>
                  </div>
                  <button
                    type="button"
                    className="admin-btn admin-btn-ghost"
                    disabled={restoringId !== null}
                    onClick={() => void restoreRevision(rev)}
                  >
                    {restoringId === rev.id ? "Memulihkan…" : "Pulihkan Versi Ini"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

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
          {activeSectionKeys.length > 1 && (
            <button
              type="button"
              className="admin-cms-jump-chip ml-auto"
              onClick={toggleAllSections}
            >
              {allExpanded ? "Ringkaskan semua" : "Buka semua bagian"}
            </button>
          )}
        </nav>
      )}

      <div style={stack}>
        {/* ═══ PAGE: HARGA & BERANDA ═══ */}
        <Section
          id="landing-catalog-prices"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-catalog-prices")}
          onToggle={() => toggleSection("landing-catalog-prices")}
          title="1. Harga Katalog Tema per Kategori"
          badge={`${CATALOG_CATEGORIES.length} kategori`}
          description="Menentukan harga jual, harga coret, dan persentase diskon pada kartu katalog di Homepage (/) dan halaman /katalog."
        >
          {CATALOG_CATEGORIES.map((category: CatalogCategory) => {
            const entry = content.catalogPrices[category];
            const themeCount = content.templates.filter(
              (t) => resolveTemplateCategory(t) === category
            ).length;
            const hasDiscount = entry.discountPercent > 0 && entry.compareAt > entry.price;
            const roundedAutoCompareAt = computeRoundedCompareAt(
              entry.price,
              entry.discountPercent
            );

            const updatePriceField = (patchEntry: Partial<typeof entry>) =>
              patch("catalogPrices", {
                ...content.catalogPrices,
                [category]: { ...entry, ...patchEntry },
              });

            return (
              <div key={category} className="admin-price-card">
                <div className="admin-price-head">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-[15px] font-bold text-[#0b1b3a]">
                      {category}
                    </strong>
                    <span className="admin-badge admin-badge-blue">
                      {themeCount} tema
                    </span>
                  </div>
                  <div className="admin-price-preview">
                    {hasDiscount && (
                      <span className="admin-badge admin-badge-amber" style={{ fontSize: "0.7rem", padding: "0.12rem 0.5rem" }}>
                        DISC. {entry.discountPercent}%
                      </span>
                    )}
                    {hasDiscount && (
                      <s className="text-xs text-admin-text-muted tabular-nums">
                        {formatRupiah(entry.compareAt)}
                      </s>
                    )}
                    <strong className="text-sm text-[#0b1b3a] tabular-nums">
                      {formatRupiah(entry.price)}
                    </strong>
                  </div>
                </div>

                <div className="admin-price-grid">
                  <Field
                    label="Harga jual (Rp)"
                    value={String(entry.price)}
                    placeholder="99000"
                    helper={`Tampil: ${formatRupiah(entry.price)}`}
                    onChange={(v) => {
                      const nextPrice = Math.min(
                        50_000_000,
                        Number(v.replace(/[^0-9]/g, "")) || 0
                      );
                      updatePriceField({
                        price: nextPrice,
                        compareAt: computeRoundedCompareAt(
                          nextPrice,
                          entry.discountPercent
                        ),
                      });
                    }}
                  />
                  <Field
                    label="Diskon (%)"
                    value={String(entry.discountPercent)}
                    placeholder="20"
                    helper="Isi 0 untuk menyembunyikan diskon."
                    onChange={(v) => {
                      const nextDiscount = Math.min(
                        99,
                        Number(v.replace(/[^0-9]/g, "")) || 0
                      );
                      updatePriceField({
                        discountPercent: nextDiscount,
                        compareAt: computeRoundedCompareAt(
                          entry.price,
                          nextDiscount
                        ),
                      });
                    }}
                  />
                  <div style={{ display: "grid", gap: "0.4rem" }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="admin-label">Harga coret (Rp)</span>
                      {entry.discountPercent > 0 &&
                        entry.compareAt !== roundedAutoCompareAt && (
                          <button
                            type="button"
                            className="text-xs font-semibold text-[#0156fc] hover:underline bg-transparent border-0 cursor-pointer p-0"
                            onClick={() =>
                              updatePriceField({ compareAt: roundedAutoCompareAt })
                            }
                          >
                            Reset ({formatRupiah(roundedAutoCompareAt)})
                          </button>
                        )}
                    </div>
                    <input
                      className="admin-input"
                      value={String(entry.compareAt)}
                      placeholder="124000"
                      onChange={(e) =>
                        updatePriceField({
                          compareAt: Math.min(
                            50_000_000,
                            Number(e.target.value.replace(/[^0-9]/g, "")) || 0
                          ),
                        })
                      }
                    />
                    <span className="admin-helper">
                      Terisi &amp; digenapkan otomatis ke Rp1.000 saat harga/diskon diubah.
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </Section>

        <Section
          id="landing-packages"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-packages")}
          onToggle={() => toggleSection("landing-packages")}
          title="2. Pilihan Paket Form & Simulator"
          badge={`${content.packages.length} paket`}
          description="Ditampilkan pada dropdown Pilihan Paket di formulir konsultasi (/contact-us, /about-us, CTA beranda) serta simulator komisi di /vendor."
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
                      period: "untuk 1 undangan",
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
              title={`${pkg.name || `Paket ${i + 1}`} — ${pkg.price || "Rp 0"}`}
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
              <div className="admin-price-grid">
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
                  label="Harga tampil di dropdown"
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
                  label="Nominal angka simulator (Rp)"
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
                  helper="Angka murni untuk kalkulator estimasi komisi di halaman vendor."
                />
              </div>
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
                <span>Jadikan pilihan default di formulir</span>
              </label>
            </ItemBox>
          ))}
        </Section>

        <Section
          id="landing-faqs"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-faqs")}
          onToggle={() => toggleSection("landing-faqs")}
          title="3. FAQ Beranda & Schema FAQPage"
          badge={`${visibleLandingFaqCount}/${content.faqs.length} tampil`}
          description="Pertanyaan pembeli di halaman beranda sekaligus sumber otomatis schema FAQPage (teks tampil & JSON-LD selalu identik). Target jawaban ringkas 40–80 kata."
          action={
            content.faqs.length < 16 ? (
              <AddButton
                label="Tambah FAQ Beranda"
                onClick={() =>
                  patch("faqs", [
                    ...content.faqs,
                    {
                      category: "Pembuatan",
                      question: "",
                      answer: "",
                      visible: true,
                    },
                  ])
                }
              />
            ) : undefined
          }
        >
          <div className="admin-price-grid">
            <Field
              label="Judul seksi FAQ"
              value={content.homepageFaq.title}
              onChange={(v) =>
                patch("homepageFaq", { ...content.homepageFaq, title: v })
              }
            />
            <Field
              label="Subjudul seksi FAQ"
              value={content.homepageFaq.subtitle}
              onChange={(v) =>
                patch("homepageFaq", { ...content.homepageFaq, subtitle: v })
              }
            />
          </div>

          {content.faqs.map((faq, i) => {
            const wordCount = countFaqWords(faq.answer);
            const inIdealRange =
              wordCount >= FAQ_IDEAL_MIN_WORDS && wordCount <= FAQ_IDEAL_MAX_WORDS;
            const isVisible = faq.visible !== false;
            const wordBadgeText =
              wordCount === 0
                ? "Belum diisi"
                : inIdealRange
                  ? `${wordCount} kata · ideal 40–80 kata`
                  : wordCount < FAQ_IDEAL_MIN_WORDS
                    ? `${wordCount} kata · terlalu singkat (ideal 40–80)`
                    : `${wordCount} kata · terlalu panjang (ideal 40–80)`;

            const moveFaq = (delta: number) => {
              const target = i + delta;
              if (target < 0 || target >= content.faqs.length) return;
              const next = [...content.faqs];
              const [picked] = next.splice(i, 1);
              next.splice(target, 0, picked);
              patch("faqs", next);
            };

            return (
              <ItemBox
                key={`${i}-${faq.question.slice(0, 20)}`}
                collapsible
                defaultOpen={false}
                title={`${isVisible ? "Tampil" : "Tersembunyi"} · ${faq.question || `FAQ ${i + 1}`} (${wordCount} kata)`}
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
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    padding: "0.65rem 0.9rem",
                    borderRadius: 10,
                    background: "#ffffff",
                    border: "1px solid var(--color-admin-border, #e3e9f5)",
                  }}
                >
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.55rem",
                      cursor: "pointer",
                      fontSize: "0.84rem",
                      fontWeight: 600,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(e) =>
                        patch(
                          "faqs",
                          content.faqs.map((item, j) =>
                            j === i ? { ...item, visible: e.target.checked } : item
                          )
                        )
                      }
                    />
                    <span>Tampilkan di Beranda & Schema FAQPage</span>
                  </label>

                  <div style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                    <span
                      className={`admin-badge ${
                        inIdealRange ? "admin-badge-success" : "admin-badge-amber"
                      }`}
                    >
                      {wordBadgeText}
                    </span>
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost"
                      disabled={i === 0}
                      onClick={() => moveFaq(-1)}
                      aria-label={`Pindahkan FAQ ${i + 1} ke atas`}
                      style={{ minHeight: 34, padding: "0.25rem 0.65rem" }}
                    >
                      ↑ Naik
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost"
                      disabled={i === content.faqs.length - 1}
                      onClick={() => moveFaq(1)}
                      aria-label={`Pindahkan FAQ ${i + 1} ke bawah`}
                      style={{ minHeight: 34, padding: "0.25rem 0.65rem" }}
                    >
                      ↓ Turun
                    </button>
                  </div>
                </div>

                <div className="admin-price-grid">
                  <label style={{ display: "grid", gap: "0.4rem" }}>
                    <span className="admin-label">Kategori</span>
                    <select
                      className="admin-input"
                      value={faq.category}
                      onChange={(e) =>
                        patch(
                          "faqs",
                          content.faqs.map((item, j) =>
                            j === i ? { ...item, category: e.target.value } : item
                          )
                        )
                      }
                    >
                      <option value="Pembuatan">Pembuatan</option>
                      <option value="Fitur & Revisi">Fitur & Revisi</option>
                    </select>
                  </label>
                  <Field
                    label="Pertanyaan"
                    value={faq.question}
                    onChange={(v) =>
                      patch(
                        "faqs",
                        content.faqs.map((item, j) =>
                          j === i ? { ...item, question: v } : item
                        )
                      )
                    }
                  />
                </div>

                <Field
                  label="Jawaban langsung (ideal 40–80 kata agar mudah dikutip AI Overview)"
                  textarea
                  value={faq.answer}
                  helper={wordBadgeText}
                  onChange={(v) =>
                    patch(
                      "faqs",
                      content.faqs.map((item, j) =>
                        j === i ? { ...item, answer: v } : item
                      )
                    )
                  }
                />
              </ItemBox>
            );
          })}
        </Section>

        <Section
          id="landing-cta"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-cta")}
          onToggle={() => toggleSection("landing-cta")}
          title="4. Banner CTA Subhalaman"
          description="Panel ajakan biru besar di bagian bawah halaman Katalog, Blog, About Us, dan Contact Us."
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

        <Section
          id="landing-seo"
          show={activePage === "landing"}
          collapsible
          open={isSectionOpen("landing-seo")}
          onToggle={() => toggleSection("landing-seo")}
          title="5. Meta & Google (Beranda)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "landing").score}/100${content.pageSeo.landing.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, Open Graph, serta status indeks beranda utama."
        >
          <PageSeoPanel
            pageKey="landing"
            value={content.pageSeo.landing}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, landing: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: KATALOG ═══ */}
        <Section
          id="katalog-templates"
          show={activePage === "katalog"}
          collapsible
          open={isSectionOpen("katalog-templates")}
          onToggle={() => toggleSection("katalog-templates")}
          title="Katalog Template"
          badge={`${content.templates.length} template`}
          description="Atur nama jual, kategori, dan label tiap template yang tampil di Homepage dan /katalog."
          action={
            <Link
              href="/admin/landing?page=landing#landing-catalog-prices"
              className="admin-btn admin-btn-ghost"
            >
              Atur Harga per Kategori →
            </Link>
          }
        >
          <div style={grid}>
            <Field
              label="Cari template"
              value={templateQuery}
              onChange={setTemplateQuery}
              placeholder="Ketik nama template, contoh: Taman"
              helper="Klik nama template untuk mengubah nama jual, kategori, atau labelnya."
            />
            <label style={{ display: "grid", gap: "0.4rem" }}>
              <span className="admin-label">Saring per kategori</span>
              <select
                className="admin-input"
                value={templateCategoryFilter}
                aria-label="Saring template per kategori"
                onChange={(e) =>
                  setTemplateCategoryFilter(e.target.value as "Semua" | CatalogCategory)
                }
              >
                <option value="Semua">
                  Semua Kategori ({content.templates.length})
                </option>
                {CATALOG_CATEGORIES.map((cat) => {
                  const count = content.templates.filter(
                    (t) => resolveTemplateCategory(t) === cat
                  ).length;
                  return (
                    <option key={cat} value={cat}>
                      {cat} ({count})
                    </option>
                  );
                })}
              </select>
              <span className="admin-helper">
                Kategori menentukan tab filter dan tarif tema di katalog publik.
              </span>
            </label>
          </div>
          {content.templates
            .map((tpl, i) => ({
              tpl,
              i,
              category: resolveTemplateCategory(tpl),
            }))
            .filter(({ tpl, category }) => {
              const catMatch =
                templateCategoryFilter === "Semua" ||
                category === templateCategoryFilter;
              if (!catMatch) return false;
              const q = templateQuery.trim().toLowerCase();
              if (!q) return true;
              return `${tpl.name} ${templateLabel(tpl.version)} ${category}`
                .toLowerCase()
                .includes(q);
            })
            .map(({ tpl, i, category }) => {
              const meta = getTemplateMeta(tpl.version);
              const priceEntry = isCatalogCategory(category)
                ? content.catalogPrices[category]
                : null;
              const priceLabel = priceEntry ? formatRupiah(priceEntry.price) : "";
              const demoPath = `/demo/${tpl.version}`;
              const isOverridden =
                Boolean(meta?.category) && meta?.category !== category;
              const cardTitle = [
                tpl.name || templateLabel(tpl.version),
                category,
                priceLabel,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <ItemBox
                  key={tpl.version}
                  title={cardTitle}
                  collapsible
                  defaultOpen={false}
                >
                  <div className="admin-price-grid">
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
                    <label style={{ display: "grid", gap: "0.4rem" }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="admin-label">Kategori katalog</span>
                        {isOverridden && meta?.category && (
                          <button
                            type="button"
                            className="text-xs font-semibold text-[#0156fc] hover:underline bg-transparent border-0 cursor-pointer p-0"
                            onClick={() =>
                              patch(
                                "templates",
                                content.templates.map((t, j) =>
                                  j === i
                                    ? {
                                        ...t,
                                        category: isCatalogCategory(meta.category)
                                          ? meta.category
                                          : undefined,
                                      }
                                    : t
                                )
                              )
                            }
                          >
                            Default ({meta.category})
                          </button>
                        )}
                      </div>
                      <select
                        className="admin-input"
                        value={category}
                        aria-label={`Kategori template ${tpl.name || tpl.version}`}
                        onChange={(e) => {
                          const nextCat = e.target.value;
                          if (!isCatalogCategory(nextCat)) return;
                          patch(
                            "templates",
                            content.templates.map((t, j) =>
                              j === i ? { ...t, category: nextCat } : t
                            )
                          );
                        }}
                      >
                        {CATALOG_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat} — {formatRupiah(content.catalogPrices[cat].price)}
                          </option>
                        ))}
                      </select>
                      <span className="admin-helper">
                        Mengikuti harga &amp; filter tab {category}.
                      </span>
                    </label>
                    <Field
                      label="Label promo"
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
                      placeholder="Contoh: Populer atau Baru"
                      helper="Badge 'Baru' otomatis hanya untuk rilisan terbaru."
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1 text-xs text-admin-text-sub">
                    <span>
                      Sifat tema:{" "}
                      <strong>
                        {meta ? photoRequirementLabel(meta.photoRequirement) : "Standar"}
                      </strong>
                      {meta?.photoRequirement === "required"
                        ? " (khusus mode Dengan Foto)"
                        : meta?.photoRequirement === "none"
                          ? " (khusus mode Tanpa Foto)"
                          : " (mendukung Dengan Foto & Tanpa Foto)"}
                    </span>
                    <a
                      href={demoPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-btn admin-btn-ghost"
                      style={{ minHeight: 36, padding: "0.3rem 0.85rem", fontSize: "0.78rem" }}
                    >
                      Lihat Demo ({demoPath}) ↗
                    </a>
                  </div>
                </ItemBox>
              );
            })}
          {content.templates.every((tpl) => {
            const cat = resolveTemplateCategory(tpl);
            const catMatch =
              templateCategoryFilter === "Semua" ||
              cat === templateCategoryFilter;
            if (!catMatch) return true;
            const q = templateQuery.trim().toLowerCase();
            if (!q) return false;
            return !`${tpl.name} ${templateLabel(tpl.version)} ${cat}`
              .toLowerCase()
              .includes(q);
          }) && (
            <p className="admin-p">
              Tidak ada template yang cocok dengan pencarian dan filter kategori ini.
            </p>
          )}
        </Section>

        <Section
          id="katalog-seo"
          show={activePage === "katalog"}
          collapsible
          open={isSectionOpen("katalog-seo")}
          onToggle={() => toggleSection("katalog-seo")}
          title="Meta & Google (Katalog)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "katalog").score}/100${content.pageSeo.katalog.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, tampilan saat dibagikan, serta status indeks halaman /katalog."
        >
          <PageSeoPanel
            pageKey="katalog"
            value={content.pageSeo.katalog}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, katalog: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: HARGA (/harga) ═══ */}
        <Section
          id="harga-copy"
          show={activePage === "harga"}
          collapsible
          open={isSectionOpen("harga-copy")}
          onToggle={() => toggleSection("harga-copy")}
          title="1. Konten Utama Halaman /harga"
          description="Judul utama dan paragraf jawaban langsung agar /harga mudah dikutip AI Overview. Tarif 4 kategori otomatis diambil dari Harga & Beranda."
          action={
            <Link
              href="/admin/landing?page=landing#landing-catalog-prices"
              className="admin-btn admin-btn-ghost"
            >
              Edit Harga Kategori →
            </Link>
          }
        >
          <div className="admin-price-grid">
            <Field
              label="Eyebrow"
              value={content.pricingPage.eyebrow}
              onChange={(v) =>
                patch("pricingPage", { ...content.pricingPage, eyebrow: v })
              }
            />
            <Field
              label="Judul Perbandingan"
              value={content.pricingPage.comparisonTitle}
              onChange={(v) =>
                patch("pricingPage", { ...content.pricingPage, comparisonTitle: v })
              }
            />
          </div>
          <Field
            label="Judul H1 Halaman /harga"
            value={content.pricingPage.title}
            onChange={(v) =>
              patch("pricingPage", { ...content.pricingPage, title: v })
            }
          />
          <Field
            label="Paragraf Jawaban Langsung (AEO Summary Box)"
            textarea
            value={content.pricingPage.directAnswer}
            onChange={(v) =>
              patch("pricingPage", { ...content.pricingPage, directAnswer: v })
            }
          />
        </Section>

        <Section
          id="harga-faqs"
          show={activePage === "harga"}
          collapsible
          open={isSectionOpen("harga-faqs")}
          onToggle={() => toggleSection("harga-faqs")}
          title="2. FAQ Halaman /harga"
          badge={`${filterVisibleFaqs(content.pricingPage.faqs).length}/${content.pricingPage.faqs.length} tampil`}
          description="FAQ yang tampil di /harga dan terhubung ke schema FAQPage."
          action={
            content.pricingPage.faqs.length < 12 ? (
              <AddButton
                label="Tambah FAQ Harga"
                onClick={() =>
                  patch("pricingPage", {
                    ...content.pricingPage,
                    faqs: [
                      ...content.pricingPage.faqs,
                      { category: "Pembuatan", question: "", answer: "", visible: true },
                    ],
                  })
                }
              />
            ) : undefined
          }
        >
          <Field
            label="Judul seksi FAQ"
            value={content.pricingPage.faqTitle}
            onChange={(v) =>
              patch("pricingPage", { ...content.pricingPage, faqTitle: v })
            }
          />
          {content.pricingPage.faqs.map((faq, i) => {
            const wc = countFaqWords(faq.answer);
            const inIdeal = wc >= FAQ_IDEAL_MIN_WORDS && wc <= FAQ_IDEAL_MAX_WORDS;
            return (
              <ItemBox
                key={i}
                collapsible
                defaultOpen={false}
                title={`${faq.visible !== false ? "Tampil" : "Tersembunyi"} · ${faq.question || `FAQ Harga ${i + 1}`} (${wc} kata)`}
                onRemove={
                  content.pricingPage.faqs.length > 1
                    ? () =>
                        patch("pricingPage", {
                          ...content.pricingPage,
                          faqs: content.pricingPage.faqs.filter((_, j) => j !== i),
                        })
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={faq.visible !== false}
                      onChange={(e) =>
                        patch("pricingPage", {
                          ...content.pricingPage,
                          faqs: content.pricingPage.faqs.map((x, j) =>
                            j === i ? { ...x, visible: e.target.checked } : x
                          ),
                        })
                      }
                    />
                    <span>Tampilkan di /harga & Schema</span>
                  </label>
                  <span
                    className={`admin-badge ${
                      inIdeal ? "admin-badge-success" : "admin-badge-amber"
                    }`}
                  >
                    {wc} kata (ideal 40–80)
                  </span>
                </div>
                <Field
                  label="Pertanyaan"
                  value={faq.question}
                  onChange={(v) =>
                    patch("pricingPage", {
                      ...content.pricingPage,
                      faqs: content.pricingPage.faqs.map((x, j) =>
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
                    patch("pricingPage", {
                      ...content.pricingPage,
                      faqs: content.pricingPage.faqs.map((x, j) =>
                        j === i ? { ...x, answer: v } : x
                      ),
                    })
                  }
                />
              </ItemBox>
            );
          })}
        </Section>

        <Section
          id="harga-seo"
          show={activePage === "harga"}
          collapsible
          open={isSectionOpen("harga-seo")}
          onToggle={() => toggleSection("harga-seo")}
          title="3. Meta & Google (/harga)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "harga").score}/100${content.pageSeo.harga.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, Open Graph, serta status indeks halaman /harga."
        >
          <PageSeoPanel
            pageKey="harga"
            value={content.pageSeo.harga}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, harga: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: CONTOH (/contoh) ═══ */}
        <Section
          id="contoh-copy"
          show={activePage === "contoh"}
          collapsible
          open={isSectionOpen("contoh-copy")}
          onToggle={() => toggleSection("contoh-copy")}
          title="1. Konten Utama Halaman /contoh"
          description="Direktori 22 contoh undangan digital dan tautan langsung ke demo terindeks /demo/<template>."
        >
          <div className="admin-price-grid">
            <Field
              label="Eyebrow"
              value={content.examplesPage.eyebrow}
              onChange={(v) =>
                patch("examplesPage", { ...content.examplesPage, eyebrow: v })
              }
            />
            <Field
              label="Judul H1 Halaman /contoh"
              value={content.examplesPage.title}
              onChange={(v) =>
                patch("examplesPage", { ...content.examplesPage, title: v })
              }
            />
          </div>
          <Field
            label="Paragraf Jawaban Langsung"
            textarea
            value={content.examplesPage.directAnswer}
            onChange={(v) =>
              patch("examplesPage", { ...content.examplesPage, directAnswer: v })
            }
          />
        </Section>

        <Section
          id="contoh-seo"
          show={activePage === "contoh"}
          collapsible
          open={isSectionOpen("contoh-seo")}
          onToggle={() => toggleSection("contoh-seo")}
          title="2. Meta & Google (/contoh)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "contoh").score}/100${content.pageSeo.contoh.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, Open Graph, serta status indeks halaman /contoh."
        >
          <PageSeoPanel
            pageKey="contoh"
            value={content.pageSeo.contoh}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, contoh: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: HALAMAN ADAT (/undangan-digital-adat-*) ═══ */}
        <Section
          id="adat-pages"
          show={activePage === "adat"}
          collapsible
          open={isSectionOpen("adat-pages")}
          onToggle={() => toggleSection("adat-pages")}
          title="Panduan & Demo Undangan Adat Nusantara"
          badge={`${content.adatPages.filter((p) => p.published).length}/${content.adatPages.length} terbit`}
          description="Tiap daerah terhubung ke template live demo asli, contoh kalimat pembuka orisinal, istilah prosesi adat, FAQ, dan masuk otomatis ke sitemap."
        >
          <InternalLinkQuickCopy content={content} />
          {content.adatPages.map((adat, i) => (
            <ItemBox
              key={adat.slug}
              collapsible
              defaultOpen={i === 0}
              title={`${adat.published ? "Terbit" : "Nonaktif"} · ${adat.region} (/${adat.slug})`}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adat.published}
                    onChange={(e) =>
                      patch(
                        "adatPages",
                        content.adatPages.map((x, j) =>
                          j === i ? { ...x, published: e.target.checked } : x
                        )
                      )
                    }
                  />
                  <span>Terbitkan & masukkan ke Sitemap</span>
                </label>
                <a
                  href={`/${adat.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#0156fc] hover:underline"
                >
                  Buka /{adat.slug} ↗
                </a>
              </div>

              <div className="admin-price-grid">
                <Field
                  label="Nama Daerah Adat"
                  value={adat.region}
                  onChange={(v) =>
                    patch(
                      "adatPages",
                      content.adatPages.map((x, j) => (j === i ? { ...x, region: v } : x))
                    )
                  }
                />
                <label style={{ display: "grid", gap: "0.4rem" }}>
                  <span className="admin-label">Template Demo Terhubung</span>
                  <select
                    className="admin-input"
                    value={adat.templateId}
                    onChange={(e) =>
                      patch(
                        "adatPages",
                        content.adatPages.map((x, j) =>
                          j === i ? { ...x, templateId: e.target.value } : x
                        )
                      )
                    }
                  >
                    {TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {templateLabel(t.id)} ({t.category})
                      </option>
                    ))}
                  </select>
                </label>
                <Field
                  label="Focus Keyword"
                  value={adat.focusKeyword}
                  onChange={(v) =>
                    patch(
                      "adatPages",
                      content.adatPages.map((x, j) =>
                        j === i ? { ...x, focusKeyword: v } : x
                      )
                    )
                  }
                />
              </div>

              <div className="admin-price-grid">
                <Field
                  label="Meta Title"
                  value={adat.metaTitle}
                  helper={`${adat.metaTitle.length} karakter (target 50–65)`}
                  onChange={(v) =>
                    patch(
                      "adatPages",
                      content.adatPages.map((x, j) =>
                        j === i ? { ...x, metaTitle: v } : x
                      )
                    )
                  }
                />
                <Field
                  label="Judul H1 Halaman"
                  value={adat.title}
                  onChange={(v) =>
                    patch(
                      "adatPages",
                      content.adatPages.map((x, j) => (j === i ? { ...x, title: v } : x))
                    )
                  }
                />
              </div>

              <Field
                label="Meta Description"
                textarea
                value={adat.metaDescription}
                helper={`${adat.metaDescription.length} karakter (target 120–160)`}
                onChange={(v) =>
                  patch(
                    "adatPages",
                    content.adatPages.map((x, j) =>
                      j === i ? { ...x, metaDescription: v } : x
                    )
                  )
                }
              />

              <AdatSeoPanel
                value={adat}
                baselineValue={baseline.adatPages.find((x) => x.slug === adat.slug)}
                canEditIndexing={canEditIndexing}
                keywordIndex={buildSeoKeywordIndex(content)}
                onChange={(nextAdat) =>
                  patch(
                    "adatPages",
                    content.adatPages.map((x, j) => (j === i ? nextAdat : x))
                  )
                }
              />

              <Field
                label="Paragraf Jawaban Langsung"
                textarea
                value={adat.directAnswer}
                onChange={(v) =>
                  patch(
                    "adatPages",
                    content.adatPages.map((x, j) =>
                      j === i ? { ...x, directAnswer: v } : x
                    )
                  )
                }
              />

              <div className="admin-price-grid">
                <Field
                  label="Judul Contoh Kalimat Undangan"
                  value={adat.invitationSampleTitle}
                  onChange={(v) =>
                    patch(
                      "adatPages",
                      content.adatPages.map((x, j) =>
                        j === i ? { ...x, invitationSampleTitle: v } : x
                      )
                    )
                  }
                />
                <Field
                  label="Judul Seksi Prosesi Adat"
                  value={adat.processionTitle}
                  onChange={(v) =>
                    patch(
                      "adatPages",
                      content.adatPages.map((x, j) =>
                        j === i ? { ...x, processionTitle: v } : x
                      )
                    )
                  }
                />
              </div>

              <Field
                label="Teks Contoh Kalimat Undangan Orisinal"
                textarea
                value={adat.invitationSampleBody}
                onChange={(v) =>
                  patch(
                    "adatPages",
                    content.adatPages.map((x, j) =>
                      j === i ? { ...x, invitationSampleBody: v } : x
                    )
                  )
                }
              />

              <div style={{ display: "grid", gap: "0.6rem" }}>
                <span className="admin-label">Istilah & Urutan Prosesi Adat</span>
                {adat.processions.map((proc, pIdx) => (
                  <div
                    key={pIdx}
                    className="admin-price-grid"
                    style={{
                      padding: "0.7rem",
                      background: "#ffffff",
                      borderRadius: 10,
                      border: "1px solid var(--color-admin-border, #e3e9f5)",
                    }}
                  >
                    <Field
                      label={`Istilah ${pIdx + 1}`}
                      value={proc.term}
                      onChange={(v) =>
                        patch(
                          "adatPages",
                          content.adatPages.map((x, j) =>
                            j === i
                              ? {
                                  ...x,
                                  processions: x.processions.map((p, k) =>
                                    k === pIdx ? { ...p, term: v } : p
                                  ),
                                }
                              : x
                          )
                        )
                      }
                    />
                    <Field
                      label="Penjelasan"
                      value={proc.description}
                      onChange={(v) =>
                        patch(
                          "adatPages",
                          content.adatPages.map((x, j) =>
                            j === i
                              ? {
                                  ...x,
                                  processions: x.processions.map((p, k) =>
                                    k === pIdx ? { ...p, description: v } : p
                                  ),
                                }
                              : x
                          )
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </ItemBox>
          ))}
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

        <Section
          id="vendor-seo"
          show={activePage === "vendor"}
          collapsible
          open={isSectionOpen("vendor-seo")}
          onToggle={() => toggleSection("vendor-seo")}
          title="6. Meta & Google (Vendor)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "vendor").score}/100${content.pageSeo.vendor.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, dan pratinjau share untuk halaman /vendor."
        >
          <PageSeoPanel
            pageKey="vendor"
            value={content.pageSeo.vendor}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, vendor: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: BLOG ═══ */}
        <Section
          id="blog-header"
          show={activePage === "blog"}
          collapsible
          open={isSectionOpen("blog-header")}
          onToggle={() => toggleSection("blog-header")}
          title="1. Judul & Deskripsi Halaman Blog"
          description="Tampil di bagian paling atas halaman /blog."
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

        {activePage === "blog" && (
          <div id="blog-articles" style={{ scrollMarginTop: 84 }}>
            <BlogEditorialStudio
              blog={content.blog}
              savedSlugs={new Set(baseline.blog.articles.map((a) => a.slug))}
              baselineArticles={baseline.blog.articles}
              contact={content.contact}
              canEditIndexing={canEditIndexing}
              internalLinks={buildPublicLinkDirectory(content)}
              keywordIndex={buildSeoKeywordIndex(content)}
              onChange={(nextBlog) => patch("blog", nextBlog)}
            />
          </div>
        )}

        <Section
          id="blog-seo"
          show={activePage === "blog"}
          collapsible
          open={isSectionOpen("blog-seo")}
          onToggle={() => toggleSection("blog-seo")}
          title="2. Meta & Google (Halaman Daftar Blog)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "blog").score}/100${content.pageSeo.blog.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Pengaturan SEO untuk indeks utama /blog (SEO tiap artikel tetap diatur di dalam masing-masing editor artikel)."
        >
          <PageSeoPanel
            pageKey="blog"
            value={content.pageSeo.blog}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, blog: nextSeo })
            }
          />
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
              {i === 0 && <InternalLinkQuickCopy content={content} />}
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

        <Section
          id="about-seo"
          show={activePage === "about"}
          collapsible
          open={isSectionOpen("about-seo")}
          onToggle={() => toggleSection("about-seo")}
          title="4. Meta & Google (About Us)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "about").score}/100${content.pageSeo.about.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, dan Open Graph untuk halaman /about-us."
        >
          <PageSeoPanel
            pageKey="about"
            value={content.pageSeo.about}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, about: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: CONTACT ═══ */}
        <Section
          id="contact-main"
          show={activePage === "contact"}
          collapsible
          open={isSectionOpen("contact-main")}
          onToggle={() => toggleSection("contact-main")}
          title="Halaman Contact Us"
          description="Judul dan subjudul di bagian hero /contact-us. Saluran WhatsApp, email, dan media sosial diatur di tab Kontak & Sosmed."
        >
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
        </Section>

        <Section
          id="contact-seo"
          show={activePage === "contact"}
          collapsible
          open={isSectionOpen("contact-seo")}
          onToggle={() => toggleSection("contact-seo")}
          title="Meta & Google (Contact Us)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "contact").score}/100${content.pageSeo.contact.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, dan Open Graph untuk halaman /contact-us."
        >
          <PageSeoPanel
            pageKey="contact"
            value={content.pageSeo.contact}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, contact: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: KONTAK ═══ */}
        <Section
          id="kontak-seo"
          show={activePage === "kontak"}
          collapsible
          open={isSectionOpen("kontak-seo")}
          onToggle={() => toggleSection("kontak-seo")}
          title="Meta & Google (Kontak Admin)"
          badge={`SEO ${evaluateFixedPageSeoScore(content, "kontak").score}/100${content.pageSeo.kontak.noIndex ? " · Tidak tampil di Google" : ""}`}
          description="Atur Meta Title, Deskripsi, dan Open Graph untuk landing tautan bio /kontak. Isi halaman mengikuti fitur dan langkah beranda; saluran WhatsApp dan media sosial diatur di tab Kontak & Sosmed."
        >
          <PageSeoPanel
            pageKey="kontak"
            value={content.pageSeo.kontak}
            content={content}
            baselineContent={baseline}
            canEditIndexing={canEditIndexing}
            onChange={(nextSeo) =>
              patch("pageSeo", { ...content.pageSeo, kontak: nextSeo })
            }
          />
        </Section>

        {/* ═══ PAGE: UMUM ═══ */}
        <Section
          id="umum-contact"
          show={activePage === "umum"}
          collapsible
          open={isSectionOpen("umum-contact")}
          onToggle={() => toggleSection("umum-contact")}
          title="Kontak & Media Sosial"
          description="Dipakai di semua halaman: tombol WhatsApp, footer, schema Organization, dan halaman kontak."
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
              label="Facebook"
              optional
              value={content.contact.facebook}
              onChange={(v) =>
                patch("contact", { ...content.contact, facebook: v })
              }
              placeholder="https://www.facebook.com/ulemika.id"
              helper="Kosongkan bila belum ada; hanya terisi yang masuk schema Organization."
            />
            <Field
              label="YouTube"
              optional
              value={content.contact.youtube}
              onChange={(v) =>
                patch("contact", { ...content.contact, youtube: v })
              }
              placeholder="https://www.youtube.com/@ulemika.id"
              helper="Kosongkan bila belum ada; hanya terisi yang masuk schema Organization."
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
              label="Google Analytics ID"
              optional
              value={content.contact.googleAnalyticsId}
              onChange={(v) =>
                patch("contact", { ...content.contact, googleAnalyticsId: v })
              }
              placeholder="G-XXXXXXXXXX"
              helper="Measurement ID GA4 dari Google Analytics (Admin → Data Streams → Ulemika). Kosong = tag tidak dimuat. Tag hanya berjalan di halaman marketing publik, tidak di undangan live klien, portal tamu, admin, atau dashboard. Klik WhatsApp terukur sebagai event whatsapp_click dengan label sumber tombol. Belum ada banner persetujuan cookie: bila ID diisi, pastikan pemberitahuan privasi situs sudah sesuai."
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

        <Section
          id="umum-seo-teknis"
          show={activePage === "umum"}
          collapsible
          open={isSectionOpen("umum-seo-teknis")}
          onToggle={() => toggleSection("umum-seo-teknis")}
          title="SEO Teknis (Sitemap & Robots)"
          badge={`${sitemapPreview.length} URL`}
          description="Status baca-saja konfigurasi indeks Google. Undangan klien (/fizah-hanif & /<slug>/<template>) otomatis diberi noindex dan dikecualikan dari sitemap."
        >
          <div style={{ display: "grid", gap: "0.9rem" }}>
            <div style={grid}>
              <div style={{ padding: "0.85rem 1rem", borderRadius: 12, background: "#fbfaf7", border: "1px solid var(--color-admin-border)" }}>
                <div className="admin-label" style={{ marginBottom: 4 }}>URL Sitemap Aktif</div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <code className="text-xs">{SITE_URL}/sitemap.xml</code>
                  <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#0156fc] hover:underline">
                    Buka Sitemap →
                  </a>
                </div>
                <p className="admin-helper" style={{ marginTop: 6 }}>
                  {sitemapPreview.length} URL publik aktif (halaman yang dicentang noindex otomatis dikecualikan).
                </p>
              </div>
              <div style={{ padding: "0.85rem 1rem", borderRadius: 12, background: "#fbfaf7", border: "1px solid var(--color-admin-border)" }}>
                <div className="admin-label" style={{ marginBottom: 4 }}>Status Robots.txt &amp; Privasi Klien</div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <code className="text-xs">{SITE_URL}/robots.txt</code>
                  <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#0156fc] hover:underline">
                    Buka Robots →
                  </a>
                </div>
                <p className="admin-helper" style={{ marginTop: 6 }}>
                  Memblokir <code>/admin/</code>, <code>/dashboard/</code>, <code>/api/</code>, <code>/login</code>, <code>/tamu</code>. Semua undangan klien bertanda <code>noindex, nofollow</code>.
                </p>
              </div>
            </div>
            <div style={{ padding: "0.85rem 1rem", borderRadius: 12, background: "#ffffff", border: "1px solid var(--color-admin-border)" }}>
              <div className="admin-label" style={{ marginBottom: 6 }}>Daftar URL di Sitemap ({sitemapPreview.length})</div>
              <ul style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.25rem", fontSize: "0.78rem", color: "var(--color-admin-text-sub)" }}>
                {sitemapPreview.map((item) => (
                  <li key={item.url}>
                    <code>{item.url}</code>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>
      </div>

      <div className={`admin-cms-savebar ${dirty ? "dirty" : ""}`}>
        <span className="admin-p" style={{ margin: 0 }} role="status">
          {dirty
            ? "Ada perubahan belum diterbitkan — simpan sebagai draf, pratinjau dulu, atau langsung terbitkan."
            : hasDraft
              ? "Tersinkron dengan versi live, namun ada draf tersimpan."
              : "Semua perubahan sudah diterbitkan."}
        </span>
        <span style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void reload()}
            disabled={saving || savingDraft || previewing}
          >
            Muat Ulang
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void saveDraft()}
            disabled={saving || savingDraft || previewing}
          >
            {savingDraft ? "Menyimpan Draf…" : "Simpan Draf"}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void openPreview()}
            disabled={saving || savingDraft || previewing}
          >
            {previewing ? "Menyiapkan…" : "Pratinjau"}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={requestPublish}
            disabled={saving || savingDraft}
          >
            {saving ? "Menerbitkan…" : "Terbitkan Perubahan"}
          </button>
        </span>
      </div>

      {pendingSensitiveChanges && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sensitive-confirm-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(11, 27, 58, 0.56)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            className="admin-card"
            style={{
              width: "100%",
              maxWidth: 640,
              maxHeight: "86vh",
              overflowY: "auto",
              padding: "1.4rem 1.5rem",
              display: "grid",
              gap: "1rem",
            }}
          >
            <div>
              <span className="admin-badge admin-badge-amber">Pengaman Komersial</span>
              <h2
                id="sensitive-confirm-title"
                className="admin-h2"
                style={{ margin: "0.45rem 0 0.25rem" }}
              >
                Konfirmasi Perubahan Tarif &amp; Kontak Resmi
              </h2>
              <p className="admin-p" style={{ margin: 0 }}>
                Periksa ulang perbandingan nilai lama → nilai baru sebelum diterbitkan ke halaman publik &amp; schema Google:
              </p>
            </div>

            <div style={{ display: "grid", gap: "0.6rem" }}>
              {pendingSensitiveChanges.map((item, idx) => (
                <div
                  key={`${item.category}-${item.label}-${idx}`}
                  style={{
                    padding: "0.75rem 0.9rem",
                    borderRadius: 10,
                    background: "#fbfcfe",
                    border: "1px solid var(--color-admin-border, #e3e9f5)",
                    display: "grid",
                    gap: "0.3rem",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="admin-badge admin-badge-blue">{item.category}</span>
                    <strong style={{ fontSize: "0.88rem" }}>{item.label}</strong>
                  </div>
                  <div style={{ fontSize: "0.84rem", display: "grid", gap: "0.15rem" }}>
                    <span style={{ color: "#991b1b" }}>
                      <strong>Nilai Lama:</strong> {item.before}
                    </span>
                    <span style={{ color: "#166534" }}>
                      <strong>Nilai Baru:</strong> {item.after}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 flex-wrap pt-2">
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() => setPendingSensitiveChanges(null)}
                disabled={saving}
              >
                Batal, Periksa Lagi
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                onClick={() => void executePublish()}
                disabled={saving}
              >
                {saving ? "Menerbitkan…" : "Ya, Terbitkan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}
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
