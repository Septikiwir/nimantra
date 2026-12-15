"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { adminFetch } from "@/lib/admin-client";

type Analytics = {
  totals: { invitations: number; active: number; inactive: number; rsvp: number; hadir: number; tidakHadir: number; wishes: number };
  perInvitation: { slug: string; template: string; isActive: boolean; couple: string; hadir: number; tidakHadir: number; wishes: number }[];
};

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await adminFetch<Analytics>("/api/admin/analytics")); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat analitik"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const cards = data ? [
    { label: "Total Undangan", value: data.totals.invitations },
    { label: "Undangan Aktif", value: data.totals.active },
    { label: "RSVP Hadir", value: data.totals.hadir },
    { label: "RSVP Tidak Hadir", value: data.totals.tidakHadir },
    { label: "Total RSVP", value: data.totals.rsvp },
    { label: "Ucapan Masuk", value: data.totals.wishes },
  ] : [];

  return (
    <div className="animate-fade-in">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Analitik</h1>
          <p className="admin-p">Angka nyata dari undangan, RSVP, dan ucapan tamu.</p>
        </div>
        <button className="admin-btn admin-btn-ghost" onClick={load} disabled={loading}>
          {loading ? "Memuat…" : "Muat Ulang"}
        </button>
      </header>

      {error && (
        <div className="admin-alert error" role="alert">
          <span>{error}. Periksa koneksi dan konfigurasi server, lalu coba lagi.</span>
          <button className="admin-btn admin-btn-ghost" onClick={load}>Coba Lagi</button>
        </div>
      )}

      {loading && !data ? (
        <div className="admin-stat-grid">{Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="admin-card"><div className="admin-skeleton h-8 w-16 mb-2" /><div className="admin-skeleton h-3 w-24" /></div>
        ))}</div>
      ) : data && (
        <>
          <div className="admin-stat-grid">
            {cards.map((c) => (
              <div key={c.label} className="admin-card admin-stat-card">
                <div className="admin-stat-value">{c.value.toLocaleString("id-ID")}</div>
                <div className="admin-stat-label">{c.label}</div>
              </div>
            ))}
          </div>

          <section className="admin-card admin-section-card">
            <h2 className="admin-h2">Per Undangan</h2>
            {data.perInvitation.length === 0 ? (
              <div className="admin-empty-state">
                <h3>Belum ada undangan</h3>
                <p>Buat undangan pertama untuk mulai melihat RSVP dan ucapan.</p>
                <Link href="/admin/new" className="admin-btn admin-btn-primary">Buat Undangan</Link>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table admin-table-always">
                  <thead><tr><th>Pasangan</th><th>Status</th><th>Hadir</th><th>Tidak Hadir</th><th>Ucapan</th><th /></tr></thead>
                  <tbody>
                    {data.perInvitation.map((row) => (
                      <tr key={row.slug}>
                        <td><div className="admin-cell-title">{row.couple}</div><div className="admin-cell-sub">/{row.slug} · {row.template}</div></td>
                        <td><span className={`admin-badge ${row.isActive ? "admin-badge-success" : "admin-badge-gray"}`}>{row.isActive ? "Aktif" : "Nonaktif"}</span></td>
                        <td>{row.hadir}</td><td>{row.tidakHadir}</td><td>{row.wishes}</td>
                        <td style={{ textAlign: "right" }}><Link className="admin-btn admin-btn-ghost" href={`/admin/guests/${row.slug}`}>Lihat Tamu</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
