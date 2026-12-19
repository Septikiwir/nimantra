"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useDashboardBase } from "@/lib/use-dashboard-base";
import { useParams } from "next/navigation";
import { adminFetch } from "@/lib/admin-client";
import SharePanel from "./SharePanel";

type Rsvp = { id: string; name: string; attendance: string; created_at?: string };
type Wish = { id: string; name: string; message: string; created_at?: string };
type PendingDelete = { type: "rsvp" | "wishes"; id: string; name: string } | null;
type InvitationMeta = {
  templateVersion: string | null;
  entitlementType: string | null;
  packageCode: string | null;
  coupleNames: string;
} | null;

function formatTanggal(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return (
    d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) +
    " · " +
    d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".") +
    " WIB"
  );
}

function csvCell(value: string): string {
  return '"' + value.replace(/"/g, '""') + '"';
}

function unduhCsv(namaBerkas: string, baris: string[][]) {
  const isi = "﻿" + baris.map((r) => r.map(csvCell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([isi], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = namaBerkas;
  a.click();
  URL.revokeObjectURL(url);
}

export default function GuestsPage() {
  const base = useDashboardBase();
  const slug = decodeURIComponent((useParams().slug as string) || "");
  const [rsvp, setRsvp] = useState<Rsvp[]>([]);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "Hadir" | "Tidak Hadir">("all");
  const [notice, setNotice] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [invitationMeta, setInvitationMeta] = useState<InvitationMeta>(null);
  const [deleting, setDeleting] = useState(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await adminFetch<{
        rsvp: Rsvp[];
        wishes: Wish[];
        invitation: InvitationMeta;
      }>(`/api/admin/guests?slug=${encodeURIComponent(slug)}`);
      setRsvp(data.rsvp); setWishes(data.wishes);
      setInvitationMeta(data.invitation ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data tamu");
    } finally { setLoading(false); }
  }, [slug]);
  useEffect(() => { load(); }, [load]);

  function tampilNotice(pesan: string) {
    setNotice(pesan);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4000);
  }

  async function konfirmasiHapus() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await adminFetch("/api/admin/guests", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: pendingDelete.type, id: pendingDelete.id }),
      });
      if (pendingDelete.type === "rsvp") setRsvp((p) => p.filter((r) => r.id !== pendingDelete.id));
      else setWishes((p) => p.filter((w) => w.id !== pendingDelete.id));
      tampilNotice(pendingDelete.type === "rsvp" ? "RSVP dihapus." : "Ucapan dihapus.");
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus data tamu");
      setPendingDelete(null);
    } finally { setDeleting(false); }
  }

  const q = search.trim().toLowerCase();
  const shownRsvp = useMemo(() => rsvp.filter((r) =>
    (filter === "all" || r.attendance === filter) && r.name.toLowerCase().includes(q)
  ), [rsvp, filter, q]);
  const shownWishes = useMemo(() => wishes.filter((w) =>
    w.name.toLowerCase().includes(q) || w.message.toLowerCase().includes(q)
  ), [wishes, q]);
  const hadir = rsvp.filter((r) => r.attendance === "Hadir").length;
  const tidakHadir = rsvp.length - hadir;
  const adaFilter = q !== "" || filter !== "all";

  function bersihkanFilter() { setSearch(""); setFilter("all"); }

  function eksporRsvp() {
    unduhCsv(`rsvp-${slug}.csv`, [
      ["Nama", "Kehadiran", "Waktu"],
      ...shownRsvp.map((r) => [r.name, r.attendance, formatTanggal(r.created_at)]),
    ]);
  }
  function eksporUcapan() {
    unduhCsv(`ucapan-${slug}.csv`, [
      ["Nama", "Ucapan", "Waktu"],
      ...shownWishes.map((w) => [w.name, w.message, formatTanggal(w.created_at)]),
    ]);
  }

  const ringkasan = [
    { label: "Total RSVP", nilai: rsvp.length },
    { label: "Hadir", nilai: hadir },
    { label: "Tidak Hadir", nilai: tidakHadir },
    { label: "Ucapan", nilai: wishes.length },
  ];

  return (
    <div className="animate-fade-in">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Tamu &amp; Ucapan</h1>
          <p className="admin-p">Undangan /{slug}</p>
        </div>
        <div className="admin-head-actions">
          <Link href={base} className="admin-btn admin-btn-ghost">Kembali</Link>
          <button className="admin-btn admin-btn-ghost" onClick={load} disabled={loading}>{loading ? "Memuat…" : "Muat Ulang"}</button>
        </div>
      </header>

      {notice && <div className="admin-alert success" role="status">{notice}</div>}
      {error && <div className="admin-alert error" role="alert"><span>{error}</span><button className="admin-btn admin-btn-ghost" onClick={load}>Coba Lagi</button></div>}

      {invitationMeta?.entitlementType === "trial" && (
        <div className="admin-alert" role="note">
          <span>
            Undangan trial: RSVP dan ucapan belum bisa dikirim tamu, jadi
            daftar ini masih kosong. Upgrade paket untuk membukanya di
            undangan yang sama.
          </span>
        </div>
      )}

      {invitationMeta && (
        <SharePanel
          slug={slug}
          templateVersion={invitationMeta.templateVersion}
          coupleNames={invitationMeta.coupleNames}
          entitlementType={invitationMeta.entitlementType}
        />
      )}

      <div className="admin-stat-grid admin-guest-stats" aria-label="Ringkasan tamu">
        {ringkasan.map((s) => (
          <div key={s.label} className="admin-card admin-stat-card admin-stat-compact">
            <div className="admin-stat-value">{loading ? "…" : s.nilai}</div>
            <div className="admin-stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="admin-card admin-filter-bar">
        <div className="admin-search-wrap">
          <span className="admin-search-icon" aria-hidden="true">⌕</span>
          <input className="admin-input admin-search-input" type="search" placeholder="Cari nama tamu atau isi ucapan…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Cari nama tamu atau isi ucapan" />
        </div>
        <select className="admin-input admin-filter-select" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter kehadiran RSVP">
          <option value="all">Semua RSVP</option><option value="Hadir">Hadir</option><option value="Tidak Hadir">Tidak Hadir</option>
        </select>
        {adaFilter && <button className="admin-btn admin-btn-ghost" onClick={bersihkanFilter}>Bersihkan Pencarian &amp; Filter</button>}
      </div>

      {loading ? (
        <div className="admin-two-col" aria-busy="true" aria-label="Memuat data tamu">
          {[0, 1].map((i) => (
            <div key={i} className="admin-card admin-section-card">
              <div className="admin-skeleton h-5 w-40 mb-3" />
              <div className="admin-skeleton h-4 w-full mb-2" />
              <div className="admin-skeleton h-4 w-2/3 mb-2" />
              <div className="admin-skeleton h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <div className="admin-two-col">
          <section className="admin-card admin-section-card">
            <div className="admin-guest-section-head">
              <h2 className="admin-h2">RSVP ({shownRsvp.length}{adaFilter && shownRsvp.length !== rsvp.length ? ` dari ${rsvp.length}` : ""})</h2>
              <button className="admin-btn admin-btn-ghost" onClick={eksporRsvp} disabled={shownRsvp.length === 0}>Ekspor CSV</button>
            </div>
            {shownRsvp.length === 0 ? (
              <div className="admin-empty-state admin-guest-empty">
                <p className="admin-p">{rsvp.length === 0 ? "Belum ada RSVP masuk untuk undangan ini." : "Tidak ada RSVP yang cocok dengan pencarian/filter."}</p>
                {rsvp.length > 0 && adaFilter && <button className="admin-btn admin-btn-ghost" onClick={bersihkanFilter}>Bersihkan Pencarian &amp; Filter</button>}
              </div>
            ) : (
              <ul className="admin-guest-list">
                {shownRsvp.map((r) => (
                  <li key={r.id}>
                    <span className="admin-guest-avatar" aria-hidden="true">{(r.name.trim()[0] || "?").toUpperCase()}</span>
                    <div>
                      <div className="admin-cell-title">{r.name}</div>
                      <div className="admin-cell-sub">{formatTanggal(r.created_at)}</div>
                    </div>
                    <span className={`admin-badge ${r.attendance === "Hadir" ? "admin-badge-success" : "admin-badge-gray"}`}>{r.attendance}</span>
                    <button className="admin-btn-icon danger" title={`Hapus RSVP ${r.name}`} aria-label={`Hapus RSVP ${r.name}`} onClick={() => setPendingDelete({ type: "rsvp", id: r.id, name: r.name })}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="admin-card admin-section-card">
            <div className="admin-guest-section-head">
              <h2 className="admin-h2">Ucapan ({shownWishes.length}{adaFilter && shownWishes.length !== wishes.length ? ` dari ${wishes.length}` : ""})</h2>
              <button className="admin-btn admin-btn-ghost" onClick={eksporUcapan} disabled={shownWishes.length === 0}>Ekspor CSV</button>
            </div>
            {shownWishes.length === 0 ? (
              <div className="admin-empty-state admin-guest-empty">
                <p className="admin-p">{wishes.length === 0 ? "Belum ada ucapan masuk untuk undangan ini." : "Tidak ada ucapan yang cocok dengan pencarian."}</p>
                {wishes.length > 0 && adaFilter && <button className="admin-btn admin-btn-ghost" onClick={bersihkanFilter}>Bersihkan Pencarian &amp; Filter</button>}
              </div>
            ) : (
              <ul className="admin-guest-list">
                {shownWishes.map((w) => (
                  <li key={w.id}>
                    <span className="admin-guest-avatar" aria-hidden="true">{(w.name.trim()[0] || "?").toUpperCase()}</span>
                    <div className="min-w-0">
                      <div className="admin-cell-title">{w.name}</div>
                      <p className="admin-wish-text">{w.message}</p>
                      <div className="admin-cell-sub">{formatTanggal(w.created_at)}</div>
                    </div>
                    <button className="admin-btn-icon danger" title={`Hapus ucapan ${w.name}`} aria-label={`Hapus ucapan ${w.name}`} onClick={() => setPendingDelete({ type: "wishes", id: w.id, name: w.name })}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {pendingDelete && (
        <div className="admin-modal-overlay" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="admin-h2">{pendingDelete.type === "rsvp" ? "Hapus RSVP" : "Hapus Ucapan"}</h2>
            <p className="admin-p">
              {pendingDelete.type === "rsvp" ? "RSVP" : "Ucapan"} dari <strong>{pendingDelete.name}</strong> akan dihapus permanen dan tidak bisa dikembalikan. Lanjutkan?
            </p>
            <div className="admin-guest-modal-actions">
              <button className="admin-btn admin-btn-ghost" onClick={() => setPendingDelete(null)} disabled={deleting}>Batal</button>
              <button className="admin-btn admin-btn-danger-solid" onClick={konfirmasiHapus} disabled={deleting}>{deleting ? "Menghapus…" : "Hapus Permanen"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
