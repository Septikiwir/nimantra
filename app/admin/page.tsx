"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDialog } from "@/lib/use-dialog";
import Link from "next/link";
import { useDashboardBase } from "@/lib/use-dashboard-base";
import { useToast } from "../Toast";
import { authHeaders } from "@/lib/client-auth";
import {
  fetchMyAccount,
  fetchWorkspaceContext,
  type ClientAccount,
  type WorkspaceContextPayload,
} from "@/lib/account-client";
import { adminFetch } from "@/lib/admin-client";
import VendorCreditPanel from "./VendorCreditPanel";
import PersonalPackagePanel from "./PersonalPackagePanel";
import WhatsappTrialPanel from "./WhatsappTrialPanel";
import StorageBrandingPanel from "./StorageBrandingPanel";
import TeamPanel from "./TeamPanel";
import { invitationExpired, trialRemainingLabel } from "@/lib/trial";
import { TEMPLATES, templateLabel } from "@/lib/templates";

const ITEMS_PER_PAGE = 8;

type SortOrder = "newest" | "oldest" | "az";

type InvitationRow = {
  id: string;
  slug: string;
  template_version: string;
  is_active: boolean;
  created_at: string;
  entitlement_type?: string | null;
  package_code?: string | null;
  expires_at?: string | null;
  guest_submissions_enabled?: boolean | null;
  content: {
    couple?: {
      bride?: { shortName?: string; photo?: string };
      groom?: { shortName?: string; photo?: string };
    };
  };
};

function entitlementBadge(inv: InvitationRow, now: Date): { label: string; className: string } | null {
  if (inv.entitlement_type === "trial") {
    const expired = invitationExpired(inv.expires_at, now);
    return {
      label: expired ? "Trial Berakhir" : "Trial 7 Hari",
      className: expired ? "admin-badge admin-badge-danger" : "admin-badge admin-badge-amber",
    };
  }
  if (inv.entitlement_type === "vendor_credit") {
    return { label: "Vendor", className: "admin-badge admin-badge-blue" };
  }
  if (inv.entitlement_type === "personal_package" || inv.package_code) {
    return {
      label: inv.package_code ? inv.package_code.toUpperCase() : "Paket",
      className: "admin-badge admin-badge-blue",
    };
  }
  if (inv.entitlement_type === "internal") {
    return { label: "Internal", className: "admin-badge admin-badge-gray" };
  }
  return null;
}

function CoupleAvatar({ photo, bride, groom, className }: { photo?: string; bride?: string; groom?: string; className: string }) {
  const [failed, setFailed] = useState(false);
  const initials = `${bride?.[0] || "?"}${groom?.[0] || ""}`.toUpperCase();
  if (!photo || failed) return <div className={className} aria-hidden="true">{initials}</div>;
  return (
    <div className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="" className="w-full h-full object-cover" onError={() => setFailed(true)} />
    </div>
  );
}

