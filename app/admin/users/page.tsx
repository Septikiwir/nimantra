"use client";

import React, { useCallback, useEffect, useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import {
  PERSONAL_PACKAGES,
  VENDOR_PLANS,
  type PersonalPackageCode,
  type VendorPlanCode,
} from "@/lib/plans";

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
  createdAt: string;
  buyer?: { email?: string; businessName?: string; whatsapp?: string } | null;
};

type Detail = {
  user: UserRow & { notes: string | null; suspendReason: string | null };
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
  invitations: {
    id: string;
    slug: string;
    entitlementType: string;
    packageCode: string | null;
    expiresAt: string | null;
    deletedAt: string | null;
  }[];
  ledger: { id: string; delta: number; source: string; reason: string | null; createdAt: string }[];
  audit: { id: string; action: string; reason: string | null; createdAt: string }[];
};

function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}
function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Admin utama: daftar akun, order menunggu pembayaran, detail akun,
 * sesuaikan kredit, beri plan, suspend/aktifkan, ubah role/jenis,
 * dan audit log. Semua mutasi lewat API super_admin + RPC transaksional.
 */
export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [pendingOrders, setPendingOrders] = useState<OrderRow[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [creditDelta, setCreditDelta] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [grantPlan, setGrantPlan] = useState<VendorPlanCode>("starter");
  const [grantReason, setGrantReason] = useState("");
  const actionKeys = React.useRef<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await authHeaders();
      const params = new URLSearchParams({ q: search, kind, status });
      const [usersRes, ordersRes] = await Promise.all([
        fetch(`/api/admin/users?${params}`, { headers }),
        fetch("/api/admin/orders?status=pending", { headers }),
      ]);
      const usersPayload = await usersRes.json().catch(() => null);
      const ordersPayload = await ordersRes.json().catch(() => null);
      if (!usersRes.ok) throw new Error(usersPayload?.error || "Gagal memuat akun");
      setUsers(usersPayload.users || []);
      setPendingOrders(ordersPayload?.orders || []);
      setSchemaMissing(
        Boolean(usersPayload.creditSchemaMissing || ordersPayload?.creditSchemaMissing)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat akun");
    } finally {
      setLoading(false);
    }
  }, [search, kind, status]);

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
      await load();
      if (detail) await openDetail(detail.user.userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Aksi gagal");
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

  return (
    <div className="animate-fade-in">
      <h1 className="admin-h1">Pengguna, Kredit Vendor & Paket Pribadi</h1>
      <p className="admin-p" style={{ marginBottom: 16 }}>
        Atur role, status, plan kredit, dan pembayaran order. Setiap perubahan
        tercatat di audit log.
      </p>

      {schemaMissing && (
        <div className="admin-alert error" role="alert" style={{ marginBottom: 16 }}>
          Fitur kredit belum aktif: jalankan supabase/vendor_credits.sql di
          Supabase SQL Editor.
        </div>
      )}
      {message && (
        <div className="admin-alert" role="status" style={{ marginBottom: 16 }}>
          {message}
        </div>
      )}
      {error && (
        <div className="admin-alert error" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {pendingOrders.length > 0 && (
        <div className="admin-card" style={{ marginBottom: 20 }}>
          <strong>Order menunggu pembayaran ({pendingOrders.length})</strong>
          {pendingOrders.map((order) => (
            <div
              key={order.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap",
                padding: "10px 0",
                borderBottom: "1px solid var(--color-admin-border, #e2e8f0)",
              }}
            >
              <span className="admin-p">
                {order.buyer?.businessName || order.buyer?.email || order.accountId} ·{" "}
                {order.productType === "personal_package"
                  ? `${PERSONAL_PACKAGES[order.productCode as PersonalPackageCode]?.name || order.productCode} (paket pribadi)`
                  : `${VENDOR_PLANS[order.productCode as VendorPlanCode]?.name || order.productCode} ${order.credits} kredit`}{" "}
                · {formatRupiah(order.amountIdr)}
                {order.invitationId ? " · termasuk upgrade undangan" : ""}
                {order.paymentReference ? ` · ref: ${order.paymentReference}` : ""} ·{" "}
                {formatDate(order.createdAt)}
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                <button
                  className="admin-btn admin-btn-primary"
                  disabled={busy !== null}
                  onClick={() =>
                    act(`confirm:${order.id}`, async () => {
                      const payload = await postJson(
                        `/api/admin/orders/${order.id}/confirm`,
                        {}
                      );
                      return payload.trialUpgraded || payload.activated
                        ? "Pembayaran dikonfirmasi dan undangan ter-upgrade."
                        : order.productType === "personal_package"
                          ? "Pembayaran dikonfirmasi, paket siap dipakai."
                          : "Pembayaran dikonfirmasi, kredit terbit.";
                    })
                  }
                >
                  Konfirmasi Lunas
                </button>
                <button
                  className="admin-btn admin-btn-ghost"
                  disabled={busy !== null}
                  onClick={() => {
                    const reason = window.prompt("Alasan penolakan pembayaran:");
                    if (!reason) return;
                    void act(`reject:${order.id}`, async () => {
                      await postJson(`/api/admin/orders/${order.id}/reject`, { reason });
                      return "Order ditolak.";
                    });
                  }}
                >
                  Tolak
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="admin-card" style={{ marginBottom: 20, padding: "0.75rem 1rem" }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input
            className="admin-input"
            style={{ flex: "1 1 220px" }}
            placeholder="Cari email, nama, atau usaha…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="admin-input" style={{ width: "auto" }} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">Semua jenis</option>
            <option value="vendor">Vendor</option>
            <option value="personal">Pribadi</option>
          </select>
          <select className="admin-input" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Semua status</option>
            <option value="active">Aktif</option>
            <option value="pending_payment">Menunggu pembayaran</option>
            <option value="pending_onboarding">Onboarding</option>
            <option value="suspended">Dinonaktifkan</option>
          </select>
        </div>
      </div>

      <div className="admin-table-container" style={{ marginBottom: 20 }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Akun</th>
              <th>Jenis / Role</th>
              <th>Status</th>
              <th>Plan / Trial</th>
              <th>Kredit</th>
              <th>Undangan</th>
              <th style={{ textAlign: "right" }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7}>Memuat akun…</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7}>Tidak ada akun yang cocok.</td></tr>
            ) : (
              users.map((user) => (
                <tr key={user.userId}>
                  <td>
                    <strong>{user.businessName || user.displayName || "—"}</strong>
                    <div className="admin-p">{user.email}</div>
                  </td>
                  <td>{user.accountKind || "—"} / {user.role}</td>
                  <td>{user.status}</td>
                  <td>{user.currentPlanCode || `trial: ${user.trialState}`}</td>
                  <td>{user.accountKind === "vendor" ? user.creditBalance : "—"}</td>
                  <td>{user.invitationCount}</td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      className="admin-btn admin-btn-ghost"
                      disabled={busy !== null}
                      onClick={() => openDetail(user.userId)}
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="admin-card">
          <strong>
            {detail.user.businessName || detail.user.displayName || detail.user.email}
          </strong>
          <p className="admin-p" style={{ marginTop: 6 }}>
            {detail.user.email} · {detail.user.accountKind || "jenis belum dipilih"} ·{" "}
            {detail.user.role} · {detail.user.status} · trial {detail.user.trialState}
            {detail.user.whatsapp ? ` · WA ${detail.user.whatsapp}` : ""}
            {detail.user.suspendReason ? ` · suspend: ${detail.user.suspendReason}` : ""}
          </p>
          <p className="admin-p">
            Saldo kredit: <strong>{detail.credit?.available ?? 0}</strong>
            {detail.credit?.nextExpiryAt
              ? ` · kedaluwarsa terdekat ${formatDate(detail.credit.nextExpiryAt)}`
              : ""}
          </p>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
            {detail.user.status === "suspended" ? (
              <button className="admin-btn admin-btn-primary" disabled={busy !== null}
                onClick={() => act("activate", async () => {
                  await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "activate" });
                  return "Akun diaktifkan kembali.";
                })}>
                Aktifkan Akun
              </button>
            ) : (
              <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
                onClick={() => {
                  const reason = window.prompt("Alasan menonaktifkan akun:");
                  if (!reason) return;
                  void act("suspend", async () => {
                    await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "suspend", reason });
                    return "Akun dinonaktifkan.";
                  });
                }}>
                Nonaktifkan Akun
              </button>
            )}
            <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
              onClick={() => act("role", async () => {
                const next = detail.user.role === "super_admin" ? "member" : "super_admin";
                await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "set_role", value: next });
                return `Role diubah menjadi ${next}.`;
              })}>
              {detail.user.role === "super_admin" ? "Turunkan ke Member" : "Jadikan Admin Utama"}
            </button>
            <button className="admin-btn admin-btn-ghost" disabled={busy !== null}
              onClick={() => act("kind", async () => {
                const next = detail.user.accountKind === "vendor" ? "personal" : "vendor";
                await postJson(`/api/admin/users/${detail.user.userId}/state`, { action: "set_kind", value: next });
                return `Jenis akun diubah menjadi ${next}.`;
              })}>
              Ubah Jenis Akun
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
            <div>
              <strong>Sesuaikan kredit</strong>
              <input className="admin-input" style={{ marginTop: 8 }} inputMode="numeric"
                placeholder="Delta, mis. 5 atau -2" value={creditDelta}
                onChange={(e) => setCreditDelta(e.target.value)} />
              <input className="admin-input" style={{ marginTop: 8 }}
                placeholder="Alasan (wajib)" value={creditReason}
                onChange={(e) => setCreditReason(e.target.value)} />
              <button className="admin-btn admin-btn-primary" style={{ marginTop: 8 }}
                disabled={busy !== null}
                onClick={() => act("credit", async () => {
                  const intent = `credit:${detail.user.userId}:${creditDelta}:${creditReason}`;
                  const payload = await postJson(`/api/admin/users/${detail.user.userId}/credit`, {
                    delta: Number(creditDelta),
                    reason: creditReason,
                    idempotencyKey: keyFor(intent),
                  });
                  delete actionKeys.current[intent];
                  setCreditDelta(""); setCreditReason("");
                  return `Kredit disesuaikan. Saldo sekarang ${payload.balance}.`;
                })}>
                Terapkan Penyesuaian
              </button>
            </div>
            <div>
              <strong>Beri plan manual</strong>
              <select className="admin-input" style={{ marginTop: 8 }} value={grantPlan}
                onChange={(e) => setGrantPlan(e.target.value as VendorPlanCode)}>
                {Object.values(VENDOR_PLANS).map((plan) => (
                  <option key={plan.code} value={plan.code}>
                    {plan.name} — {plan.credits} kredit · {formatRupiah(plan.priceIdr)}
                  </option>
                ))}
              </select>
              <input className="admin-input" style={{ marginTop: 8 }}
                placeholder="Alasan (wajib)" value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)} />
              <button className="admin-btn admin-btn-primary" style={{ marginTop: 8 }}
                disabled={busy !== null}
                onClick={() => act("grant", async () => {
                  const intent = `grant:${detail.user.userId}:${grantPlan}:${grantReason}`;
                  const payload = await postJson(`/api/admin/users/${detail.user.userId}/plan`, {
                    planCode: grantPlan,
                    reason: grantReason,
                    idempotencyKey: keyFor(intent),
                  });
                  delete actionKeys.current[intent];
                  setGrantReason("");
                  return `Plan ${grantPlan} diberikan. Saldo sekarang ${payload.balance}.`;
                })}>
                Beri Plan
              </button>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginTop: 20 }}>
            <div>
              <strong>Lot kredit</strong>
              {(detail.credit?.lots || []).map((lot) => (
                <p key={lot.id} className="admin-p">
                  {lot.planCode} ({lot.source}): {lot.creditsRemaining}/{lot.creditsTotal} · s.d. {formatDate(lot.expiresAt)}
                </p>
              ))}
              {(detail.credit?.lots || []).length === 0 && <p className="admin-p">Belum ada lot kredit.</p>}
              <strong style={{ display: "block", marginTop: 12 }}>Undangan</strong>
              {detail.invitations.map((inv) => (
                <p key={inv.id} className="admin-p">
                  /{inv.slug} · {inv.entitlementType}
                  {inv.packageCode ? ` (${inv.packageCode})` : ""} · aktif s.d. {formatDate(inv.expiresAt)}
                  {inv.deletedAt ? " · terhapus" : ""}
                </p>
              ))}
              {detail.invitations.length === 0 && <p className="admin-p">Belum ada undangan.</p>}
            </div>
            <div>
              <strong>Ledger kredit</strong>
              {detail.ledger.map((row) => (
                <p key={row.id} className="admin-p">
                  {row.delta > 0 ? `+${row.delta}` : row.delta} · {row.source}
                  {row.reason ? ` · ${row.reason}` : ""} · {formatDate(row.createdAt)}
                </p>
              ))}
              {detail.ledger.length === 0 && <p className="admin-p">Belum ada mutasi kredit.</p>}
              <strong style={{ display: "block", marginTop: 12 }}>Audit log</strong>
              {detail.audit.map((row) => (
                <p key={row.id} className="admin-p">
                  {row.action}
                  {row.reason ? ` · ${row.reason}` : ""} · {formatDate(row.createdAt)}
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
