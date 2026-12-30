"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  newsletterLeads: number;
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

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatChartDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? isoDate : dateFormatter.format(parsed);
}

function chartRows(d: DailyPoint) {
  return [
    { label: "Pengunjung", value: d.visitors, color: "#93c5fd" },
    { label: "Klik WhatsApp", value: d.whatsappClicks, color: "#0156fc" },
    { label: "Klik demo tema", value: d.demoClicks, color: "#60a5fa" },
    { label: "Klik paket / harga", value: d.packageClicks, color: "#38bdf8" },
    { label: "Kiriman form", value: d.leadSubmits, color: "#021d55" },
    { label: "Penukaran promo", value: d.promoRedeems, color: "#f59e0b" },
  ];
}

export default function AdminInquiryPage() {
  const [data, setData] = useState<InquiryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const [pinnedDay, setPinnedDay] = useState<number | null>(null);
  const chartScrollRef = useRef<HTMLDivElement | null>(null);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; below: boolean } | null>(null);

  const showTip = useCallback((index: number, el: HTMLElement) => {
    setActiveDay(index);
    const rect = el.getBoundingClientRect();
    const half = 104;
    const left = Math.min(
      Math.max(rect.left + rect.width / 2, half + 8),
      Math.max(half + 8, window.innerWidth - half - 8)
    );
    // Tooltip di atas batang; bila ruang atas sempit, tampil di bawah batang.
    const below = rect.top <= 230;
    setTipPos({ left, top: below ? rect.bottom + 8 : rect.top - 8, below });
  }, []);

  useEffect(() => {
    const hide = () => setActiveDay(null);
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, { capture: true });
      window.removeEventListener("resize", hide);
    };
  }, []);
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

  // Di layar kecil grafik digeser; mulai dari hari terbaru (paling kanan).
  useEffect(() => {
    const el = chartScrollRef.current;
    if (el && series.length > 0) el.scrollLeft = el.scrollWidth;
  }, [series.length]);
  const shownDayIndex = activeDay ?? pinnedDay ?? (series.length > 0 ? series.length - 1 : null);
  const shownDay = shownDayIndex !== null ? series[shownDayIndex] : undefined;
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

      <div className="admin-stat-grid">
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
            hint: `${data?.summary.orderLeads ?? 0} pesanan · ${data?.summary.partnerLeads ?? 0} kemitraan · ${data?.summary.newsletterLeads ?? 0} newsletter`,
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
      <section className="admin-card" style={{ padding: "1.25rem", marginBottom: "1rem", minWidth: 0, maxWidth: "100%" }}>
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

        <p className="text-xs text-admin-text-muted" style={{ margin: "0 0 0.5rem" }}>
          Arahkan kursor, ketuk, atau fokuskan batang untuk melihat tanggal dan datanya.
          Di layar kecil grafik bisa digeser ke samping.
        </p>
        <div ref={chartScrollRef} style={{ overflowX: "auto", paddingBottom: 2, maxWidth: "100%" }}>
          <div style={{ minWidth: 560, position: "relative" }}>
            {shownDay && shownDayIndex !== null && activeDay !== null && tipPos && (
              <div
                role="tooltip"
                style={{
                  position: "fixed",
                  top: tipPos.top,
                  left: tipPos.left,
                  transform: tipPos.below
                    ? "translateX(-50%)"
                    : "translate(-50%, -100%)",
                  width: 208,
                  zIndex: 60,
                  pointerEvents: "none",
                  background: "#021d55",
                  color: "#fff",
                  borderRadius: 12,
                  padding: "0.65rem 0.8rem",
                  boxShadow: "0 12px 28px rgba(2, 29, 85, 0.28)",
                  fontSize: "0.78rem",
                  lineHeight: 1.45,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  {formatChartDate(shownDay.date)}
                </div>
                {chartRows(shownDay).map((row) => (
                  <div
                    key={row.label}
                    style={{ display: "flex", justifyContent: "space-between", gap: 12 }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, opacity: 0.92 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: row.color }} />
                      {row.label}
                    </span>
                    <strong className="tabular-nums">{row.value.toLocaleString("id-ID")}</strong>
                  </div>
                ))}
              </div>
            )}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.max(series.length, 1)}, minmax(10px, 1fr))`,
                gap: 4,
                alignItems: "end",
                height: maxDayTotal > 1 || maxVisitors > 1 ? 170 : 84,
                paddingTop: 12,
                borderBottom: "1px solid var(--color-admin-border, #e3e9f5)",
              }}
              role="group"
              aria-label="Grafik tren harian inquiry website 30 hari. Setiap batang adalah tombol berisi tanggal dan data hari itu."
              onMouseLeave={() => setActiveDay(null)}
            >
              {series.map((d, index) => {
                const waAndLead = d.whatsappClicks + d.leadSubmits + d.promoRedeems;
                const demoAndPkg = d.demoClicks + d.packageClicks;
                const total = waAndLead + demoAndPkg;
                const totalPct = total === 0 ? 3 : Math.max(8, Math.round((total / maxDayTotal) * 100));
                const waRatio = total > 0 ? Math.round((waAndLead / total) * 100) : 0;
                const visitorPct =
                  d.visitors === 0 ? 3 : Math.max(8, Math.round((d.visitors / maxVisitors) * 100));
                const isShown = shownDayIndex === index;
                const ariaLabel = `${formatChartDate(d.date)}: pengunjung ${d.visitors}, klik WhatsApp ${d.whatsappClicks}, klik demo tema ${d.demoClicks}, klik paket ${d.packageClicks}, kiriman form ${d.leadSubmits}, penukaran promo ${d.promoRedeems}`;
                return (
                  <button
                    key={d.date}
                    type="button"
                    aria-label={ariaLabel}
                    aria-pressed={pinnedDay === index}
                    onMouseEnter={(event) => showTip(index, event.currentTarget)}
                    onFocus={(event) => showTip(index, event.currentTarget)}
                    onBlur={() => setActiveDay(null)}
                    onClick={(event) => {
                      showTip(index, event.currentTarget);
                      setPinnedDay((prev) => (prev === index ? null : index));
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        setActiveDay(null);
                        setPinnedDay(null);
                      }
                      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                        event.preventDefault();
                        const next =
                          event.key === "ArrowRight"
                            ? Math.min(index + 1, series.length - 1)
                            : Math.max(index - 1, 0);
                        const siblings =
                          event.currentTarget.parentElement?.querySelectorAll("button");
                        siblings?.[next]?.focus();
                      }
                    }}
                    style={{
                      position: "relative",
                      height: "100%",
                      minHeight: 44,
                      padding: 0,
                      border: "none",
                      background: isShown ? "rgba(1, 86, 252, 0.08)" : "transparent",
                      borderRadius: "6px 6px 0 0",
                      outline: isShown ? "2px solid rgba(1, 86, 252, 0.55)" : "none",
                      outlineOffset: -2,
                      cursor: "pointer",
                      touchAction: "manipulation",
                    }}
                  >
                    <span
                      aria-hidden="true"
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
                    <span
                      aria-hidden="true"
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
                        <span style={{ height: `${waRatio}%`, background: "#0156fc" }} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            {series.length > 0 && (
              <div className="flex justify-between text-[11px] text-admin-text-muted mt-1.5 tabular-nums">
                <span>{series[0]?.date}</span>
                <span>{series[Math.floor(series.length / 2)]?.date}</span>
                <span>{series[series.length - 1]?.date}</span>
              </div>
            )}
          </div>
        </div>
        {shownDay && (
          <div
            aria-live="polite"
            style={{
              marginTop: "0.85rem",
              background: "#f7f9ff",
              border: "1px solid var(--color-admin-border, #e3e9f5)",
              borderRadius: 12,
              padding: "0.8rem 0.85rem",
            }}
          >
            <div className="text-sm font-bold text-admin-text">
              {formatChartDate(shownDay.date)}
              {pinnedDay !== null && activeDay === null ? " · dipilih" : ""}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(104px, 100%), 1fr))",
                gap: "0.65rem 0.85rem",
                marginTop: "0.55rem",
              }}
            >
              {chartRows(shownDay).map((row) => (
                <div key={row.label}>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-admin-text-muted">
                    {row.label}
                  </div>
                  <div className="text-lg font-bold text-admin-text tabular-nums" style={{ lineHeight: 1.2 }}>
                    {row.value.toLocaleString("id-ID")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="admin-two-col">
        <section className="admin-card" style={{ padding: "1.2rem 1.3rem", minWidth: 0 }}>
          <h2 className="admin-h2" style={{ margin: "0 0 0.75rem", fontSize: "1rem" }}>
            Performa per Halaman Sumber
          </h2>
          {!data || data.bySourcePage.length === 0 ? (
            <p className="admin-p">Belum ada aktivitas tercatat pada 30 hari terakhir.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", minWidth: 540, borderCollapse: "collapse", fontSize: "0.84rem" }} className="tabular-nums">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--color-admin-border, #e3e9f5)", textAlign: "left" }}>
                    <th style={{ padding: "0.45rem 0.35rem", position: "sticky", left: 0, background: "#fff" }}>Halaman</th>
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
                      <td style={{ padding: "0.5rem 0.35rem", position: "sticky", left: 0, background: "#fff", whiteSpace: "nowrap" }}>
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

        <section className="admin-card" style={{ padding: "1.2rem 1.3rem", minWidth: 0 }}>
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
