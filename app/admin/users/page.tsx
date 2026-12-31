"use client";

import React, { useCallback, useEffect, useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import {
  PERSONAL_PACKAGES,
  VENDOR_PLANS,
  type AccountRole,
  type PersonalPackageCode,
  type VendorPlanCode,
} from "@/lib/plans";
import { orderBreakdownText } from "../CheckoutQuote";
import { formatBytes } from "@/lib/entitlements";
import { setImpersonationSession } from "@/lib/workspace-client";
import { useToast } from "../../Toast";

type UserRow = {
  userId: string;
  email: string;
  displayName: string;
  accountKind: string | null;
  role: string;
  status: string;
  trialState: string;
  currentPlanCode: string | null;
  businessName: string | null;
  whatsapp: string | null;
  creditBalance: number;
  invitationCount: number;
  storage?: {
    usedBytes: number;
    legacyBytes: number;
    legacyCount: number;
    quotaBytes: number | null;
  };
  createdAt: string;
};

type OrderRow = {
  id: string;
  accountId: string;
  productType?: string;
  productCode: string;
  credits: number;
  amountIdr: number;
  paymentStatus: string;
  invitationId: string | null;
  paymentReference: string | null;
  paymentMethod?: string;
  subtotalIdr?: number | null;
  prorataCreditIdr?: number;
  discountIdr?: number;
  couponCode?: string | null;
  refundReviewRequired?: boolean;
  consumedAt?: string | null;
  createdAt: string;
  buyer?: { email?: string; businessName?: string; whatsapp?: string } | null;
};

type InvitationRow = {
  id: string;
  slug: string;
  entitlementType: string;
  packageCode: string | null;
  isActive?: boolean;
  expiresAt: string | null;
  deletedAt: string | null;
};

type Detail = {
  user: UserRow & {
    notes: string | null;
    suspendReason: string | null;
    onboardingCompletedAt?: string | null;
    trialStartedAt?: string | null;
    invitedAt?: string | null;
  };
  credit: {
    available: number;
    expired: number;
    nextExpiryAt: string | null;
    lots: {
      id: string;
      planCode: string;
      source: string;
      creditsTotal: number;
      creditsRemaining: number;
      expiresAt: string;
    }[];
  } | null;
  orders: OrderRow[];
  storage?: {
    planLabel: string;
    usedBytes: number;
    legacyBytes: number;
    legacyCount: number;
    objectCount: number;
    quotaBytes: number | null;
    remainingBytes: number | null;
    overrideBytes: number | null;
    schemaMissing: boolean;
  };
  brandingProfile?: {
    brandName: string;
    logoUrl: string;
    accentColor: string;
    linkUrl: string;
  } | null;
  whatsappClaim?: {
    status: string;
    source: string | null;
    claimedAt: string | null;
    releasedAt: string | null;
  };
  entitlements?: OrderRow[];
  invitations: InvitationRow[];
  trialInvitation: InvitationRow | null;
  ledger: { id: string; delta: number; source: string; reason: string | null; createdAt: string }[];
  audit: {
    id: string;
    actorId: string | null;
    actorEmail: string | null;
    action: string;
    reason: string | null;
    createdAt: string;
  }[];
};

type Funnel = {
  counts: {
    registered: number;
    onboardingCompleted: number;
    trialStarted: number;
    trialActive: number;
    trialExpiredNotUpgraded: number;
    upgraded: number;
    paidOrders: number;
    pendingOrders: number;
    suspended: number;
  };
  rates: {
    onboardingRate: number;
    trialRate: number;
    upgradeRate: number;
    overallRate: number;
  };
  registered30d: number;
  byKind: { kind: string; registered: number; upgraded: number }[];
  trialExpiringSoon: TrialAlert[];
  trialExpiredNotUpgraded: TrialAlert[];
};

type TrialAlert = {
  invitationId: string;
  slug: string;
  expiresAt: string | null;
  ownerId: string | null;
  ownerEmail: string | null;
  ownerName: string | null;
  accountKind: string | null;
  whatsapp: string | null;
};

function roleDisplayLabel(role: string): string {
  if (role === "super_admin") return "Admin Utama";
  if (role === "website_admin") return "Admin Website";
  if (role === "operator") return "Operator";
  return "Member";
}

function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}
function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}
function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value)) + " WIB"
  );
}

/**
 * Admin utama lengkap (Tahap 6): corong konversi, daftar akun berpaginasi
 * dengan filter, ekspor CSV, undang akun, detail lengkap, dan semua
 * perubahan hak (trial, kredit, paket, role, jenis, suspend, undangan,
 * alih kepemilikan) dengan konfirmasi + alasan wajib + audit log.
 */
