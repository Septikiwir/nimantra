"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import "@/lib/display-fonts";
import BrandLogo from "@/components/BrandLogo";
import { useToast } from "../Toast";
import { useDialog } from "@/lib/use-dialog";
import {
  cleanPortalSlug,
  mainOriginFromOrigin,
} from "@/lib/guest-portal";
import {
  DEFAULT_SHARE_TEMPLATE,
  defaultShareTemplateForReligion,
  personalizedLink,
  renderShareMessage,
  sharePresetOptions,
  whatsappShareUrl,
} from "@/lib/share";
import styles from "./tamu.module.css";
import { SITE_URL } from "@/lib/site-url";

const noopSubscribe = () => () => {};

interface PortalStatus {
  slug: string;
  brideName?: string;
  groomName?: string;
  coupleNames: string;
  templateVersion: string | null;
  entitlementType: string | null;
  religion: string | null;
}

const VARIABLE_CHIPS = ["[tamu]", "[mempelai_1]", "[mempelai_2]", "[link]"] as const;

const WHATSAPP_ICON_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413";

export default function GuestPortalClient({
  initialSlug,
}: {
  initialSlug: string;
}) {
  const { showToast, toastNode } = useToast();
  const [lang, setLang] = useState<"id" | "en">("id");
  const isEn = lang === "en";

  const [slug, setSlug] = useState(initialSlug);
  const [slugInput, setSlugInput] = useState(initialSlug);
  const [slugError, setSlugError] = useState("");
  const [status, setStatus] = useState<PortalStatus | null>(null);
  const [loading, setLoading] = useState(Boolean(initialSlug));
  const [loadError, setLoadError] = useState("");

  // Share template & link generator state
  const [template, setTemplate] = useState(DEFAULT_SHARE_TEMPLATE);
  const [guestNameInput, setGuestNameInput] = useState("");
  const [generatedName, setGeneratedName] = useState("");
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Modal template pesan
  const [modalOpen, setModalOpen] = useState(false);
  const [draftTemplate, setDraftTemplate] = useState("");
  const [selectedPresetKey, setSelectedPresetKey] = useState("default");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  useDialog(modalRef, modalOpen, () => {
    if (!savingTemplate) setModalOpen(false);
  });

  const publicOrigin = useSyncExternalStore(
    noopSubscribe,
    () => mainOriginFromOrigin(window.location.origin),
    () => SITE_URL
  );

  // Muat metadata undangan saat halaman dibuka tanpa verifikasi PIN
  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/tamu/auth?id=${encodeURIComponent(slug)}`)
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload?.error || "Undangan tidak ditemukan");
        }
        return payload as PortalStatus;
      })
      .then((payload) => {
        if (!active) return;
        setLoadError("");
        setStatus(payload);
        setTemplate(
          defaultShareTemplateForReligion(payload.religion) || DEFAULT_SHARE_TEMPLATE
        );
      })
      .catch((err) => {
        if (!active) return;
        setStatus(null);
        setLoadError(
          err instanceof Error ? err.message : "Gagal memuat portal undangan"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!status?.slug) return;
    let active = true;
    const targetSlug = status.slug;
    fetch(`/api/tamu/share?slug=${encodeURIComponent(targetSlug)}`)
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.error || "Gagal memuat template");
        return payload;
      })
      .then((payload) => {
        if (!active || !payload) return;
        setTemplate(
          payload.template || defaultShareTemplateForReligion(payload.religion)
        );
      })
      .catch(() => {
        // Fallback ke template default agama undangan
      });
    return () => {
      active = false;
    };
  }, [status?.slug]);

  const presetOptions = useMemo(
    () => sharePresetOptions(status?.religion),
    [status?.religion]
  );

  function linkFor(guestName: string): string {
    return personalizedLink(
      publicOrigin,
      status?.slug || slug,
      status?.templateVersion || "v1",
      guestName
    );
  }

  function formattedMessage(guestName: string, tpl = template): string {
    const link = linkFor(guestName);
    return renderShareMessage(
      tpl,
      {
        nama: guestName,
        link,
        mempelai: status?.coupleNames || slug,
        mempelai1: status?.brideName,
        mempelai2: status?.groomName,
      },
      status?.religion
    );
  }

  function handleOpenSlug(e: React.FormEvent) {
    e.preventDefault();
    const targetSlug = cleanPortalSlug(slugInput);
    if (!targetSlug) {
      setSlugError(
        isEn
          ? "Please enter the invitation ID."
          : "Masukkan ID/slug undangan terlebih dahulu."
      );
      return;
    }
    setSlugError("");
    setLoadError("");
    setLoading(true);
    if (typeof window !== "undefined") {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("id", targetSlug);
      window.history.replaceState(null, "", nextUrl.toString());
    }
    setSlug(targetSlug);
  }

  function handleGenerateLink(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = guestNameInput.trim().replace(/\s+/g, " ");
    if (!cleaned) {
      showToast(
        "warning",
        isEn ? "Please type a guest name first." : "Masukkan nama tamu terlebih dahulu."
      );
      return;
    }
    setGeneratedName(cleaned);
    setCopiedUrl(false);

    // Catat nama tamu di background ke riwayat share admin/member
    void fetch("/api/tamu/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: status?.slug || slug, name: cleaned }),
    }).catch(() => {});
  }

  async function copyGeneratedLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      showToast(
        "success",
        isEn ? "Invitation link copied." : "Link undangan berhasil disalin."
      );
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      showToast("warning", url);
    }
  }

  async function shareOtherMedia(name: string) {
    const url = linkFor(name);
    const text = formattedMessage(name);
    // Hanya kirim `text` (sudah memuat pesan lengkap + link) agar aplikasi medsos
    // tidak membuang isi pesan saat properti `url` terpisah diterima OS share sheet.
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        const sharePromise = navigator.share({
          title: status?.coupleNames
            ? `Undangan Pernikahan ${status.coupleNames}`
            : "Undangan Pernikahan",
          text,
        });
        if (typeof navigator.clipboard?.writeText === "function") {
          void navigator.clipboard.writeText(text).catch(() => {});
        }
        await sharePromise;
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(
        "success",
        isEn
          ? "Invitation message & link copied for sharing."
          : "Pesan undangan & link tersalin — siap tempel ke media sosial."
      );
    } catch {
      showToast("warning", url);
    }
  }

  function openTemplateModal() {
    setDraftTemplate(template);
    const matched = presetOptions.find((p) => p.template.trim() === template.trim());
    setSelectedPresetKey(matched ? matched.key : "custom");
    setModalOpen(true);
  }

  function handlePresetChange(key: string) {
    setSelectedPresetKey(key);
    if (key === "custom") return;
    const found = presetOptions.find((p) => p.key === key);
    if (found) setDraftTemplate(found.template);
  }

  function insertChip(chip: string) {
    const el = textareaRef.current;
    if (!el) {
      setDraftTemplate((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}${chip}`);
      setSelectedPresetKey("custom");
      return;
    }
    const start = el.selectionStart ?? draftTemplate.length;
    const end = el.selectionEnd ?? draftTemplate.length;
    const next = `${draftTemplate.slice(0, start)}${chip}${draftTemplate.slice(end)}`;
    setDraftTemplate(next);
    setSelectedPresetKey("custom");
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + chip.length;
      el.setSelectionRange(pos, pos);
    });
  }

  async function handleSaveTemplate() {
    setSavingTemplate(true);
    try {
      const response = await fetch("/api/tamu/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: status?.slug || slug,
          template: draftTemplate,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal menyimpan template");
      setTemplate(payload.template || draftTemplate);
      setModalOpen(false);
      showToast(
        "success",
        isEn ? "Message template saved." : "Template pesan berhasil disimpan."
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Gagal menyimpan template"
      );
    } finally {
      setSavingTemplate(false);
    }
  }

  const generatedUrl = generatedName ? linkFor(generatedName) : "";
  const waShareHref = generatedName
    ? whatsappShareUrl(formattedMessage(generatedName))
    : "";
  const previewSampleName =
    generatedName || guestNameInput.trim() || "Bram";
  const invitationHref = status?.slug
    ? `${publicOrigin}/${status.slug}/${status.templateVersion || "v1"}`
    : "";

  return (
    <div className={styles.stage}>
      {toastNode}
      <main className={styles.column}>
        <div className={styles.topBar}>
          <div className={styles.brandLockup}>
            <BrandLogo tone="berwarna" height={30} />
          </div>
          <div className={styles.utilityRow}>
            <button
              type="button"
              className={styles.utilityPill}
              onClick={() => setLang((prev) => (prev === "id" ? "en" : "id"))}
              aria-label={isEn ? "Switch to Indonesian" : "Ubah ke Bahasa Inggris"}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span>{lang.toUpperCase()}</span>
            </button>
            {status?.slug && invitationHref && (
              <a
                href={invitationHref}
                target="_blank"
                rel="noreferrer"
                className={styles.utilityPill}
              >
                {isEn ? "View Invite" : "Lihat Undangan"}
              </a>
            )}
          </div>
        </div>

        <span className={styles.eyebrow}>
          <span className={styles.eyebrowDot} aria-hidden="true" />
          {isEn ? "Personal Guest Link Generator" : "Portal Pengantin · Kirim Undangan"}
        </span>

        <h1 className={styles.coupleHeading}>
          {status?.coupleNames || (isEn ? "Guest Invitation Portal" : "Portal Pengantin")}
        </h1>

        {!slug ? (
          <section className={styles.card}>
            <form onSubmit={handleOpenSlug}>
              <label className={styles.fieldLabelCenter} htmlFor="portal-slug-input">
                {isEn ? "Invitation ID :" : "ID / Slug Undangan :"}
              </label>
              <input
                id="portal-slug-input"
                type="text"
                className={styles.input}
                placeholder="contoh: raymond-lusi"
                autoComplete="off"
                spellCheck={false}
                value={slugInput}
                onChange={(e) => {
                  setSlugInput(e.target.value);
                  if (slugError) setSlugError("");
                }}
              />
              {slugError && (
                <p className={styles.warningText} role="alert">
                  {slugError}
                </p>
              )}
              <div className={styles.ctaWrap}>
                <button type="submit" className={styles.btnPrimary}>
                  {isEn ? "Open Guest Portal →" : "Buka Portal Tamu →"}
                </button>
              </div>
            </form>
          </section>
        ) : loading ? (
          <section className={styles.card} role="status" aria-label="Memuat portal">
            <p className={styles.fieldLabelCenter} style={{ margin: 0, color: "#737373" }}>
              {isEn ? "Loading invitation..." : "Memuat data undangan..."}
            </p>
          </section>
        ) : loadError || !status ? (
          <section className={styles.card}>
            <p className={styles.fieldLabelCenter}>
              {isEn ? "Invitation Not Found" : "Undangan Tidak Ditemukan"}
            </p>
            <p className={styles.warningText} role="alert">
              {loadError || (isEn ? "Invitation not found." : "Undangan tidak ditemukan.")}
            </p>
            <p className={styles.helperText} style={{ textAlign: "center" }}>
              {isEn
                ? "Check that your URL includes ?id=your-slug."
                : "Pastikan alamat tautan mencantumkan ?id=slug-undangan yang benar."}
            </p>
          </section>
        ) : (
          <>
            <section className={styles.card}>
              <form onSubmit={handleGenerateLink}>
                <label className={styles.fieldLabelCenter} htmlFor="guest-name-input">
                  {isEn ? "Guest Name :" : "Nama Tamu :"}
                </label>
                <input
                  id="guest-name-input"
                  type="text"
                  className={styles.input}
                  placeholder={isEn ? "Example: Dia and Partner" : "Contoh: Dia dan Partner"}
                  value={guestNameInput}
                  onChange={(e) => setGuestNameInput(e.target.value)}
                />
                <div className={styles.templateTriggerRow}>
                  <button
                    type="button"
                    className={styles.inlineLinkBtn}
                    onClick={openTemplateModal}
                  >
                    {isEn ? "Edit message template" : "Ubah template pesan"}
                  </button>
                </div>
                <div className={styles.ctaWrap}>
                  <button type="submit" className={styles.btnPrimary}>
                    {isEn ? "Create Invitation Link →" : "Buat Link Undangan →"}
                  </button>
                </div>
              </form>

              {generatedName && (
                <>
                  <div className={styles.divider} />
                  <div>
                    <p className={styles.resultTitle}>
                      {isEn ? "Generated Result" : "Hasil Generate"}
                    </p>
                    <input
                      type="text"
                      readOnly
                      aria-label={isEn ? "Generated link" : "Hasil generate link"}
                      className={styles.generatedInput}
                      value={generatedUrl}
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <div className={styles.actionStack}>
                      <div className={styles.twoColActions}>
                        <button
                          type="button"
                          className={styles.btnSecondary}
                          onClick={() => copyGeneratedLink(generatedUrl)}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                            <rect x="9" y="9" width="13" height="13" rx="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                          {copiedUrl ? (isEn ? "Copied" : "Tersalin") : isEn ? "Copy" : "Salin Link"}
                        </button>
                        <a
                          href={generatedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.btnSecondary}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                            <polyline points="15 3 21 3 21 9" />
                            <line x1="10" y1="14" x2="21" y2="3" />
                          </svg>
                          {isEn ? "Test Link" : "Tes Link"}
                        </a>
                      </div>

                      <a
                        href={waShareHref}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.btnWhatsapp}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d={WHATSAPP_ICON_PATH} />
                        </svg>
                        {isEn ? "Send Invitation via WhatsApp" : "Kirim Undangan via WhatsApp"}
                      </a>

                      <button
                        type="button"
                        className={`${styles.btnPrimary} ${styles.fullBtn}`}
                        onClick={() => shareOtherMedia(generatedName)}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <circle cx="18" cy="5" r="3" />
                          <circle cx="6" cy="12" r="3" />
                          <circle cx="18" cy="19" r="3" />
                          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                        </svg>
                        {isEn
                          ? "Share to Other Social Media"
                          : "Bagikan ke Media Sosial Lainnya"}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </>
        )}

        <footer className={styles.brandFooter}>
          <span>Undangan digital oleh</span>
          <BrandLogo tone="berwarna" height={20} />
        </footer>
      </main>

      {/* Modal Ubah Template Pesan (Sesuai Contoh 2 & 3, Gaya Homepage) */}
      {modalOpen && (
        <div
          className={styles.modalBackdrop}
          onClick={() => !savingTemplate && setModalOpen(false)}
        >
          <div
            ref={modalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="template-modal-title"
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHead}>
              <div>
                <h2 id="template-modal-title" className={styles.modalTitle}>
                  {isEn ? "Message template" : "Template pesan"}
                </h2>
                <p className={styles.modalSub}>
                  {isEn
                    ? "Choose a preset or customize the message. Changes are saved for this invitation."
                    : "Pilih preset atau ubah teks sesuai kebutuhan. Tersimpan untuk undangan ini."}
                </p>
              </div>
              <button
                type="button"
                aria-label={isEn ? "Close" : "Tutup"}
                className={styles.modalClose}
                disabled={savingTemplate}
                onClick={() => setModalOpen(false)}
              >
                ×
              </button>
            </div>

            <div>
              <label className={styles.modalLabel} htmlFor="template-preset-select">
                Preset
              </label>
              <select
                id="template-preset-select"
                className={styles.input}
                style={{ marginTop: 6, minHeight: 44 }}
                value={selectedPresetKey}
                onChange={(e) => handlePresetChange(e.target.value)}
              >
                {selectedPresetKey === "custom" && (
                  <option value="custom">
                    {isEn ? "Custom (Editable)" : "Custom (Bisa Diubah)"}
                  </option>
                )}
                {presetOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {isEn ? opt.labelEn : opt.labelId}
                  </option>
                ))}
                {selectedPresetKey !== "custom" && (
                  <option value="custom">
                    {isEn ? "Custom (Editable)" : "Custom (Bisa Diubah)"}
                  </option>
                )}
              </select>
            </div>

            <div className={styles.modalLabelRow}>
              <label className={styles.modalLabel} htmlFor="template-message-textarea">
                {isEn ? "Message content" : "Isi pesan"}
              </label>
              <span className={styles.modalBadge}>
                {isEn ? "Editable" : "Bisa diubah"}
              </span>
            </div>

            <textarea
              ref={textareaRef}
              id="template-message-textarea"
              className={styles.textarea}
              value={draftTemplate}
              onChange={(e) => {
                setDraftTemplate(e.target.value);
                setSelectedPresetKey("custom");
              }}
            />

            <div className={styles.chipRow}>
              {VARIABLE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className={styles.varChip}
                  onClick={() => insertChip(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
            <p className={styles.chipNote}>
              {isEn
                ? "Note: Variables such as [tamu], [mempelai_1], [mempelai_2], and [link] are replaced automatically. Click a chip above to reinsert if deleted."
                : "NB: Teks variabel seperti [tamu], [mempelai_1], [mempelai_2], dan [link] dibuat otomatis oleh sistem. Jangan dihapus atau diubah. Jika hilang, klik chip di atas untuk menambahkannya."}
            </p>

            <div className={styles.modalLabelRow}>
              <span className={styles.modalLabel}>Preview</span>
              <span className={styles.modalBadge}>Preview</span>
            </div>
            <div className={styles.previewBox}>
              {formattedMessage(previewSampleName, draftTemplate)}
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnOutline}
                disabled={savingTemplate}
                onClick={() => {
                  const defaultTpl =
                    defaultShareTemplateForReligion(status?.religion) ||
                    DEFAULT_SHARE_TEMPLATE;
                  setDraftTemplate(defaultTpl);
                  setSelectedPresetKey("default");
                }}
              >
                {isEn ? "Reset default" : "Reset default"}
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={savingTemplate || draftTemplate.trim().length < 10}
                onClick={handleSaveTemplate}
              >
                {savingTemplate
                  ? isEn
                    ? "Applying..."
                    : "Menyimpan..."
                  : isEn
                    ? "Apply"
                    : "Terapkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
