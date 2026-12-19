"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardBase } from "@/lib/use-dashboard-base";
import { adminFetch } from "@/lib/admin-client";

type Analytics = {
  totals: { invitations: number; active: number; inactive: number; rsvp: number; hadir: number; tidakHadir: number; wishes: number };
  perInvitation: { slug: string; template: string; isActive: boolean; couple: string; hadir: number; tidakHadir: number; wishes: number }[];
};

export default function AnalyticsPage() {
  const base = useDashboardBase();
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
    { label: "Undangan Nonaktif", value: data.totals.inactive },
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
            <p className="admin-analytics-note">Diurutkan dari aktivitas tamu terbanyak. Persentase hadir dihitung dari RSVP yang masuk.</p>
            {data.perInvitation.length === 0 ? (
              <div className="admin-empty-state">
                <h3>Belum ada undangan</h3>
                <p>Buat undangan pertama untuk mulai melihat RSVP dan ucapan.</p>
                <Link href={`${base}/new`} className="admin-btn admin-btn-primary">Buat Undangan</Link>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table admin-table-always">
                  <thead><tr><th>Pasangan</th><th>Status</th><th>Hadir</th><th>Tidak Hadir</th><th>Ucapan</th><th>Kehadiran</th><th /></tr></thead>
                  <tbody>
                    {data.perInvitation.map((row) => (
                      <tr key={row.slug}>
                        <td><div className="admin-cell-title">{row.couple}</div><div className="admin-cell-sub">/{row.slug} · {row.template}</div></td>
                        <td><span className={`admin-badge ${row.isActive ? "admin-badge-success" : "admin-badge-gray"}`}>{row.isActive ? "Aktif" : "Nonaktif"}</span></td>
                        <td>{row.hadir.toLocaleString("id-ID")}</td><td>{row.tidakHadir.toLocaleString("id-ID")}</td><td>{row.wishes.toLocaleString("id-ID")}</td>
                        <td>{row.hadir + row.tidakHadir === 0 ? <span className="admin-cell-sub">Belum ada RSVP</span> : (<><div className="admin-analytics-bar" aria-label={`${Math.round((row.hadir/(row.hadir+row.tidakHadir))*100)} persen hadir`}><span className="admin-analytics-bar-hadir" style={{width:`${(row.hadir/(row.hadir+row.tidakHadir))*100}%`}} /><span className="admin-analytics-bar-tidak" style={{width:`${(row.tidakHadir/(row.hadir+row.tidakHadir))*100}%`}} /></div><div className="admin-cell-sub">{Math.round((row.hadir/(row.hadir+row.tidakHadir))*100)}% hadir</div></>)}</td>
                        <td><div className="admin-analytics-actions"><Link className="admin-btn admin-btn-ghost" href={`${base}/guests/${row.slug}`}>Lihat Tamu</Link><Link className="admin-btn admin-btn-ghost" href={`${base}/edit/${row.slug}`}>Ubah</Link></div></td>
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
