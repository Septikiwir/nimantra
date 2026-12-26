"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/app/Toast";
import { adminFetch } from "@/lib/admin-client";
import { buildCmsImageMarkdown, parseCmsBlocks } from "@/lib/blog-seo";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import {
  DEFAULT_LANDING_CONTENT,
  type LandingContent,
} from "@/lib/landing-content";
import { templateLabel } from "@/lib/templates";

type Notice = { type: "success" | "error"; text: string } | null;
type LoadResult = {
  data: LandingContent;
  saved: boolean;
  setupRequired?: boolean;
  updatedAt?: string | null;
};

type PageId = "landing" | "katalog" | "vendor" | "blog" | "about" | "contact" | "umum";

const PAGES: { id: PageId; label: string; path: string; pathLabel?: string; description: string }[] = [
  { id: "landing", label: "Landing", path: "/", description: "Halaman utama: hero, fitur, harga, cara pesan, testimoni, FAQ, section vendor, dan CTA penutup." },
  { id: "katalog", label: "Katalog", path: "/katalog", description: "Nama jual, badge, karakter desain, dan tautan demo tiap template. Template yang sama juga tampil di section katalog landing." },
  { id: "vendor", label: "Vendor", path: "/vendor", description: "Halaman kemitraan /vendor: judul, komisi, sorotan, panduan bertahap, dan FAQ kemitraan." },
  { id: "blog", label: "Blog", path: "/blog", description: "Judul halaman blog dan artikel-artikelnya." },
  { id: "about", label: "About Us", path: "/about-us", description: "Cerita, nilai, dan bagian tambahan halaman /about-us." },
  { id: "contact", label: "Contact Us", path: "/contact-us", description: "Judul, checklist sebelum chat, dan catatan halaman /contact-us. Kanal kontaknya ada di tab Pengaturan Umum." },
  { id: "umum", label: "Pengaturan Umum", path: "/", pathLabel: "semua halaman", description: "Kontak dan media sosial yang dipakai semua halaman: tombol WhatsApp, footer, dan halaman kontak." },
];