export default function AdminPage() {
  const base = useDashboardBase();
  const [invitations, setUndangan] = useState<InvitationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; slug: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { showToast: showSharedToast, toastNode } = useToast();
  const [filterOpen, setFilterOpen] = useState(false);
  const filterSheetRef = useRef<HTMLDivElement | null>(null);
  const deleteSheetRef = useRef<HTMLDivElement | null>(null);
  useDialog(filterSheetRef, filterOpen, () => setFilterOpen(false));
  useDialog(deleteSheetRef, Boolean(deleteConfirm), () => { if (!deleting) setDeleteConfirm(null); });
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [myAccount, setMyAccount] = useState<ClientAccount | null>(null);
  const [guestSummary, setGuestSummary] = useState<
    { slug: string; couple: string; hadir: number; tidakHadir: number; wishes: number }[]
  >([]);
  const [now, setNow] = useState(() => new Date());
  const [workspaceCtx, setWorkspaceCtx] = useState<WorkspaceContextPayload | null>(null);
  const [impersonating, setImpersonating] = useState(false);

  // Hitung mundur trial diperbarui tiap menit.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const fetchUndangan = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data } = await adminFetch<{ data: InvitationRow[] }>("/api/admin/invitations");
      setUndangan(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Gagal memuat daftar undangan");
    } finally {
      setLoading(false);
    }
  }, []);

  async function copyLink(inv: InvitationRow) {
    const url = `${window.location.origin}/${inv.slug}/${inv.template_version}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link undangan disalin", "success");
    } catch {
      showToast("Gagal menyalin link: " + url, "error");
    }
  }

  async function toggleActive(inv: InvitationRow) {
    if (impersonating || workspaceCtx?.role === "viewer") {
      showToast("Mode baca-saja: status undangan tidak bisa diubah.", "error");
      return;
    }
    try {
      const response = await fetch(`/api/invitations/${inv.id}`, {
        method: "PATCH",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ is_active: !inv.is_active }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Gagal mengubah status");
      }
      setUndangan(prev => prev.map(i => i.id === inv.id ? { ...i, is_active: !i.is_active } : i));
      showToast(inv.is_active ? "Undangan dinonaktifkan" : "Undangan diaktifkan", "success");
    } catch (err) {
      showToast("Kesalahan: " + (err instanceof Error ? err.message : String(err)), "error");
    }
  }

  useEffect(() => {
    let active = true;
    adminFetch<{ data: InvitationRow[] }>("/api/admin/invitations")
      .then(({ data }) => {
        if (!active) return;
        setUndangan(data);
        setLoadError("");
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Gagal memuat daftar undangan");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    fetchMyAccount().then(setMyAccount).catch(() => setMyAccount(null));
    fetchWorkspaceContext()
      .then((ctx) => {
        setWorkspaceCtx(ctx.workspace);
        setImpersonating(Boolean(ctx.impersonation));
      })
      .catch(() => {});
  }, []);
  // Ringkasan RSVP/ucapan undangan sendiri untuk dashboard member.
  useEffect(() => {
    if (myAccount?.role !== "member") return;
    adminFetch<{
      perInvitation: {
        slug: string;
        couple: string;
        hadir: number;
        tidakHadir: number;
        wishes: number;
      }[];
    }>("/api/admin/analytics")
      .then((data) => setGuestSummary(data.perInvitation || []))
      .catch(() => setGuestSummary([]));
  }, [myAccount?.role, invitations.length]);

  function showToast(message: string, type: "success" | "error") {
    showSharedToast(type, message);
  }

  async function handleDelete(id: string, slug: string) {
    if (!canDeleteInvitations) {
      showToast("Menghapus undangan hanya boleh pemilik workspace atau admin utama.", "error");
      return;
    }
    setDeleteConfirm({ id, slug });
  }

  async function confirmDelete() {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/invitations/${deleteConfirm.id}`, { method: "DELETE", headers: await authHeaders() });
      if (response.ok) {
        setUndangan(prev => prev.filter(inv => inv.id !== deleteConfirm.id));
        setDeleteConfirm(null);
        showToast("Undangan dihapus", "success");
      } else {
        const error = await response.json();
        showToast("Gagal menghapus: " + error.error, "error");
      }
    } catch (err) {
      showToast("Kesalahan: " + (err instanceof Error ? err.message : String(err)), "error");
    } finally { setDeleting(false); }
  }

  const filteredUndangan = invitations
    .filter(inv => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        inv.slug.toLowerCase().includes(q) ||
        inv.content.couple?.bride?.shortName?.toLowerCase().includes(q) ||
        inv.content.couple?.groom?.shortName?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" ? true : statusFilter === "active" ? inv.is_active : !inv.is_active;
      return matchesSearch && matchesStatus;
    })
    .slice()
    .sort((a, b) => {
      if (sortOrder === "oldest") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortOrder === "az") {
        const nameA = `${a.content.couple?.bride?.shortName || ""} ${a.content.couple?.groom?.shortName || a.slug}`.trim();
        const nameB = `${b.content.couple?.bride?.shortName || ""} ${b.content.couple?.groom?.shortName || b.slug}`.trim();
        return nameA.localeCompare(nameB, "id");
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const totalPages = Math.ceil(filteredUndangan.length / ITEMS_PER_PAGE);
  const paginatedUndangan = filteredUndangan.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };
  const handleStatusFilterChange = (value: "all" | "active" | "inactive") => {
    setStatusFilter(value);
    setCurrentPage(1);
  };
  const handleSortChange = (value: SortOrder) => {
    setSortOrder(value);
    setCurrentPage(1);
  };

  const metrics = {
    total: invitations.length,
    active: invitations.filter(i => i.is_active).length,
    inactive: invitations.filter(i => !i.is_active).length,
    templatesUsed: new Set(invitations.map(i => i.template_version)).size,
    templateBreakdown: TEMPLATES
      .map(t => ({ v: t.id, n: invitations.filter(i => i.template_version === t.id).length }))
      .filter(x => x.n > 0)
      .map(x => `${templateLabel(x.v)}: ${x.n}`)
      .join(" · ") || "Belum ada template terpakai",
  };
  const isFiltered = search.trim() !== "" || statusFilter !== "all" || sortOrder !== "newest";
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setSortOrder("newest");
    setCurrentPage(1);
  };
  const isStaffWorkspace = Boolean(workspaceCtx && !workspaceCtx.isOwnWorkspace && !impersonating);
  const canEditInvitations =
    !impersonating &&
    (workspaceCtx?.role === "owner" ||
      workspaceCtx?.role === "admin" ||
      workspaceCtx?.role === "editor" ||
      workspaceCtx?.role === "super_admin" ||
      workspaceCtx?.role === "operator" ||
      !workspaceCtx);
  const canDeleteInvitations =
    !impersonating &&
    (workspaceCtx?.role === "owner" || workspaceCtx?.role === "super_admin" || !workspaceCtx);
  const showTeamPanel =
    !impersonating &&
    myAccount?.role === "member" &&
    (workspaceCtx?.ownerKind === "vendor" || isStaffWorkspace);

  return (
    <div className="animate-fade-in">
      {toastNode}

      {loadError && !loading && (
        <div className="admin-alert error" role="alert">
          <span>{loadError}. Daftar undangan belum tentu kosong — ini kegagalan memuat.</span>
          <button className="admin-btn admin-btn-ghost" onClick={fetchUndangan}>Coba Lagi</button>
        </div>
      )}

      {myAccount?.role === "member" && !isStaffWorkspace && (
        <div className="admin-card" style={{ marginBottom: 20 }}>
          <strong>
            {myAccount.accountKind === "vendor" ? "Dashboard vendor" : "Dashboard pribadi"}
            {myAccount.displayName ? ` — ${myAccount.displayName}` : ""}
          </strong>
          {(() => {
            const trialInvitation = invitations.find(
              (i) => i.entitlement_type === "trial"
            );
            const upgradeHref =
              myAccount.accountKind === "vendor" ? "/vendor" : "#paket-pribadi";
            const upgradeLabel =
              myAccount.accountKind === "vendor"
                ? "Lihat Plan Vendor"
                : "Lihat Paket";
            if (myAccount.currentPlanCode && !trialInvitation) {
              return (
                <p className="admin-p" style={{ marginTop: 6 }}>
                  Kredit vendor aktif. Membuat undangan klien memakai 1 kredit;
                  kredit habis tidak mematikan undangan lama.
                </p>
              );
            }
            if (trialInvitation) {
              const expired = invitationExpired(trialInvitation.expires_at, now);
              return (
                <>
                  <p className="admin-p" style={{ marginTop: 6 }}>
                    {expired
                      ? "Trial sudah kedaluwarsa. Undangan tidak bisa dibuka tamu, tetapi kamu tetap bisa preview dan edit. Upgrade untuk menghidupkan kembali undangan yang sama serta membuka RSVP & ucapan."
                      : `Trial aktif: undangan /${trialInvitation.slug} berakhir ${trialRemainingLabel(trialInvitation.expires_at, now)} (aktif 7 hari sejak dibuat, tanpa video, musik, dan nama tamu, RSVP & ucapan belum bisa dikirim). Upgrade sebelum berakhir agar undangan tetap hidup.`}
                  </p>
                  <Link
                    href={upgradeHref}
                    className="admin-btn admin-btn-primary"
                    style={{ marginTop: 10 }}
                  >
                    Upgrade Sekarang — {upgradeLabel}
                  </Link>
                </>
              );
            }
            return (
              <p className="admin-p" style={{ marginTop: 6 }}>
                {myAccount.accountKind === "vendor"
                  ? "Pilih plan kredit vendor di panel Kredit untuk mulai membuat undangan klien."
                  : "Belum ada paket undangan aktif. Hubungi admin atau pilih paket yang tersedia."}
              </p>
            );
          })()}
        </div>
      )}

      {myAccount?.role === "operator" && (
        <div className="admin-card" style={{ marginBottom: 20 }}>
          <strong>Dashboard operator</strong>
          <p className="admin-p" style={{ marginTop: 6 }}>
            Kamu bisa melihat undangan, tamu, analitik, dan kiriman masuk,
            serta membantu mengedit undangan yang sudah ada. CMS, pengguna,
            kredit/paket, order, ekspor, dan impersonasi khusus admin utama.
          </p>
        </div>
      )}

      {showTeamPanel && (<div id="tim" style={{ scrollMarginTop: 88 }}><TeamPanel /></div>)}

      {myAccount?.role === "member" && !isStaffWorkspace && !impersonating && myAccount.trialState === "active" && <WhatsappTrialPanel />}

      {myAccount && myAccount.role !== "operator" && (
        <div id="branding" style={{ scrollMarginTop: 88 }}>
        <StorageBrandingPanel
          readOnly={
            impersonating ||
            workspaceCtx?.role === "viewer" ||
            workspaceCtx?.role === "editor"
          }
          accountKind={
            workspaceCtx?.ownerKind === "vendor"
              ? "vendor"
              : myAccount.role === "member"
                ? myAccount.accountKind
                : null
          }
        />
        </div>
      )}

      {myAccount?.role === "member" && myAccount.accountKind === "personal" && !isStaffWorkspace && !impersonating && (
        <div id="paket-pribadi" style={{ scrollMarginTop: 88 }}>
          <PersonalPackagePanel
            invitations={invitations}
            onChanged={() => {
              void fetchUndangan();
              fetchMyAccount({ fresh: true }).then(setMyAccount).catch(() => {});
            }}
          />
        </div>
      )}

      {myAccount?.role === "member" && guestSummary.length > 0 && (
        <div className="admin-card" style={{ marginBottom: 20 }}>
          <strong>RSVP &amp; ucapan undanganmu</strong>
          {guestSummary.map((row) => (
            <div
              key={row.slug}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap",
                padding: "8px 0",
                borderBottom: "1px solid var(--color-admin-border, #e2e8f0)",
              }}
            >
              <span className="admin-p">
                {row.couple} (/{row.slug}): {row.hadir} hadir ·{" "}
                {row.tidakHadir} tidak hadir · {row.wishes} ucapan
              </span>
              <Link
                href={`${base}/guests/${row.slug}`}
                className="admin-btn admin-btn-ghost"
              >
                Tamu &amp; Share
              </Link>
            </div>
          ))}
        </div>
      )}

      {myAccount?.role === "member" && myAccount.accountKind === "vendor" && !isStaffWorkspace && !impersonating && (
        <div id="kredit" style={{ scrollMarginTop: 88 }}>
        <VendorCreditPanel
          trialInvitationId={
            invitations.find((i) => i.entitlement_type === "trial")?.id || null
          }
          onChanged={() => {
            void fetchUndangan();
            fetchMyAccount({ fresh: true }).then(setMyAccount).catch(() => {});
          }}
        />
        </div>
      )}

      {/* Page Header — Introduces page context & primary CTA before KPI overview */}
      <div id="undangan" style={{ scrollMarginTop: 88 }} className="admin-page-head admin-invitations-head">
        <div>
          <h1 className="admin-h1 flex items-center gap-2.5">
            Undangan
            <span className="inline-flex items-center justify-center h-6 min-w-[24px] px-2 rounded-full bg-admin-primary-light text-admin-primary text-xs font-bold tabular-nums">
              {filteredUndangan.length}
            </span>
          </h1>
          <p className="admin-p">Kelola undangan, salin link tamu, dan pantau status aktif.</p>
        </div>
        <div className="admin-invitations-actions">
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void fetchUndangan()}
            disabled={loading}
            aria-label="Muat ulang daftar undangan"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/></svg>
            <span className="hide-mobile">Muat Ulang</span>
          </button>
          {canEditInvitations && myAccount?.role !== "operator" && (
            <Link href={`${base}/new`} className="admin-btn admin-btn-primary hide-mobile">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Buat Undangan
            </Link>
          )}
        </div>
      </div>

      {/* KPI Stats */}
      <div className="admin-invitations-stats">
        {[
          { label: "Total Undangan", value: metrics.total, sub: "Semua undangan tersimpan", color: "text-[#0156fc]", bg: "bg-[#eef4ff]", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg> },
          { label: "Aktif", value: metrics.active, sub: "Bisa dibuka tamu", color: "text-[#15803d]", bg: "bg-[#dcfce7]", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> },
          { label: "Nonaktif", value: metrics.inactive, sub: "Tidak bisa dibuka tamu", color: "text-slate-600", bg: "bg-slate-100", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="4.9" y1="4.9" x2="19.1" y2="19.1"/></svg> },
          { label: "Template Terpakai", value: metrics.templatesUsed, sub: metrics.templateBreakdown, color: "text-[#0b1b3a]", bg: "bg-[#f2ece1]", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg> },
        ].map((stat) => (
          <div key={stat.label} className="admin-card admin-invitations-stat border border-[var(--color-admin-border)]">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${stat.bg} ${stat.color}`}>{stat.icon}</div>
              <div className="min-w-0">
                {loading ? <div className="admin-skeleton h-7 w-12" aria-label="Memuat statistik" /> : <div className={`text-2xl font-bold tracking-tight leading-none tabular-nums ${stat.color}`}>{stat.value}</div>}
                <div className="text-[11px] font-semibold text-admin-text-muted uppercase tracking-wider mt-1">{stat.label}</div>
              </div>
            </div>
            <div className="admin-invitations-stat-sub" title={stat.sub}>{loading ? "Memuat…" : stat.sub}</div>
          </div>
        ))}
      </div>

      {/* ═══ Search & Filter Bar ═══ */}
      {/* Mobile: sticky search + filter button */}
      <div className="show-mobile-block admin-invitations-mobile-search" style={{ position: "sticky", top: 56, zIndex: 30, background: "var(--color-admin-bg)", paddingTop: 4, paddingBottom: 4 }}>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <svg className="admin-invitations-search-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" placeholder="Cari nama pasangan atau slug…" aria-label="Cari nama pasangan atau slug" className="admin-input admin-search-input" style={{ fontSize: "0.875rem", height: 44 }} value={search} onChange={(e) => handleSearchChange(e.target.value)} />
          </div>
          <button type="button" aria-label="Buka filter undangan" aria-expanded={filterOpen} className="admin-btn-icon relative" style={{ width: 44, height: 44, flexShrink: 0 }} onClick={() => setFilterOpen(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            {(statusFilter !== "all" || sortOrder !== "newest") && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#0156fc]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Desktop: inline filter bar */}
      <div className="admin-card admin-invitations-filter hide-mobile-block">
        <div className="admin-invitations-filter-row">
          <div className="relative admin-invitations-search">
            <svg className="admin-invitations-search-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" placeholder="Cari nama pasangan atau slug…" aria-label="Cari nama pasangan atau slug" className="admin-input admin-search-input" style={{ fontSize: "0.875rem" }} value={search} onChange={(e) => handleSearchChange(e.target.value)} />
          </div>
          <select className="admin-input admin-invitations-select" style={{ minWidth: "150px" }} value={statusFilter} aria-label="Filter status undangan" onChange={(e) => handleStatusFilterChange(e.target.value as "all" | "active" | "inactive")}>
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
          <select className="admin-input admin-invitations-select" style={{ minWidth: "160px" }} value={sortOrder} aria-label="Urutkan undangan" onChange={(e) => handleSortChange(e.target.value as SortOrder)}>
            <option value="newest">Terbaru</option>
            <option value="oldest">Terlama</option>
            <option value="az">Nama A–Z</option>
          </select>
          {isFiltered && (
            <button type="button" className="admin-btn admin-btn-ghost" onClick={clearFilters}>
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ═══ Mobile Card List ═══ */}
      <div className="show-mobile-block">
        <div className="flex flex-col admin-invitations-card-list">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="admin-card-item">
                <div className="admin-card-item-header">
                  <div className="admin-skeleton w-10 h-10 rounded-xl"/>
                  <div className="flex-1"><div className="admin-skeleton h-4 w-32 mb-1.5"/><div className="admin-skeleton h-3 w-20"/></div>
                </div>
                <div className="admin-card-item-meta"><div className="admin-skeleton h-5 w-16 rounded-full"/><div className="admin-skeleton h-3 w-20"/></div>
              </div>
            ))
          ) : paginatedUndangan.length === 0 ? (
            <div className="admin-card-item" style={{ cursor: "default" }}>
              <div className="flex flex-col items-center text-center py-8">
                <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                </div>
                <h3 className="text-sm font-semibold text-admin-text mb-1">{invitations.length === 0 ? "Belum ada undangan" : "Tidak ada hasil"}</h3>
                <p className="text-xs text-admin-text-muted mb-3">{invitations.length === 0 ? "Buat undangan pertama untuk mulai mengelola tamu." : "Tidak ada undangan yang cocok dengan pencarian/filter saat ini."}</p>
                {invitations.length === 0 ? (
                  <Link href={`${base}/new`} className="admin-btn admin-btn-primary text-xs">Buat Undangan</Link>
                ) : (
                  <button className="admin-btn admin-btn-ghost text-xs" onClick={clearFilters}>Bersihkan Pencarian &amp; Filter</button>
                )}
              </div>
            </div>
          ) : (
            paginatedUndangan.map((inv) => {
              const tier = entitlementBadge(inv, now);
              return (
              <div key={inv.id} className="admin-card-item relative group">
                <Link href={`${base}/edit/${inv.slug}`} className="block flex-1">
                  <div className="admin-card-item-header pr-12">
                    <CoupleAvatar photo={inv.content.couple?.bride?.photo} bride={inv.content.couple?.bride?.shortName} groom={inv.content.couple?.groom?.shortName} className="admin-card-item-avatar shadow-sm overflow-hidden" />
                    <div className="admin-card-item-body">
                      <div className="admin-card-item-title group-hover:text-[#0156fc] transition-colors">
                        {inv.content.couple?.bride?.shortName || "—"} & {inv.content.couple?.groom?.shortName || "—"}
                      </div>
                      <div className="admin-card-item-sub">/{inv.slug}</div>
                    </div>
                    <span className={`admin-badge ${inv.is_active ? "admin-badge-success" : "admin-badge-gray"}`} style={{ fontSize: "0.625rem", padding: "0.125rem 0.5rem" }}>
                      <span className={`admin-status-dot ${inv.is_active ? "active" : "inactive"}`}/>
                      {inv.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <div className="admin-card-item-meta flex-wrap gap-1.5">
                    <span className="admin-badge admin-badge-blue" style={{ fontSize: "0.625rem", padding: "0.125rem 0.5rem" }}>{templateLabel(inv.template_version)}</span>
                    {tier && (
                      <span className={tier.className} style={{ fontSize: "0.625rem", padding: "0.125rem 0.5rem" }}>{tier.label}</span>
                    )}
                    <span className="text-[11px] text-admin-text-muted ml-auto">
                      {new Date(inv.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </div>
                </Link>
                
                {/* Options Menu Toggle */}
                <button 
                  type="button"
                  aria-label="Opsi undangan"
                  aria-expanded={expandedCard === inv.id}
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setExpandedCard(expandedCard === inv.id ? null : inv.id); }} 
                  className="absolute right-2.5 top-2.5 w-11 h-11 flex items-center justify-center text-slate-500 hover:text-[#0b1b3a] bg-[#f7f5f2] hover:bg-[#eef4ff] rounded-full transition-colors"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>
                </button>

                {/* Expanded actions */}
                {expandedCard === inv.id && (
                  <div className="admin-card-item-actions mt-3 pt-3 border-t border-[var(--color-admin-border)] grid grid-cols-2 gap-2">
                    <Link href={`/${inv.slug}/${inv.template_version}`} target="_blank" className="admin-btn admin-btn-ghost text-xs justify-center" style={{ minHeight: 44, padding: "0 0.5rem" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      Lihat
                    </Link>
                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); copyLink(inv); }} className="admin-btn admin-btn-ghost text-xs justify-center" style={{ minHeight: 44, padding: "0 0.5rem" }}>Salin Link</button>
                    <Link href={`${base}/guests/${inv.slug}`} className="admin-btn admin-btn-ghost text-xs justify-center" style={{ minHeight: 44, padding: "0 0.5rem" }}>Tamu &amp; Share</Link>
                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(inv.id, inv.slug); }} className="admin-btn text-xs justify-center bg-red-50 text-red-700 hover:bg-red-100" style={{ minHeight: 44, padding: "0 0.5rem", border: "1px solid #fecaca" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                      Hapus
                    </button>
                  </div>
                )}
              </div>
              );
            })
          )}
        </div>
      </div>

      {/* ═══ Desktop Table ═══ */}
      <div className="admin-table-container admin-table-dashboard admin-invitations-table">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Pasangan</th>
              <th>Slug</th>
              <th>Template &amp; Paket</th>
              <th>Status</th>
              <th>Dibuat</th>
              <th style={{ textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td><div className="flex items-center gap-3"><div className="admin-skeleton w-8 h-8 rounded-lg"/><div><div className="admin-skeleton h-3.5 w-28 mb-1.5"/><div className="admin-skeleton h-2.5 w-16"/></div></div></td>
                  <td><div className="admin-skeleton h-3.5 w-20"/></td>
                  <td><div className="admin-skeleton h-5 w-12 rounded-full"/></td>
                  <td><div className="admin-skeleton h-5 w-16 rounded-full"/></td>
                  <td><div className="admin-skeleton h-3.5 w-20"/></td>
                  <td><div className="admin-row-actions"><div className="admin-skeleton w-8 h-8 rounded-lg"/><div className="admin-skeleton w-8 h-8 rounded-lg"/><div className="admin-skeleton w-8 h-8 rounded-lg"/></div></td>
                </tr>
              ))
            ) : paginatedUndangan.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="admin-empty-state">
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <h3 className="text-sm font-semibold text-admin-text mb-1">{invitations.length === 0 ? "Belum ada undangan" : "Tidak ada hasil"}</h3>
                    <p className="text-xs text-admin-text-muted mb-4">{invitations.length === 0 ? "Buat undangan pertama untuk mulai mengelola tamu." : "Tidak ada undangan yang cocok dengan pencarian/filter saat ini."}</p>
                    {invitations.length === 0 ? (
                      <Link href={`${base}/new`} className="admin-btn admin-btn-primary text-xs">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Buat Undangan
                      </Link>
                    ) : (
                      <button className="admin-btn admin-btn-ghost text-xs" onClick={clearFilters}>Bersihkan Pencarian &amp; Filter</button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              paginatedUndangan.map((inv) => {
                const tier = entitlementBadge(inv, now);
                return (
                <tr key={inv.id}>
                  <td>
                    <Link href={`${base}/edit/${inv.slug}`} className="flex items-center gap-3 group">
                      <CoupleAvatar photo={inv.content.couple?.bride?.photo} bride={inv.content.couple?.bride?.shortName} groom={inv.content.couple?.groom?.shortName} className="w-9 h-9 rounded-lg bg-[#eef4ff] border border-[#ccddfe] flex items-center justify-center text-[11px] font-bold text-[#0148d2] flex-shrink-0 overflow-hidden" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-admin-text group-hover:text-[#0156fc] transition-colors truncate">
                          {inv.content.couple?.bride?.shortName || "—"} & {inv.content.couple?.groom?.shortName || "—"}
                        </div>
                      </div>
                    </Link>
                  </td>
                  <td className="admin-cell-nowrap"><code className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#f7f5f2] border border-[var(--color-admin-border)] text-[11px] font-mono text-[#0b1b3a]">/{inv.slug}</code></td>
                  <td>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="admin-badge admin-badge-blue">{templateLabel(inv.template_version)}</span>
                      {tier && <span className={tier.className}>{tier.label}</span>}
                    </div>
                  </td>
                  <td>
                    <span className={`admin-badge ${inv.is_active ? "admin-badge-success" : "admin-badge-gray"}`}>
                      <span className={`admin-status-dot ${inv.is_active ? "active" : "inactive"}`}/>
                      {inv.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="admin-cell-nowrap"><span className="text-xs text-admin-text-muted">{new Date(inv.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</span></td>
                  <td>
                    <div className="admin-row-actions">
                      <Link href={`/${inv.slug}/${inv.template_version}`} target="_blank" className="admin-btn-icon" title="Lihat undangan" aria-label="Lihat undangan">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      </Link>
                      <Link href={`${base}/edit/${inv.slug}`} className="admin-btn-icon" title="Ubah undangan" aria-label="Ubah undangan">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </Link>
                      <button onClick={() => copyLink(inv)} className="admin-btn-icon" title="Salin link undangan" aria-label="Salin link undangan">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                      </button>
                      <Link href={`${base}/guests/${inv.slug}`} className="admin-btn-icon" title="RSVP & ucapan" aria-label="RSVP dan ucapan">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>
                      </Link>
                      <button onClick={() => toggleActive(inv)} className="admin-btn-icon" title={inv.is_active ? "Nonaktifkan" : "Aktifkan"} aria-label={inv.is_active ? "Nonaktifkan undangan" : "Aktifkan undangan"}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18.36 6.64a9 9 0 11-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
                      </button>
                      <button onClick={() => handleDelete(inv.id, inv.slug)} className="admin-btn-icon danger" title="Hapus undangan" aria-label="Hapus undangan">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 px-1">
          <span className="text-xs text-admin-text-muted">
            {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredUndangan.length)} of {filteredUndangan.length}
          </span>
          <div className="flex gap-1.5">
            <button className="admin-btn-icon" disabled={currentPage === 1} aria-label="Halaman sebelumnya" onClick={() => setCurrentPage(p => p - 1)} style={{ opacity: currentPage === 1 ? 0.4 : 1, minWidth: 44, minHeight: 44 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <span className="flex items-center text-xs font-medium text-admin-text-sub px-2">{currentPage} / {totalPages}</span>
            <button className="admin-btn-icon" disabled={currentPage === totalPages} aria-label="Halaman berikutnya" onClick={() => setCurrentPage(p => p + 1)} style={{ opacity: currentPage === totalPages ? 0.4 : 1, minWidth: 44, minHeight: 44 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
        </div>
      )}

      {/* ═══ Mobile Filter Bottom Sheet ═══ */}
      {filterOpen && (
        <>
          <div className="admin-bottom-sheet-overlay" onClick={() => setFilterOpen(false)} />
          <div ref={filterSheetRef} tabIndex={-1} className="admin-bottom-sheet" role="dialog" aria-modal="true" aria-label="Filter undangan">
            <div className="admin-bottom-sheet-handle" />
            <h3 className="text-base font-bold text-admin-text mb-4">Filter</h3>
            <div className="space-y-4">
              <div className="admin-form-group">
                <label className="admin-label">Status</label>
                <select className="admin-input admin-invitations-select" style={{ height: 44 }} value={statusFilter} aria-label="Filter status undangan" onChange={(e) => handleStatusFilterChange(e.target.value as "all" | "active" | "inactive")}>
                  <option value="all">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Urutkan</label>
                <select className="admin-input admin-invitations-select" style={{ height: 44 }} value={sortOrder} aria-label="Urutkan undangan" onChange={(e) => handleSortChange(e.target.value as SortOrder)}>
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="az">Nama A–Z</option>
                </select>
              </div>
              <div className="flex gap-2">
                {isFiltered && (
                  <button type="button" className="admin-btn admin-btn-ghost flex-1" style={{ minHeight: 44 }} onClick={() => { clearFilters(); setFilterOpen(false); }}>
                    Reset
                  </button>
                )}
                <button type="button" className="admin-btn admin-btn-primary flex-1" style={{ minHeight: 44 }} onClick={() => setFilterOpen(false)}>Terapkan Filter</button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ═══ Delete Confirmation (Bottom Sheet on mobile, Modal on desktop) ═══ */}
      {deleteConfirm && (
        <>
          <div className="admin-bottom-sheet-overlay" onClick={() => !deleting && setDeleteConfirm(null)} />
          <div ref={deleteSheetRef} tabIndex={-1} className="admin-bottom-sheet" role="dialog" aria-modal="true" aria-label="Hapus undangan">
            <div className="admin-bottom-sheet-handle show-mobile" />
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-red-100 flex items-center justify-center mb-4">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <h2 className="text-lg font-bold text-admin-text mb-1.5">Hapus Undangan?</h2>
              <p className="text-sm text-admin-text-sub mb-6">
                Undangan <strong className="text-admin-text">/{deleteConfirm.slug}</strong> akan dihapus permanen dan tidak bisa dikembalikan.
              </p>
              <div className="flex gap-3 w-full">
                <button className="admin-btn admin-btn-ghost flex-1" style={{ minHeight: 44 }} onClick={() => setDeleteConfirm(null)} disabled={deleting}>Batal</button>
                <button className="admin-btn flex-1" style={{ background: "#dc2626", color: "white", borderColor: "#dc2626", minHeight: 44 }} onClick={confirmDelete} disabled={deleting}>
                  {deleting ? (<><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" style={{ animation: "spin 0.6s linear infinite" }}/> Menghapus…</>) : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
