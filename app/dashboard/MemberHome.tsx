"use client";

/**
 * Beranda + Undangan Saya member (Tahap B revamp dashboard).
 * Hanya dirender di /dashboard; halaman admin (/admin) tidak disentuh.
 * Panel paket/kredit/branding/tim/WhatsApp lama tetap tampil di bawah
 * sampai Tahap E agar tidak ada fungsi hilang.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useToast } from "../Toast";
import { authHeaders } from "@/lib/client-auth";
import {
  fetchMyAccount,
  fetchWorkspaceContext,
  type ClientAccount,
  type WorkspaceContextPayload,
} from "@/lib/account-client";
import { adminFetch } from "@/lib/admin-client";
import VendorCreditPanel from "../admin/VendorCreditPanel";
import PersonalPackagePanel from "../admin/PersonalPackagePanel";
import WhatsappTrialPanel from "../admin/WhatsappTrialPanel";
import StorageBrandingPanel from "../admin/StorageBrandingPanel";
import TeamPanel from "../admin/TeamPanel";
import { invitationExpired, trialRemainingLabel } from "@/lib/trial";
import { templateLabel, templateTier, TEMPLATE_TIER_LABEL } from "@/lib/templates";
import styles from "./home.module.css";

type InvitationRow = {
  id: string;
  slug: string;
  template_version: string;
  is_active: boolean;
  created_at: string;
  entitlement_type?: string | null;
  expires_at?: string | null;
  content: {
    couple?: {
      bride?: { shortName?: string; photo?: string };
      groom?: { shortName?: string; photo?: string };
    };
    media?: { openingPhoto?: string; heroPhoto?: string };
    event?: { dateDisplay?: string };
  };
};

type GuestRow = { slug: string; hadir: number; tidakHadir: number; wishes: number };
type StatusFilter = "all" | "active" | "trial" | "expired" | "inactive";
type SortKey = "newest" | "expiry" | "rsvp";

const PAGE_SIZE = 9;

function coupleName(inv: InvitationRow): string {
  const bride = inv.content.couple?.bride?.shortName;
  const groom = inv.content.couple?.groom?.shortName;
  if (bride && groom) return `${bride} & ${groom}`;
  return bride || groom || inv.slug;
}

function statusOf(inv: InvitationRow, now: Date): { key: StatusFilter; label: string } {
  if (invitationExpired(inv.expires_at, now)) return { key: "expired", label: "Kedaluwarsa" };
  if (inv.entitlement_type === "trial") return { key: "trial", label: "Trial" };
  if (inv.is_active) return { key: "active", label: "Aktif" };
  return { key: "inactive", label: "Nonaktif" };
}

function formatDateWib(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("id-ID", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
  });
}

/** Pratinjau sampul statis inert dalam frame ponsel mini (tanpa fetch/musik). */
function CoverPreview({ inv }: { inv: InvitationRow }) {
  const [failed, setFailed] = useState(false);
  const photo =
    inv.content.media?.openingPhoto ||
    inv.content.media?.heroPhoto ||
    inv.content.couple?.bride?.photo ||
    inv.content.couple?.groom?.photo;
  const bride = inv.content.couple?.bride?.shortName || "Wanita";
  const groom = inv.content.couple?.groom?.shortName || "Pria";
  return (
    <div className={styles.phoneFrame} aria-hidden="true">
      <div className={styles.phoneScreen}>
        {photo && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" loading="lazy" onError={() => setFailed(true)} />
        ) : (
          <div className={styles.coverFallback}>
            <span className={styles.coverMonogram}>
              {(bride[0] || "W").toUpperCase()}
              {(groom[0] || "P").toUpperCase()}
            </span>
          </div>
        )}
        <div className={styles.coverShade} />
        <div className={styles.coverText}>
          <span className={styles.coverEyebrow}>The Wedding of</span>
          <span className={styles.coverNames}>{bride} &amp; {groom}</span>
          {inv.content.event?.dateDisplay && (
            <span className={styles.coverDate}>{inv.content.event.dateDisplay}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MemberHome() {
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; slug: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [account, setAccount] = useState<ClientAccount | null>(null);
  const [guestSummary, setGuestSummary] = useState<GuestRow[]>([]);
  const [workspaceCtx, setWorkspaceCtx] = useState<WorkspaceContextPayload | null>(null);
  const [now, setNow] = useState(() => new Date());
  const { showToast, toastNode } = useToast();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const fetchUndangan = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data } = await adminFetch<{ data: InvitationRow[] }>("/api/admin/invitations");
      setInvitations(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memuat daftar undangan";
      setLoadError(message);
      showToast("error", message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { void fetchUndangan(); }, [fetchUndangan]);
  useEffect(() => {
    fetchMyAccount().then(setAccount).catch(() => setAccount(null));
    fetchWorkspaceContext().then((ctx) => setWorkspaceCtx(ctx.workspace)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!account) return;
    adminFetch<{ perInvitation: GuestRow[] }>("/api/admin/analytics")
      .then((data) => setGuestSummary(data.perInvitation || []))
      .catch(() => setGuestSummary([]));
  }, [account, invitations.length]);

  const guestBySlug = useMemo(
    () => new Map(guestSummary.map((row) => [row.slug, row])),
    [guestSummary]
  );
  const isVendor = account?.accountKind === "vendor" || workspaceCtx?.ownerKind === "vendor";
  const isStaffWorkspace = Boolean(workspaceCtx && !workspaceCtx.isOwnWorkspace);
  const canEdit =
    workspaceCtx?.role === "owner" || workspaceCtx?.role === "admin" ||
    workspaceCtx?.role === "editor" || !workspaceCtx;
  const canDelete = workspaceCtx?.role === "owner" || !workspaceCtx;
  const trialInvitation = invitations.find((i) => i.entitlement_type === "trial");
  const trialExpired = trialInvitation
    ? invitationExpired(trialInvitation.expires_at, now)
    : false;

  const totals = useMemo(() => ({
    active: invitations.filter((i) => i.is_active && !invitationExpired(i.expires_at, now)).length,
    rsvp: guestSummary.reduce((sum, r) => sum + r.hadir + r.tidakHadir, 0),
    hadir: guestSummary.reduce((sum, r) => sum + r.hadir, 0),
    wishes: guestSummary.reduce((sum, r) => sum + r.wishes, 0),
  }), [invitations, guestSummary, now]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = invitations.filter((inv) => {
      const matchesSearch =
        !q || inv.slug.toLowerCase().includes(q) || coupleName(inv).toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || statusOf(inv, now).key === statusFilter;
      return matchesSearch && matchesStatus;
    });
    const sorted = [...rows];
    if (sort === "newest") {
      sorted.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    } else if (sort === "expiry") {
      sorted.sort((a, b) => {
        const ea = a.expires_at ? +new Date(a.expires_at) : Number.POSITIVE_INFINITY;
        const eb = b.expires_at ? +new Date(b.expires_at) : Number.POSITIVE_INFINITY;
        return ea - eb;
      });
    } else {
      sorted.sort((a, b) => {
        const ra = guestBySlug.get(a.slug);
        const rb = guestBySlug.get(b.slug);
        return ((rb?.hadir ?? 0) + (rb?.tidakHadir ?? 0)) - ((ra?.hadir ?? 0) + (ra?.tidakHadir ?? 0));
      });
    }
    return sorted;
  }, [invitations, search, statusFilter, sort, now, guestBySlug]);

  const recent = useMemo(
    () => [...invitations].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 3),
    [invitations]
  );

  async function copyLink(inv: InvitationRow) {
    const url = `${window.location.origin}/${inv.slug}/${inv.template_version}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("success", "Link undangan disalin");
    } catch {
      showToast("warning", `Salin manual link ini: ${url}`);
    }
  }

  async function toggleActive(inv: InvitationRow) {
    if (workspaceCtx?.role === "viewer") {
      showToast("error", "Mode baca-saja: status undangan tidak bisa diubah.");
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
      setInvitations((prev) =>
        prev.map((i) => (i.id === inv.id ? { ...i, is_active: !i.is_active } : i))
      );
      showToast("success", inv.is_active ? "Undangan dinonaktifkan" : "Undangan diaktifkan");
    } catch (err) {
      showToast("error", "Kesalahan: " + (err instanceof Error ? err.message : String(err)));
    }
  }

  async function confirmDelete() {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/invitations/${deleteConfirm.id}`, {
        method: "DELETE",
        headers: await authHeaders(),
      });
      if (response.ok) {
        setInvitations((prev) => prev.filter((inv) => inv.id !== deleteConfirm.id));
        setDeleteConfirm(null);
        showToast("success", "Undangan dihapus");
      } else {
        const error = await response.json().catch(() => ({}));
        showToast("error", "Gagal menghapus: " + (error.error || response.status));
      }
    } catch (err) {
      showToast("error", "Kesalahan: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setDeleting(false);
    }
  }

  const todayWib = now.toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  const greetingName = account?.displayName || (isVendor ? "Vendor" : "Pengguna");
  const statusSub = trialInvitation
    ? trialExpired
      ? "Trial kedaluwarsa — upgrade untuk menghidupkan kembali undangan yang sama."
      : `Trial aktif, berakhir ${trialRemainingLabel(trialInvitation.expires_at, now)}.`
    : account?.trialState === "available"
      ? "Trial gratis tersedia: 1 undangan aktif 7 hari."
      : isVendor
        ? "Kelola undangan klien, kredit, dan branding dari satu tempat."
        : "Kelola undangan, tamu, dan ucapan dari satu tempat.";

  const checklist = [
    {
      label: "Lengkapi profil & WhatsApp",
      done: Boolean(account?.displayName && account?.whatsapp),
      href: "/dashboard/settings",
    },
    {
      label: account?.trialState === "available" ? "Klaim trial & buat undangan pertama" : "Buat undangan pertama",
      done: invitations.length > 0,
      href: "/dashboard/new",
    },
    {
      label: "Bagikan link ke tamu",
      done: totals.rsvp > 0 || totals.wishes > 0,
      href: recent[0] ? `/dashboard/guests/${recent[0].slug}` : "/dashboard#undangan",
    },
    ...(isVendor
      ? [{ label: "Atur branding vendor", done: Boolean(account?.businessName), href: "/dashboard#branding" }]
      : []),
  ];
  const checklistDone = checklist.every((item) => item.done);

  const fourthCard = trialInvitation
    ? {
        label: "Sisa Trial",
        value: trialExpired ? "Habis" : trialRemainingLabel(trialInvitation.expires_at, now),
        sub: trialExpired ? "Upgrade untuk menghidupkan lagi" : "Aktif 7 hari sejak dibuat",
      }
    : isVendor
      ? {
          label: "Plan Vendor",
          value: account?.currentPlanCode || "—",
          sub: "Saldo kredit ada di kartu sidebar & panel Kredit",
        }
      : {
          label: "Paket Kamu",
          value: account?.currentPlanCode || (account?.trialState === "available" ? "Trial" : "—"),
          sub: account?.planExpiresAt
            ? `Masa aktif sampai ${formatDateWib(account.planExpiresAt)}`
            : "Lihat paket di panel bawah",
        };

  const summaryCards = [
    { label: "Undangan Aktif", value: String(totals.active), sub: `${invitations.length} undangan tersimpan` },
    { label: "RSVP Masuk", value: String(totals.rsvp), sub: `${totals.hadir} menyatakan hadir` },
    { label: "Ucapan Masuk", value: String(totals.wishes), sub: "Dari semua undanganmu" },
    fourthCard,
  ];

  function invitationCard(inv: InvitationRow, compact = false) {
    const status = statusOf(inv, now);
    const guest = guestBySlug.get(inv.slug);
    const waText = encodeURIComponent(
      `Halo, kami mengundang Anda ke acara pernikahan ${coupleName(inv)}. Undangan digital: ${typeof window !== "undefined" ? window.location.origin : ""}/${inv.slug}/${inv.template_version}`
    );
    return (
      <article key={inv.id} className={styles.invCard}>
        <div className={styles.invCardTop}>
          <CoverPreview inv={inv} />
          <div className={styles.invCardBody}>
            <h3 className={styles.invName} title={coupleName(inv)}>{coupleName(inv)}</h3>
            <p className={styles.invSlug}>/{inv.slug}</p>
            <div className={styles.chipRow}>
              <span className={`${styles.chip} ${styles[`chip_${status.key}`]}`}>{status.label}</span>
              <span className={styles.chip}>{templateLabel(inv.template_version)}</span>
              <span className={styles.chip}>{TEMPLATE_TIER_LABEL[templateTier(inv.template_version)]}</span>
            </div>
            <p className={styles.invMeta}>
              {inv.expires_at
                ? `Masa aktif sampai ${formatDateWib(inv.expires_at)}`
                : `Dibuat ${formatDateWib(inv.created_at)}`}
            </p>
            <p className={styles.invMeta}>
              {guest
                ? `${guest.hadir + guest.tidakHadir} RSVP · ${guest.wishes} ucapan`
                : "Belum ada RSVP/ucapan"}
            </p>
          </div>
        </div>
        <div className={styles.invActions}>
          <Link href={`/${inv.slug}/${inv.template_version}`} target="_blank" className={styles.actionBtn}>
            Lihat
          </Link>
          {canEdit && (
            <Link href={`/dashboard/edit/${inv.slug}`} className={styles.actionBtn}>Edit</Link>
          )}
          <button type="button" className={styles.actionBtn} onClick={() => void copyLink(inv)}>
            Salin Link
          </button>
          <a
            href={`https://wa.me/?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className={styles.actionBtn}
          >
            WhatsApp
          </a>
          <Link href={`/dashboard/guests/${inv.slug}`} className={styles.actionBtn}>Tamu</Link>
          {!compact && canEdit && (
            <button type="button" className={styles.actionBtn} onClick={() => void toggleActive(inv)}>
              {inv.is_active ? "Nonaktifkan" : "Aktifkan"}
            </button>
          )}
          {!compact && canDelete && (
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionDanger}`}
              onClick={() => setDeleteConfirm({ id: inv.id, slug: inv.slug })}
            >
              Hapus
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className={styles.home}>
      {toastNode}

      {/* ── Beranda ─────────────────────────────────────────── */}
      <section aria-label="Beranda" className={styles.hero}>
        <p className={styles.eyebrow}>{todayWib} · WIB</p>
        <h1 className={styles.greeting}>
          Halo, <em>{greetingName}</em>
        </h1>
        <p className={styles.heroSub}>{statusSub}</p>
        <div className={styles.heroActions}>
          {canEdit && (
            <Link href="/dashboard/new" className={styles.primaryBtn}>Buat Undangan</Link>
          )}
          {trialInvitation && (
            <Link
              href={isVendor ? "/dashboard#kredit" : "/dashboard#paket-pribadi"}
              className={styles.secondaryBtn}
            >
              Upgrade Trial
            </Link>
          )}
          {isVendor && !isStaffWorkspace && (
            <Link href="/dashboard#kredit" className={styles.secondaryBtn}>Top Up Kredit</Link>
          )}
        </div>
      </section>

      {loadError && !loading && (
        <div className={styles.errorCard} role="alert">
          <span>{loadError}. Daftar undangan belum tentu kosong — ini kegagalan memuat.</span>
          <button type="button" className={styles.secondaryBtn} onClick={() => void fetchUndangan()}>
            Coba Lagi
          </button>
        </div>
      )}

      <section aria-label="Ringkasan" className={styles.summaryGrid} aria-busy={loading}>
        {summaryCards.map((card) => (
          <div key={card.label} className={styles.summaryCard}>
            <div className={styles.summaryLabel}>{card.label}</div>
            {loading ? (
              <div className={styles.skeleton} aria-label="Memuat ringkasan" />
            ) : (
              <div className={styles.summaryValue}>{card.value}</div>
            )}
            <div className={styles.summarySub}>{loading ? "Memuat…" : card.sub}</div>
          </div>
        ))}
      </section>

      {!loading && !checklistDone && (
        <section aria-label="Mulai cepat" className={styles.panel}>
          <h2 className={styles.panelTitle}>Mulai cepat</h2>
          <ul className={styles.checklist}>
            {checklist.map((item) => (
              <li key={item.label}>
                <Link href={item.href} className={styles.checkItem}>
                  <span className={`${styles.checkMark} ${item.done ? styles.checkDone : ""}`} aria-hidden="true">
                    {item.done ? "✓" : ""}
                  </span>
                  <span className={item.done ? styles.checkLabelDone : ""}>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!loading && recent.length > 0 && (
        <section aria-label="Undangan terakhir" className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className={styles.panelTitle}>Undangan terakhir</h2>
            <Link href="/dashboard#undangan" className={styles.textLink}>Lihat Semua</Link>
          </div>
          <div className={styles.invGrid}>{recent.map((inv) => invitationCard(inv, true))}</div>
        </section>
      )}

      {/* ── Undangan Saya ───────────────────────────────────── */}
      <section id="undangan" aria-label="Undangan Saya" className={styles.section} style={{ scrollMarginTop: 88 }}>
        <div className={styles.sectionHead}>
          <h2 className={styles.panelTitle}>
            Undangan Saya{" "}
            <span className={styles.countBadge}>{filtered.length}</span>
          </h2>
          {canEdit && (
            <Link href="/dashboard/new" className={styles.primaryBtn}>Buat Undangan</Link>
          )}
        </div>

        <div className={styles.toolbar}>
          <label className={styles.searchField}>
            <span className={styles.srOnly}>Cari nama pasangan atau slug</span>
            <input
              type="search"
              placeholder="Cari nama pasangan atau slug…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setVisible(PAGE_SIZE); }}
            />
          </label>
          <label className={styles.selectField}>
            <span className={styles.srOnly}>Filter status</span>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as StatusFilter); setVisible(PAGE_SIZE); }}>
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="trial">Trial</option>
              <option value="expired">Kedaluwarsa</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </label>
          <label className={styles.selectField}>
            <span className={styles.srOnly}>Urutkan</span>
            <select value={sort} onChange={(e) => { setSort(e.target.value as SortKey); setVisible(PAGE_SIZE); }}>
              <option value="newest">Terbaru</option>
              <option value="expiry">Masa Aktif Terdekat</option>
              <option value="rsvp">RSVP Terbanyak</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className={styles.invGrid} aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={styles.invCard}>
                <div className={`${styles.skeleton} ${styles.skeletonCard}`} />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.emptyCard}>
            <h3>{invitations.length === 0 ? "Belum ada undangan" : "Tidak ada hasil untuk filter ini"}</h3>
            <p>
              {invitations.length === 0
                ? account?.trialState === "available"
                  ? "Klaim trial gratis dan buat undangan pertamamu."
                  : "Buat undangan pertama untuk mulai mengelola tamu."
                : "Tidak ada undangan yang cocok dengan pencarian/filter saat ini."}
            </p>
            {invitations.length === 0 ? (
              canEdit && (
                <Link href="/dashboard/new" className={styles.primaryBtn}>
                  {account?.trialState === "available" ? "Klaim Trial & Buat Undangan" : "Buat Undangan Pertama"}
                </Link>
              )
            ) : (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => { setSearch(""); setStatusFilter("all"); }}
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <>
            <div className={styles.invGrid}>
              {filtered.slice(0, visible).map((inv) => invitationCard(inv))}
            </div>
            {visible < filtered.length && (
              <div className={styles.loadMoreWrap}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                >
                  Muat Lebih Banyak ({filtered.length - visible} lagi)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Panel lama tetap hidup sampai Tahap E */}
      {account && isVendor && (
        <div id="tim" style={{ scrollMarginTop: 88 }}><TeamPanel /></div>
      )}
      {account && !isStaffWorkspace && <WhatsappTrialPanel />}
      {account && (
        <div id="branding" style={{ scrollMarginTop: 88 }}>
          <StorageBrandingPanel
            readOnly={workspaceCtx?.role === "viewer" || workspaceCtx?.role === "editor"}
            accountKind={isVendor ? "vendor" : account.accountKind}
          />
        </div>
      )}
      {account && account.accountKind === "personal" && !isStaffWorkspace && (
        <div id="paket-pribadi" style={{ scrollMarginTop: 88 }}>
          <PersonalPackagePanel
            invitations={invitations}
            onChanged={() => {
              void fetchUndangan();
              fetchMyAccount().then(setAccount).catch(() => {});
            }}
          />
        </div>
      )}
      {account && account.accountKind === "vendor" && !isStaffWorkspace && (
        <div id="kredit" style={{ scrollMarginTop: 88 }}>
          <VendorCreditPanel
            trialInvitationId={trialInvitation?.id || null}
            onChanged={() => {
              void fetchUndangan();
              fetchMyAccount().then(setAccount).catch(() => {});
            }}
          />
        </div>
      )}

      {deleteConfirm && (
        <>
          <div className={styles.modalBackdrop} onClick={() => !deleting && setDeleteConfirm(null)} />
          <div className={styles.modal} role="dialog" aria-modal="true" aria-label="Hapus undangan">
            <h2>Hapus Undangan?</h2>
            <p>
              Undangan <strong>/{deleteConfirm.slug}</strong> akan dihapus permanen dan tidak
              bisa dikembalikan.
              {isVendor && " Kredit yang sudah terpakai untuk undangan ini tidak kembali."}
            </p>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setDeleteConfirm(null)}
                disabled={deleting}
              >
                Batal
              </button>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={() => void confirmDelete()}
                disabled={deleting}
              >
                {deleting ? "Menghapus…" : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