const grid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: "1.1rem 1.25rem",
  alignItems: "start",
};
const stack: React.CSSProperties = { display: "grid", gap: "1.5rem" };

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
          <span style={{ fontWeight: 400, color: "var(--color-admin-text-muted, #94a3b8)" }}>
            {" "}(boleh kosong)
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
  title,
  description,
  children,
  action,
  show = true,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  show?: boolean;
}) {
  if (!show) return null;
  return (
    <section className="admin-card" style={{ padding: "1.5rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "1rem",
          flexWrap: "wrap",
          marginBottom: "1.4rem",
          paddingBottom: "1rem",
          borderBottom: "1px solid var(--color-admin-border, #e2e8f0)",
        }}
      >
        <div style={{ maxWidth: 720 }}>
          <h2 className="admin-h2" style={{ margin: 0, fontSize: "1.05rem" }}>{title}</h2>
          <p className="admin-p" style={{ margin: "0.35rem 0 0", lineHeight: 1.55 }}>{description}</p>
        </div>
        {action}
      </div>
      <div style={stack}>{children}</div>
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
        border: "1px solid var(--color-admin-border, #e2e8f0)",
        borderRadius: 14,
        background: "#fbfcfe",
        padding: "1.1rem 1.15rem",
        display: "grid",
        gap: "1.1rem",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        {collapsible ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setOpen((v) => !v)}
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", font: "inherit" }}
          >
            <span style={{ display: "inline-flex", alignItems: "baseline", gap: "0.5rem", fontSize: "0.9rem", fontWeight: 650, color: "var(--color-admin-text, #0f172a)" }}>
              <span aria-hidden="true" style={{ color: "var(--color-admin-text-muted, #94a3b8)", fontSize: "0.75rem" }}>{expanded ? "▾" : "▸"}</span>
              {title}
            </span>
          </button>
        ) : (
          <span style={{ fontSize: "0.9rem", fontWeight: 650, color: "var(--color-admin-text, #0f172a)" }}>{title}</span>
        )}
        {onRemove && (
          <button type="button" className="admin-btn admin-btn-danger" onClick={onRemove}>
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
        marginTop: "0.5rem",
      }}
    >
      <div style={{ maxWidth: 720 }}>
        <h3 style={{ margin: 0, fontSize: "0.92rem", fontWeight: 700, color: "var(--color-admin-text, #0f172a)" }}>
          {title}
        </h3>
        {description && (
          <p className="admin-p" style={{ margin: "0.25rem 0 0", lineHeight: 1.55 }}>{description}</p>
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
 * Foto naik lewat /api/upload folder blog (WebP terkompresi, khusus admin
 * utama) lalu disisipkan sebagai baris ![alt](url "caption") di posisi
 * kursor textarea; alt/caption tetap bisa diedit langsung di teksnya.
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
    (block): block is Extract<typeof block, { type: "image" }> => block.type === "image"
  );

  async function uploadPhoto(file: File) {
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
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
      // Belum pernah klik isi artikel: sisipkan di akhir, bukan di awal.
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
        const position = before ? before.length + 2 + markdown.length : markdown.length;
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
    showToast("success", "Foto dihapus dari isi artikel. Simpan perubahan agar tampil di publik.");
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
          Baris kosong memisah paragraf. Gunakan ## untuk subjudul, ### untuk sub-poin,
          - untuk daftar poin, 1. untuk daftar bernomor, dan &gt; untuk sorotan.
          Foto disisipkan lewat tombol di bawah, di posisi kursor.
        </span>
      </label>
      <div
        style={{
          border: "1px dashed var(--color-admin-border, #e2e8f0)",
          borderRadius: 12,
          padding: "0.9rem 1rem",
          display: "grid",
          gap: "0.75rem",
          background: "#fff",
        }}
      >
        <span style={{ fontSize: "0.88rem", fontWeight: 650, color: "var(--color-admin-text, #0f172a)" }}>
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
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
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
            <span className="admin-helper">{images.length} foto di isi artikel ini:</span>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              {images.map((image, index) => (
                <figure key={`${image.src}-${index}`} style={{ margin: 0, width: 128 }}>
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
                      border: "1px solid var(--color-admin-border, #e2e8f0)",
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

export default function LandingCmsPage() {
  const [content, setContent] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [activePage, setActivePage] = useState<PageId>("landing");
  const [baseline, setBaseline] = useState<LandingContent>(DEFAULT_LANDING_CONTENT);
  const [templateQuery, setTemplateQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminFetch<LoadResult>("/api/admin/landing");
      setContent(result.data);
      setBaseline(result.data);
      setSavedOnce(result.saved);
      setSetupRequired(Boolean(result.setupRequired));
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "Gagal memuat konten landing.",
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
        text: "Konten landing tersimpan. Halaman utama memperbarui tampilannya dalam waktu sekitar satu menit.",
      });
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "Gagal menyimpan konten landing.",
      });
    }
    setSaving(false);
  }

  const patch = <K extends keyof LandingContent>(key: K, value: LandingContent[K]) =>
    setContent((prev) => ({ ...prev, [key]: value }));

  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const pageDirty = (page: PageId): boolean => {
    switch (page) {
      case "landing":
        return !(
          same(content.hero, baseline.hero) && same(content.features, baseline.features) &&
          same(content.packages, baseline.packages) && same(content.steps, baseline.steps) &&
          same(content.testimonials, baseline.testimonials) && same(content.faqs, baseline.faqs) &&
          same(content.cta, baseline.cta) &&
          content.partner.title === baseline.partner.title &&
          content.partner.subtitle === baseline.partner.subtitle
        );
      case "katalog":
        return !same(content.templates, baseline.templates);
      case "vendor":
        return !same(
          [content.partner.commission, content.partner.commissionRate, content.partner.highlightsTitle,
           content.partner.pathsTitle, content.partner.pathsSubtitle, content.partner.referralTitle,
           content.partner.referralDescription, content.partner.referralFit, content.partner.selfServeTitle,
           content.partner.selfServeDescription, content.partner.selfServeFit, content.partner.vendorPlans,
           content.partner.pageTitle, content.partner.pageSubtitle, content.partner.highlights,
           content.partner.sections, content.partner.faqs],
          [baseline.partner.commission, baseline.partner.commissionRate, baseline.partner.highlightsTitle,
           baseline.partner.pathsTitle, baseline.partner.pathsSubtitle, baseline.partner.referralTitle,
           baseline.partner.referralDescription, baseline.partner.referralFit, baseline.partner.selfServeTitle,
           baseline.partner.selfServeDescription, baseline.partner.selfServeFit, baseline.partner.vendorPlans,
           baseline.partner.pageTitle, baseline.partner.pageSubtitle, baseline.partner.highlights,
           baseline.partner.sections, baseline.partner.faqs]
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
  const dirty = PAGES.some((page) => pageDirty(page.id));
  const active = PAGES.find((page) => page.id === activePage) ?? PAGES[0];

  if (loading) {
    return (
      <div className="animate-fade-in">
        <header className="admin-page-head">
          <div>
            <h1 className="admin-h1">Konten Website</h1>
            <p className="admin-p">Memuat konten…</p>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ paddingBottom: "6rem" }}>
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Konten Website</h1>
          <p className="admin-p">
            Pilih tab halaman, isi field-nya, lalu simpan sekali untuk semua halaman.
            Berpindah tab tidak menghapus editan yang belum disimpan.
          </p>
        </div>
        <a href={active.path} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn-ghost">
          Lihat Halaman {active.label}
        </a>
      </header>

      <div className="admin-alert" role="note" style={{ background: "#fef9c3", borderColor: "#fde68a", color: "#713f12" }}>
        <span>
          Isi awal masih <strong>dummy/contoh</strong> (harga, testimoni, komisi, artikel).
          Ganti dengan data asli sebelum dipromosikan.
          {!savedOnce && " Konten belum pernah disimpan, jadi landing masih memakai data dummy bawaan."}
        </span>
      </div>

      {setupRequired && (
        <div className="admin-alert error" role="alert">
          <span>
            Tabel <code>landing_content</code> belum dibuat di Supabase. Jalankan SQL pada berkas{" "}
            <code>supabase/landing_content.sql</code> di Supabase SQL Editor, lalu simpan lagi.
            Landing tetap tampil memakai data dummy selama tabel belum ada.
          </span>
        </div>
      )}

      {notice && (
        <div className={`admin-alert ${notice.type}`} role="status" aria-live="polite">
          <span>{notice.text}</span>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setNotice(null)}>
            Tutup
          </button>
        </div>
      )}

      <nav aria-label="Pilih halaman yang diedit" className="admin-card" style={{ padding: "0.75rem", marginBottom: "1.25rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          {PAGES.map((page) => {
            const selected = page.id === activePage;
            return (
              <button
                key={page.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setActivePage(page.id)}
                className={`admin-btn ${selected ? "admin-btn-primary" : "admin-btn-ghost"}`}
                style={{ display: "grid", gap: "0.1rem", textAlign: "left", padding: "0.55rem 0.9rem" }}
              >
                <span>
                  {page.label}
                  {pageDirty(page.id) && <span aria-label="ada perubahan belum disimpan" title="Ada perubahan belum disimpan"> •</span>}
                </span>
                <span style={{ fontSize: "0.72rem", opacity: 0.75 }}>{page.pathLabel ?? page.path}</span>
              </button>
            );
          })}
        </div>
        <p className="admin-p" style={{ margin: "0.75rem 0 0" }}>
          <strong>{active.label}</strong> — {active.description}
        </p>
      </nav>

      <div style={stack}>
        <Section show={activePage === "landing"} title="Hero" description="Bagian teratas landing: judul besar dan mockup ponsel di sampingnya.">
          <div style={grid}>
            <Field label="Label kecil" helper="Tampil di atas judul, contoh: 22 template pilihan." value={content.hero.badge} onChange={(v) => patch("hero", { ...content.hero, badge: v })} />
            <Field label="Judul" value={content.hero.title} onChange={(v) => patch("hero", { ...content.hero, title: v })} />
            <Field label="Judul aksen" helper="Frasa penutup judul yang berganti gaya font setiap 1,5 detik." value={content.hero.titleAccent} onChange={(v) => patch("hero", { ...content.hero, titleAccent: v })} />
            <Field label="Nama mempelai di mockup" value={content.hero.coupleNames} onChange={(v) => patch("hero", { ...content.hero, coupleNames: v })} placeholder="Contoh: Alya & Bima" />
            <Field label="Tanggal & kota di mockup" value={content.hero.eventLine} onChange={(v) => patch("hero", { ...content.hero, eventLine: v })} placeholder="Contoh: Sabtu, 12 Desember 2026" />
          </div>
          <Field label="Subjudul" textarea value={content.hero.subtitle} onChange={(v) => patch("hero", { ...content.hero, subtitle: v })} />
        </Section>

        <Section show={activePage === "katalog"} title="Katalog Template" description="Nama jual, label, dan tautan demo tiap template. Template yang sama tampil di katalog landing dan halaman /katalog.">
          <Field
            label="Cari template"
            value={templateQuery}
            onChange={setTemplateQuery}
            placeholder="Ketik nama template, contoh: Taman"
            helper={`${content.templates.length} template. Klik nama template untuk membuka field-nya; yang lain tetap tertutup agar ringkas.`}
          />
          {content.templates
            .map((tpl, i) => ({ tpl, i }))
            .filter(({ tpl }) =>
              `${tpl.name} ${templateLabel(tpl.version)}`.toLowerCase().includes(templateQuery.trim().toLowerCase())
            )
            .map(({ tpl, i }) => (
            <ItemBox key={tpl.version} title={tpl.name || templateLabel(tpl.version)} collapsible defaultOpen={false}>
              <div style={grid}>
                <Field
                  label="Nama jual template"
                  value={tpl.name}
                  onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, name: v } : t)))}
                />
                <Field
                  label="Label" optional
                  value={tpl.badge}
                  onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, badge: v } : t)))}
                  placeholder="Contoh: Baru"
                />
                <Field
                  label="Tautan demo"
                  value={tpl.demoUrl}
                  onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, demoUrl: v } : t)))}
                  placeholder="/slug-contoh/v1"
                  helper="Undangan contoh yang aman dibuka publik."
                />
              </div>
              <Field
                label="Deskripsi karakter desain"
                textarea
                value={tpl.character}
                onChange={(v) => patch("templates", content.templates.map((t, j) => (j === i ? { ...t, character: v } : t)))}
              />
            </ItemBox>
            ))}
          {content.templates.every(
            (tpl) => !`${tpl.name} ${templateLabel(tpl.version)}`.toLowerCase().includes(templateQuery.trim().toLowerCase())
          ) && <p className="admin-p">Tidak ada template yang cocok dengan pencarian itu.</p>}
        </Section>

        <Section
          show={activePage === "landing"} title="Fitur Unggulan"
          description="Kartu-kartu fitur di landing. Kartu pertama tampil lebih lebar dari yang lain."
          action={
            content.features.length < 9 ? (
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("features", [...content.features, { title: "Fitur baru", description: "" }])}>
                + Tambah Fitur
              </button>
            ) : undefined
          }
        >
          {content.features.map((feature, i) => (
            <ItemBox
              key={i}
              title={`Fitur ${i + 1}`}
              onRemove={content.features.length > 1 ? () => patch("features", content.features.filter((_, j) => j !== i)) : undefined}
            >
              <Field label="Judul fitur" value={feature.title} onChange={(v) => patch("features", content.features.map((f, j) => (j === i ? { ...f, title: v } : f)))} />
              <Field label="Penjelasan" textarea value={feature.description} onChange={(v) => patch("features", content.features.map((f, j) => (j === i ? { ...f, description: v } : f)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"} title="Paket & Harga"
          description="Pilihan paket beserta harga, masa aktif, dan isi paketnya."
          action={
            content.packages.length < 4 ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                onClick={() =>
                  patch("packages", [
                    ...content.packages,
                    { name: "Paket baru", price: "Rp 000.000", priceValue: 0, period: "", description: "", features: [""], highlighted: false },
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
              onRemove={content.packages.length > 1 ? () => patch("packages", content.packages.filter((_, j) => j !== i)) : undefined}
            >
              <div style={grid}>
                <Field label="Nama paket" value={pkg.name} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, name: v } : p)))} />
                <Field label="Harga tampil" value={pkg.price} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, price: v } : p)))} placeholder="Rp 149.000" />
                <Field label="Harga untuk simulator (Rp)" value={String(pkg.priceValue)} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, priceValue: Number(v.replace(/[^0-9]/g, "")) || 0 } : p)))} placeholder="149000" helper="Angka murni tanpa titik, dipakai simulator komisi di halaman vendor." />
                <Field label="Keterangan di bawah harga" value={pkg.period} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, period: v } : p)))} placeholder="sekali bayar" />
              </div>
              <Field label="Deskripsi paket" textarea value={pkg.description} onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, description: v } : p)))} />
              <Field
                label="Isi paket (satu baris per poin)"
                textarea
                value={pkg.features.join("\n")}
                onChange={(v) => patch("packages", content.packages.map((p, j) => (j === i ? { ...p, features: v.split("\n") } : p)))}
                helper="Contoh baris: Masa aktif 1 tahun"
              />
              <label style={{ display: "flex", gap: "0.6rem", alignItems: "center", padding: "0.7rem 0.9rem", border: "1px solid var(--color-admin-border, #e2e8f0)", borderRadius: 10, background: "#ffffff", cursor: "pointer", fontSize: "0.85rem" }}>
                <input
                  type="checkbox"
                  checked={pkg.highlighted}
                  onChange={(e) =>
                    patch(
                      "packages",
                      content.packages.map((p, j) => ({ ...p, highlighted: j === i ? e.target.checked : e.target.checked ? false : p.highlighted }))
                    )
                  }
                />
                <span>Tonjolkan sebagai “Paling dipilih”</span>
              </label>
            </ItemBox>
          ))}
        </Section>

        <Section show={activePage === "landing"} title="Cara Pesan" description="Langkah-langkah pemesanan yang tampil berurutan di landing.">
          {content.steps.map((step, i) => (
            <ItemBox key={i} title={`Langkah ${i + 1}`}>
              <Field label="Judul langkah" value={step.title} onChange={(v) => patch("steps", content.steps.map((s, j) => (j === i ? { ...s, title: v } : s)))} />
              <Field label="Penjelasan langkah" textarea value={step.description} onChange={(v) => patch("steps", content.steps.map((s, j) => (j === i ? { ...s, description: v } : s)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"} title="Testimoni"
          description="Kutipan dari pasangan yang sudah memakai Ulemika. Tampilkan hanya yang asli dan sudah mendapat izin."
          action={
            content.testimonials.length < 9 ? (
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("testimonials", [...content.testimonials, { name: "", detail: "", quote: "" }])}>
                + Tambah Testimoni
              </button>
            ) : undefined
          }
        >
          {content.testimonials.map((t, i) => (
            <ItemBox
              key={i}
              title={`Testimoni ${i + 1}`}
              onRemove={content.testimonials.length > 1 ? () => patch("testimonials", content.testimonials.filter((_, j) => j !== i)) : undefined}
            >
              <div style={grid}>
                <Field label="Nama pasangan" value={t.name} onChange={(v) => patch("testimonials", content.testimonials.map((x, j) => (j === i ? { ...x, name: v } : x)))} />
                <Field label="Kota & template" value={t.detail} onChange={(v) => patch("testimonials", content.testimonials.map((x, j) => (j === i ? { ...x, detail: v } : x)))} placeholder="Kota / template yang dipakai" />
              </div>
              <Field label="Kutipan testimoni" textarea value={t.quote} onChange={(v) => patch("testimonials", content.testimonials.map((x, j) => (j === i ? { ...x, quote: v } : x)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"} title="FAQ Landing"
          description="Pertanyaan calon pelanggan, dikelompokkan per kategori tab."
          action={
            content.faqs.length < 12 ? (
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch("faqs", [...content.faqs, { category: "Pembuatan", question: "", answer: "" }])}>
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
              onRemove={content.faqs.length > 1 ? () => patch("faqs", content.faqs.filter((_, j) => j !== i)) : undefined}
            >
              <Field label="Kategori" helper="Menentukan tab FAQ, contoh: Pembuatan atau Fitur & Revisi." value={faq.category} onChange={(v) => patch("faqs", content.faqs.map((x, j) => (j === i ? { ...x, category: v } : x)))} />
              <Field label="Pertanyaan" value={faq.question} onChange={(v) => patch("faqs", content.faqs.map((x, j) => (j === i ? { ...x, question: v } : x)))} />
              <Field label="Jawaban" textarea value={faq.answer} onChange={(v) => patch("faqs", content.faqs.map((x, j) => (j === i ? { ...x, answer: v } : x)))} />
            </ItemBox>
          ))}
        </Section>

        <Section
          show={activePage === "landing"}
          title="Section Vendor di Landing"
          description="Blok kemitraan di halaman utama yang mengantar pengunjung ke /vendor. Isi halaman vendornya ada di tab Vendor."
        >
          <Field label="Judul section" value={content.partner.title} onChange={(v) => patch("partner", { ...content.partner, title: v })} />
          <Field label="Subjudul section" textarea value={content.partner.subtitle} onChange={(v) => patch("partner", { ...content.partner, subtitle: v })} />
        </Section>

        <Section
          show={activePage === "vendor"}
          title="Halaman Vendor"
          description="Seluruh isi halaman kemitraan /vendor, dari judul sampai FAQ."
        >
          <Subhead title="Judul halaman" description="Tampil di bagian teratas halaman vendor." />
          <Field label="Judul" value={content.partner.pageTitle} onChange={(v) => patch("partner", { ...content.partner, pageTitle: v })} />
          <Field label="Subjudul" textarea value={content.partner.pageSubtitle} onChange={(v) => patch("partner", { ...content.partner, pageSubtitle: v })} />
          <Subhead title="Komisi kemitraan" description="Besaran komisi yang dijanjikan ke mitra dan angka untuk simulatornya." />
          <Field
            label="Teks komisi"
            textarea
            rows={4}
            value={content.partner.commission}
            onChange={(v) => patch("partner", { ...content.partner, commission: v })}
            helper="Tampil di kotak komisi halaman vendor. Isi besaran dan syarat final setelah disepakati."
          />
          <Field label="Persen komisi simulator (%)" value={String(content.partner.commissionRate)} onChange={(v) => patch("partner", { ...content.partner, commissionRate: Math.min(100, Number(v.replace(/[^0-9]/g, "")) || 0) })} placeholder="20" helper="Angka 0–100. Simulator membaca angka ini, bukan teks komisi di atas." />
          <Subhead title="Dua jalur kemitraan" description="Kartu Mitra Referral dan Vendor Self-Serve di halaman vendor dan ringkasannya di landing, termasuk harga paket kreditnya." />
          <Field label="Judul dua jalur" value={content.partner.pathsTitle} onChange={(v) => patch("partner", { ...content.partner, pathsTitle: v })} />
          <Field label="Subjudul dua jalur" textarea value={content.partner.pathsSubtitle} onChange={(v) => patch("partner", { ...content.partner, pathsSubtitle: v })} />
          <Field label="Judul jalur referral" value={content.partner.referralTitle} onChange={(v) => patch("partner", { ...content.partner, referralTitle: v })} />
          <Field label="Penjelasan jalur referral" textarea value={content.partner.referralDescription} onChange={(v) => patch("partner", { ...content.partner, referralDescription: v })} helper="Angka komisi besar di kartu mengikuti persen komisi simulator di atas." />
          <Field label="Label kecocokan referral" value={content.partner.referralFit} onChange={(v) => patch("partner", { ...content.partner, referralFit: v })} />
          <Field label="Judul jalur self-serve" value={content.partner.selfServeTitle} onChange={(v) => patch("partner", { ...content.partner, selfServeTitle: v })} />
          <Field label="Penjelasan jalur self-serve" textarea value={content.partner.selfServeDescription} onChange={(v) => patch("partner", { ...content.partner, selfServeDescription: v })} />
          <Field label="Label kecocokan self-serve" value={content.partner.selfServeFit} onChange={(v) => patch("partner", { ...content.partner, selfServeFit: v })} />
          {content.partner.vendorPlans.map((plan, i) => (
            <ItemBox
              key={i}
              title={`Paket kredit ${i + 1}: ${plan.name}`}
              onRemove={content.partner.vendorPlans.length > 1 ? () => patch("partner", { ...content.partner, vendorPlans: content.partner.vendorPlans.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Nama plan" value={plan.name} onChange={(v) => patch("partner", { ...content.partner, vendorPlans: content.partner.vendorPlans.map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
              <Field label="Harga paket kredit" value={plan.price} onChange={(v) => patch("partner", { ...content.partner, vendorPlans: content.partner.vendorPlans.map((x, j) => (j === i ? { ...x, price: v } : x)) })} placeholder="Rp 449.000" helper="Sekali bayar; masa berlaku kredit ditulis di kolom Kredit." />
              <Field label="Kredit" value={plan.quota} onChange={(v) => patch("partner", { ...content.partner, vendorPlans: content.partner.vendorPlans.map((x, j) => (j === i ? { ...x, quota: v } : x)) })} placeholder="15 kredit · berlaku 12 bulan" />
            </ItemBox>
          ))}
          {content.partner.vendorPlans.length < 6 && (
            <AddButton label="Tambah Paket Kredit" onClick={() => patch("partner", { ...content.partner, vendorPlans: [...content.partner.vendorPlans, { name: "Plan baru", price: "Rp 0", quota: "0 kredit · berlaku 12 bulan" }] })} />
          )}
          <Subhead title="Sorotan kemitraan" description="Kartu keunggulan kemitraan. Tiga sorotan pertama juga tampil sebagai checklist di hero." />
          <Field label="Judul grid sorotan" value={content.partner.highlightsTitle} onChange={(v) => patch("partner", { ...content.partner, highlightsTitle: v })} />
          {content.partner.highlights.map((item, i) => (
            <ItemBox
              key={i}
              title={`Sorotan kemitraan ${i + 1}`}
              onRemove={content.partner.highlights.length > 1 ? () => patch("partner", { ...content.partner, highlights: content.partner.highlights.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul" value={item.title} onChange={(v) => patch("partner", { ...content.partner, highlights: content.partner.highlights.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Penjelasan" textarea value={item.description} onChange={(v) => patch("partner", { ...content.partner, highlights: content.partner.highlights.map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
            </ItemBox>
          ))}
          {content.partner.highlights.length < 6 && (
            <AddButton label="Tambah Sorotan" onClick={() => patch("partner", { ...content.partner, highlights: [...content.partner.highlights, { title: "Sorotan baru", description: "" }] })} />
            )}
          <Subhead title="Panduan bertahap" description="Bagian-bagian panduan yang dibuka lewat tab di halaman vendor. Klik judul bagian untuk mengedit isinya." />
          {content.partner.sections.map((section, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={`Bagian ${i + 1}: ${section.title}`}
              onRemove={content.partner.sections.length > 1 ? () => patch("partner", { ...content.partner, sections: content.partner.sections.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul bagian" value={section.title} onChange={(v) => patch("partner", { ...content.partner, sections: content.partner.sections.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field
                label="Isi bagian"
                textarea
                rows={7}
                value={section.body}
                onChange={(v) => patch("partner", { ...content.partner, sections: content.partner.sections.map((x, j) => (j === i ? { ...x, body: v } : x)) })}
                helper="Satu baris per paragraf. Baris diawali '- ' tampil sebagai daftar poin."
              />
            </ItemBox>
          ))}
          {content.partner.sections.length < 10 && (
            <AddButton label="Tambah Bagian" onClick={() => patch("partner", { ...content.partner, sections: [...content.partner.sections, { title: "Bagian baru", body: "" }] })} />
            )}
          <Subhead title="FAQ kemitraan" description="Pertanyaan calon mitra, dikelompokkan per kategori tab." />
          {content.partner.faqs.map((faq, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={faq.question ? `FAQ kemitraan ${i + 1}: ${faq.question}` : `FAQ kemitraan ${i + 1}`}
              onRemove={content.partner.faqs.length > 1 ? () => patch("partner", { ...content.partner, faqs: content.partner.faqs.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Kategori" helper="Menentukan tab FAQ, contoh: Komisi & Alur atau Ketentuan." value={faq.category} onChange={(v) => patch("partner", { ...content.partner, faqs: content.partner.faqs.map((x, j) => (j === i ? { ...x, category: v } : x)) })} />
              <Field label="Pertanyaan" value={faq.question} onChange={(v) => patch("partner", { ...content.partner, faqs: content.partner.faqs.map((x, j) => (j === i ? { ...x, question: v } : x)) })} />
              <Field label="Jawaban" textarea value={faq.answer} onChange={(v) => patch("partner", { ...content.partner, faqs: content.partner.faqs.map((x, j) => (j === i ? { ...x, answer: v } : x)) })} />
            </ItemBox>
          ))}
          {content.partner.faqs.length < 12 && (
            <AddButton label="Tambah FAQ Kemitraan" onClick={() => patch("partner", { ...content.partner, faqs: [...content.partner.faqs, { category: "Komisi & Alur", question: "", answer: "" }] })} />
            )}
        </Section>

        <Section
          show={activePage === "blog"} title="Halaman Blog"
          description="Judul halaman /blog dan artikel-artikelnya."
        >
          <Subhead title="Judul halaman" description="Tampil di bagian teratas halaman blog." />
          <Field label="Judul" value={content.blog.title} onChange={(v) => patch("blog", { ...content.blog, title: v })} />
          <Field label="Subjudul" textarea value={content.blog.subtitle} onChange={(v) => patch("blog", { ...content.blog, subtitle: v })} />
          <Subhead title="Artikel" description="Klik judul artikel untuk membuka field-nya. Artikel pertama tampil menonjol di halaman blog." />
          {content.blog.articles.map((article, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={`Artikel ${i + 1}: ${article.title}`}
              onRemove={content.blog.articles.length > 1 ? () => patch("blog", { ...content.blog, articles: content.blog.articles.filter((_, j) => j !== i) }) : undefined}
            >
              <div style={grid}>
                <Field label="Slug" helper="Alamat artikel, contoh: memilih-template-undangan." value={article.slug} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, slug: v } : x)) })} />
                <Field label="Kategori" value={article.category} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, category: v } : x)) })} />
                <Field label="Tanggal" value={article.date} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, date: v } : x)) })} />
              </div>
              <Field label="Judul artikel" value={article.title} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Ringkasan" helper="Tampil di kartu artikel dan awal halaman artikel." textarea value={article.excerpt} onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, excerpt: v } : x)) })} />
              <BlogBodyEditor
                value={article.body}
                onChange={(v) => patch("blog", { ...content.blog, articles: content.blog.articles.map((x, j) => (j === i ? { ...x, body: v } : x)) })}
              />
            </ItemBox>
          ))}
          {content.blog.articles.length < 24 && (
            <AddButton label="Tambah Artikel" onClick={() => patch("blog", { ...content.blog, articles: [...content.blog.articles, { slug: `artikel-baru-${content.blog.articles.length + 1}`, category: "Panduan", title: "Judul artikel baru", excerpt: "", date: "", body: "" }] })} />
            )}
        </Section>

        <Section
          show={activePage === "about"} title="Halaman About Us"
          description="Cerita, nilai, dan bagian tambahan di halaman /about-us."
        >
          <Subhead title="Judul halaman" description="Tampil di bagian teratas halaman about us." />
          <Field label="Judul" value={content.about.title} onChange={(v) => patch("about", { ...content.about, title: v })} />
          <Field label="Subjudul" textarea value={content.about.subtitle} onChange={(v) => patch("about", { ...content.about, subtitle: v })} />
          <Subhead title="Cerita kami" description="Cerita awal berdirinya Ulemika." />
          <Field
            label="Isi cerita"
            textarea
            rows={6}
            value={content.about.story}
            helper="Baris kosong memisah paragraf. Baris diawali - menjadi daftar."
            onChange={(v) => patch("about", { ...content.about, story: v })}
          />
          <Subhead title="Nilai yang dipegang" description="Kartu nilai di halaman about us. Tiga nilai pertama juga tampil sebagai checklist di hero." />
          <Field label="Judul grid nilai" value={content.about.valuesTitle} onChange={(v) => patch("about", { ...content.about, valuesTitle: v })} />
          {content.about.values.map((item, i) => (
            <ItemBox
              key={i}
              title={`Nilai ${i + 1}`}
              onRemove={content.about.values.length > 1 ? () => patch("about", { ...content.about, values: content.about.values.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul" value={item.title} onChange={(v) => patch("about", { ...content.about, values: content.about.values.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Penjelasan" textarea value={item.description} onChange={(v) => patch("about", { ...content.about, values: content.about.values.map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
            </ItemBox>
          ))}
          {content.about.values.length < 8 && (
            <AddButton label="Tambah Nilai" onClick={() => patch("about", { ...content.about, values: [...content.about.values, { title: "Nilai baru", description: "" }] })} />
            )}
          <Subhead title="Bagian tambahan" description="Bagian lanjutan seperti cara kerja dan kemitraan, dibuka lewat tab. Klik judul bagian untuk mengedit isinya." />
          {content.about.sections.map((section, i) => (
            <ItemBox
              key={i}
              collapsible defaultOpen={false} title={`Bagian ${i + 1}: ${section.title}`}
              onRemove={content.about.sections.length > 1 ? () => patch("about", { ...content.about, sections: content.about.sections.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul bagian" value={section.title} onChange={(v) => patch("about", { ...content.about, sections: content.about.sections.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field
                label="Isi bagian"
                textarea
                rows={7}
                value={section.body}
                helper="Baris kosong memisah paragraf. Gunakan ## untuk subjudul, ### untuk sub-poin, - untuk daftar poin, 1. untuk daftar bernomor, dan > untuk sorotan."
                onChange={(v) => patch("about", { ...content.about, sections: content.about.sections.map((x, j) => (j === i ? { ...x, body: v } : x)) })}
              />
            </ItemBox>
          ))}
          {content.about.sections.length < 10 && (
            <AddButton label="Tambah Bagian" onClick={() => patch("about", { ...content.about, sections: [...content.about.sections, { title: "Bagian baru", body: "" }] })} />
            )}
        </Section>

        <Section
          show={activePage === "contact"} title="Halaman Contact Us"
          description="Judul, checklist sebelum chat, dan catatan penutup. Kanal kontaknya diatur di tab Pengaturan Umum."
        >
          <Subhead title="Judul halaman" description="Tampil di bagian teratas halaman contact us." />
          <Field label="Judul" value={content.contactPage.title} onChange={(v) => patch("contactPage", { ...content.contactPage, title: v })} />
          <Field label="Subjudul" textarea value={content.contactPage.subtitle} onChange={(v) => patch("contactPage", { ...content.contactPage, subtitle: v })} />
          <Subhead title="Checklist sebelum chat" description="Hal yang diminta disiapkan pengunjung sebelum menghubungi lewat WhatsApp." />
          {content.contactPage.checklist.map((item, i) => (
            <ItemBox
              key={i}
              title={`Checklist ${i + 1}`}
              onRemove={content.contactPage.checklist.length > 1 ? () => patch("contactPage", { ...content.contactPage, checklist: content.contactPage.checklist.filter((_, j) => j !== i) }) : undefined}
            >
              <Field label="Judul" value={item.title} onChange={(v) => patch("contactPage", { ...content.contactPage, checklist: content.contactPage.checklist.map((x, j) => (j === i ? { ...x, title: v } : x)) })} />
              <Field label="Penjelasan" textarea value={item.description} onChange={(v) => patch("contactPage", { ...content.contactPage, checklist: content.contactPage.checklist.map((x, j) => (j === i ? { ...x, description: v } : x)) })} />
            </ItemBox>
          ))}
          {content.contactPage.checklist.length < 8 && (
            <AddButton label="Tambah Checklist" onClick={() => patch("contactPage", { ...content.contactPage, checklist: [...content.contactPage.checklist, { title: "Poin baru", description: "" }] })} />
            )}
          <Field label="Catatan penutup" textarea value={content.contactPage.note} onChange={(v) => patch("contactPage", { ...content.contactPage, note: v })} />
        </Section>

        <Section show={activePage === "umum"} title="Kontak & Media Sosial" description="Dipakai di semua halaman: tombol WhatsApp, footer, dan halaman kontak.">
          <div style={grid}>
            <Field
              label="Nomor WhatsApp"
              value={content.contact.whatsapp}
              onChange={(v) => patch("contact", { ...content.contact, whatsapp: v })}
              placeholder="6281234567890"
              helper="Format internasional tanpa tanda +, contoh 62812… Bila dikosongkan, nomor WhatsApp resmi Ulemika tetap dipakai."
            />
            <Field label="Email" value={content.contact.email} onChange={(v) => patch("contact", { ...content.contact, email: v })} placeholder="halo@contoh.id" />
            <Field label="Instagram" value={content.contact.instagram} onChange={(v) => patch("contact", { ...content.contact, instagram: v })} placeholder="https://www.instagram.com/ulemika.id" />
            <Field label="TikTok" value={content.contact.tiktok} onChange={(v) => patch("contact", { ...content.contact, tiktok: v })} placeholder="https://www.tiktok.com/@ulemika.id" />
            <Field label="Alamat" optional value={content.contact.address} onChange={(v) => patch("contact", { ...content.contact, address: v })} />
            <Field label="Jam operasional" optional value={content.contact.hours} onChange={(v) => patch("contact", { ...content.contact, hours: v })} placeholder="Senin–Sabtu 09.00–21.00 WIB" />
          </div>
        </Section>

        <Section show={activePage === "landing"} title="CTA Penutup" description="Panel ajakan besar di bagian bawah landing dan halaman lain.">
          <Field label="Judul" value={content.cta.title} onChange={(v) => patch("cta", { ...content.cta, title: v })} />
          <Field label="Subjudul" textarea value={content.cta.subtitle} onChange={(v) => patch("cta", { ...content.cta, subtitle: v })} />
        </Section>
      </div>

      <div
        style={{
          position: "sticky",
          bottom: 0,
          marginTop: "1.5rem",
          padding: "1rem 0",
          borderTop: "1px solid var(--color-admin-border, #e2e8f0)",
          background: "var(--color-admin-bg, #f8fafc)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <span className="admin-p" role="status">
          {dirty
            ? "Ada perubahan belum disimpan (tanda • di tab halaman). Simpan sekali untuk semua halaman."
            : "Semua perubahan sudah tersimpan."}
        </span>
        <span style={{ display: "flex", gap: "0.75rem" }}>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={load} disabled={saving}>
            Muat Ulang
          </button>
          <button type="button" className="admin-btn admin-btn-primary" onClick={save} disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan Semua Perubahan"}
          </button>
        </span>
      </div>
    </div>
  );
}
