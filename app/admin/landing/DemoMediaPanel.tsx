"use client";

/**
 * Tab Media Demo di CMS Konten Website.
 *
 * Admin mengganti foto/video/musik demo per tema (termasuk V1/V4);
 * slot kosong memakai media bawaan kode. Perubahan mengikuti alur
 * CMS yang sama: simpan draf -> pratinjau -> terbitkan, lalu demo
 * dan kartu katalog memakai media baru. Thumbnail orbit/OG statis
 * sengaja belum ikut berubah (keputusan rancangan, tahap berikutnya).
 *
 * Panel "Ambil dari undangan aktif" hanya untuk admin utama:
 * endpoint-nya ditegakkan server (super_admin), daftar hanya
 * slug/nama/tema/status, salin wajib konfirmasi izin pemilik, berkas
 * disalin ke folder demo (bukan referensi URL pelanggan), dan hasil
 * masuk draf CMS belum publik.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { authHeaders } from "@/lib/client-auth";
import { prepareUploadFile } from "@/lib/client-media";
import type { LandingContent } from "@/lib/landing-content";
import {
  DEMO_GALLERY_MAX,
  DEMO_MEDIA_CONSENT_TEXT,
  applicableDemoMediaSlots,
  countDemoMediaSlots,
  demoMediaSlotMeta,
  demoStorySlotCount,
  hasDemoMedia,
  isNoPhotoDemoTheme,
  isSinematikDemoTheme,
  type DemoMediaEntry,
  type DemoMediaMap,
  type DemoMediaSlotKey,
  type ExtractedDemoSourceMedia,
} from "@/lib/demo-media";
import { getTemplateMeta, resolveTemplateCategory } from "@/lib/templates";
import LazyCatalogPreview from "../../LazyCatalogPreview";
import { FormSection } from "../FormAccordion";
import { useToast } from "../../Toast";

type InvitationSummary = {
  slug: string;
  brideName: string;
  groomName: string;
  templateVersion: string;
  status: string;
};

type CopyResult = {
  ok: boolean;
  data: LandingContent;
  copiedSlots: DemoMediaSlotKey[];
  failures: { slot: DemoMediaSlotKey; index: number; error: string }[];
  updatedAt: string;
};

const SINGLE_SLOTS: DemoMediaSlotKey[] = [
  "openingPhoto",
  "bridePhoto",
  "groomPhoto",
  "quoteBackground",
  "heroVideo",
  "galleryVideo",
  "music",
];

// Gaya form buat/edit undangan (app/admin/new + edit/[slug]):
// labelStyle, pratinjau aset 80x80, dan tombol hapus galeri sama persis.
const labelStyle: React.CSSProperties = { display: "block", fontSize: "0.8125rem", fontWeight: 600, color: "#475569", marginBottom: "0.375rem" };
const previewWrapperStyle: React.CSSProperties = { position: "relative", width: 80, height: 80, borderRadius: 12, overflow: "hidden", marginTop: 10, border: "1px solid #eee", backgroundColor: "#f3f4f6", cursor: "zoom-in" };
const previewImgStyle: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover" };
const removeBtnStyle: React.CSSProperties = { position: "absolute", top: 4, right: 4, width: 28, height: 28, borderRadius: "50%", backgroundColor: "rgba(239, 68, 68, 0.9)", color: "white", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, zIndex: 10 };

function SlotPreview({
  url,
  kind,
  label,
}: {
  url: string;
  kind: "image" | "video" | "audio";
  label: string;
}) {
  if (!url) return null;
  if (kind === "audio") {
    return (
      <div style={{ marginTop: 10 }}>
        <audio src={url} controls preload="none" style={{ width: "100%", height: 32 }} />
      </div>
    );
  }
  return (
    <div style={{ ...previewWrapperStyle, cursor: "default" }} aria-label={label}>
      {kind === "video" ? (
        <video src={url} muted playsInline preload="metadata" controls style={previewImgStyle} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={label} loading="lazy" decoding="async" style={previewImgStyle} />
      )}
    </div>
  );
}

export default function DemoMediaPanel({
  content,
  onDemoMediaChange,
  onDraftSaved,
  isSuperAdmin,
}: {
  content: LandingContent;
  onDemoMediaChange: (demoMedia: DemoMediaMap) => void;
  /** Hasil salin undangan aktif sudah tersimpan sebagai draf server. */
  onDraftSaved: (content: LandingContent, updatedAt: string) => void;
  isSuperAdmin: boolean;
}) {
  const { showToast } = useToast();
  const [theme, setTheme] = useState("v1");
  const [themeQuery, setThemeQuery] = useState("");
  const [busySlot, setBusySlot] = useState<string | null>(null);
  // Bagian accordion + pratinjau sama seperti form buat/edit undangan.
  const [activeSection, setActiveSection] = useState("tema");
  const [openSections, setOpenSections] = useState<string[]>(["tema", "aset"]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const toggleSection = (id: string) =>
    setOpenSections((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  // Pemilih undangan aktif (khusus admin utama).
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerLoading, setPickerLoading] = useState(false);
  const [invitations, setInvitations] = useState<InvitationSummary[]>([]);
  const [selected, setSelected] = useState<InvitationSummary | null>(null);
  const [sourceMedia, setSourceMedia] = useState<ExtractedDemoSourceMedia | null>(null);
  const [checkedSlots, setCheckedSlots] = useState<Set<DemoMediaSlotKey>>(new Set());
  const [consent, setConsent] = useState(false);
  const [copying, setCopying] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const entry = content.demoMedia[theme];
  const applicable = applicableDemoMediaSlots(theme);
  const themeName =
    content.templates.find((t) => t.version === theme)?.name ??
    getTemplateMeta(theme)?.displayName ??
    theme;
  const category = resolveTemplateCategory({
    version: theme,
    category: content.templates.find((t) => t.version === theme)?.category,
  });
  const changedThemes = useMemo(
    () =>
      Object.entries(content.demoMedia).filter(([, value]) =>
        hasDemoMedia(value)
      ).length,
    [content.demoMedia]
  );
  const visibleThemes = content.templates.filter((tpl) => {
    const q = themeQuery.trim().toLowerCase();
    if (!q) return true;
    return `${tpl.name} ${tpl.version}`.toLowerCase().includes(q);
  });

  function updateEntry(next: DemoMediaEntry | undefined) {
    const map = { ...content.demoMedia };
    if (next && hasDemoMedia(next)) map[theme] = next;
    else delete map[theme];
    onDemoMediaChange(map);
  }

  function patchEntry(patch: Partial<DemoMediaEntry>) {
    updateEntry({ ...(entry ?? {}), ...patch });
  }

  async function uploadDemoFile(
    file: File,
    slot: DemoMediaSlotKey
  ): Promise<string> {
    const meta = demoMediaSlotMeta(slot);
    const prepared = await prepareUploadFile(file, "demo");
    if (!prepared.ok) throw new Error(prepared.error);
    const formData = new FormData();
    formData.append("file", prepared.file);
    formData.append("path", `demo/demo/${meta.hint}-${prepared.file.name}`);
    const response = await fetch("/api/upload", {
      method: "POST",
      headers: await authHeaders(),
      body: formData,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.publicUrl) {
      throw new Error(payload?.error || "Gagal mengunggah media demo.");
    }
    return String(payload.publicUrl);
  }

  async function handleSingleUpload(
    slot: DemoMediaSlotKey,
    file: File | undefined
  ) {
    if (!file) return;
    setBusySlot(slot);
    try {
      const url = await uploadDemoFile(file, slot);
      patchEntry({ [slot]: url } as Partial<DemoMediaEntry>);
      showToast(
        "success",
        `${demoMediaSlotMeta(slot).label} tema ${themeName} diganti. Simpan draf lalu terbitkan agar tampil publik.`
      );
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal mengunggah media demo."
      );
    } finally {
      setBusySlot(null);
    }
  }

  async function handleGalleryUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusySlot("gallery");
    try {
      const current = entry?.gallery ?? [];
      const room = DEMO_GALLERY_MAX - current.length;
      if (room <= 0) {
        showToast("warning", `Galeri demo maksimal ${DEMO_GALLERY_MAX} foto.`);
        return;
      }
      const added: { src: string; isLandscape: boolean }[] = [];
      for (const file of [...files].slice(0, room)) {
        const bitmap = await createImageBitmap(file).catch(() => null);
        const isLandscape = bitmap ? bitmap.width > bitmap.height : false;
        bitmap?.close();
        const url = await uploadDemoFile(file, "gallery");
        added.push({ src: url, isLandscape });
      }
      patchEntry({ gallery: [...current, ...added] });
      showToast(
        "success",
        `${added.length} foto galeri ditambahkan ke demo ${themeName}.`
      );
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal mengunggah galeri demo."
      );
    } finally {
      setBusySlot(null);
    }
  }

  async function handleStoryUpload(index: number, file: File | undefined) {
    if (!file) return;
    setBusySlot(`story-${index}`);
    try {
      const url = await uploadDemoFile(file, "story");
      const story = [...(entry?.story ?? [])];
      while (story.length <= index) story.push("");
      story[index] = url;
      patchEntry({ story });
      showToast("success", `Foto kisah bab ${index + 1} diganti.`);
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal mengunggah foto kisah."
      );
    } finally {
      setBusySlot(null);
    }
  }

  function clearSingleSlot(slot: DemoMediaSlotKey) {
    if (!entry) return;
    const next = { ...entry };
    delete next[slot as keyof DemoMediaEntry];
    updateEntry(next);
  }

  // --- Pemilih undangan aktif ---
  useEffect(() => {
    if (!pickerOpen || !isSuperAdmin) return;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setPickerLoading(true);
      adminFetch<{ invitations: InvitationSummary[] }>(
        `/api/admin/landing/demo-media?q=${encodeURIComponent(pickerQuery.trim())}`
      )
        .then((result) => setInvitations(result.invitations ?? []))
        .catch((error) => {
          showToast(
            "error",
            error instanceof Error
              ? error.message
              : "Gagal memuat undangan aktif."
          );
        })
        .finally(() => setPickerLoading(false));
    }, 300);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [pickerOpen, pickerQuery, isSuperAdmin, showToast]);

  async function selectInvitation(invitation: InvitationSummary) {
    setSelected(invitation);
    setSourceMedia(null);
    // Default aman: tidak ada slot tercentang. Admin memilih slot
    // satu per satu setelah melihat pratinjaunya.
    setCheckedSlots(new Set());
    setConsent(false);
    setPickerLoading(true);
    try {
      const result = await adminFetch<{
        invitation: InvitationSummary;
        media: ExtractedDemoSourceMedia;
      }>(
        `/api/admin/landing/demo-media?slug=${encodeURIComponent(invitation.slug)}`
      );
      setSelected(result.invitation);
      setSourceMedia(result.media);
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal memuat media undangan."
      );
      setSelected(null);
    } finally {
      setPickerLoading(false);
    }
  }

  function sourceSlotFilled(slot: DemoMediaSlotKey): boolean {
    if (!sourceMedia) return false;
    if (slot === "gallery") return sourceMedia.gallery.length > 0;
    if (slot === "story") return sourceMedia.story.some(Boolean);
    return Boolean(sourceMedia[slot]);
  }

  async function handleCopy() {
    if (!selected || !sourceMedia || !consent || checkedSlots.size === 0) return;
    setCopying(true);
    try {
      const result = await adminFetch<CopyResult>(
        "/api/admin/landing/demo-media",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: selected.slug,
            theme,
            slots: [...checkedSlots],
            consent: true,
            content,
          }),
        }
      );
      onDraftSaved(result.data, result.updatedAt);
      setConsent(false);
      setCheckedSlots(new Set());
      if (result.failures.length > 0) {
        showToast(
          "warning",
          `Media tersalin ke draf tema ${themeName}, tetapi ${result.failures.length} berkas gagal: ${result.failures
            .map((f) => `${demoMediaSlotMeta(f.slot).label} (${f.error})`)
            .join("; ")}`
        );
      } else {
        showToast(
          "success",
          `Media undangan ${selected.slug} tersalin ke folder demo dan masuk draf tema ${themeName}. Belum publik sampai diterbitkan.`
        );
      }
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Gagal menyalin media undangan."
      );
    } finally {
      setCopying(false);
    }
  }

  const sections: [string, string][] = [
    ["tema", "Tema"],
    ["aset", "Aset"],
    ...(applicable.includes("gallery") ? [["galeri", "Galeri"] as [string, string]] : []),
    ...(applicable.includes("story") ? [["kisah", "Kisah"] as [string, string]] : []),
    ["sumber", "Undangan Aktif"],
  ];
  const sectionSummary: Record<string, string> = {
    tema: `${themeName} · Kategori ${category} · ${changedThemes} dari ${content.templates.length} tema diganti`,
    aset: `${SINGLE_SLOTS.filter((slot) => applicable.includes(slot) && entry?.[slot as keyof DemoMediaEntry]).length} slot diganti, sisanya bawaan`,
    galeri: entry?.gallery?.length ? `${entry.gallery.length} foto pengganti` : "Galeri bawaan",
    kisah: `${entry?.story?.filter(Boolean).length ?? 0} dari ${demoStorySlotCount(theme)} bab diganti`,
    sumber: selected ? `Sumber /${selected.slug}` : "Salin media undangan pelanggan aktif",
  };
  const sectionProps = (id: string) => ({
    id: `demo-${id}`,
    summary: sectionSummary[id],
    open: openSections.includes(id),
    onToggle: () => toggleSection(id),
  });
  const goToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveSection(id);
    setOpenSections((prev) => (prev.includes(id) ? prev : [...prev, id]));
    document
      .getElementById(`form-demo-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="admin-form-page w-full">
      <p className="admin-p" style={{ margin: "0 0 1rem", lineHeight: 1.55 }}>
        Ganti foto, video, dan musik demo per tema agar tiap demo bervariasi.
        Slot kosong memakai media bawaan; nama, teks, tanggal, dan bank demo
        tetap dari kode. Perubahan mengikuti alur CMS: simpan draf,
        pratinjau, lalu terbitkan — sesudah terbit demo dan kartu katalog
        memakai media baru. Thumbnail orbit dan gambar berbagi (OG) masih
        statis dan belum ikut berubah.
      </p>

      <nav className="admin-form-nav" aria-label="Navigasi bagian Media Demo">
        {sections.map(([id, label]) => (
          <a
            key={id}
            href={`#form-demo-${id}`}
            onClick={(e) => goToSection(e, id)}
            className={activeSection === id ? "active" : undefined}
            aria-current={activeSection === id ? "true" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>

      <div className="admin-form-layout">
        <div className="admin-form-main">
          <div className="admin-form-body flex flex-col gap-6 pb-44 md:gap-8 md:pb-8">
            <FormSection {...sectionProps("tema")} title="Tema Demo">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                <div className="admin-form-group">
                  <label className="admin-label" htmlFor="demo-theme-select">
                    Tema
                  </label>
                  <select
                    id="demo-theme-select"
                    className="admin-input"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  >
                    {[...new Set(content.templates.map((t) => resolveTemplateCategory(t)))].map(
                      (group) => (
                        <optgroup key={group} label={group}>
                          {content.templates
                            .filter((t) => resolveTemplateCategory(t) === group)
                            .map((tpl) => {
                              const count = countDemoMediaSlots(
                                content.demoMedia[tpl.version]
                              );
                              return (
                                <option key={tpl.version} value={tpl.version}>
                                  {tpl.name}
                                  {count > 0 ? ` — ${count} slot diganti` : " — bawaan"}
                                </option>
                              );
                            })}
                        </optgroup>
                      )
                    )}
                  </select>
                  <span className="admin-helper">
                    Kategori {category}
                    {isNoPhotoDemoTheme(theme)
                      ? " · tema tanpa foto, hanya musik yang bisa diganti."
                      : isSinematikDemoTheme(theme)
                        ? " · termasuk video hero & galeri."
                        : " · tanpa slot video (khusus Sinematik Video)."}
                  </span>
                </div>
                <div className="admin-form-group">
                  <label className="admin-label" htmlFor="demo-theme-search">
                    Cari tema
                  </label>
                  <input
                    id="demo-theme-search"
                    className="admin-input"
                    value={themeQuery}
                    placeholder="Nama tema…"
                    onChange={(e) => setThemeQuery(e.target.value)}
                  />
                  <span className="admin-helper">
                    {visibleThemes.length} tema cocok
                    {visibleThemes[0] && themeQuery.trim()
                      ? ` · teratas ${visibleThemes[0].name}`
                      : ""}
                    . Pilih tema lewat daftar Tema di samping.
                  </span>
                </div>
              </div>
              {entry?.source && (
                <div
                  className="admin-alert"
                  role="note"
                  style={{
                    background: "#eef4ff",
                    borderColor: "#bfdbfe",
                    color: "#1e3a8a",
                    marginTop: "1rem",
                  }}
                >
                  <span>
                    Media tema ini disalin dari undangan{" "}
                    <strong>{entry.source.slug}</strong> pada{" "}
                    {new Date(entry.source.copiedAt).toLocaleString("id-ID")} oleh{" "}
                    {entry.source.copiedBy} (slot:{" "}
                    {entry.source.slots
                      .map((slot) => demoMediaSlotMeta(slot).label)
                      .join(", ")}
                    ). Catatan sumber ini hanya ada di draf dan riwayat versi,
                    tidak ikut terbit publik. Untuk menariknya, kembalikan tema
                    ini ke bawaan lalu terbitkan.
                  </span>
                </div>
              )}
              {hasDemoMedia(entry) && (
                <div style={{ marginTop: "1rem" }}>
                  <button
                    type="button"
                    className="admin-delete-btn"
                    onClick={() => updateEntry(undefined)}
                  >
                    Kembalikan semua media {themeName} ke bawaan
                  </button>
                </div>
              )}
            </FormSection>

            <FormSection {...sectionProps("aset")} title="Berkas Aset">
              <p className="admin-helper" style={{ marginBottom: "1rem" }}>
                Klik kotak unggah untuk memilih berkas. Foto dikompresi
                otomatis hemat kualitas HP, video dan musik mengikuti preset
                slot undangan yang setara. Slot kosong memakai media bawaan;
                pratinjau muncul setelah terunggah.
              </p>
              <div className="admin-asset-grid">
                {SINGLE_SLOTS.filter((slot) => applicable.includes(slot)).map(
                  (slot) => {
                    const meta = demoMediaSlotMeta(slot);
                    const url = (entry?.[slot] as string | undefined) ?? "";
                    return (
                      <div key={slot}>
                        <label style={labelStyle}>
                          {meta.label}
                          {url ? " · diganti" : " · bawaan"}
                          <input
                            type="file"
                            className="admin-file-input"
                            title="Pilih berkas (dikompresi otomatis)"
                            accept={meta.accept}
                            disabled={busySlot !== null}
                            onChange={(e) => {
                              void handleSingleUpload(slot, e.target.files?.[0]);
                              e.target.value = "";
                            }}
                            style={{ fontWeight: 400 }}
                          />
                        </label>
                        {busySlot === slot && (
                          <span className="admin-helper">Mengunggah…</span>
                        )}
                        <SlotPreview url={url} kind={meta.kind} label={meta.label} />
                        {url && (
                          <div style={{ marginTop: 10 }}>
                            <button
                              type="button"
                              className="admin-delete-btn"
                              onClick={() => clearSingleSlot(slot)}
                            >
                              Kembalikan ke bawaan
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  }
                )}
              </div>
            </FormSection>

            {applicable.includes("gallery") && (
              <FormSection {...sectionProps("galeri")} title="Galeri">
                <p className="admin-helper" style={{ marginBottom: "1rem" }}>
                  Pilih beberapa foto sekaligus (JPG/PNG/WebP, foto dikompresi
                  otomatis). Tambah foto mengganti seluruh galeri tema ini,
                  maksimal {DEMO_GALLERY_MAX} foto.
                </p>
                <input
                  type="file"
                  multiple
                  className="admin-input"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={busySlot !== null}
                  onChange={(e) => {
                    void handleGalleryUpload(e.target.files);
                    e.target.value = "";
                  }}
                />
                {busySlot === "gallery" && (
                  <span className="admin-helper">Mengunggah…</span>
                )}
                {entry?.gallery?.length ? (
                  <>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fill, minmax(120px, 1fr))",
                        gap: "1rem",
                        marginTop: "1.5rem",
                      }}
                    >
                      {entry.gallery.map((item, idx) => (
                        <div
                          key={`${item.src}-${idx}`}
                          style={{
                            position: "relative",
                            borderRadius: "12px",
                            overflow: "hidden",
                            border: "1px solid #eee",
                            boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                            backgroundColor: "white",
                            padding: "8px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "10px",
                              fontWeight: "bold",
                              marginBottom: "6px",
                              color: "var(--admin-primary)",
                            }}
                          >
                            Foto #{idx + 1}
                          </div>
                          <div
                            style={{
                              position: "relative",
                              aspectRatio: "1/1",
                              borderRadius: "8px",
                              overflow: "hidden",
                              marginBottom: "8px",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.src}
                              alt={`Preview foto galeri ${idx + 1}`}
                              loading="lazy"
                              decoding="async"
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                            />
                            <button
                              type="button"
                              aria-label={`Hapus foto galeri ${idx + 1}`}
                              title="Hapus foto"
                              onClick={() =>
                                patchEntry({
                                  gallery: (entry.gallery ?? []).filter(
                                    (_, i) => i !== idx
                                  ),
                                })
                              }
                              style={removeBtnStyle}
                            >
                              ×
                            </button>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              gap: "0.35rem",
                              justifyContent: "space-between",
                            }}
                          >
                            <button
                              type="button"
                              className="admin-btn admin-btn-ghost"
                              style={{ minHeight: 36, padding: "0.2rem 0.5rem" }}
                              disabled={idx === 0}
                              aria-label={`Geser foto galeri ${idx + 1} ke kiri`}
                              onClick={() => {
                                const gallery = [...(entry.gallery ?? [])];
                                [gallery[idx - 1], gallery[idx]] = [
                                  gallery[idx],
                                  gallery[idx - 1],
                                ];
                                patchEntry({ gallery });
                              }}
                            >
                              ←
                            </button>
                            <label
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                fontSize: "11px",
                                color: "#64748b",
                              }}
                            >
                              <input type="checkbox" checked={item.isLandscape} readOnly />
                              Lanskap
                            </label>
                            <button
                              type="button"
                              className="admin-btn admin-btn-ghost"
                              style={{ minHeight: 36, padding: "0.2rem 0.5rem" }}
                              disabled={idx === (entry.gallery?.length ?? 0) - 1}
                              aria-label={`Geser foto galeri ${idx + 1} ke kanan`}
                              onClick={() => {
                                const gallery = [...(entry.gallery ?? [])];
                                [gallery[idx + 1], gallery[idx]] = [
                                  gallery[idx],
                                  gallery[idx + 1],
                                ];
                                patchEntry({ gallery });
                              }}
                            >
                              →
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: "1rem" }}>
                      <button
                        type="button"
                        className="admin-delete-btn"
                        onClick={() => patchEntry({ gallery: undefined })}
                      >
                        Kembalikan galeri ke bawaan
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="admin-p" style={{ margin: "1rem 0 0" }}>
                    Belum diganti — demo memakai galeri bawaan.
                  </p>
                )}
              </FormSection>
            )}

            {applicable.includes("story") && (
              <FormSection {...sectionProps("kisah")} title="Kisah Cinta">
                <p className="admin-helper" style={{ marginBottom: "1rem" }}>
                  Foto kisah {demoStorySlotCount(theme)} bab; teks kisah tetap
                  bawaan.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  {Array.from({ length: demoStorySlotCount(theme) }, (_, index) => {
                    const url = entry?.story?.[index] ?? "";
                    return (
                      <div
                        key={index}
                        className="grid grid-cols-1 md:grid-cols-[140px_minmax(0,1fr)_auto] gap-4 md:gap-6"
                        style={{
                          border: "1px solid #eee",
                          padding: "1rem",
                          borderRadius: "16px",
                          backgroundColor: "#f9fafb",
                        }}
                      >
                        <div>
                          <div className="admin-story-title">Kisah {index + 1}</div>
                          <label style={labelStyle}>
                            Foto
                            <input
                              type="file"
                              className="admin-file-input"
                              title="Pilih berkas (dikompresi otomatis)"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              disabled={busySlot !== null}
                              onChange={(e) => {
                                void handleStoryUpload(index, e.target.files?.[0]);
                                e.target.value = "";
                              }}
                              style={{ fontWeight: 400, fontSize: "11px", marginBottom: 8 }}
                            />
                          </label>
                          {busySlot === `story-${index}` && (
                            <span className="admin-helper">Mengunggah…</span>
                          )}
                          <SlotPreview
                            url={url}
                            kind="image"
                            label={`Foto kisah bab ${index + 1}`}
                          />
                        </div>
                        <div>
                          <p className="admin-p" style={{ margin: 0 }}>
                            {url
                              ? "Foto bab ini sudah diganti."
                              : "Bab ini memakai foto kisah bawaan."}
                          </p>
                        </div>
                        {url && (
                          <button
                            type="button"
                            className="admin-delete-btn"
                            onClick={() => {
                              const story = [...(entry?.story ?? [])];
                              story[index] = "";
                              patchEntry({ story });
                            }}
                          >
                            Kembalikan ke bawaan
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </FormSection>
            )}

            <FormSection {...sectionProps("sumber")} title="Ambil dari Undangan Aktif">
              <p className="admin-helper" style={{ marginBottom: "1rem" }}>
                Salin media undangan pelanggan yang aktif ke tema {themeName}.
                Berkas disalin ke folder demo (bukan menunjuk berkas
                pelanggan) dan masuk draf, belum publik sampai diterbitkan.
              </p>
              {!isSuperAdmin && (
                <p className="admin-p" style={{ margin: 0, lineHeight: 1.5 }}>
                  Pemilih undangan aktif hanya untuk admin utama karena
                  medianya milik pelanggan dan akan tampil di demo publik.
                  Admin website tetap bisa mengganti media demo lewat unggah
                  manual di bagian Berkas Aset.
                </p>
              )}
              {isSuperAdmin && (
                <>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    aria-expanded={pickerOpen}
                    onClick={() => setPickerOpen((open) => !open)}
                    style={{ minHeight: 44 }}
                  >
                    {pickerOpen ? "Tutup pemilih" : "Ambil dari undangan aktif"}
                  </button>
                  {pickerOpen && (
                    <div style={{ display: "grid", gap: "0.9rem", marginTop: "1rem" }}>
                      <div className="admin-form-group">
                        <label className="admin-label" htmlFor="demo-source-search">
                          Cari undangan aktif (slug atau nama mempelai)
                        </label>
                        <input
                          id="demo-source-search"
                          className="admin-input"
                          value={pickerQuery}
                          placeholder="mis. fizah-hanif atau nama mempelai…"
                          onChange={(e) => setPickerQuery(e.target.value)}
                        />
                        <span className="admin-helper">
                          Hanya undangan aktif/terbit yang tampil. Daftar hanya
                          memuat slug, nama mempelai, tema, dan status.
                        </span>
                      </div>

                      {pickerLoading && !selected && (
                        <p className="admin-p" style={{ margin: 0 }}>
                          Memuat undangan aktif…
                        </p>
                      )}
                      {!pickerLoading && invitations.length === 0 && (
                        <p className="admin-p" style={{ margin: 0 }}>
                          Tidak ada undangan aktif yang cocok.
                        </p>
                      )}
                      <div style={{ display: "grid", gap: "0.45rem" }}>
                        {invitations.map((invitation) => {
                          const active = selected?.slug === invitation.slug;
                          return (
                            <button
                              key={invitation.slug}
                              type="button"
                              aria-pressed={active}
                              onClick={() => void selectInvitation(invitation)}
                              className="admin-btn admin-btn-ghost"
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: "0.75rem",
                                flexWrap: "wrap",
                                textAlign: "left",
                                minHeight: 48,
                                borderColor: active
                                  ? "var(--color-admin-primary, #0156fc)"
                                  : undefined,
                                background: active
                                  ? "var(--color-admin-primary-50, #eef4ff)"
                                  : undefined,
                              }}
                            >
                              <span>
                                <strong>
                                  {invitation.brideName || "Mempelai wanita"} &amp;{" "}
                                  {invitation.groomName || "Mempelai pria"}
                                </strong>{" "}
                                · /{invitation.slug}
                              </span>
                              <span className="admin-badge admin-badge-success">
                                {invitation.status} · {invitation.templateVersion}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {selected && sourceMedia && (
                        <div style={{ display: "grid", gap: "0.85rem" }}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: "0.75rem",
                              flexWrap: "wrap",
                              alignItems: "center",
                            }}
                          >
                            <span className="admin-label">
                              Slot media dari /{selected.slug} untuk tema {themeName}
                            </span>
                            <button
                              type="button"
                              className="admin-btn admin-btn-ghost"
                              onClick={() =>
                                setCheckedSlots(
                                  new Set(applicable.filter(sourceSlotFilled))
                                )
                              }
                            >
                              Pilih semua slot terisi
                            </button>
                          </div>
                          <p className="admin-p" style={{ margin: 0, lineHeight: 1.5 }}>
                            Tidak ada slot yang tercentang otomatis — centang
                            hanya media yang memang boleh tampil di demo publik.
                          </p>
                          <div style={{ display: "grid", gap: "0.55rem" }}>
                            {applicable.map((slot) => {
                              const meta = demoMediaSlotMeta(slot);
                              const filled = sourceSlotFilled(slot);
                              const checked = checkedSlots.has(slot);
                              return (
                                <label
                                  key={slot}
                                  className="admin-form-check"
                                  style={{
                                    border: "1px solid var(--color-admin-border, #e3e9f5)",
                                    borderRadius: 12,
                                    padding: "0.65rem 0.8rem",
                                    background: checked ? "#eef4ff" : "#ffffff",
                                    opacity: filled ? 1 : 0.55,
                                    cursor: filled ? "pointer" : "not-allowed",
                                    marginBottom: 0,
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={!filled}
                                    onChange={(e) => {
                                      setCheckedSlots((prev) => {
                                        const next = new Set(prev);
                                        if (e.target.checked) next.add(slot);
                                        else next.delete(slot);
                                        return next;
                                      });
                                    }}
                                    style={{ width: 20, height: 20, flexShrink: 0 }}
                                  />
                                  <span style={{ display: "grid", gap: "0.15rem", flex: 1, minWidth: 0 }}>
                                    <strong style={{ fontSize: "0.88rem" }}>
                                      {meta.label}
                                    </strong>
                                    <span className="admin-helper">
                                      {!filled
                                        ? "Kosong di undangan sumber"
                                        : slot === "gallery"
                                          ? `${sourceMedia.gallery.length} foto akan disalin`
                                          : slot === "story"
                                            ? `${sourceMedia.story.filter(Boolean).length} foto bab akan disalin (teks kisah tidak ikut)`
                                            : "Akan disalin ke folder demo"}
                                    </span>
                                  </span>
                                  {filled && meta.kind === "image" && slot !== "gallery" && slot !== "story" && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={sourceMedia[slot] as string}
                                      alt=""
                                      loading="lazy"
                                      style={{
                                        width: 52,
                                        height: 64,
                                        objectFit: "cover",
                                        borderRadius: 8,
                                        flexShrink: 0,
                                      }}
                                    />
                                  )}
                                  {filled && slot === "gallery" && (
                                    <span style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                                      {sourceMedia.gallery.slice(0, 4).map((item) => (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                          key={item.src}
                                          src={item.src}
                                          alt=""
                                          loading="lazy"
                                          style={{
                                            width: 40,
                                            height: 52,
                                            objectFit: "cover",
                                            borderRadius: 6,
                                          }}
                                        />
                                      ))}
                                    </span>
                                  )}
                                  {filled && slot === "story" && (
                                    <span style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                                      {sourceMedia.story
                                        .filter(Boolean)
                                        .slice(0, 4)
                                        .map((src) => (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img
                                            key={src}
                                            src={src}
                                            alt=""
                                            loading="lazy"
                                            style={{
                                              width: 40,
                                              height: 52,
                                              objectFit: "cover",
                                              borderRadius: 6,
                                            }}
                                          />
                                        ))}
                                    </span>
                                  )}
                                </label>
                              );
                            })}
                          </div>

                          <label className="admin-form-warning" style={{ display: "flex", gap: "0.7rem", alignItems: "flex-start", cursor: "pointer", marginTop: 0 }}>
                            <input
                              type="checkbox"
                              checked={consent}
                              onChange={(e) => setConsent(e.target.checked)}
                              style={{ width: 20, height: 20, flexShrink: 0, marginTop: 2 }}
                            />
                            <span>{DEMO_MEDIA_CONSENT_TEXT}</span>
                          </label>

                          <button
                            type="button"
                            className="admin-btn admin-btn-primary"
                            disabled={!consent || checkedSlots.size === 0 || copying}
                            onClick={() => void handleCopy()}
                            style={{ justifySelf: "start", minHeight: 44 }}
                          >
                            {copying
                              ? "Menyalin berkas ke folder demo…"
                              : `Salin ${checkedSlots.size} slot ke draf tema ${themeName}`}
                          </button>
                          {!consent && (
                            <span className="admin-helper">
                              Tombol salin aktif setelah konfirmasi izin
                              dicentang dan minimal satu slot dipilih.
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </FormSection>
          </div>
        </div>

        <button
          type="button"
          className="admin-preview-toggle"
          onClick={() => setPreviewOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={previewOpen}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          Pratinjau
        </button>
        {previewOpen && (
          <div className="admin-preview-backdrop" onClick={() => setPreviewOpen(false)} />
        )}
        <aside
          className={`admin-preview${previewOpen ? " admin-preview-open" : ""}`}
          aria-label="Pratinjau demo"
          role={previewOpen ? "dialog" : undefined}
          aria-modal={previewOpen || undefined}
        >
          <div className="admin-preview-head">
            <strong>Pratinjau Langsung</strong>
            <span>
              {themeName} · Kategori {category} · sampul statis, tanpa suara
            </span>
            <div className="admin-preview-controls">
              <a
                href={`/demo/${theme}`}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-preview-full-btn"
                style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
              >
                Buka demo live (versi terbit)
              </a>
            </div>
            <button
              type="button"
              className="admin-preview-close"
              onClick={() => setPreviewOpen(false)}
              aria-label="Tutup pratinjau"
            >
              ×
            </button>
          </div>
          <div className="admin-preview-phone">
            <div className="admin-preview-screen">
              <LazyCatalogPreview
                key={`${theme}:${JSON.stringify(entry ?? {})}`}
                version={theme}
                immediate
                demoMedia={entry}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
