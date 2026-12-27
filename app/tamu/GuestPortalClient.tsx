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
import { filterShareGuests, type ShareStatusFilter } from "@/lib/member-guest-analytics";
import styles from "./tamu.module.css";

const noopSubscribe = () => () => {};

interface PortalStatus {
  authenticated: boolean;
  pinConfigured: boolean;
  slug: string;
  brideName?: string;
  groomName?: string;
  coupleNames: string;
  templateVersion: string | null;
  entitlementType: string | null;
  religion: string | null;
}

type ShareGuest = {
  id: string;
  name: string;
  sentAt: string | null;
  createdAt: string;
};

const VARIABLE_CHIPS = ["[tamu]", "[mempelai_1]", "[mempelai_2]", "[link]"] as const;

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
  const [status, setStatus] = useState<PortalStatus | null>(null);
  const [loading, setLoading] = useState(Boolean(initialSlug));
  const [loadError, setLoadError] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState("");
  const [verifying, setVerifying] = useState(false);

  // Share data & template modal state
  const [template, setTemplate] = useState(DEFAULT_SHARE_TEMPLATE);
  const [guests, setGuests] = useState<ShareGuest[]>([]);
  const [guestsLoadedSlug, setGuestsLoadedSlug] = useState<string | null>(null);
  const guestsLoading = Boolean(
    status?.authenticated && status.slug && guestsLoadedSlug !== status.slug
  );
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

  // Panel opsional riwayat tamu tersimpan & tempel massal di bawah card utama
  const [savedOpen, setSavedOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [busyBulk, setBusyBulk] = useState(false);
  const [busyGuestId, setBusyGuestId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ShareStatusFilter>("all");

  const publicOrigin = useSyncExternalStore(
    noopSubscribe,
    () => mainOriginFromOrigin(window.location.origin),
    () => "https://nimantra.vercel.app"
  );

  // Cek sesi HttpOnly saat halaman dibuka
  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/tamu/auth?id=${encodeURIComponent(slug)}`, {
      credentials: "same-origin",
    })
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
    if (!status?.authenticated || !status.slug) return;
    let active = true;
    let unauthorized = false;
    const targetSlug = status.slug;
    fetch(`/api/tamu/share?slug=${encodeURIComponent(targetSlug)}`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        if (response.status === 401) {
          unauthorized = true;
          if (active) {
            setGuestsLoadedSlug(null);
            setStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
          }
          return null;
        }
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.error || "Gagal memuat data");
        return payload;
      })
      .then((payload) => {
        if (!active || !payload) return;
        setTemplate(
          payload.template || defaultShareTemplateForReligion(payload.religion)
        );
        setGuests(payload.guests || []);
      })
      .catch((err) => {
        if (!active) return;
        showToast(
          "error",
          err instanceof Error ? err.message : "Gagal memuat daftar tamu"
        );
      })
      .finally(() => {
        if (active && !unauthorized) setGuestsLoadedSlug(targetSlug);
      });
    return () => {
      active = false;
    };
  }, [status?.authenticated, status?.slug, showToast]);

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

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    const targetSlug = slug || cleanPortalSlug(slugInput);
    if (!targetSlug) {
      setPinError(
        isEn ? "Please enter the invitation ID." : "Masukkan ID/slug undangan terlebih dahulu."
      );
      return;
    }
    const cleanPin = pin.replace(/\D/g, "");
    if (cleanPin.length !== 6) {
      setPinError(
        isEn
          ? "Please enter a 6-digit PIN (DDMMYY wedding date)."
          : "Masukkan 6 digit angka PIN (format DDMMYY tanggal nikah)."
      );
      return;
    }
    setPinError("");
    setVerifying(true);
    try {
      const response = await fetch("/api/tamu/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ slug: targetSlug, pin: cleanPin }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "PIN tidak valid");
      }
      setSlug(targetSlug);
      setPin("");
      setStatus({
        authenticated: true,
        pinConfigured: true,
        slug: payload.slug,
        brideName: payload.brideName,
        groomName: payload.groomName,
        coupleNames: payload.coupleNames,
        templateVersion: payload.templateVersion,
        entitlementType: payload.entitlementType,
        religion: payload.religion,
      });
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Gagal memverifikasi PIN");
    } finally {
      setVerifying(false);
    }
  }

  async function handleLogout() {
    if (!slug) return;
    await fetch(`/api/tamu/auth?id=${encodeURIComponent(slug)}`, {
      method: "DELETE",
      credentials: "same-origin",
    }).catch(() => {});
    setStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
    setGeneratedName("");
  }

  async function handleGenerateLink(e: React.FormEvent) {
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

    // Simpan ke daftar tamu undangan di background agar riwayat terjaga
    try {
      const response = await fetch("/api/tamu/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ slug: status?.slug || slug, name: cleaned }),
      });
      const payload = await response.json().catch(() => null);
      if (response.ok && Array.isArray(payload?.added) && payload.added.length > 0) {
        setGuests((prev) => [...prev, ...payload.added]);
      }
    } catch {
      // Tetap tampilkan Hasil Generate walau koneksi simpan lambat
    }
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
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: status?.coupleNames || "Undangan Pernikahan",
          text,
          url,
        });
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
          : "Teks undangan & link tersalin — siap tempel ke media sosial."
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
        credentials: "same-origin",
        body: JSON.stringify({
          slug: status?.slug || slug,
          template: draftTemplate,
        }),
      });
      if (response.status === 401) {
        setModalOpen(false);
        setStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
        return;
      }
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

  async function handleAddBulk() {
    if (!bulkText.trim()) return;
    setBusyBulk(true);
    try {
      const response = await fetch("/api/tamu/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ slug: status?.slug || slug, namesText: bulkText }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal menambahkan");
      const added: ShareGuest[] = payload.added || [];
      setGuests((prev) => [...prev, ...added]);
      setBulkText("");
      showToast(
        "success",
        `${added.length} tamu ditambahkan${payload.skipped ? `, ${payload.skipped} duplikat dilewati` : ""}.`
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menambah");
    } finally {
      setBusyBulk(false);
    }
  }

  async function handleToggleSent(guest: ShareGuest) {
    setBusyGuestId(guest.id);
    try {
      const response = await fetch("/api/tamu/share", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          slug: status?.slug || slug,
          id: guest.id,
          sent: !guest.sentAt,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal mengubah status");
      setGuests((prev) =>
        prev.map((item) => (item.id === guest.id ? payload.guest : item))
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengubah status");
    } finally {
      setBusyGuestId(null);
    }
  }

  async function handleRemoveGuest(guest: ShareGuest) {
    setBusyGuestId(guest.id);
    try {
      const response = await fetch("/api/tamu/share", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ slug: status?.slug || slug, id: guest.id }),
      });
      if (!response.ok) throw new Error("Gagal menghapus tamu");
      setGuests((prev) => prev.filter((item) => item.id !== guest.id));
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menghapus tamu");
    } finally {
      setBusyGuestId(null);
    }
  }

  const generatedUrl = generatedName ? linkFor(generatedName) : "";
  const waShareHref = generatedName
    ? whatsappShareUrl(formattedMessage(generatedName))
    : "";
  const previewSampleName =
    generatedName || guestNameInput.trim() || "Bram";
  const shownSavedGuests = useMemo(
    () => filterShareGuests(guests, search, statusFilter),
    [guests, search, statusFilter]
  );
  const sentCount = guests.filter((g) => g.sentAt).length;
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
            {status?.authenticated && invitationHref && (
              <a
                href={invitationHref}
                target="_blank"
                rel="noreferrer"
                className={styles.utilityPill}
              >
                {isEn ? "View Invite" : "Lihat Undangan"}
              </a>
            )}
            {status?.authenticated && (
              <button
                type="button"
                className={styles.utilityPill}
                onClick={handleLogout}
              >
                {isEn ? "Lock" : "Kunci"}
              </button>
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

        {loading ? (
          <section className={styles.card} role="status" aria-label="Memuat portal">
            <p className={styles.fieldLabelCenter} style={{ margin: 0, color: "#737373" }}>
              {isEn ? "Loading invitation..." : "Memuat data undangan..."}
            </p>
          </section>
        ) : loadError ? (
          <section className={styles.card}>
            <p className={styles.fieldLabelCenter}>
              {isEn ? "Invitation Not Found" : "Undangan Tidak Ditemukan"}
            </p>
            <p className={styles.warningText} role="alert">
              {loadError}
            </p>
            <p className={styles.helperText} style={{ textAlign: "center" }}>
              {isEn
                ? "Check that your URL includes ?id=your-slug."
                : "Pastikan alamat tautan mencantumkan ?id=slug-undangan yang benar."}
            </p>
          </section>
        ) : !status?.authenticated ? (
          <section className={styles.card}>
            <p className={styles.fieldLabelCenter}>
              {isEn ? "Enter 6-Digit PIN :" : "Masukkan 6 Digit PIN Undangan :"}
            </p>
            {status && !status.pinConfigured ? (
              <p className={styles.warningText} role="alert">
                Tanggal Acara undangan ini belum diisi di admin sehingga PIN portal
                belum aktif. Hubungi admin atau vendor Anda.
              </p>
            ) : (
              <form onSubmit={handleVerifyPin}>
                {!slug && (
                  <div style={{ marginBottom: 12 }}>
                    <label className={styles.fieldLabel} htmlFor="portal-slug-input">
                      ID / Slug Undangan
                    </label>
                    <input
                      id="portal-slug-input"
                      type="text"
                      className={styles.input}
                      placeholder="contoh: raymond-lusi"
                      autoComplete="off"
                      spellCheck={false}
                      value={slugInput}
                      onChange={(e) => setSlugInput(e.target.value)}
                    />
                  </div>
                )}
                <div className={styles.pinRow}>
                  <input
                    id="portal-pin-input"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="170427"
                    aria-label="PIN 6 digit tanggal pernikahan"
                    className={`${styles.input} ${styles.pinInput}`}
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                      if (pinError) setPinError("");
                    }}
                  />
                  <button
                    type="button"
                    className={styles.btnOutline}
                    onClick={() => setShowPin((v) => !v)}
                  >
                    {showPin ? (isEn ? "Hide" : "Tutup") : isEn ? "Show" : "Lihat"}
                  </button>
                </div>
                <p className={styles.helperText} style={{ textAlign: "center" }}>
                  {isEn
                    ? "Use your 6-digit wedding date (DDMMYY), e.g., April 17, 2027 → 170427."
                    : "Gunakan 6 digit tanggal pernikahan (DDMMYY), contoh: 17 April 2027 → 170427."}
                </p>
                {pinError && (
                  <p className={styles.warningText} role="alert">
                    {pinError}
                  </p>
                )}
                <div className={styles.ctaWrap}>
                  <button
                    type="submit"
                    className={styles.btnPrimary}
                    style={{ width: "100%" }}
                    disabled={verifying || pin.length !== 6}
                  >
                    {verifying
                      ? isEn
                        ? "Verifying..."
                        : "Memeriksa PIN..."
                      : isEn
                        ? "Open Guest Portal →"
                        : "Buka Portal Tamu →"}
                  </button>
                </div>
              </form>
            )}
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
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.246 2.248 3.484 5.232 3.484 8.412-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.309 1.656zm6.29-4.143c1.589.943 3.129 1.417 4.77 1.418 5.397 0 9.786-4.39 9.788-9.789 0-2.612-1.017-5.068-2.863-6.914-1.846-1.846-4.302-2.862-6.913-2.862-5.397 0-9.786 4.39-9.788 9.789 0 1.834.512 3.532 1.482 5.034l-.986 3.601 3.69-.968z" />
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

            {/* Daftar Tamu Tersimpan & Input Massal opsional di bawah card utama */}
            <div className={styles.savedWrap}>
              <button
                type="button"
                className={styles.savedToggle}
                aria-expanded={savedOpen}
                onClick={() => setSavedOpen((v) => !v)}
              >
                <span>
                  {isEn
                    ? `Saved Guest List (${guests.length})`
                    : `Daftar Tamu Tersimpan (${guests.length}${guests.length > 0 ? ` · ${sentCount} terkirim` : ""})`}
                </span>
                <span aria-hidden="true">{savedOpen ? "▴" : "▾"}</span>
              </button>

              {savedOpen && (
                <section className={styles.savedCard}>
                  <div className={styles.savedHead}>
                    <h2 className={styles.savedTitle}>
                      {isEn ? "Guest History & Bulk Import" : "Riwayat Tamu & Tambah Massal"}
                    </h2>
                  </div>

                  <div className={styles.bulkBox}>
                    <label className={styles.fieldLabel} htmlFor="portal-bulk-input">
                      {isEn
                        ? "Paste multiple names (one per line)"
                        : "Tempel banyak nama sekaligus (1 nama per baris)"}
                    </label>
                    <textarea
                      id="portal-bulk-input"
                      className={styles.textarea}
                      style={{ minHeight: 88 }}
                      placeholder={"Bapak Hendra Sekeluarga\nIbu Sari\nTim Kantor"}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                    />
                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        style={{ minHeight: 38, padding: "6px 14px" }}
                        disabled={busyBulk || !bulkText.trim()}
                        onClick={handleAddBulk}
                      >
                        {busyBulk ? "Menambahkan…" : "Tambah Daftar Tamu"}
                      </button>
                    </div>
                  </div>

                  {guests.length > 0 && (
                    <div className={styles.filterRow}>
                      <input
                        type="search"
                        className={styles.input}
                        style={{ minHeight: 38, flex: "1 1 180px", fontSize: "0.84rem" }}
                        placeholder={isEn ? "Search guest..." : "Cari nama tamu…"}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                      <select
                        className={styles.input}
                        style={{ minHeight: 38, width: "auto", fontSize: "0.84rem" }}
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(e.target.value as ShareStatusFilter)
                        }
                      >
                        <option value="all">Semua</option>
                        <option value="sent">Terkirim</option>
                        <option value="unsent">Belum</option>
                      </select>
                    </div>
                  )}

                  {guestsLoading ? (
                    <p className={styles.helperText}>Memuat daftar tamu…</p>
                  ) : shownSavedGuests.length === 0 ? (
                    <p className={styles.helperText}>
                      {guests.length === 0
                        ? "Belum ada tamu tersimpan. Tamu yang Anda buat di atas otomatis muncul di sini."
                        : "Tidak ada nama tamu yang cocok dengan pencarian."}
                    </p>
                  ) : (
                    <ul className={styles.guestList}>
                      {shownSavedGuests.map((guest) => (
                        <li key={guest.id} className={styles.guestRow}>
                          <div className={styles.guestRowTop}>
                            <span className={styles.guestName}>{guest.name}</span>
                            <span
                              className={
                                guest.sentAt ? styles.badgeSent : styles.badgeUnsent
                              }
                            >
                              {guest.sentAt ? "Terkirim" : "Belum"}
                            </span>
                          </div>
                          <div className={styles.guestRowActions}>
                            <button
                              type="button"
                              className={styles.miniBtn}
                              onClick={() => {
                                setGuestNameInput(guest.name);
                                setGeneratedName(guest.name);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                            >
                              Pilih
                            </button>
                            <button
                              type="button"
                              className={styles.miniBtn}
                              onClick={() => copyGeneratedLink(linkFor(guest.name))}
                            >
                              Salin Link
                            </button>
                            <a
                              href={whatsappShareUrl(formattedMessage(guest.name))}
                              target="_blank"
                              rel="noreferrer"
                              className={styles.miniBtn}
                            >
                              WhatsApp
                            </a>
                            <button
                              type="button"
                              className={styles.miniBtn}
                              disabled={busyGuestId === guest.id}
                              onClick={() => handleToggleSent(guest)}
                            >
                              {guest.sentAt ? "Batalkan Terkirim" : "Tandai Terkirim"}
                            </button>
                            <button
                              type="button"
                              className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                              disabled={busyGuestId === guest.id}
                              onClick={() => handleRemoveGuest(guest)}
                            >
                              Hapus
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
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
