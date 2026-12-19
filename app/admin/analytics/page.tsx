"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDashboardBase } from "@/lib/use-dashboard-base";
import { adminFetch } from "@/lib/admin-client";
import { useToast } from "../../Toast";
import {
  activityCount,
  attendanceRate,
  mostActiveInvitation,
} from "@/lib/member-guest-analytics";

type Analytics = {
  totals: { invitations: number; active: number; inactive: number; rsvp: number; hadir: number; tidakHadir: number; wishes: number };
  perInvitation: { slug: string; template: string; isActive: boolean; couple: string; hadir: number; tidakHadir: number; wishes: number }[];
};

type AnalyticsSort = "activity" | "attendance" | "wishes" | "name";

export default function AnalyticsPage() {
  const base = useDashboardBase();
  // Revamp Tahap D hanya untuk member (/dashboard); analitik admin
  // di /admin tampil dan berperilaku persis seperti semula.
  const isMember = base === "/dashboard";
  const { showToast, toastNode } = useToast();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<AnalyticsSort>("activity");
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await adminFetch<Analytics>("/api/admin/analytics")); }
    catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat analitik";
      setError(message);
      if (isMember) showToast("error", message);
    }
    finally { setLoading(false); }
  }, [isMember]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const rate = data ? attendanceRate(data.totals.hadir, data.totals.tidakHadir) : null;
  const teraktif = data ? mostActiveInvitation(data.perInvitation) : null;
  const shownRows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const rows = data.perInvitation.filter(
      (row) => q === "" || row.couple.toLowerCase().includes(q) || row.slug.toLowerCase().includes(q)
    );
    return [...rows].sort((a, b) => {
      if (sort === "name") return a.couple.localeCompare(b.couple, "id-ID");
      if (sort === "wishes") return b.wishes - a.wishes;
      if (sort === "attendance") {
        return (attendanceRate(b.hadir, b.tidakHadir) ?? -1) - (attendanceRate(a.hadir, a.tidakHadir) ?? -1);
      }
      return activityCount(b) - activityCount(a);
    });
  }, [data, search, sort]);

  return (
    <div className={`animate-fade-in${isMember ? " member-analytics" : ""}`}>
      {isMember && toastNode}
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
          <span>{error}. {isMember ? "Periksa koneksi internetmu, lalu coba lagi." : "Periksa koneksi dan konfigurasi server, lalu coba lagi."}</span>
          <button className="admin-btn admin-btn-ghost" onClick={load}>Coba Lagi</button>
        </div>
      )}

      {loading && !data ? (
        <div className="admin-stat-grid">{Array.from({ length: isMember ? 4 : 6 }).map((_, i) => (
          <div key={i} className="admin-card"><div className="admin-skeleton h-8 w-16 mb-2" /><div className="admin-skeleton h-3 w-24" /></div>
        ))}</div>
      ) : data && isMember ? (
        <>
          <div className="member-analytics-summary" aria-label="Ringkasan analitik">
            <div className="admin-card admin-stat-card">
              <div className="admin-stat-value">{data.totals.rsvp.toLocaleString("id-ID")}</div>
              <div className="admin-stat-label">Total RSVP</div>
              <div className="member-stat-sub">{data.totals.hadir.toLocaleString("id-ID")} hadir · {data.totals.tidakHadir.toLocaleString("id-ID")} tidak hadir</div>
            </div>
            <div className="admin-card admin-stat-card">
              <div className="admin-stat-value">{rate === null ? "—" : `${rate}%`}</div>
              <div className="admin-stat-label">Tingkat Kehadiran</div>
              <div className="member-stat-sub">{rate === null ? "Belum ada RSVP masuk" : "Dari RSVP yang masuk"}</div>
            </div>
            <div className="admin-card admin-stat-card">
              <div className="admin-stat-value">{data.totals.wishes.toLocaleString("id-ID")}</div>
              <div className="admin-stat-label">Total Ucapan</div>
              <div className="member-stat-sub">Doa &amp; ucapan tamu</div>
            </div>
            <div className="admin-card admin-stat-card">
              <div className="admin-stat-value member-stat-name">{teraktif ? teraktif.couple : "—"}</div>
              <div className="admin-stat-label">Undangan Teraktif</div>
              <div className="member-stat-sub">
                {teraktif ? `${activityCount(teraktif).toLocaleString("id-ID")} aktivitas tamu` : "Belum ada aktivitas tamu"}
              </div>
            </div>
          </div>

          <section className="admin-card admin-section-card">
            <div className="admin-guest-section-head">
              <div>
                <h2 className="admin-h2">Per Undangan</h2>
                <p className="admin-analytics-note">
                  {data.totals.invitations.toLocaleString("id-ID")} undangan · {data.totals.active.toLocaleString("id-ID")} aktif.
                  Persentase hadir dihitung dari RSVP yang masuk.
                </p>
              </div>
            </div>
            {data.perInvitation.length === 0 ? (
              <div className="admin-empty-state">
                <h3>Belum ada undangan</h3>
                <p>Buat undangan pertama untuk mulai melihat RSVP dan ucapan.</p>
                <Link href={`${base}/new`} className="admin-btn admin-btn-primary">Buat Undangan</Link>
              </div>
            ) : (
              <>
                <div className="member-analytics-toolbar">
                  <div className="admin-search-wrap">
                    <span className="admin-search-icon" aria-hidden="true">⌕</span>
                    <input
                      className="admin-input admin-search-input"
                      type="search"
                      placeholder="Cari pasangan atau slug…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      aria-label="Cari undangan di analitik"
                    />
                  </div>
                  <select
                    className="admin-input admin-filter-select"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as AnalyticsSort)}
                    aria-label="Urutkan analitik per undangan"
                  >
                    <option value="activity">Aktivitas Terbanyak</option>
                    <option value="attendance">Kehadiran Tertinggi</option>
                    <option value="wishes">Ucapan Terbanyak</option>
                    <option value="name">Nama Pasangan</option>
                  </select>
                  {search.trim() !== "" && (
                    <button className="admin-btn admin-btn-ghost" onClick={() => setSearch("")}>Reset Filter</button>
                  )}
                </div>
                {shownRows.length === 0 ? (
                  <div className="admin-empty-state">
                    <p>Tidak ada undangan yang cocok dengan pencarian.</p>
                    <button className="admin-btn admin-btn-ghost" onClick={() => setSearch("")}>Reset Filter</button>
                  </div>
                ) : (
                  <div className="member-analytics-grid">
                    {shownRows.map((row) => {
                      const rowRate = attendanceRate(row.hadir, row.tidakHadir);
                      return (
                        <article key={row.slug} className="member-analytics-card">
                          <div className="member-analytics-card-head">
                            <div className="min-w-0">
                              <h3>{row.couple}</h3>
                              <p>/{row.slug} · {row.template}</p>
                            </div>
                            <span className={`admin-badge ${row.isActive ? "admin-badge-success" : "admin-badge-gray"}`}>
                              {row.isActive ? "Aktif" : "Nonaktif"}
                            </span>
                          </div>
                          <dl className="member-analytics-numbers">
                            <div><dt>Hadir</dt><dd>{row.hadir.toLocaleString("id-ID")}</dd></div>
                            <div><dt>Tidak Hadir</dt><dd>{row.tidakHadir.toLocaleString("id-ID")}</dd></div>
                            <div><dt>Ucapan</dt><dd>{row.wishes.toLocaleString("id-ID")}</dd></div>
                          </dl>
                          {rowRate === null ? (
                            <p className="member-analytics-empty-rate">Belum ada RSVP untuk undangan ini.</p>
                          ) : (
                            <div>
                              <div className="member-analytics-bar" role="img" aria-label={`${rowRate} persen hadir`}>
                                <span style={{ width: `${rowRate}%` }} />
                              </div>
                              <p className="member-analytics-rate">{rowRate}% hadir</p>
                            </div>
                          )}
                          <div className="member-analytics-actions">
                            <Link className="admin-btn admin-btn-primary" href={`${base}/guests/${row.slug}`}>Lihat Tamu</Link>
                            <Link className="admin-btn admin-btn-ghost" href={`${base}/edit/${row.slug}`}>Ubah</Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </>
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
