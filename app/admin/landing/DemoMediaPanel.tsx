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

const boxStyle: React.CSSProperties = {
  border: "1px solid var(--color-admin-border, #e3e9f5)",
  borderRadius: 14,
  background: "#fbfcfe",
  padding: "1rem 1.1rem",
  display: "grid",
  gap: "0.85rem",
  alignContent: "start",
};

const thumbStyle: React.CSSProperties = {
  width: "100%",
  aspectRatio: "4 / 5",
  objectFit: "cover",
  borderRadius: 10,
  background: "#e8eef7",
  display: "block",
};

function SlotPreview({
  url,
  kind,
  label,
}: {
  url: string;
  kind: "image" | "video" | "audio";
  label: string;
}) {
  if (!url) {
    return (
      <div
        style={{
          ...thumbStyle,
          display: "grid",
          placeItems: "center",
          color: "var(--color-admin-text-muted, #64748b)",
          fontSize: "0.8rem",
          textAlign: "center",
          padding: "0.5rem",
          boxSizing: "border-box",
        }}
      >
        Media bawaan
      </div>
    );
  }
  if (kind === "video") {
    return (
      <video
        src={url}
        muted
        playsInline
        preload="metadata"
        controls
        aria-label={label}
        style={thumbStyle}
      />
    );
  }
  if (kind === "audio") {
    return (
      <div style={{ display: "grid", gap: "0.4rem" }}>
        <span className="admin-helper">Musik pengganti terpasang.</span>
        <audio src={url} controls preload="none" style={{ width: "100%" }} />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={label} loading="lazy" style={thumbStyle} />;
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

  return (
    <div style={{ display: "grid", gap: "1.15rem" }}>
      <p className="admin-p" style={{ margin: 0, lineHeight: 1.55 }}>
        Ganti foto, video, dan musik demo per tema agar tiap demo bervariasi.
        Slot kosong memakai media bawaan; nama, teks, tanggal, dan bank demo
        tetap dari kode. {changedThemes} dari {content.templates.length} tema
        sudah diganti medianya. Perubahan mengikuti alur CMS: simpan draf,
        pratinjau, lalu terbitkan — sesudah terbit demo dan kartu katalog
        memakai media baru. Thumbnail orbit dan gambar berbagi (OG) masih
        statis dan belum ikut berubah.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
          gap: "1.15rem",
          alignItems: "start",
        }}
      >
        <div style={boxStyle}>
          <label style={{ display: "grid", gap: "0.4rem" }}>
            <span className="admin-label">Cari tema</span>
            <input
              className="admin-input"
              value={themeQuery}
              placeholder="Nama tema…"
              onChange={(e) => setThemeQuery(e.target.value)}
            />
          </label>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(138px, 1fr))",
              gap: "0.5rem",
              maxHeight: 420,
              overflowY: "auto",
              paddingRight: 2,
            }}
            role="listbox"
            aria-label="Pilih tema demo"
          >
            {visibleThemes.map((tpl) => {
              const count = countDemoMediaSlots(content.demoMedia[tpl.version]);
              const active = tpl.version === theme;
              return (
                <button
                  key={tpl.version}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => setTheme(tpl.version)}
                  className="admin-btn admin-btn-ghost"
                  style={{
                    display: "grid",
                    gap: "0.2rem",
                    justifyItems: "start",
                    textAlign: "left",
                    minHeight: 52,
                    borderColor: active
                      ? "var(--color-admin-primary, #0156fc)"
                      : undefined,
                    background: active
                      ? "var(--color-admin-primary-50, #eef4ff)"
                      : undefined,
                  }}
                >
                  <span style={{ fontWeight: 650 }}>{tpl.name}</span>
                  <span
                    className={`admin-badge ${count > 0 ? "admin-badge-blue" : "admin-badge-gray"}`}
                  >
                    {count > 0 ? `${count} slot diganti` : "Bawaan"}
                  </span>
                </button>
              );
            })}
          </div>
          <div style={{ display: "grid", justifyItems: "center", gap: "0.5rem" }}>
            <span className="admin-label">
              Pratinjau sampul {themeName} (statis, tanpa suara)
            </span>
            <div style={{ width: "min(260px, 100%)" }}>
              <LazyCatalogPreview
                key={`${theme}:${JSON.stringify(entry ?? {})}`}
                version={theme}
                immediate
                demoMedia={entry}
              />
            </div>
            <a
              href={`/demo/${theme}`}
              target="_blank"
              rel="noopener noreferrer"
              className="admin-btn admin-btn-ghost"
            >
              Buka demo live (versi terbit)
            </a>
          </div>
        </div>

        <div style={{ display: "grid", gap: "1.15rem" }}>
          <div style={boxStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.75rem",
                flexWrap: "wrap",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700 }}>
                  {themeName}
                </h3>
                <p className="admin-p" style={{ margin: "0.2rem 0 0" }}>
                  Kategori {category}
                  {isNoPhotoDemoTheme(theme)
                    ? " · tema tanpa foto, hanya musik yang bisa diganti"
                    : isSinematikDemoTheme(theme)
                      ? " · termasuk video hero & galeri"
                      : " · tanpa slot video (khusus Sinematik Video)"}
                </p>
              </div>
              {hasDemoMedia(entry) && (
                <button
                  type="button"
                  className="admin-btn admin-btn-danger"
                  onClick={() => updateEntry(undefined)}
                >
                  Kembalikan semua ke bawaan
                </button>
              )}
            </div>
            {entry?.source && (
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
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fill, minmax(min(190px, 100%), 1fr))",
              gap: "1rem",
            }}
          >
            {SINGLE_SLOTS.filter((slot) => applicable.includes(slot)).map(
              (slot) => {
                const meta = demoMediaSlotMeta(slot);
                const url = (entry?.[slot] as string | undefined) ?? "";
                return (
                  <div key={slot} style={boxStyle}>
                    <span className="admin-label">{meta.label}</span>
                    <SlotPreview url={url} kind={meta.kind} label={meta.label} />
                    <span
                      className={`admin-badge ${url ? "admin-badge-blue" : "admin-badge-gray"}`}
                      style={{ justifySelf: "start" }}
                    >
                      {url ? "Diganti" : "Bawaan"}
                    </span>
                    <label
                      className="admin-btn admin-btn-ghost"
                      style={{ cursor: "pointer", justifyContent: "center" }}
                    >
                      {busySlot === slot
                        ? "Mengunggah…"
                        : url
                          ? "Ganti berkas"
                          : "Unggah berkas"}
                      <input
                        type="file"
                        accept={meta.accept}
                        hidden
                        disabled={busySlot !== null}
                        onChange={(e) => {
                          void handleSingleUpload(slot, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {url && (
                      <button
                        type="button"
                        className="admin-btn admin-btn-ghost"
                        onClick={() => clearSingleSlot(slot)}
                      >
                        Kembalikan ke bawaan
                      </button>
                    )}
                  </div>
                );
              }
            )}
          </div>

          {applicable.includes("gallery") && (
            <div style={boxStyle}>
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
                  Galeri foto{" "}
                  {entry?.gallery?.length
                    ? `(${entry.gallery.length} foto pengganti)`
                    : "(bawaan)"}
                </span>
                <span style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <label
                    className="admin-btn admin-btn-ghost"
                    style={{ cursor: "pointer" }}
                  >
                    {busySlot === "gallery" ? "Mengunggah…" : "Tambah foto"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      multiple
                      hidden
                      disabled={busySlot !== null}
                      onChange={(e) => {
                        void handleGalleryUpload(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {entry?.gallery?.length ? (
                    <button
                      type="button"
                      className="admin-btn admin-btn-ghost"
                      onClick={() => patchEntry({ gallery: undefined })}
                    >
                      Kembalikan ke bawaan
                    </button>
                  ) : null}
                </span>
              </div>
              {entry?.gallery?.length ? (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(min(110px, 100%), 1fr))",
                    gap: "0.6rem",
                  }}
                >
                  {entry.gallery.map((item, index) => (
                    <figure key={`${item.src}-${index}`} style={{ margin: 0, display: "grid", gap: "0.35rem" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.src}
                        alt={`Galeri demo ${index + 1}`}
                        loading="lazy"
                        style={{ ...thumbStyle, aspectRatio: "1 / 1" }}
                      />
                      <figcaption
                        style={{
                          display: "flex",
                          gap: "0.3rem",
                          justifyContent: "space-between",
                        }}
                      >
                        <button
                          type="button"
                          className="admin-btn admin-btn-ghost"
                          style={{ minHeight: 36, padding: "0.2rem 0.5rem" }}
                          disabled={index === 0}
                          aria-label={`Geser foto galeri ${index + 1} ke kiri`}
                          onClick={() => {
                            const gallery = [...(entry.gallery ?? [])];
                            [gallery[index - 1], gallery[index]] = [
                              gallery[index],
                              gallery[index - 1],
                            ];
                            patchEntry({ gallery });
                          }}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          style={{ minHeight: 36, padding: "0.2rem 0.5rem" }}
                          aria-label={`Hapus foto galeri ${index + 1}`}
                          onClick={() =>
                            patchEntry({
                              gallery: (entry.gallery ?? []).filter(
                                (_, i) => i !== index
                              ),
                            })
                          }
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-ghost"
                          style={{ minHeight: 36, padding: "0.2rem 0.5rem" }}
                          disabled={index === (entry.gallery?.length ?? 0) - 1}
                          aria-label={`Geser foto galeri ${index + 1} ke kanan`}
                          onClick={() => {
                            const gallery = [...(entry.gallery ?? [])];
                            [gallery[index + 1], gallery[index]] = [
                              gallery[index],
                              gallery[index + 1],
                            ];
                            patchEntry({ gallery });
                          }}
                        >
                          →
                        </button>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <p className="admin-p" style={{ margin: 0 }}>
                  Belum diganti — demo memakai galeri bawaan. Tambah foto untuk
                  mengganti seluruh galeri tema ini (maksimal {DEMO_GALLERY_MAX}{" "}
                  foto, urutan bisa digeser).
                </p>
              )}
            </div>
          )}

          {applicable.includes("story") && (
            <div style={boxStyle}>
              <span className="admin-label">
                Foto kisah ({demoStorySlotCount(theme)} bab; teks kisah tetap
                bawaan)
              </span>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(min(150px, 100%), 1fr))",
                  gap: "0.85rem",
                }}
              >
                {Array.from({ length: demoStorySlotCount(theme) }, (_, index) => {
                  const url = entry?.story?.[index] ?? "";
                  return (
                    <div key={index} style={{ display: "grid", gap: "0.5rem" }}>
                      <span className="admin-helper">Bab {index + 1}</span>
                      <SlotPreview
                        url={url}
                        kind="image"
                        label={`Foto kisah bab ${index + 1}`}
                      />
                      <label
                        className="admin-btn admin-btn-ghost"
                        style={{ cursor: "pointer", justifyContent: "center" }}
                      >
                        {busySlot === `story-${index}`
                          ? "Mengunggah…"
                          : url
                            ? "Ganti foto"
                            : "Unggah foto"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          hidden
                          disabled={busySlot !== null}
                          onChange={(e) => {
                            void handleStoryUpload(index, e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {url && (
                        <button
                          type="button"
                          className="admin-btn admin-btn-ghost"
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
            </div>
          )}

          <div style={boxStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "0.75rem",
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700 }}>
                  Ambil dari undangan aktif
                </h3>
                <p className="admin-p" style={{ margin: "0.2rem 0 0", lineHeight: 1.5 }}>
                  Salin media undangan pelanggan yang aktif ke tema {themeName}.
                  Berkas disalin ke folder demo (bukan menunjuk berkas
                  pelanggan) dan masuk draf, belum publik sampai diterbitkan.
                </p>
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  aria-expanded={pickerOpen}
                  onClick={() => setPickerOpen((open) => !open)}
                >
                  {pickerOpen ? "Tutup pemilih" : "Ambil dari undangan aktif"}
                </button>
              )}
            </div>

            {!isSuperAdmin && (
              <p className="admin-p" style={{ margin: 0, lineHeight: 1.5 }}>
                Pemilih undangan aktif hanya untuk admin utama karena medianya
                milik pelanggan dan akan tampil di demo publik. Admin website
                tetap bisa mengganti media demo lewat unggah manual di atas.
              </p>
            )}

            {isSuperAdmin && pickerOpen && (
              <div style={{ display: "grid", gap: "0.9rem" }}>
                <label style={{ display: "grid", gap: "0.4rem" }}>
                  <span className="admin-label">
                    Cari undangan aktif (slug atau nama mempelai)
                  </span>
                  <input
                    className="admin-input"
                    value={pickerQuery}
                    placeholder="mis. fizah-hanif atau nama mempelai…"
                    onChange={(e) => setPickerQuery(e.target.value)}
                  />
                  <span className="admin-helper">
                    Hanya undangan aktif/terbit yang tampil. Daftar hanya
                    memuat slug, nama mempelai, tema, dan status.
                  </span>
                </label>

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
                      Tidak ada slot yang tercentang otomatis — centang hanya
                      media yang memang boleh tampil di demo publik.
                    </p>
                    <div style={{ display: "grid", gap: "0.55rem" }}>
                      {applicable.map((slot) => {
                        const meta = demoMediaSlotMeta(slot);
                        const filled = sourceSlotFilled(slot);
                        const checked = checkedSlots.has(slot);
                        return (
                          <label
                            key={slot}
                            style={{
                              display: "flex",
                              gap: "0.75rem",
                              alignItems: "center",
                              border: "1px solid var(--color-admin-border, #e3e9f5)",
                              borderRadius: 12,
                              padding: "0.65rem 0.8rem",
                              background: checked ? "#eef4ff" : "#ffffff",
                              opacity: filled ? 1 : 0.55,
                              cursor: filled ? "pointer" : "not-allowed",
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

                    <label
                      style={{
                        display: "flex",
                        gap: "0.7rem",
                        alignItems: "flex-start",
                        border: "1px solid #fde68a",
                        background: "#fffbeb",
                        borderRadius: 12,
                        padding: "0.8rem 0.9rem",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        style={{ width: 20, height: 20, flexShrink: 0, marginTop: 2 }}
                      />
                      <span style={{ fontSize: "0.88rem", lineHeight: 1.5 }}>
                        {DEMO_MEDIA_CONSENT_TEXT}
                      </span>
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
                        Tombol salin aktif setelah konfirmasi izin dicentang dan
                        minimal satu slot dipilih.
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
