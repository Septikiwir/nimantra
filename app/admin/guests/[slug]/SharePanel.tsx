"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDialog } from "@/lib/use-dialog";
import { authHeaders } from "@/lib/client-auth";
import {
  DEFAULT_SHARE_TEMPLATE,
  defaultShareTemplateForReligion,
  personalizedLink,
  renderShareMessage,
  whatsappShareUrl,
} from "@/lib/share";
import { mainOriginFromOrigin } from "@/lib/guest-portal";
import { useToast } from "../../../Toast";
import {
  countBulkNames,
  filterShareGuests,
  type ShareStatusFilter,
} from "@/lib/member-guest-analytics";
import { SITE_URL } from "@/lib/site-url";

type ShareGuest = {
  id: string;
  name: string;
  sentAt: string | null;
  createdAt: string;
};

/**
 * Share terpersonalisasi: nama tamu menjadi link ?to=Nama siap salin
 * dan kirim WhatsApp, daftar tamu bisa ditempel banyak baris, status
 * terkirim ditandai manual. Daftar nama hanya tampil untuk pemilik.
 */
export default function SharePanel({
  slug,
  templateVersion,
  coupleNames,
  entitlementType,
  religion = null,
  member = false,
  apiEndpoint = "/api/admin/share",
  useAuthToken = true,
  linkOrigin,
  onUnauthorized,
}: {
  slug: string;
  templateVersion: string | null;
  coupleNames: string;
  entitlementType: string | null;
  religion?: string | null;
  /** Revamp Tahap D: toast kanan atas + cari/filter hanya di /dashboard. */
  member?: boolean;
  /** Endpoint API opsional (dipakai ulang oleh Portal Pengantin `/tamu`). */
  apiEndpoint?: string;
  /** Portal pengantin memakai cookie sesi HttpOnly, bukan header Bearer admin. */
  useAuthToken?: boolean;
  /** Override origin untuk link undangan tamu agar bebas prefiks `tamu.`. */
  linkOrigin?: string;
  /** Dipanggil ketika sesi portal berakhir (401). */
  onUnauthorized?: () => void;
}) {
  const { showToast, toastNode } = useToast();
  const [activeReligion, setActiveReligion] = useState<string | null>(religion);
  const [template, setTemplate] = useState(() =>
    defaultShareTemplateForReligion(religion) || DEFAULT_SHARE_TEMPLATE
  );
  const [guests, setGuests] = useState<ShareGuest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [singleName, setSingleName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ShareStatusFilter>("all");
  const [fieldWarning, setFieldWarning] = useState("");
  const [pendingRemove, setPendingRemove] = useState<ShareGuest | null>(null);
  const removeModalRef = useRef<HTMLDivElement | null>(null);
  useDialog(removeModalRef, Boolean(pendingRemove), () => { if (busy === null) setPendingRemove(null); });

  const requestHeaders = useCallback(
    async (extra?: Record<string, string>) =>
      useAuthToken ? authHeaders(extra) : extra || {},
    [useAuthToken]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${apiEndpoint}?slug=${encodeURIComponent(slug)}`,
        { headers: await requestHeaders() }
      );
      if (response.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal memuat share");
      const nextReligion = payload.religion ?? religion ?? null;
      setActiveReligion(nextReligion);
      setTemplate(
        payload.template || defaultShareTemplateForReligion(nextReligion)
      );
      setGuests(payload.guests || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat share";
      setError(message);
      if (member) showToast("error", message);
    } finally {
      setLoading(false);
    }
  }, [slug, member, apiEndpoint, requestHeaders, onUnauthorized]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load();
  }, [load]);

  async function post(body: Record<string, unknown>) {
    const response = await fetch(apiEndpoint, {
      method: "POST",
      headers: await requestHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ slug, ...body }),
    });
    if (response.status === 401 && onUnauthorized) {
      onUnauthorized();
      throw new Error("Sesi berakhir, masukkan PIN kembali.");
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error || "Gagal menyimpan");
    return payload;
  }

  async function addGuests() {
    if (member && (showBulk ? !bulkText.trim() : !singleName.trim())) {
      const pesan = showBulk
        ? "Tempel minimal satu nama tamu, satu nama per baris."
        : "Nama tamu wajib diisi sebelum ditambahkan.";
      setFieldWarning(pesan);
      showToast("warning", pesan);
      return;
    }
    setFieldWarning("");
    setBusy("add");
    setError("");
    setNotice("");
    try {
      const payload = showBulk
        ? await post({ namesText: bulkText })
        : await post({ name: singleName });
      const added: ShareGuest[] = payload.added || [];
      setGuests((prev) => [...prev, ...added]);
      setSingleName("");
      setBulkText("");
      const pesan =
        `${added.length} tamu ditambahkan` +
        (payload.skipped ? `, ${payload.skipped} duplikat dilewati` : "") +
        (payload.truncated ? ", daftar dipotong 500 nama" : "") +
        ".";
      if (member) showToast("success", pesan); else setNotice(pesan);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menambah tamu";
      if (member) showToast("error", message); else setError(message);
    } finally {
      setBusy(null);
    }
  }

  async function saveTemplate() {
    setBusy("template");
    setError("");
    setNotice("");
    try {
      await post({ template });
      if (member) showToast("success", "Template teks tersimpan untuk undangan ini.");
      else setNotice("Template teks tersimpan untuk undangan ini.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menyimpan template";
      if (member) showToast("error", message); else setError(message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleSent(guest: ShareGuest) {
    setBusy(guest.id);
    setError("");
    try {
      const response = await fetch(apiEndpoint, {
        method: "PATCH",
        headers: await requestHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ slug, id: guest.id, sent: !guest.sentAt }),
      });
      if (response.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal mengubah status");
      setGuests((prev) =>
        prev.map((item) => (item.id === guest.id ? payload.guest : item))
      );
      if (member) {
        showToast("success", guest.sentAt ? `${guest.name} ditandai belum terkirim.` : `${guest.name} ditandai terkirim.`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal mengubah status";
      if (member) showToast("error", message); else setError(message);
    } finally {
      setBusy(null);
    }
  }

  async function removeGuest(guest: ShareGuest) {
    setBusy(guest.id);
    setError("");
    try {
      const response = await fetch(apiEndpoint, {
        method: "DELETE",
        headers: await requestHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ slug, id: guest.id }),
      });
      if (response.status === 401 && onUnauthorized) {
        onUnauthorized();
        return;
      }
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal menghapus tamu");
      setGuests((prev) => prev.filter((item) => item.id !== guest.id));
      setPendingRemove(null);
      if (member) showToast("success", `${guest.name} dihapus dari daftar share.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menghapus tamu";
      if (member) showToast("error", message); else setError(message);
    } finally {
      setBusy(null);
    }
  }

  function linkFor(name: string): string {
    const baseOrigin =
      linkOrigin ||
      (typeof window !== "undefined"
        ? mainOriginFromOrigin(window.location.origin)
        : SITE_URL);
    return personalizedLink(baseOrigin, slug, templateVersion || "v1", name);
  }

  async function copyLink(name: string) {
    setError("");
    try {
      await navigator.clipboard.writeText(linkFor(name));
      if (member) showToast("success", `Link untuk ${name} disalin.`);
      else setNotice(`Link untuk ${name} disalin.`);
    } catch {
      if (member) showToast("warning", `Clipboard ditolak browser. Salin manual: ${linkFor(name)}`);
      else setError(`Gagal menyalin link: ${linkFor(name)}`);
    }
  }

  const sentCount = guests.filter((guest) => guest.sentAt).length;
  const shownGuests = useMemo(
    () => (member ? filterShareGuests(guests, search, statusFilter) : guests),
    [member, guests, search, statusFilter]
  );
  const bulkPreview = useMemo(() => countBulkNames(bulkText), [bulkText]);
  const adaFilterShare = search.trim() !== "" || statusFilter !== "all";

  return (
    <section className={`admin-card admin-section-card${member ? " member-share-panel" : ""}`} style={{ marginBottom: 20 }}>
      {member && toastNode}
      <div className="admin-guest-section-head">
        <h2 className="admin-h2">
          {member
            ? "Share Terpersonalisasi"
            : `Share Terpersonalisasi (${sentCount}/${guests.length} terkirim)`}
        </h2>
        <button
          className="admin-btn admin-btn-ghost"
          aria-expanded={showTemplate}
          aria-controls="share-template"
          onClick={() => setShowTemplate((value) => !value)}
        >
          {showTemplate ? "Tutup Template Teks" : "Template Teks"}
        </button>
      </div>
      <p className="admin-p">
        Setiap tamu mendapat link dengan namanya di sampul undangan. Kirim
        lewat WhatsApp atau salin linknya; tandai terkirim setelah dikirim.
      </p>
      {entitlementType === "trial" && (
        <p className="admin-p" role="note" style={{ marginTop: 6 }}>
          Selama trial nama tamu belum tampil di sampul dan RSVP/ucapan belum
          bisa dikirim, <strong>tetapi amplop digital (rekening/QRIS yang
          kamu isi) sudah aktif dan bisa dipakai tamu untuk transfer</strong>.
          Periksa nomor rekening sebelum membagikan link. Link tetap bisa
          disiapkan; upgrade membuka semuanya.
        </p>
      )}
      {member && guests.length > 0 && (
        <div className="member-share-progress" aria-label={`${sentCount} dari ${guests.length} tamu terkirim`}>
          <div className="member-share-progress-bar" aria-hidden="true">
            <span style={{ width: `${Math.round((sentCount / guests.length) * 100)}%` }} />
          </div>
          <span>{sentCount}/{guests.length} terkirim · {guests.length - sentCount} belum</span>
        </div>
      )}
      {notice && (
        <div className="admin-alert success" role="status" style={{ marginTop: 10 }}>
          {notice}
        </div>
      )}
      {error && (
        <div className="admin-alert error" role="alert" style={{ marginTop: 10 }}>
          <span>{error}</span>
          {member && <button className="admin-btn admin-btn-ghost" onClick={() => void load()}>Coba Lagi</button>}
        </div>
      )}

      {showTemplate && (
        <div className="admin-form-group" style={{ marginTop: 14 }}>
          <label className="admin-label" htmlFor="share-template">
            Template teks kiriman — pakai {"{nama}"}, {"{link}"}, {"{mempelai}"}
          </label>
          <textarea
            id="share-template"
            className="admin-input"
            rows={9}
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <button
              className="admin-btn admin-btn-primary"
              disabled={busy !== null}
              onClick={saveTemplate}
            >
              {busy === "template" ? "Menyimpan…" : "Simpan Template"}
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              disabled={busy !== null}
              onClick={() =>
                setTemplate(defaultShareTemplateForReligion(activeReligion))
              }
            >
              Pakai Template Default Agama
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className={`admin-btn ${showBulk ? "admin-btn-ghost" : "admin-btn-primary"}`}
            aria-pressed={!showBulk}
            onClick={() => { setShowBulk(false); setFieldWarning(""); }}
          >
            Satu Tamu
          </button>
          <button
            className={`admin-btn ${showBulk ? "admin-btn-primary" : "admin-btn-ghost"}`}
            aria-pressed={showBulk}
            onClick={() => { setShowBulk(true); setFieldWarning(""); }}
          >
            Tempel Banyak Nama
          </button>
        </div>
        {showBulk ? (
          <div className="admin-form-group" style={{ marginTop: 10 }}>
            <label className="admin-label" htmlFor="share-bulk">
              Satu nama per baris (maks 500, duplikat dilewati)
            </label>
            <textarea
              id="share-bulk"
              className="admin-input"
              rows={6}
              placeholder={"Bapak Hendra Sekeluarga\nIbu Sari\nTim Design Studio"}
              value={bulkText}
              aria-invalid={member && fieldWarning ? true : undefined}
              aria-describedby={member && fieldWarning ? "share-field-warning" : undefined}
              onChange={(event) => { setBulkText(event.target.value); setFieldWarning(""); }}
            />
            {member && bulkText.trim() && (
              <p className="member-field-hint">
                {bulkPreview.unique} nama unik di tempelan
                {bulkPreview.duplicates ? `, ${bulkPreview.duplicates} duplikat di tempelan dilewati` : ""}
                {" "}(nama yang sudah ada di daftar dilewati server, maks 500).
              </p>
            )}
          </div>
        ) : (
          <div className="admin-form-group" style={{ marginTop: 10 }}>
            <label className="admin-label" htmlFor="share-name">
              Nama tamu
            </label>
            <input
              id="share-name"
              className="admin-input"
              placeholder="Contoh: Bapak Hendra Sekeluarga"
              value={singleName}
              aria-invalid={member && fieldWarning ? true : undefined}
              aria-describedby={member && fieldWarning ? "share-field-warning" : undefined}
              onChange={(event) => { setSingleName(event.target.value); setFieldWarning(""); }}
              onKeyDown={(event) => {
                if (event.key === "Enter") void addGuests();
              }}
            />
          </div>
        )}
        {member && fieldWarning && (
          <p id="share-field-warning" className="member-field-warning" role="alert">{fieldWarning}</p>
        )}
        <button
          className="admin-btn admin-btn-primary"
          style={{ marginTop: 10 }}
          disabled={busy !== null || (!member && (showBulk ? !bulkText.trim() : !singleName.trim()))}
          onClick={addGuests}
        >
          {busy === "add" ? "Menambahkan…" : "Tambah Tamu"}
        </button>
      </div>

      {member && !loading && guests.length > 0 && (
        <div className="member-share-filter">
          <div className="admin-search-wrap">
            <span className="admin-search-icon" aria-hidden="true">⌕</span>
            <input
              className="admin-input admin-search-input"
              type="search"
              placeholder="Cari nama tamu share…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Cari nama tamu share"
            />
          </div>
          <select
            className="admin-input admin-filter-select"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as ShareStatusFilter)}
            aria-label="Filter status terkirim"
          >
            <option value="all">Semua Status</option>
            <option value="sent">Terkirim</option>
            <option value="unsent">Belum Terkirim</option>
          </select>
          {adaFilterShare && (
            <button className="admin-btn admin-btn-ghost" onClick={() => { setSearch(""); setStatusFilter("all"); }}>
              Reset Filter
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="admin-skeleton h-5 w-48" style={{ marginTop: 16 }} role="status" aria-label="Memuat daftar tamu share" />
      ) : guests.length === 0 ? (
        <p className="admin-p" style={{ marginTop: 16 }}>
          Belum ada daftar tamu share. Tambahkan nama tamu untuk membuat link
          terpersonalisasi.
        </p>
      ) : shownGuests.length === 0 ? (
        <div className="admin-empty-state admin-guest-empty" style={{ marginTop: 16 }}>
          <p className="admin-p">Tidak ada tamu share yang cocok dengan pencarian/filter.</p>
          <button className="admin-btn admin-btn-ghost" onClick={() => { setSearch(""); setStatusFilter("all"); }}>Reset Filter</button>
        </div>
      ) : (
        <ul className="admin-guest-list" style={{ marginTop: 16 }}>
          {shownGuests.map((guest) => {
            const link = linkFor(guest.name);
            const message = renderShareMessage(
              template,
              {
                nama: guest.name,
                link,
                mempelai: coupleNames,
              },
              activeReligion
            );
            return (
              <li key={guest.id}>
                <span className="admin-guest-avatar" aria-hidden="true">
                  {(guest.name.trim()[0] || "?").toUpperCase()}
                </span>
                <div className="min-w-0" style={member ? undefined : { flex: 1 }}>
                  <div className="admin-cell-title">{guest.name}</div>
                  <div
                    className="admin-cell-sub"
                    style={{ overflowWrap: "anywhere" }}
                  >
                    {link}
                  </div>
                </div>
                <span
                  className={`admin-badge ${guest.sentAt ? "admin-badge-success" : "admin-badge-gray"}`}
                >
                  {guest.sentAt ? "Terkirim" : "Belum"}
                </span>
                <button
                  className="admin-btn admin-btn-ghost"
                  onClick={() => copyLink(guest.name)}
                >
                  Salin Link
                </button>
                <a
                  className="admin-btn admin-btn-ghost"
                  href={whatsappShareUrl(message)}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
                <button
                  className="admin-btn admin-btn-ghost"
                  disabled={busy !== null}
                  onClick={() => toggleSent(guest)}
                >
                  {guest.sentAt ? "Batalkan Terkirim" : "Tandai Terkirim"}
                </button>
                <button
                  className="admin-btn-icon danger"
                  title={`Hapus ${guest.name} dari daftar share`}
                  aria-label={`Hapus ${guest.name} dari daftar share`}
                  disabled={busy !== null}
                  onClick={() => (member ? setPendingRemove(guest) : void removeGuest(guest))}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {member && pendingRemove && (
        <div
          ref={removeModalRef}
          tabIndex={-1}
          className="admin-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi hapus tamu share"
          onClick={() => busy === null && setPendingRemove(null)}
        >
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="admin-h2">Hapus Tamu Share</h2>
            <p className="admin-p">
              <strong>{pendingRemove.name}</strong> akan dihapus dari daftar share
              undangan ini. Link yang sudah terlanjur dikirim tetap bisa dibuka tamu.
            </p>
            <div className="admin-guest-modal-actions">
              <button className="admin-btn admin-btn-ghost" autoFocus disabled={busy !== null} onClick={() => setPendingRemove(null)}>Batal</button>
              <button className="admin-btn admin-btn-danger-solid" disabled={busy !== null} onClick={() => void removeGuest(pendingRemove)}>
                {busy === pendingRemove.id ? "Menghapus…" : "Hapus dari Daftar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