export default function AdminUsersPage() {
  const { showToast, confirmDialog, promptDialog } = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [pagination, setPagination] = useState({
    total: 0, page: 1, pageSize: 25, totalPages: 1, from: 0, to: 0,
  });
  const [funnel, setFunnel] = useState<Funnel | null>(null);
  const [pendingOrders, setPendingOrders] = useState<OrderRow[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [role, setRole] = useState("all");
  const [trial, setTrial] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [creditDelta, setCreditDelta] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [grantPlan, setGrantPlan] = useState<VendorPlanCode>("starter");
  const [grantReason, setGrantReason] = useState("");
  const [grantPackage, setGrantPackage] = useState<PersonalPackageCode>("sederhana");
  const [grantPackageTarget, setGrantPackageTarget] = useState("");
  const [grantPackageReason, setGrantPackageReason] = useState("");
  const [trialDays, setTrialDays] = useState("7");
  const [notes, setNotes] = useState("");
  const [createMode, setCreateMode] = useState<"direct" | "invite">("direct");
  const [createRole, setCreateRole] = useState<AccountRole>("website_admin");
  const [createPassword, setCreatePassword] = useState("");
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteKind, setInviteKind] = useState<"personal" | "vendor">("vendor");
  const [inviteName, setInviteName] = useState("");
  const [inviteReason, setInviteReason] = useState("");
  const [storageOverrideMb, setStorageOverrideMb] = useState("");
  const [storageOverrideReason, setStorageOverrideReason] = useState("");
  const actionKeys = React.useRef<Record<string, string>>({});
  const loadSeq = React.useRef(0);

  const filterParams = useCallback(
    () =>
      new URLSearchParams({
        q: search, kind, status, role, trial,
        page: String(page), pageSize: String(pageSize),
      }),
    [search, kind, status, role, trial, page, pageSize]
  );

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const headers = await authHeaders();
      const [usersRes, ordersRes, funnelRes] = await Promise.all([
        fetch(`/api/admin/users?${filterParams()}`, { headers }),
        fetch("/api/admin/orders?status=pending", { headers }),
        fetch("/api/admin/users/funnel", { headers }),
      ]);
      const usersPayload = await usersRes.json().catch(() => null);
      const ordersPayload = await ordersRes.json().catch(() => null);
      const funnelPayload = await funnelRes.json().catch(() => null);
      if (seq !== loadSeq.current) return;
      if (!usersRes.ok) throw new Error(usersPayload?.error || "Gagal memuat akun");
      setError("");
      setUsers(usersPayload.users || []);
      if (usersPayload.pagination) setPagination(usersPayload.pagination);
      setPendingOrders(ordersPayload?.orders || []);
      if (funnelRes.ok) setFunnel(funnelPayload as Funnel);
      setSchemaMissing(
        Boolean(usersPayload.creditSchemaMissing || ordersPayload?.creditSchemaMissing)
      );
    } catch (err) {
      if (seq === loadSeq.current) {
        setError(err instanceof Error ? err.message : "Gagal memuat akun");
      }
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [filterParams]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function openDetail(userId: string) {
    setBusy(`detail:${userId}`);
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        headers: await authHeaders(),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal memuat detail");
      setDetail(payload as Detail);
      setNotes((payload as Detail).user.notes || "");
      setGrantPackageTarget((payload as Detail).trialInvitation?.id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat detail");
    } finally {
      setBusy(null);
    }
  }

  async function act(key: string, run: () => Promise<string>) {
    setBusy(key);
    setError("");
    setMessage("");
    try {
      const text = await run();
      setMessage(text);
      showToast("success", text);
      await load();
      if (detail) await openDetail(detail.user.userId);
    } catch (err) {
      const m = err instanceof Error ? err.message : "Aksi gagal";
      setError(m);
      showToast("error", m);
    } finally {
      setBusy(null);
    }
  }

  async function postJson(path: string, body: Record<string, unknown>) {
    const response = await fetch(path, {
      method: "POST",
      headers: await authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error || "Aksi gagal");
    return payload;
  }

  function keyFor(intent: string): string {
    actionKeys.current[intent] ||= `admin-${crypto.randomUUID()}`;
    return actionKeys.current[intent];
  }

  /** Konfirmasi tindakan sensitif + alasan wajib (tercatat di audit). */
  async function confirmReason(label: string): Promise<string | null> {
    if (!(await confirmDialog(`${label}\n\nTindakan ini tercatat di audit log.`, { confirmLabel: "Lanjutkan" }))) return null;
    const reason = await promptDialog("Alasan tindakan (wajib, tercatat di audit):");
    if (!reason || reason.trim().length < 3) {
      setError("Alasan wajib diisi minimal 3 karakter.");
      showToast("warning", "Alasan wajib diisi minimal 3 karakter.");
      return null;
    }
    return reason.trim();
  }

  async function exportCsv() {
    setBusy("export");
    setError("");
    try {
      const response = await fetch(`/api/admin/users/export?${filterParams()}`, {
        headers: await authHeaders(),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || "Ekspor gagal");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ulemika-akun-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      const truncated = response.headers.get("X-Export-Truncated") === "1";
      const exported = response.headers.get("X-Export-Rows");
      setMessage(
        truncated
          ? `Ekspor CSV terpotong di ${exported} baris (batas ekspor) dan tercatat di audit log. Persempit filter untuk data lengkap.`
          : `Ekspor CSV ${exported || ""} akun diunduh dan tercatat di audit log.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ekspor gagal");
    } finally {
      setBusy(null);
    }
  }

  const funnelCards = funnel
    ? [
        { label: "Terdaftar", value: funnel.counts.registered, sub: `+${funnel.registered30d} / 30 hari` },
        { label: "Onboarding selesai", value: funnel.counts.onboardingCompleted, sub: `${funnel.rates.onboardingRate}% dari terdaftar` },
        { label: "Trial dimulai", value: funnel.counts.trialStarted, sub: `${funnel.rates.trialRate}% dari onboarding` },
        { label: "Trial aktif", value: funnel.counts.trialActive, sub: "sedang berjalan" },
        { label: "Trial habis belum upgrade", value: funnel.counts.trialExpiredNotUpgraded, sub: "perlu ditindaklanjuti" },
        { label: "Upgrade berbayar", value: funnel.counts.upgraded, sub: `${funnel.rates.upgradeRate}% dari trial` },
        { label: "Order lunas", value: funnel.counts.paidOrders, sub: `${funnel.counts.pendingOrders} menunggu` },
        { label: "Dinonaktifkan", value: funnel.counts.suspended, sub: "akun suspend" },
      ]
    : [];

  return (
    <div className="animate-fade-in">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-h1">Pengguna, Kredit Vendor &amp; Paket Pribadi</h1>
          <p className="admin-p">
            Admin utama: corong konversi, role, status, trial, kredit, paket,
            pembayaran, dan alih kepemilikan. Setiap perubahan hak tercatat di
            audit log (siapa, kapan, alasannya).
          </p>
        </div>
      </div>

      {schemaMissing && (
        <div className="admin-alert error" role="alert" style={{ marginBottom: 16 }}>
          Fitur kredit belum aktif: jalankan supabase/vendor_credits.sql di
          Supabase SQL Editor.
        </div>
      )}
      {message && (
        <div className="admin-alert" role="status" style={{ marginBottom: 16 }}>{message}</div>
      )}
      {error && (
        <div className="admin-alert error" role="alert" style={{ marginBottom: 16 }}>{error}</div>
      )}

      {funnel && (
        <div className="admin-card" style={{ marginBottom: 16 }}>
          <strong>Corong konversi: daftar → onboarding → trial → upgrade</strong>
          <p className="admin-p" style={{ marginTop: 4 }}>
            Konversi keseluruhan {funnel.rates.overallRate}% ·{" "}
            {funnel.byKind.map((row) => `${row.kind}: ${row.registered} terdaftar, ${row.upgraded} upgrade`).join(" · ")}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginTop: 14 }}>
            {funnelCards.map((card) => (
              <div
                key={card.label}
                style={{
                  border: "1px solid var(--color-admin-border, #e5e1d8)",
                  background: "var(--color-admin-bg, #f7f5f2)",
                  borderRadius: 14,
                  padding: "14px 16px",
                }}
              >
                <div className="admin-stat-label" style={{ marginBottom: 6 }}>{card.label}</div>
                <div className="admin-stat-value" style={{ fontSize: "1.625rem", marginBottom: 4 }}>{card.value}</div>
                <div className="admin-p" style={{ fontSize: "0.75rem" }}>{card.sub}</div>
              </div>
            ))}
          </div>
          {(funnel.trialExpiringSoon.length > 0 || funnel.trialExpiredNotUpgraded.length > 0) && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginTop: 16 }}>
              <div>
                <strong>Trial hampir habis (≤48 jam)</strong>
                {funnel.trialExpiringSoon.map((row) => (
                  <p key={row.invitationId} className="admin-p">
                    {row.ownerName || row.ownerEmail || row.slug} · /{row.slug} · habis {formatDateTime(row.expiresAt)}{" "}
                    {row.ownerId && (
                      <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                        onClick={() => openDetail(row.ownerId as string)}>Detail</button>
                    )}
                  </p>
                ))}
                {funnel.trialExpiringSoon.length === 0 && <p className="admin-p">Tidak ada.</p>}
              </div>
              <div>
                <strong>Trial habis, belum upgrade</strong>
                {funnel.trialExpiredNotUpgraded.map((row) => (
                  <p key={row.invitationId} className="admin-p">
                    {row.ownerName || row.ownerEmail || row.slug} · /{row.slug} · habis {formatDateTime(row.expiresAt)}{" "}
                    {row.whatsapp && (
                      <a href={`https://wa.me/${row.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    )}{" "}
                    {row.ownerId && (
                      <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                        onClick={() => openDetail(row.ownerId as string)}>Detail</button>
                    )}
                  </p>
                ))}
                {funnel.trialExpiredNotUpgraded.length === 0 && <p className="admin-p">Tidak ada.</p>}
              </div>
            </div>
          )}
        </div>
      )}

      {pendingOrders.length > 0 && (
        <div className="admin-card" style={{ marginBottom: 16 }}>
          <strong>Order menunggu pembayaran ({pendingOrders.length})</strong>
          {pendingOrders.map((order) => (
            <div key={order.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "10px 0", borderBottom: "1px solid var(--color-admin-border, #e2e8f0)" }}>
              <span className="admin-p">
                {order.buyer?.businessName || order.buyer?.email || order.accountId} ·{" "}
                {order.productType === "personal_package"
                  ? `${PERSONAL_PACKAGES[order.productCode as PersonalPackageCode]?.name || order.productCode} (paket pribadi)`
                  : `${VENDOR_PLANS[order.productCode as VendorPlanCode]?.name || order.productCode} ${order.credits} kredit`}{" "}
                · {formatRupiah(order.amountIdr)}{orderBreakdownText(order)}
                {order.invitationId ? " · termasuk upgrade undangan" : ""}
                {order.paymentReference ? ` · ref: ${order.paymentReference}` : ""} · {formatDate(order.createdAt)}
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                <button className="admin-btn admin-btn-primary" disabled={busy !== null}
                  onClick={async () => {
                    const reason = await confirmReason("Konfirmasi pembayaran ini sebagai lunas?");
                    if (!reason) return;
                    void act(`confirm:${order.id}`, async () => {
                      const payload = await postJson(`/api/admin/orders/${order.id}/confirm`, { reason });
                      return payload.trialUpgraded || payload.activated
                        ? "Pembayaran dikonfirmasi dan undangan ter-upgrade."
                        : order.productType === "personal_package"
                          ? "Pembayaran dikonfirmasi, paket siap dipakai."
                          : "Pembayaran dikonfirmasi, kredit terbit.";
                    });
                  }}>
                  Konfirmasi Lunas
                </button>
                <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                  onClick={async () => {
                    const reason = await confirmReason("Tolak order ini?");
                    if (!reason) return;
                    void act(`reject:${order.id}`, async () => {
                      await postJson(`/api/admin/orders/${order.id}/reject`, { reason });
                      return "Order ditolak.";
                    });
                  }}>
                  Tolak
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="admin-card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div>
            <strong>Tambah Pengguna Baru</strong>
            <p className="admin-p" style={{ marginTop: 4 }}>
              {createMode === "direct"
                ? "Akun langsung aktif dengan email & kata sandi — cocok untuk Admin Website atau Operator."
                : "Mengirim tautan undangan ke email agar penerima mengatur kata sandinya sendiri."}
            </p>
          </div>
          <div className="admin-mode-tabs" role="tablist" aria-label="Pilih metode penambahan pengguna">
            <button
              type="button"
              role="tab"
              aria-selected={createMode === "direct"}
              className={`admin-mode-tab ${createMode === "direct" ? "active" : ""}`}
              onClick={() => setCreateMode("direct")}
            >
              <span className="admin-mode-tab-dot" aria-hidden="true" />
              Buat Langsung (Password)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={createMode === "invite"}
              className={`admin-mode-tab ${createMode === "invite" ? "active" : ""}`}
              onClick={() => setCreateMode("invite")}
            >
              <span className="admin-mode-tab-dot" aria-hidden="true" />
              Undang via Email
            </button>
          </div>
        </div>
        {createRole === "website_admin" && (
          <p className="admin-p" style={{ marginTop: 10, padding: "8px 12px", borderRadius: 10, background: "#eef4ff", color: "#0139a8" }}>
            Role <strong>Admin Website</strong> hanya bisa mengakses menu <strong>Promo</strong> dan{" "}
            <strong>Konten Website</strong> (Landing, Katalog, Vendor, Blog, About, Contact). Tidak bisa
            membuka undangan klien, pengguna, order, maupun leads.
          </p>
        )}
        <div className="admin-create-user-grid" style={{ marginTop: 14 }}>
          <label style={{ display: "grid", gap: 5 }}>
            <span className="admin-label">Email</span>
            <input className="admin-input" type="email"
              placeholder="nama@domain.com" aria-label="Email tujuan" value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)} />
          </label>
          <label style={{ display: "grid", gap: 5 }}>
            <span className="admin-label">Nama Lengkap</span>
            <input className="admin-input"
              placeholder="Contoh: Tim Website" aria-label="Nama lengkap" value={inviteName}
              onChange={(e) => setInviteName(e.target.value)} />
          </label>
          <label style={{ display: "grid", gap: 5 }}>
            <span className="admin-label">Role Akses</span>
            <select className="admin-input" value={createRole} aria-label="Role akun baru"
              onChange={(e) => setCreateRole(e.target.value as AccountRole)}>
              <option value="website_admin">Admin Website (Promo &amp; Konten)</option>
              <option value="operator">Operator (Support Undangan)</option>
              <option value="super_admin">Admin Utama (Akses Penuh)</option>
              <option value="member">Member (Vendor / Pribadi)</option>
            </select>
          </label>
          {createRole === "member" && (
            <label style={{ display: "grid", gap: 5 }}>
              <span className="admin-label">Jenis Akun Member</span>
              <select className="admin-input" value={inviteKind} aria-label="Jenis akun undangan"
                onChange={(e) => setInviteKind(e.target.value as "personal" | "vendor")}>
                <option value="vendor">Vendor</option>
                <option value="personal">Pribadi</option>
              </select>
            </label>
          )}
          {createMode === "direct" && (
            <div style={{ display: "grid", gap: 5 }}>
              <label htmlFor="create-user-password" className="admin-label">
                Kata Sandi Awal
              </label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  id="create-user-password"
                  className="admin-input"
                  type={showCreatePassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Min. 8 karakter (huruf & angka)"
                  aria-label="Kata sandi pengguna baru"
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                />
                <button
                  type="button"
                  className="admin-btn admin-btn-ghost"
                  style={{ minHeight: 44, whiteSpace: "nowrap" }}
                  onClick={() => setShowCreatePassword((v) => !v)}
                >
                  {showCreatePassword ? "Tutup" : "Lihat"}
                </button>
              </div>
            </div>
          )}
          <label style={{ display: "grid", gap: 5, gridColumn: "1 / -1" }}>
            <span className="admin-label">Alasan / Catatan Audit (wajib)</span>
            <input className="admin-input"
              placeholder="Contoh: Staf pengelola promo & artikel" aria-label="Alasan pembuatan akun (wajib)" value={inviteReason}
              onChange={(e) => setInviteReason(e.target.value)} />
          </label>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
          <button className="admin-btn admin-btn-primary" disabled={busy !== null}
            onClick={() => {
              if (createMode === "direct") {
                void act("create-user", async () => {
                  const intent = `create:${inviteEmail}:${createRole}:${createRole === "member" ? inviteKind : "staff"}`;
                  await postJson("/api/admin/users/create", {
                    email: inviteEmail,
                    role: createRole,
                    accountKind: createRole === "member" ? inviteKind : null,
                    displayName: inviteName,
                    password: createPassword,
                    reason: inviteReason,
                    idempotencyKey: keyFor(intent),
                  });
                  delete actionKeys.current[intent];
                  setInviteEmail(""); setInviteName(""); setCreatePassword(""); setInviteReason("");
                  setShowCreatePassword(false);
                  return `Akun ${roleDisplayLabel(createRole)} berhasil dibuat dan langsung aktif.`;
                });
              } else {
                void act("invite", async () => {
                  const intent = `invite:${inviteEmail}:${createRole}:${createRole === "member" ? inviteKind : "staff"}`;
                  const payload = await postJson("/api/admin/users/invite", {
                    email: inviteEmail,
                    role: createRole,
                    accountKind: createRole === "member" ? inviteKind : null,
                    displayName: inviteName,
                    reason: inviteReason,
                    idempotencyKey: keyFor(intent),
                  });
                  delete actionKeys.current[intent];
                  setInviteEmail(""); setInviteName(""); setInviteReason("");
                  return payload.existing
                    ? "Email sudah punya akun, tidak diundang ulang."
                    : `Undangan akun (${roleDisplayLabel(createRole)}) terkirim ke email tujuan.`;
                });
              }
            }}>
            {createMode === "direct" ? "Buat Pengguna Sekarang" : "Kirim Undangan Email"}
          </button>
        </div>
      </div>

      <div className="admin-card admin-filter-bar">
        <div className="admin-search-wrap" style={{ flex: "2 1 260px" }}>
          <span className="admin-search-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg></span>
          <input className="admin-input admin-search-input" type="search"
            placeholder="Cari email, nama, usaha, WhatsApp…" aria-label="Cari email, nama, usaha, WhatsApp" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
          <select className="admin-input admin-filter-select" style={{ flex: "1 1 160px" }} value={kind} aria-label="Filter jenis akun" onChange={(e) => { setKind(e.target.value); setPage(1); }}>
            <option value="all">Semua jenis</option>
            <option value="vendor">Vendor</option>
            <option value="personal">Pribadi</option>
          </select>
          <select className="admin-input admin-filter-select" style={{ flex: "1 1 160px" }} value={status} aria-label="Filter status akun" onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">Semua status</option>
            <option value="active">Aktif</option>
            <option value="pending_payment">Menunggu pembayaran</option>
            <option value="pending_onboarding">Onboarding</option>
            <option value="suspended">Dinonaktifkan</option>
          </select>
          <select className="admin-input admin-filter-select" style={{ flex: "1 1 160px" }} value={role} aria-label="Filter role akun" onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="all">Semua role</option>
            <option value="member">Member</option>
            <option value="website_admin">Admin Website</option>
            <option value="operator">Operator</option>
            <option value="super_admin">Admin Utama</option>
          </select>
          <select className="admin-input admin-filter-select" style={{ flex: "1 1 160px" }} value={trial} aria-label="Filter trial akun" onChange={(e) => { setTrial(e.target.value); setPage(1); }}>
            <option value="all">Semua trial</option>
            <option value="available">Trial tersedia</option>
            <option value="active">Trial aktif</option>
            <option value="expired">Trial habis</option>
            <option value="upgraded">Sudah upgrade</option>
            <option value="revoked">Trial dicabut</option>
          </select>
          <select className="admin-input admin-filter-select" style={{ flex: "1 1 160px" }} value={pageSize} aria-label="Jumlah per halaman"
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>{size}/halaman</option>
            ))}
          </select>
          <button className="admin-btn admin-btn-ghost" style={{ flex: "1 1 160px" }} disabled={busy !== null} onClick={() => void exportCsv()}>
            Ekspor CSV
          </button>
          <button
            className="admin-btn admin-btn-ghost"
            style={{ flex: "1 1 220px" }}
            disabled={busy !== null}
            title="Catat media lama tanpa metadata sebagai legacy_unmetered (tidak dihitung kuota)"
            onClick={async () => {
              if (!(await confirmDialog("Rekonsiliasi media lama di bucket storage? File tanpa metadata dicatat legacy_unmetered dan tidak dihitung kuota akun.", { confirmLabel: "Rekonsiliasi" }))) return;
              void act("storage-reconcile", async () => {
                const payload = await postJson("/api/admin/storage/reconcile", {});
                return `Rekonsiliasi selesai: ${payload.scanned} objek dipindai, ${payload.registered} legacy baru tercatat, ${payload.alreadyRegistered} sudah bermetadata, ${payload.skippedUnknownOwner} dilewati (pemilik tidak dikenal)${payload.truncated ? "; pemindaian terpotong 2.000 objek, jalankan lagi" : ""}.`;
              });
            }}
          >
            Rekonsiliasi Storage Legacy
          </button>
      </div>

      <div className="admin-table-container" style={{ marginBottom: 12 }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Akun</th><th>Jenis / Role</th><th>Status</th>
              <th>Plan / Trial</th><th>Kredit</th><th>Undangan</th><th>Storage</th>
              <th style={{ textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8}>Memuat akun…</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={8}>Tidak ada akun yang cocok.</td></tr>
            ) : (
              users.map((user) => (
                <tr key={user.userId}>
                  <td>
                    <strong>{user.businessName || user.displayName || "—"}</strong>
                    <div className="admin-p">{user.email}</div>
                    <div className="admin-p">daftar {formatDate(user.createdAt)}</div>
                  </td>
                  <td>{user.accountKind ? `${user.accountKind} / ${roleDisplayLabel(user.role)}` : roleDisplayLabel(user.role)}</td>
                  <td>{user.status}</td>
                  <td>{user.currentPlanCode || `trial: ${user.trialState}`}</td>
                  <td>{user.accountKind === "vendor" ? user.creditBalance : "—"}</td>
                  <td>{user.invitationCount}</td>
                  <td>
                    {user.storage
                      ? `${formatBytes(user.storage.usedBytes)}${user.storage.quotaBytes !== null ? ` / ${formatBytes(user.storage.quotaBytes)}` : " / tanpa batas"}${user.storage.legacyCount > 0 ? ` · legacy ${formatBytes(user.storage.legacyBytes)}` : ""}`
                      : "—"}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                      onClick={() => openDetail(user.userId)}>Detail</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
        <button className="admin-btn admin-btn-ghost" disabled={busy !== null || page <= 1}
          onClick={() => setPage((value) => Math.max(1, value - 1))}>Sebelumnya</button>
        <span className="admin-p">
          Menampilkan {pagination.from}–{pagination.to} dari {pagination.total} akun ·
          halaman {pagination.page} dari {pagination.totalPages}
        </span>
        <button className="admin-btn admin-btn-ghost"
          disabled={busy !== null || page >= pagination.totalPages}
          onClick={() => setPage((value) => value + 1)}>Berikutnya</button>
      </div>

      {detail && (
        <div className="admin-card">
          <strong>{detail.user.businessName || detail.user.displayName || detail.user.email}</strong>
          <p className="admin-p" style={{ marginTop: 6 }}>
            {detail.user.email} · {detail.user.accountKind || "akun internal"} ·{" "}
            {roleDisplayLabel(detail.user.role)} · {detail.user.status} · trial {detail.user.trialState}
            {detail.trialInvitation
              ? ` · undangan trial /${detail.trialInvitation.slug} s.d. ${formatDateTime(detail.trialInvitation.expiresAt)}`
              : ""}
            {detail.user.whatsapp ? ` · WA ${detail.user.whatsapp}` : ""}
            {detail.user.suspendReason ? ` · suspend: ${detail.user.suspendReason}` : ""}
            {detail.user.invitedAt ? ` · diundang ${formatDate(detail.user.invitedAt)}` : ""}
          </p>
          <p className="admin-p">
            Klaim nomor WhatsApp trial:{" "}
            <strong>
              {detail.whatsappClaim?.status === "active"
                ? `aktif sejak ${formatDate(detail.whatsappClaim.claimedAt)} (${detail.whatsappClaim.source || "trial"})`
                : detail.whatsappClaim?.status === "released"
                  ? `sudah dilepas ${formatDate(detail.whatsappClaim.releasedAt)}`
                  : detail.whatsappClaim?.status === "schema_missing"
                    ? "belum diaktifkan (SQL Tahap 7 belum dijalankan)"
                    : "belum ada klaim"}
            </strong>
            {detail.whatsappClaim?.status === "active" && (
              <>
                {" "}
                <button
                  className="admin-btn admin-btn-ghost"
                  disabled={busy !== null}
                  onClick={async () => {
                    const reason = await promptDialog(
                      "Alasan melepas klaim nomor (wajib, tercatat di audit). Melepas klaim tidak mengembalikan jatah trial akun ini:"
                    );
                    if (!reason || reason.trim().length < 3) return;
                    void act("whatsapp-release", async () => {
                      await postJson(
                        `/api/admin/users/${detail.user.userId}/whatsapp-claim/release`,
                        { reason: reason.trim() }
                      );
                      return "Klaim nomor dilepas dan tercatat di audit.";
                    });
                  }}
                >
                  Lepas Klaim Nomor
                </button>
              </>
            )}
          </p>
          <p className="admin-p">
            Saldo kredit: <strong>{detail.credit?.available ?? 0}</strong>
            {detail.credit?.nextExpiryAt
              ? ` · kedaluwarsa terdekat ${formatDate(detail.credit.nextExpiryAt)}`
              : ""}
            {(detail.entitlements?.length || 0) > 0
              ? ` · hak paket belum terpakai: ${detail.entitlements?.map((row) => row.productCode).join(", ")}`
              : ""}
          </p>

          <div style={{ margin: "14px 0", padding: 14, border: "1px solid #e2e8f0", borderRadius: 12 }}>
            <strong>Storage &amp; branding</strong>
            {detail.storage?.schemaMissing ? (
              <p className="admin-p" style={{ marginTop: 6 }}>
                Pencatatan storage belum diaktifkan (SQL Batch 2 belum dijalankan).
              </p>
            ) : detail.storage ? (
              <p className="admin-p" style={{ marginTop: 6 }}>
                {detail.storage.planLabel}: terpakai{" "}
                <strong>{formatBytes(detail.storage.usedBytes)}</strong>
                {detail.storage.quotaBytes !== null
                  ? ` dari ${formatBytes(detail.storage.quotaBytes)} · sisa ${formatBytes(detail.storage.remainingBytes ?? 0)}`
                  : " · tanpa batas kuota"}
                {` · ${detail.storage.objectCount} file tercatat`}
                {detail.storage.legacyCount > 0
                  ? ` · legacy ${detail.storage.legacyCount} file (${formatBytes(detail.storage.legacyBytes)}, tidak dihitung)`
                  : ""}
                {detail.storage.overrideBytes !== null
                  ? ` · override aktif ${formatBytes(detail.storage.overrideBytes)}`
                  : " · kuota default plan"}
                {detail.brandingProfile
                  ? ` · branding: ${detail.brandingProfile.brandName}`
                  : detail.user.accountKind === "vendor"
                    ? " · branding belum diisi"
                    : ""}
              </p>
            ) : null}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10, alignItems: "end" }}>
              <label style={{ display: "grid", gap: 4 }}>
                <span className="admin-label">Override kuota (MB)</span>
                <input
                  className="admin-input"
                  inputMode="numeric"
                  placeholder="Mis. 5120" aria-label="5120"
                  value={storageOverrideMb}
                  onChange={(e) => setStorageOverrideMb(e.target.value)}
                  style={{ width: 140 }}
                />
              </label>
              <label style={{ display: "grid", gap: 4, flex: "1 1 220px" }}>
                <span className="admin-label">Alasan override (wajib, audit)</span>
                <input
                  className="admin-input"
                  value={storageOverrideReason}
                  onChange={(e) => setStorageOverrideReason(e.target.value)}
                  placeholder="Mis. klien korporat, disetujui 19 Des" aria-label="klien korporat, disetujui 19 Des"
                />
              </label>
              <button
                className="admin-btn admin-btn-primary"
                disabled={busy !== null}
                onClick={() => {
                  const mb = Number(storageOverrideMb);
                  if (!Number.isFinite(mb) || mb < 0) {
                    setError("Override kuota harus angka MB >= 0.");
                    return;
                  }
                  if (storageOverrideReason.trim().length < 3) {
                    setError("Alasan override wajib diisi minimal 3 karakter.");
                    return;
                  }
                  const intent = `storage-override:${detail.user.userId}:${mb}:${storageOverrideReason.trim()}`;
                  void act("storage-override", async () => {
                    await postJson(`/api/admin/users/${detail.user.userId}/storage`, {
                      quotaBytes: Math.round(mb * 1024 * 1024),
                      reason: storageOverrideReason.trim(),
                      idempotencyKey: keyFor(intent),
                    });
                    return `Override storage ${formatBytes(Math.round(mb * 1024 * 1024))} tersimpan dan tercatat di audit.`;
                  });
                }}
              >
                Simpan Override
              </button>
              <button
                className="admin-btn admin-btn-ghost"
                disabled={busy !== null}
                onClick={() => {
                  if (storageOverrideReason.trim().length < 3) {
                    setError("Alasan override wajib diisi minimal 3 karakter.");
                    return;
                  }
                  const intent = `storage-override-clear:${detail.user.userId}:${storageOverrideReason.trim()}`;
                  void act("storage-override-clear", async () => {
                    await postJson(`/api/admin/users/${detail.user.userId}/storage`, {
                      quotaBytes: null,
                      reason: storageOverrideReason.trim(),
                      idempotencyKey: keyFor(intent),
                    });
                    return "Override storage dihapus; kuota kembali ke default plan dan tercatat di audit.";
                  });
                }}
              >
                Kembali ke Default Plan
              </button>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
            {detail.user.status === "suspended" ? (
              <button className="admin-btn admin-btn-primary" disabled={busy !== null}
                onClick={async () => {
                  const reason = await confirmReason("Aktifkan kembali akun ini?");
                  if (!reason) return;
                  void act("activate", async () => {
                    await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "activate", reason });
                    return "Akun diaktifkan kembali.";
                  });
                }}>Aktifkan Akun</button>
            ) : (
              <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                onClick={async () => {
                  const reason = await confirmReason("Nonaktifkan akun ini? Pemilik tidak bisa masuk admin.");
                  if (!reason) return;
                  void act("suspend", async () => {
                    await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "suspend", reason });
                    return "Akun dinonaktifkan.";
                  });
                }}>Nonaktifkan Akun</button>
            )}
            <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
              onClick={async () => {
                const next = detail.user.role === "super_admin" ? "member" : "super_admin";
                const reason = await confirmReason(
                  next === "super_admin"
                    ? "Jadikan akun ini admin utama? Ia mendapat akses penuh."
                    : "Turunkan admin utama ini menjadi member?"
                );
                if (!reason) return;
                void act("role", async () => {
                  await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "set_role", value: next, reason });
                  return `Role diubah menjadi ${next}.`;
                });
              }}>
              {detail.user.role === "super_admin" ? "Turunkan ke Member" : "Jadikan Admin Utama"}
            </button>
            <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
              onClick={async () => {
                const next = detail.user.role === "operator" ? "member" : "operator";
                const reason = await confirmReason(
                  next === "operator"
                    ? "Jadikan operator? Ia bisa melihat undangan/tamu/analitik/leads dan membantu edit undangan, tanpa CMS, pengguna, kredit, order, atau ekspor."
                    : "Turunkan operator ini menjadi member?"
                );
                if (!reason) return;
                void act("role-operator", async () => {
                  await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "set_role", value: next, reason });
                  return `Role diubah menjadi ${roleDisplayLabel(next)}.`;
                });
              }}>
              {detail.user.role === "operator" ? "Turunkan Operator ke Member" : "Jadikan Operator"}
            </button>
            <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
              onClick={async () => {
                const next = detail.user.role === "website_admin" ? "member" : "website_admin";
                const reason = await confirmReason(
                  next === "website_admin"
                    ? "Jadikan Admin Website? Ia hanya bisa mengakses dan mengatur Promo serta Konten Website (Landing, Katalog, Vendor, Blog, About, Contact)."
                    : "Turunkan Admin Website ini menjadi member?"
                );
                if (!reason) return;
                void act("role-website-admin", async () => {
                  await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "set_role", value: next, reason });
                  return `Role diubah menjadi ${roleDisplayLabel(next)}.`;
                });
              }}>
              {detail.user.role === "website_admin"
                ? "Turunkan Admin Website ke Member"
                : "Jadikan Admin Website"}
            </button>
            {detail.user.role === "member" && (
              <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                onClick={async () => {
                  const reason = await confirmReason(
                    "Mulai impersonasi baca-saja maks 15 menit? Semua perubahan ditolak server dan akses tercatat audit."
                  );
                  if (!reason) return;
                  void act("impersonate", async () => {
                    const payload = await postJson("/api/admin/impersonation", {
                      targetAccountId: detail.user.userId,
                      reason,
                    });
                    setImpersonationSession({
                      token: payload.token,
                      targetId: payload.target.userId,
                      targetLabel: payload.target.label,
                      expiresAt: payload.expiresAt,
                      reason,
                    });
                    window.location.href = "/admin";
                    return "Impersonasi dimulai.";
                  });
                }}>
                Lihat sebagai Pengguna (Baca-saja)
              </button>
            )}
            <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
              onClick={async () => {
                const next = detail.user.accountKind === "vendor" ? "personal" : "vendor";
                const reason = await confirmReason(`Ubah jenis akun menjadi ${next}?`);
                if (!reason) return;
                void act("kind", async () => {
                  await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "set_kind", value: next, reason });
                  return `Jenis akun diubah menjadi ${next}.`;
                });
              }}>Ubah Jenis Akun</button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
            <div>
              <strong>Trial</strong>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <input className="admin-input" inputMode="numeric" style={{ width: 90 }}
                  aria-label="Hari perpanjangan trial" value={trialDays}
                  onChange={(e) => setTrialDays(e.target.value)} />
                <button className="admin-btn admin-btn-primary" disabled={busy !== null}
                  onClick={async () => {
                    const reason = await confirmReason(`Perpanjang trial ${trialDays} hari? RSVP/ucapan tetap mati.`);
                    if (!reason) return;
                    void act("trial-extend", async () => {
                      const intent = `trial-extend:${detail.user.userId}:${trialDays}:${reason}`;
                      const payload = await postJson(`/api/admin/users/${detail.user.userId}/trial`, {
                        action: "extend", days: Number(trialDays), reason,
                        idempotencyKey: keyFor(intent),
                      });
                      delete actionKeys.current[intent];
                      return `Trial diperpanjang sampai ${formatDateTime(payload.expiresAt)}.`;
                    });
                  }}>Perpanjang Trial</button>
              </div>
              <button className="admin-btn admin-btn-ghost" style={{ marginTop: 8 }} disabled={busy !== null}
                onClick={async () => {
                  const reason = await confirmReason(
                    "Beri trial ulang? Undangan trial lama diarsipkan dan akun boleh membuat satu trial baru."
                  );
                  if (!reason) return;
                  void act("trial-reset", async () => {
                    const intent = `trial-reset:${detail.user.userId}:${reason}`;
                    await postJson(`/api/admin/users/${detail.user.userId}/trial`, {
                      action: "reset", reason, idempotencyKey: keyFor(intent),
                    });
                    delete actionKeys.current[intent];
                    return "Trial ulang diberikan, akun bisa membuat undangan trial baru.";
                  });
                }}>Beri Trial Ulang</button>
            </div>

            <div>
              <strong>Sesuaikan kredit vendor</strong>
              <input className="admin-input" style={{ marginTop: 8 }} inputMode="numeric"
                placeholder="Delta, mis. 5 atau -2" aria-label="Delta, mis. 5 atau -2" value={creditDelta}
                onChange={(e) => setCreditDelta(e.target.value)} />
              <input className="admin-input" style={{ marginTop: 8 }}
                placeholder="Alasan (wajib)" aria-label="Alasan (wajib)" value={creditReason}
                onChange={(e) => setCreditReason(e.target.value)} />
              <button className="admin-btn admin-btn-primary" style={{ marginTop: 8 }} disabled={busy !== null}
                onClick={async () => {
                  if (!(await confirmDialog("Terapkan penyesuaian kredit ini?", { confirmLabel: "Terapkan" }))) return;
                  void act("credit", async () => {
                    const intent = `credit:${detail.user.userId}:${creditDelta}:${creditReason}`;
                    const payload = await postJson(`/api/admin/users/${detail.user.userId}/credit`, {
                      delta: Number(creditDelta), reason: creditReason,
                      idempotencyKey: keyFor(intent),
                    });
                    delete actionKeys.current[intent];
                    setCreditDelta(""); setCreditReason("");
                    return `Kredit disesuaikan. Saldo sekarang ${payload.balance}.`;
                  });
                }}>Terapkan Penyesuaian</button>
            </div>

            <div>
              <strong>Beri plan kredit manual</strong>
              <select className="admin-input" style={{ marginTop: 8 }} value={grantPlan} aria-label="Plan vendor yang diberikan"
                onChange={(e) => setGrantPlan(e.target.value as VendorPlanCode)}>
                {Object.values(VENDOR_PLANS).map((plan) => (
                  <option key={plan.code} value={plan.code}>
                    {plan.name} — {plan.credits} kredit · {formatRupiah(plan.priceIdr)}
                  </option>
                ))}
              </select>
              <input className="admin-input" style={{ marginTop: 8 }}
                placeholder="Alasan (wajib)" aria-label="Alasan (wajib)" value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)} />
              <button className="admin-btn admin-btn-primary" style={{ marginTop: 8 }} disabled={busy !== null}
                onClick={async () => {
                  if (!(await confirmDialog(`Beri plan ${grantPlan} tanpa pembayaran?`, { confirmLabel: "Beri plan" }))) return;
                  void act("grant", async () => {
                    const intent = `grant:${detail.user.userId}:${grantPlan}:${grantReason}`;
                    const payload = await postJson(`/api/admin/users/${detail.user.userId}/plan`, {
                      planCode: grantPlan, reason: grantReason,
                      idempotencyKey: keyFor(intent),
                    });
                    delete actionKeys.current[intent];
                    setGrantReason("");
                    return `Plan ${grantPlan} diberikan. Saldo sekarang ${payload.balance}.`;
                  });
                }}>Beri Plan</button>
            </div>

            <div>
              <strong>Beri paket pribadi manual</strong>
              <select className="admin-input" style={{ marginTop: 8 }} value={grantPackage} aria-label="Paket pribadi yang diberikan"
                onChange={(e) => setGrantPackage(e.target.value as PersonalPackageCode)}>
                {Object.values(PERSONAL_PACKAGES).map((plan) => (
                  <option key={plan.code} value={plan.code}>
                    {plan.name} — {formatRupiah(plan.priceIdr)} · {plan.activeMonths} bulan · galeri {plan.galleryMax}
                  </option>
                ))}
              </select>
              <select className="admin-input" style={{ marginTop: 8 }} value={grantPackageTarget} aria-label="Undangan tujuan paket"
                onChange={(e) => setGrantPackageTarget(e.target.value)}>
                <option value="">Tanpa target (hak buat 1 undangan)</option>
                {detail.invitations
                  .filter((inv) => !inv.deletedAt && ["trial", "personal_package"].includes(inv.entitlementType))
                  .map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      Upgrade /{inv.slug} ({inv.packageCode || inv.entitlementType})
                    </option>
                  ))}
              </select>
              <input className="admin-input" style={{ marginTop: 8 }}
                placeholder="Alasan (wajib)" aria-label="Alasan (wajib)" value={grantPackageReason}
                onChange={(e) => setGrantPackageReason(e.target.value)} />
              <button className="admin-btn admin-btn-primary" style={{ marginTop: 8 }} disabled={busy !== null}
                onClick={async () => {
                  if (!(await confirmDialog(`Beri ${PERSONAL_PACKAGES[grantPackage].name} tanpa pembayaran?`, { confirmLabel: "Beri paket" }))) return;
                  void act("grant-package", async () => {
                    const intent = `grant-package:${detail.user.userId}:${grantPackage}:${grantPackageTarget}:${grantPackageReason}`;
                    const payload = await postJson(`/api/admin/users/${detail.user.userId}/package`, {
                      packageCode: grantPackage,
                      invitationId: grantPackageTarget || null,
                      reason: grantPackageReason,
                      idempotencyKey: keyFor(intent),
                    });
                    delete actionKeys.current[intent];
                    setGrantPackageReason("");
                    return payload.activated
                      ? "Paket diberikan dan undangan ter-upgrade."
                      : "Paket diberikan sebagai hak buat 1 undangan.";
                  });
                }}>Beri Paket</button>
            </div>

            <div>
              <strong>Catatan internal</strong>
              <textarea className="admin-input" style={{ marginTop: 8, minHeight: 76 }}
                placeholder="Catatan admin utama (tidak terlihat member)" aria-label="Catatan admin utama (tidak terlihat member)" value={notes}
                onChange={(e) => setNotes(e.target.value)} />
              <button className="admin-btn admin-btn-ghost" style={{ marginTop: 8 }} disabled={busy !== null}
                onClick={() => act("notes", async () => {
                  const response = await fetch(`/api/admin/users/${detail.user.userId}`, {
                    method: "PATCH",
                    headers: await authHeaders({ "Content-Type": "application/json" }),
                    body: JSON.stringify({ notes }),
                  });
                  const payload = await response.json().catch(() => null);
                  if (!response.ok) throw new Error(payload?.error || "Gagal menyimpan catatan");
                  return "Catatan internal tersimpan.";
                })}>Simpan Catatan</button>
            </div>
          </div>

          <div style={{ marginTop: 20 }}>
            <strong>Undangan akun ini</strong>
            {detail.invitations.map((inv) => (
              <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "8px 0", borderBottom: "1px solid var(--color-admin-border, #e2e8f0)" }}>
                <span className="admin-p">
                  /{inv.slug} · {inv.entitlementType}
                  {inv.packageCode ? ` (${inv.packageCode})` : ""} ·{" "}
                  {inv.isActive === false ? "nonaktif" : "aktif"} · s.d. {formatDate(inv.expiresAt)}
                  {inv.deletedAt ? " · terhapus" : ""}
                </span>
                {!inv.deletedAt && (
                  <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                      onClick={async () => {
                        const action = inv.isActive === false ? "activate" : "deactivate";
                        const reason = await confirmReason(`${action === "activate" ? "Aktifkan" : "Nonaktifkan"} undangan /${inv.slug}?`);
                        if (!reason) return;
                        void act(`inv-${action}:${inv.id}`, async () => {
                          const intent = `inv:${inv.id}:${action}:${reason}`;
                          await postJson(`/api/admin/users/${detail.user.userId}/invitations/${inv.id}`, {
                            action, reason, idempotencyKey: keyFor(intent),
                          });
                          delete actionKeys.current[intent];
                          return action === "activate" ? "Undangan diaktifkan." : "Undangan dinonaktifkan.";
                        });
                      }}>
                      {inv.isActive === false ? "Aktifkan" : "Nonaktifkan"}
                    </button>
                    <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                      onClick={async () => {
                        const daysText = await promptDialog("Perpanjang masa aktif berapa hari? (1-366)", "30");
                        if (!daysText) return;
                        const reason = await confirmReason(`Perpanjang /${inv.slug} ${daysText} hari?`);
                        if (!reason) return;
                        void act(`inv-extend:${inv.id}`, async () => {
                          const intent = `inv-extend:${inv.id}:${daysText}:${reason}`;
                          const payload = await postJson(`/api/admin/users/${detail.user.userId}/invitations/${inv.id}`, {
                            action: "extend", days: Number(daysText), reason,
                            idempotencyKey: keyFor(intent),
                          });
                          delete actionKeys.current[intent];
                          return `Undangan diperpanjang sampai ${formatDateTime(payload.invitation?.expiresAt)}.`;
                        });
                      }}>Perpanjang</button>
                    <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                      onClick={async () => {
                        const targetEmail = await promptDialog(
                          "Alihkan kepemilikan ke email akun terdaftar:\n(RSVP, ucapan, dan daftar share ikut berpindah)"
                        );
                        if (!targetEmail) return;
                        const reason = await confirmReason(`Alihkan /${inv.slug} ke ${targetEmail}?`);
                        if (!reason) return;
                        void act(`inv-transfer:${inv.id}`, async () => {
                          const intent = `inv-transfer:${inv.id}:${targetEmail}:${reason}`;
                          await postJson(`/api/admin/users/${detail.user.userId}/invitations/${inv.id}`, {
                            action: "transfer", targetEmail, reason,
                            idempotencyKey: keyFor(intent),
                          });
                          delete actionKeys.current[intent];
                          return `Kepemilikan /${inv.slug} dialihkan ke ${targetEmail}.`;
                        });
                      }}>Alihkan Pemilik</button>
                  </span>
                )}
              </div>
            ))}
            {detail.invitations.length === 0 && <p className="admin-p">Belum ada undangan.</p>}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginTop: 16 }}>
            <div>
              <strong>Lot kredit</strong>
              {(detail.credit?.lots || []).map((lot) => (
                <p key={lot.id} className="admin-p">
                  {lot.planCode} ({lot.source}): {lot.creditsRemaining}/{lot.creditsTotal} · {lot.expiresAt ? `s.d. ${formatDate(lot.expiresAt)}` : "berlaku selamanya"}
                </p>
              ))}
              {(detail.credit?.lots || []).length === 0 && <p className="admin-p">Belum ada lot kredit.</p>}
              <strong style={{ display: "block", marginTop: 12 }}>Order terakhir</strong>
              {detail.orders.map((order) => (
                <p key={order.id} className="admin-p">
                  {order.productType === "personal_package" ? "Paket" : "Kredit"} {order.productCode} ·{" "}
                  {formatRupiah(order.amountIdr)}{orderBreakdownText(order)} · {order.paymentStatus}
                  {order.refundReviewRequired ? " · refund perlu keputusan admin" : ""}
                  {order.paymentMethod === "manual_grant" ? " · pemberian admin" : ""}
                  {order.consumedAt ? " · hak terpakai" : ""} · {formatDate(order.createdAt)}
                </p>
              ))}
              {detail.orders.length === 0 && <p className="admin-p">Belum ada order.</p>}
            </div>
            <div>
              <strong>Ledger kredit</strong>
              {detail.ledger.map((row) => (
                <p key={row.id} className="admin-p">
                  {row.delta > 0 ? `+${row.delta}` : row.delta} · {row.source}
                  {row.reason ? ` · ${row.reason}` : ""} · {formatDateTime(row.createdAt)}
                </p>
              ))}
              {detail.ledger.length === 0 && <p className="admin-p">Belum ada mutasi kredit.</p>}
              <strong style={{ display: "block", marginTop: 12 }}>Audit log</strong>
              {detail.audit.map((row) => (
                <p key={row.id} className="admin-p">
                  {row.action}
                  {row.actorEmail ? ` · oleh ${row.actorEmail}` : ""}
                  {row.reason ? ` · ${row.reason}` : ""} · {formatDateTime(row.createdAt)}
                </p>
              ))}
              {detail.audit.length === 0 && <p className="admin-p">Belum ada audit.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
