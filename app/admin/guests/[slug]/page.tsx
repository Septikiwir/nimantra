"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDialog } from "@/lib/use-dialog";
import Link from "next/link";
import { useDashboardBase } from "@/lib/use-dashboard-base";
import { useParams, useRouter } from "next/navigation";
import { adminFetch } from "@/lib/admin-client";
import SharePanel from "./SharePanel";
import { PortalAccessCard } from "../../PortalAccessCard";
import { useToast } from "../../../Toast";
import { attendanceRate } from "@/lib/member-guest-analytics";
import { csvCell } from "@/lib/csv";

type Rsvp = { id: string; name: string; attendance: string; created_at?: string };
type Wish = { id: string; name: string; message: string; created_at?: string };
type PendingDelete = { type: "rsvp" | "wishes"; id: string; name: string } | null;
type GuestTab = "rsvp" | "ucapan" | "share";
type InvitationOption = {
  slug: string;
  content?: { couple?: { bride?: { shortName?: string }; groom?: { shortName?: string } } };
};
type InvitationMeta = {
  templateVersion: string | null;
  entitlementType: string | null;
  packageCode: string | null;
  eventDate?: string | null;
  religion?: string | null;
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

// csvCell bersama (lib/csv) menetralkan formula spreadsheet dari
// nama/pesan tamu publik sebelum diunduh sebagai CSV.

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
  const router = useRouter();
  // Revamp Tahap D hanya untuk permukaan member (/dashboard); halaman
  // yang sama di /admin tampil dan berperilaku persis seperti semula.
  const isMember = base === "/dashboard";
  const { showToast, toastNode } = useToast();
  const slug = decodeURIComponent((useParams().slug as string) || "");
  const [rsvp, setRsvp] = useState<Rsvp[]>([]);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "Hadir" | "Tidak Hadir">("all");
  const [notice, setNotice] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const deleteModalRef = useRef<HTMLDivElement | null>(null);
  const [invitationMeta, setInvitationMeta] = useState<InvitationMeta>(null);
  const [deleting, setDeleting] = useState(false);
  useDialog(deleteModalRef, Boolean(pendingDelete), () => { if (!deleting) setPendingDelete(null); });
  const [tab, setTab] = useState<GuestTab>("rsvp");
  const [invitationOptions, setInvitationOptions] = useState<InvitationOption[]>([]);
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
      const message = err instanceof Error ? err.message : "Gagal memuat data tamu";
      setError(message);
      if (isMember) showToast("error", message);
    } finally { setLoading(false); }
  }, [slug, isMember]); // eslint-disable-line react-hooks/exhaustive-deps
  // Ganti undangan lewat picker: kosongkan data lama agar statistik/
  // daftar undangan sebelumnya tidak tampil di bawah slug baru.
  const prevSlugRef = useRef(slug);
  useEffect(() => {
    if (prevSlugRef.current !== slug) {
      prevSlugRef.current = slug;
      setRsvp([]); setWishes([]); setInvitationMeta(null);
      setSearch(""); setFilter("all"); setError("");
    }
  }, [slug]);
  useEffect(() => { load(); }, [load]);

  // Pemilih undangan member: daftar dari API yang sama dengan Beranda,
  // ter-scope workspace/pemilik di server (isolasi data dipertahankan).
  useEffect(() => {
    if (!isMember) return;
    adminFetch<{ data: InvitationOption[] }>("/api/admin/invitations")
      .then((payload) => setInvitationOptions(payload.data || []))
      .catch(() => {
        setInvitationOptions([]);
        showToast("warning", "Pemilih undangan gagal dimuat.");
      });
  }, [isMember]); // eslint-disable-line react-hooks/exhaustive-deps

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
      const pesan = pendingDelete.type === "rsvp" ? "RSVP dihapus." : "Ucapan dihapus.";
      if (isMember) showToast("success", pesan); else tampilNotice(pesan);
      setPendingDelete(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menghapus data tamu";
      if (isMember) showToast("error", message); else setError(message);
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
    if (isMember) showToast("success", `CSV RSVP (${shownRsvp.length} baris sesuai filter) diunduh.`);
    unduhCsv(`rsvp-${slug}.csv`, [
      ["Nama", "Kehadiran", "Waktu"],
      ...shownRsvp.map((r) => [r.name, r.attendance, formatTanggal(r.created_at)]),
    ]);
  }
  function eksporUcapan() {
    if (isMember) showToast("success", `CSV ucapan (${shownWishes.length} baris sesuai filter) diunduh.`);
    unduhCsv(`ucapan-${slug}.csv`, [
      ["Nama", "Ucapan", "Waktu"],
      ...shownWishes.map((w) => [w.name, w.message, formatTanggal(w.created_at)]),
    ]);
  }

  const rate = attendanceRate(hadir, tidakHadir);
  const ringkasan = [
    { label: "Total RSVP", nilai: rsvp.length, sub: rate === null ? "Belum ada RSVP" : `${rate}% hadir` },
    { label: "Hadir", nilai: hadir, sub: "Konfirmasi datang" },
    { label: "Tidak Hadir", nilai: tidakHadir, sub: "Konfirmasi berhalangan" },
    { label: "Ucapan", nilai: wishes.length, sub: "Doa & ucapan masuk" },
  ];
  const optionLabel = (inv: InvitationOption) => {
    const couple = [inv.content?.couple?.bride?.shortName, inv.content?.couple?.groom?.shortName]
      .filter(Boolean).join(" & ");
    return couple ? `${couple} (/${inv.slug})` : `/${inv.slug}`;
  };

  return (
    <div className={`animate-fade-in${isMember ? " member-guests" : ""}`}>
      {isMember && toastNode}
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Tamu &amp; Ucapan</h1>
          <p className="admin-p">{isMember && invitationMeta?.coupleNames ? `${invitationMeta.coupleNames} · ` : ""}Undangan /{slug}</p>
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

      {isMember && invitationOptions.length > 1 && (
        <div className="admin-card member-guest-picker">
          <label className="admin-label" htmlFor="member-guest-invitation">Undangan terpilih</label>
          <select
            id="member-guest-invitation"
            className="admin-input"
            value={slug}
            onChange={(e) => router.push(`${base}/guests/${encodeURIComponent(e.target.value)}`)}
          >
            {!invitationOptions.some((inv) => inv.slug === slug) && (
              <option value={slug}>/{slug}</option>
            )}
            {invitationOptions.map((inv) => (
              <option key={inv.slug} value={inv.slug}>{optionLabel(inv)}</option>
            ))}
          </select>
        </div>
      )}

      {!isMember && invitationMeta && (
        <>
          <PortalAccessCard
            slug={slug}
            coupleNames={invitationMeta.coupleNames}
            eventDate={invitationMeta.eventDate}
            editHref={`${base}/edit/${slug}`}
          />
          <SharePanel
            key={slug}
            slug={slug}
            templateVersion={invitationMeta.templateVersion}
            coupleNames={invitationMeta.coupleNames}
            entitlementType={invitationMeta.entitlementType}
            religion={invitationMeta.religion}
          />
        </>
      )}

      <div className="admin-stat-grid admin-guest-stats" aria-label="Ringkasan tamu">
        {ringkasan.map((s) => (
          <div key={s.label} className="admin-card admin-stat-card admin-stat-compact">
            <div className="admin-stat-value">{loading ? "…" : s.nilai}</div>
            <div className="admin-stat-label">{s.label}</div>
            {isMember && <div className="member-stat-sub">{s.sub}</div>}
          </div>
        ))}
      </div>

      {isMember && (
        <div className="member-guest-tabs" role="tablist" aria-label="Bagian tamu dan ucapan">
          {([
            { key: "rsvp", label: "RSVP", count: rsvp.length },
            { key: "ucapan", label: "Ucapan", count: wishes.length },
            { key: "share", label: "Share Terpersonalisasi", count: null },
          ] as const).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`member-guest-tab-${item.key}`}
              aria-controls={`member-guest-panel-${item.key}`}
              aria-selected={tab === item.key}
              className={`member-guest-tab${tab === item.key ? " member-guest-tab-active" : ""}`}
              onClick={() => setTab(item.key)}
            >
              <span>{item.label}</span>
              {item.count !== null && <span className="member-guest-tab-count">{item.count}</span>}
            </button>
          ))}
        </div>
      )}

      {(!isMember || tab !== "share") && (
      <div className="admin-card admin-filter-bar">
        <div className="admin-search-wrap">
          <span className="admin-search-icon" aria-hidden="true">⌕</span>
          <input className="admin-input admin-search-input" type="search" placeholder="Cari nama tamu atau isi ucapan…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Cari nama tamu atau isi ucapan" />
        </div>
        {(!isMember || tab === "rsvp") && (
        <select className="admin-input admin-filter-select" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter kehadiran RSVP">
          <option value="all">Semua RSVP</option><option value="Hadir">Hadir</option><option value="Tidak Hadir">Tidak Hadir</option>
        </select>
        )}
        {adaFilter && <button className="admin-btn admin-btn-ghost" onClick={bersihkanFilter}>Bersihkan Pencarian &amp; Filter</button>}
      </div>
      )}

      {isMember && invitationMeta && (
        <div
          hidden={tab !== "share"}
          id="member-guest-panel-share"
          role="tabpanel"
          aria-labelledby="member-guest-tab-share"
        >
          <PortalAccessCard
            slug={slug}
            coupleNames={invitationMeta.coupleNames}
            eventDate={invitationMeta.eventDate}
            editHref={`${base}/edit/${slug}`}
          />
          <SharePanel
            key={slug}
            slug={slug}
            templateVersion={invitationMeta.templateVersion}
            coupleNames={invitationMeta.coupleNames}
            entitlementType={invitationMeta.entitlementType}
            religion={invitationMeta.religion}
            member
          />
        </div>
      )}

      {isMember && tab === "share" ? (
        invitationMeta ? null : (
          <div className="admin-card admin-section-card" aria-busy={loading}>
            <p className="admin-p">{loading ? "Memuat share terpersonalisasi…" : "Share belum bisa dimuat untuk undangan ini."}</p>
          </div>
        )
      ) : loading ? (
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
        <div className={isMember ? "member-guest-single" : "admin-two-col"}>
          {(!isMember || tab === "rsvp") && (
          <section className="admin-card admin-section-card" id={isMember ? "member-guest-panel-rsvp" : undefined} role={isMember ? "tabpanel" : undefined} aria-labelledby={isMember ? "member-guest-tab-rsvp" : undefined}>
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
          )}
          {(!isMember || tab === "ucapan") && (
          <section className="admin-card admin-section-card" id={isMember ? "member-guest-panel-ucapan" : undefined} role={isMember ? "tabpanel" : undefined} aria-labelledby={isMember ? "member-guest-tab-ucapan" : undefined}>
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
          )}
        </div>
      )}

      {pendingDelete && (
        <div ref={deleteModalRef} tabIndex={-1} className="admin-modal-overlay" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="admin-h2">{pendingDelete.type === "rsvp" ? "Hapus RSVP" : "Hapus Ucapan"}</h2>
            <p className="admin-p">
              {pendingDelete.type === "rsvp" ? "RSVP" : "Ucapan"} dari <strong>{pendingDelete.name}</strong> akan dihapus permanen dan tidak bisa dikembalikan. Lanjutkan?
            </p>
            <div className="admin-guest-modal-actions">
              <button className="admin-btn admin-btn-ghost" autoFocus onClick={() => setPendingDelete(null)} disabled={deleting}>Batal</button>
              <button className="admin-btn admin-btn-danger-solid" onClick={konfirmasiHapus} disabled={deleting}>{deleting ? "Menghapus…" : "Hapus Permanen"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
