"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { adminFetch } from "@/lib/admin-client";

type Rsvp = { id: string; name: string; attendance: string; created_at?: string };
type Wish = { id: string; name: string; message: string; created_at?: string };

export default function GuestsPage() {
  const slug = decodeURIComponent((useParams().slug as string) || "");
  const [rsvp, setRsvp] = useState<Rsvp[]>([]);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "Hadir" | "Tidak Hadir">("all");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await adminFetch<{ rsvp: Rsvp[]; wishes: Wish[] }>(
        `/api/admin/guests?slug=${encodeURIComponent(slug)}`
      );
      setRsvp(data.rsvp); setWishes(data.wishes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data tamu");
    } finally { setLoading(false); }
  }, [slug]);
  useEffect(() => { load(); }, [load]);

  async function remove(type: "rsvp" | "wishes", id: string) {
    if (!window.confirm("Hapus data tamu ini? Tindakan ini tidak bisa dibatalkan.")) return;
    try {
      await adminFetch("/api/admin/guests", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id }),
      });
      if (type === "rsvp") setRsvp((p) => p.filter((r) => r.id !== id));
      else setWishes((p) => p.filter((w) => w.id !== id));
      setNotice("Data tamu dihapus.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus data tamu");
    }
  }

  const q = search.toLowerCase();
  const shownRsvp = useMemo(() => rsvp.filter((r) =>
    (filter === "all" || r.attendance === filter) && r.name.toLowerCase().includes(q)
  ), [rsvp, filter, q]);
  const shownWishes = useMemo(() => wishes.filter((w) =>
    w.name.toLowerCase().includes(q) || w.message.toLowerCase().includes(q)
  ), [wishes, q]);
  const hadir = rsvp.filter((r) => r.attendance === "Hadir").length;

  return (
    <div className="animate-fade-in">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Tamu &amp; Ucapan</h1>
          <p className="admin-p">Undangan /{slug} · {hadir} hadir · {rsvp.length - hadir} tidak hadir · {wishes.length} ucapan</p>
        </div>
        <div className="admin-head-actions">
          <Link href="/admin" className="admin-btn admin-btn-ghost">Kembali</Link>
          <button className="admin-btn admin-btn-ghost" onClick={load} disabled={loading}>{loading ? "Memuat…" : "Muat Ulang"}</button>
        </div>
      </header>

      {notice && <div className="admin-alert success" role="status">{notice}</div>}
      {error && <div className="admin-alert error" role="alert"><span>{error}</span><button className="admin-btn admin-btn-ghost" onClick={load}>Coba Lagi</button></div>}

      <div className="admin-card admin-filter-bar">
        <input className="admin-input" placeholder="Cari nama tamu atau isi ucapan…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="admin-input admin-filter-select" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="all">Semua RSVP</option><option value="Hadir">Hadir</option><option value="Tidak Hadir">Tidak Hadir</option>
        </select>
      </div>

      {loading ? (
        <div className="admin-card"><div className="admin-skeleton h-5 w-40 mb-3" /><div className="admin-skeleton h-4 w-full mb-2" /><div className="admin-skeleton h-4 w-2/3" /></div>
      ) : (
        <div className="admin-two-col">
          <section className="admin-card admin-section-card">
            <h2 className="admin-h2">RSVP ({shownRsvp.length})</h2>
            {shownRsvp.length === 0 ? <p className="admin-p">Belum ada RSVP yang cocok.</p> : (
              <ul className="admin-guest-list">
                {shownRsvp.map((r) => (
                  <li key={r.id}>
                    <div><div className="admin-cell-title">{r.name}</div>
                      <div className="admin-cell-sub">{r.created_at ? new Date(r.created_at).toLocaleString("id-ID") : ""}</div></div>
                    <span className={`admin-badge ${r.attendance === "Hadir" ? "admin-badge-success" : "admin-badge-gray"}`}>{r.attendance}</span>
                    <button className="admin-btn-icon danger" title="Hapus RSVP" onClick={() => remove("rsvp", r.id)}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="admin-card admin-section-card">
            <h2 className="admin-h2">Ucapan ({shownWishes.length})</h2>
            {shownWishes.length === 0 ? <p className="admin-p">Belum ada ucapan yang cocok.</p> : (
              <ul className="admin-guest-list">
                {shownWishes.map((w) => (
                  <li key={w.id}>
                    <div className="min-w-0"><div className="admin-cell-title">{w.name}</div>
                      <p className="admin-wish-text">{w.message}</p>
                      <div className="admin-cell-sub">{w.created_at ? new Date(w.created_at).toLocaleString("id-ID") : ""}</div></div>
                    <button className="admin-btn-icon danger" title="Hapus ucapan" onClick={() => remove("wishes", w.id)}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
