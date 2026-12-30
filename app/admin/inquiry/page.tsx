"use client";

import React, { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/admin-client";
import { useToast } from "../../Toast";

type InquirySummary = {
  visitors: number;
  demoClicks: number;
  packageClicks: number;
  whatsappClicks: number;
  leadSubmits: number;
  orderLeads: number;
  partnerLeads: number;
  promoRedeems: number;
};

type DailyPoint = {
  date: string;
  visitors: number;
  demoClicks: number;
  packageClicks: number;
  whatsappClicks: number;
  leadSubmits: number;
  promoRedeems: number;
};

type SourcePageRow = {
  sourcePath: string;
  visitors: number;
  demoClicks: number;
  packageClicks: number;
  whatsappClicks: number;
  leadSubmits: number;
  total: number;
};

type TemplateRow = {
  targetKey: string;
  label: string;
  clicks: number;
};

type InquiryResponse = {
  setupRequired: boolean;
  periodDays: number;
  summary: InquirySummary;
  dailySeries: DailyPoint[];
  bySourcePage: SourcePageRow[];
  byTemplate: TemplateRow[];
  byPackage: Array<{ name: string; clicks: number }>;
  byUtm: Array<{ utmSource: string; clicks: number }>;
};

export default function AdminInquiryPage() {
  const [data, setData] = useState<InquiryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  useEffect(() => { if (error) showToast("error", error); }, [error, showToast]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<InquiryResponse>("/api/admin/website-inquiry");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat analitik inquiry website.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminFetch<InquiryResponse>("/api/admin/website-inquiry")
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Gagal memuat analitik inquiry website.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const series = data?.dailySeries ?? [];
  const maxVisitors = Math.max(1, ...series.map((d) => d.visitors));
  const maxDayTotal = Math.max(
    1,
    ...series.map(
      (d) => d.demoClicks + d.packageClicks + d.whatsappClicks + d.leadSubmits + d.promoRedeems
    )
  );

  return (
    <div className="animate-fade-in" style={{ paddingBottom: "2rem" }}>
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1 flex items-center gap-2.5 flex-wrap">
            Inquiry Website
            <span className="admin-badge admin-badge-blue">
              {data?.periodDays ?? 30} Hari Terakhir
            </span>
          </h1>
          <p className="admin-p">
            Ringkasan pengunjung, klik demo tema, paket harga, tombol WhatsApp, kiriman form, dan penukaran promo per halaman tanpa data pribadi tamu.
          </p>
        </div>
        <div className="admin-head-actions">
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? "Memuat…" : "Segarkan"}
          </button>
        </div>
      </header>

      {data?.setupRequired && (
        <div className="admin-alert error" role="alert">
          <span>
            Tabel <code>website_inquiry_daily</code> belum tersedia di Supabase. Jalankan SQL di{" "}
            <code>supabase/stage9_cms_revisions_and_inquiry.sql</code> pada Supabase SQL Editor.
          </span>
        </div>
      )}

      {error && (
        <div className="admin-alert error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(160px, 100%), 1fr))",
          gap: "1rem",
          marginBottom: "1rem",
        }}
      >
        {[
          {
            label: "Pengunjung",
            value: data?.summary.visitors ?? 0,
            hint: "Sesi kunjungan · tanpa cookie",
          },
          {
            label: "Klik WhatsApp",
            value: data?.summary.whatsappClicks ?? 0,
            hint: "Dari tombol, kartu, & form WA",
          },
          {
            label: "Klik Demo Tema",
            value: data?.summary.demoClicks ?? 0,
            hint: "Buka demo interaktif",
          },
          {
            label: "Klik Paket / Harga",
            value: data?.summary.packageClicks ?? 0,
            hint: "Minat kategori tarif",
          },
          {
            label: "Kiriman Form",
            value: data?.summary.leadSubmits ?? 0,
            hint: `${data?.summary.orderLeads ?? 0} order · ${data?.summary.partnerLeads ?? 0} vendor`,
          },
          {
            label: "Penukaran Promo",
            value: data?.summary.promoRedeems ?? 0,
            hint: "Kupon reserved / dipakai",
          },
        ].map((kpi) => (
          <div key={kpi.label} className="admin-card" style={{ padding: "1rem 1.25rem" }}>
            <div className="text-xs font-semibold uppercase tracking-wider text-admin-text-muted">
              {kpi.label}
            </div>
            <div
              className="font-bold text-admin-text mt-1 tabular-nums"
              style={{ fontSize: "1.85rem", lineHeight: 1.1 }}
            >
              {loading && !data ? "—" : kpi.value.toLocaleString("id-ID")}
            </div>
            <div className="text-xs text-admin-text-muted mt-1">{kpi.hint}</div>
          </div>
        ))}
      </div>

      <p className="admin-p" style={{ margin: "-0.35rem 0 1rem" }}>
        Pengunjung dihitung per sesi browser di halaman publik, tanpa cookie dan tanpa data pribadi,
        mulai sejak fitur ini aktif — kunjungan sebelum itu tidak bisa diisi mundur. Angka Google
        Analytics bisa berbeda karena GA baru memuat kode setelah aksi pertama pengunjung.
      </p>

      {/* Tren Harian 30 Hari */}
      <section className="admin-card" style={{ padding: "1.25rem", marginBottom: "1rem" }}>
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div>
            <h2 className="admin-h2" style={{ margin: 0, fontSize: "1rem" }}>
              Tren Aktivitas 30 Hari
            </h2>
            <p className="admin-p" style={{ margin: "0.2rem 0 0" }}>
              Batang pucat: sesi pengunjung. Batang biru: klik WhatsApp, demo tema, paket harga, form, dan promo.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-admin-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "#dbeafe" }} />
              Pengunjung
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "#0156fc" }} />
              WhatsApp &amp; Lead
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "#60a5fa" }} />
              Demo &amp; Paket
            </span>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${Math.max(series.length, 1)}, minmax(6px, 1fr))`,
            gap: 4,
            alignItems: "end",
            height: maxDayTotal > 1 || maxVisitors > 1 ? 150 : 72,
            paddingTop: 12,
            borderBottom: "1px solid var(--color-admin-border, #e3e9f5)",
          }}
          role="img"
          aria-label="Grafik tren harian inquiry website 30 hari"
        >
          {series.map((d) => {
            const waAndLead = d.whatsappClicks + d.leadSubmits + d.promoRedeems;
            const demoAndPkg = d.demoClicks + d.packageClicks;
            const total = waAndLead + demoAndPkg;
            const totalPct = total === 0 ? 3 : Math.max(8, Math.round((total / maxDayTotal) * 100));
            const waRatio = total > 0 ? Math.round((waAndLead / total) * 100) : 0;
            const visitorPct =
              d.visitors === 0 ? 3 : Math.max(8, Math.round((d.visitors / maxVisitors) * 100));
            const tooltip = `${d.date}: Pengunjung ${d.visitors}, WA ${d.whatsappClicks}, Demo ${d.demoClicks}, Paket ${d.packageClicks}, Form ${d.leadSubmits}, Promo ${d.promoRedeems}`;
            return (
              <div
                key={d.date}
                title={tooltip}
                style={{ position: "relative", height: "100%" }}
              >
                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: `${visitorPct}%`,
                    minHeight: 4,
                    borderRadius: "4px 4px 0 0",
                    background: d.visitors === 0 ? "#eef2f9" : "#dbeafe",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: "22%",
                    right: "22%",
                    height: `${totalPct}%`,
                    minHeight: 4,
                    borderRadius: "4px 4px 0 0",
                    overflow: "hidden",
                    background: total === 0 ? "transparent" : "#60a5fa",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                  }}
                >
                  {waRatio > 0 && (
                    <div
                      style={{
                        height: `${waRatio}%`,
                        background: "#0156fc",
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {series.length > 0 && (
          <div className="flex justify-between text-[11px] text-admin-text-muted mt-1.5">
            <span>{series[0]?.date}</span>
            <span>{series[Math.floor(series.length / 2)]?.date}</span>
            <span>{series[series.length - 1]?.date}</span>
          </div>
        )}
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
          gap: "1rem",
        }}
      >
        <section className="admin-card" style={{ padding: "1.2rem 1.3rem" }}>
          <h2 className="admin-h2" style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>
            Performa per Halaman Sumber
          </h2>
          {!data || data.bySourcePage.length === 0 ? (
            <p className="admin-p">Belum ada aktivitas tercatat pada 30 hari terakhir.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--color-admin-border, #e3e9f5)", textAlign: "left" }}>
                    <th style={{ padding: "0.45rem 0.35rem" }}>Halaman</th>
                    <th style={{ padding: "0.45rem 0.35rem", textAlign: "right" }}>Pengunjung</th>
                    <th style={{ padding: "0.45rem 0.35rem", textAlign: "right" }}>WA</th>
                    <th style={{ padding: "0.45rem 0.35rem", textAlign: "right" }}>Demo</th>
                    <th style={{ padding: "0.45rem 0.35rem", textAlign: "right" }}>Paket</th>
                    <th style={{ padding: "0.45rem 0.35rem", textAlign: "right" }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.bySourcePage.map((row) => (
                    <tr key={row.sourcePath} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "0.5rem 0.35rem" }}>
                        <code>{row.sourcePath}</code>
                      </td>
                      <td style={{ padding: "0.5rem 0.35rem", textAlign: "right", fontWeight: 600 }}>
                        {row.visitors}
                      </td>
                      <td style={{ padding: "0.5rem 0.35rem", textAlign: "right", fontWeight: 600 }}>
                        {row.whatsappClicks + row.leadSubmits}
                      </td>
                      <td style={{ padding: "0.5rem 0.35rem", textAlign: "right" }}>
                        {row.demoClicks}
                      </td>
                      <td style={{ padding: "0.5rem 0.35rem", textAlign: "right" }}>
                        {row.packageClicks}
                      </td>
                      <td style={{ padding: "0.5rem 0.35rem", textAlign: "right", fontWeight: 700 }}>
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-card" style={{ padding: "1.2rem 1.3rem" }}>
          <h2 className="admin-h2" style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>
            Tema Demo &amp; Paket Paling Diminati
          </h2>
          <div style={{ display: "grid", gap: "1rem" }}>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-admin-text-muted mb-2">
                Top Tema Demo
              </div>
              {!data || data.byTemplate.length === 0 ? (
                <p className="admin-p">Belum ada klik demo atau tombol tanya tema.</p>
              ) : (
                <div style={{ display: "grid", gap: "0.4rem" }}>
                  {data.byTemplate.slice(0, 8).map((item) => (
                    <div
                      key={item.targetKey}
                      className="flex items-center justify-between gap-2 text-sm py-1 border-b border-slate-100"
                    >
                      <span>{item.label}</span>
                      <span className="admin-badge admin-badge-blue tabular-nums">
                        {item.clicks} klik
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-admin-text-muted mb-2">
                Kategori Paket &amp; Sumber UTM
              </div>
              <div style={{ display: "grid", gap: "0.4rem" }}>
                {(data?.byPackage ?? []).map((pkg) => (
                  <div
                    key={pkg.name}
                    className="flex items-center justify-between gap-2 text-sm py-1 border-b border-slate-100"
                  >
                    <span>Kategori {pkg.name}</span>
                    <span className="admin-badge admin-badge-success tabular-nums">
                      {pkg.clicks} klik
                    </span>
                  </div>
                ))}
                {(data?.byUtm ?? []).map((u) => (
                  <div
                    key={u.utmSource}
                    className="flex items-center justify-between gap-2 text-sm py-1 border-b border-slate-100"
                  >
                    <span>
                      UTM <code>{u.utmSource}</code>
                    </span>
                    <span className="admin-badge admin-badge-amber tabular-nums">
                      {u.clicks} klik
                    </span>
                  </div>
                ))}
                {(!data || (data.byPackage.length === 0 && data.byUtm.length === 0)) && (
                  <p className="admin-p" style={{ margin: 0 }}>
                    Tambahkan <code>?utm_source=instagram</code> / <code>tiktok</code> / <code>facebook</code> pada bio medsos agar trafik terdeteksi di sini.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
