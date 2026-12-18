"use client";

import React, { useCallback, useEffect, useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import {
  DEFAULT_SHARE_TEMPLATE,
  personalizedLink,
  renderShareMessage,
  whatsappShareUrl,
} from "@/lib/share";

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
}: {
  slug: string;
  templateVersion: string | null;
  coupleNames: string;
  entitlementType: string | null;
}) {
  const [template, setTemplate] = useState(DEFAULT_SHARE_TEMPLATE);
  const [guests, setGuests] = useState<ShareGuest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [singleName, setSingleName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/admin/share?slug=${encodeURIComponent(slug)}`,
        { headers: await authHeaders() }
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal memuat share");
      setTemplate(payload.template || DEFAULT_SHARE_TEMPLATE);
      setGuests(payload.guests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat share");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(body: Record<string, unknown>) {
    const response = await fetch("/api/admin/share", {
      method: "POST",
      headers: await authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ slug, ...body }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error || "Gagal menyimpan");
    return payload;
  }

  async function addGuests() {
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
      setNotice(
        `${added.length} tamu ditambahkan` +
          (payload.skipped ? `, ${payload.skipped} duplikat dilewati` : "") +
          (payload.truncated ? ", daftar dipotong 500 nama" : "") +
          "."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah tamu");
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
      setNotice("Template teks tersimpan untuk undangan ini.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan template");
    } finally {
      setBusy(null);
    }
  }

  async function toggleSent(guest: ShareGuest) {
    setBusy(guest.id);
    setError("");
    try {
      const response = await fetch("/api/admin/share", {
        method: "PATCH",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ slug, id: guest.id, sent: !guest.sentAt }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal mengubah status");
      setGuests((prev) =>
        prev.map((item) => (item.id === guest.id ? payload.guest : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status");
    } finally {
      setBusy(null);
    }
  }

  async function removeGuest(guest: ShareGuest) {
    setBusy(guest.id);
    setError("");
    try {
      const response = await fetch("/api/admin/share", {
        method: "DELETE",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ slug, id: guest.id }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal menghapus tamu");
      setGuests((prev) => prev.filter((item) => item.id !== guest.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus tamu");
    } finally {
      setBusy(null);
    }
  }

  function linkFor(name: string): string {
    return personalizedLink(
      window.location.origin,
      slug,
      templateVersion || "v1",
      name
    );
  }

  async function copyLink(name: string) {
    setError("");
    try {
      await navigator.clipboard.writeText(linkFor(name));
      setNotice(`Link untuk ${name} disalin.`);
    } catch {
      setError(`Gagal menyalin link: ${linkFor(name)}`);
    }
  }

  const sentCount = guests.filter((guest) => guest.sentAt).length;

  return (
    <section className="admin-card admin-section-card" style={{ marginBottom: 20 }}>
      <div className="admin-guest-section-head">
        <h2 className="admin-h2">
          Share Terpersonalisasi ({sentCount}/{guests.length} terkirim)
        </h2>
        <button
          className="admin-btn admin-btn-ghost"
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
          bisa dikirim. Link tetap bisa disiapkan; upgrade membuka semuanya.
        </p>
      )}
      {notice && (
        <div className="admin-alert success" role="status" style={{ marginTop: 10 }}>
          {notice}
        </div>
      )}
      {error && (
        <div className="admin-alert error" role="alert" style={{ marginTop: 10 }}>
          <span>{error}</span>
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
          <button
            className="admin-btn admin-btn-primary"
            style={{ marginTop: 10 }}
            disabled={busy !== null}
            onClick={saveTemplate}
          >
            {busy === "template" ? "Menyimpan…" : "Simpan Template"}
          </button>
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className={`admin-btn ${showBulk ? "admin-btn-ghost" : "admin-btn-primary"}`}
            onClick={() => setShowBulk(false)}
          >
            Satu Tamu
          </button>
          <button
            className={`admin-btn ${showBulk ? "admin-btn-primary" : "admin-btn-ghost"}`}
            onClick={() => setShowBulk(true)}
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
              onChange={(event) => setBulkText(event.target.value)}
            />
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
              onChange={(event) => setSingleName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void addGuests();
              }}
            />
          </div>
        )}
        <button
          className="admin-btn admin-btn-primary"
          style={{ marginTop: 10 }}
          disabled={busy !== null || (showBulk ? !bulkText.trim() : !singleName.trim())}
          onClick={addGuests}
        >
          {busy === "add" ? "Menambahkan…" : "Tambah Tamu"}
        </button>
      </div>

      {loading ? (
        <div className="admin-skeleton h-5 w-48" style={{ marginTop: 16 }} aria-label="Memuat daftar tamu share" />
      ) : guests.length === 0 ? (
        <p className="admin-p" style={{ marginTop: 16 }}>
          Belum ada daftar tamu share. Tambahkan nama tamu untuk membuat link
          terpersonalisasi.
        </p>
      ) : (
        <ul className="admin-guest-list" style={{ marginTop: 16 }}>
          {guests.map((guest) => {
            const link = linkFor(guest.name);
            const message = renderShareMessage(template, {
              nama: guest.name,
              link,
              mempelai: coupleNames,
            });
            return (
              <li key={guest.id}>
                <span className="admin-guest-avatar" aria-hidden="true">
                  {(guest.name.trim()[0] || "?").toUpperCase()}
                </span>
                <div className="min-w-0" style={{ flex: 1 }}>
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
                  onClick={() => removeGuest(guest)}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
