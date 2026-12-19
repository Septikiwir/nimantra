"use client";

import React, { useCallback, useEffect, useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import { VENDOR_PLANS, type VendorPlanCode } from "@/lib/plans";

type CreditSummary = {
  available: number;
  expired: number;
  nextExpiryAt: string | null;
  nextExpiryCredits: number;
};

type OrderRow = {
  id: string;
  productCode: string;
  credits: number;
  amountIdr: number;
  paymentStatus: string;
  invitationId: string | null;
  createdAt: string;
};

function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu pembayaran",
  paid: "Lunas",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
  refunded: "Dikembalikan (refund)",
};

/**
 * Panel kredit vendor di dashboard: saldo, beli kredit (Xendit atau manual),
 * order terakhir, dan upgrade undangan trial memakai kredit.
 * Harga/kredit yang tampil hanya cerminan lib/plans.ts; snapshot order
 * selalu ditentukan server.
 */
export default function VendorCreditPanel({
  trialInvitationId,
  onChanged,
}: {
  trialInvitationId: string | null;
  onChanged: () => void;
}) {
  const [credit, setCredit] = useState<CreditSummary | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // Satu kunci per niat checkout: klik ganda / retry tidak menggandakan order.
  const checkoutKeys = React.useRef<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await authHeaders();
      const [meRes, ordersRes] = await Promise.all([
        fetch("/api/account/me", { headers }),
        fetch("/api/orders", { headers }),
      ]);
      const me = await meRes.json().catch(() => null);
      const orderPayload = await ordersRes.json().catch(() => null);
      if (me?.credit) setCredit(me.credit as CreditSummary);
      setSchemaMissing(Boolean(me?.creditSchemaMissing || orderPayload?.creditSchemaMissing));
      if (Array.isArray(orderPayload?.orders)) setOrders(orderPayload.orders);
    } catch {
      setError("Gagal memuat saldo kredit");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function buyCredit(planCode: VendorPlanCode, upgradeTrial: boolean, method: "xendit" | "manual_transfer" = "xendit") {
    const intentKey = `${planCode}:${upgradeTrial ? trialInvitationId : "topup"}:${method}`;
    checkoutKeys.current[intentKey] ||=
      `checkout-${crypto.randomUUID()}`;
    setBusy(intentKey);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          planCode,
          paymentMethod: method,
          invitationId: upgradeTrial ? trialInvitationId : null,
          idempotencyKey: checkoutKeys.current[intentKey],
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal membuat order");
      delete checkoutKeys.current[intentKey];
      if (payload.paymentUrl) {
        window.location.assign(payload.paymentUrl);
        return;
      }
      setMessage(
        `Order kredit ${VENDOR_PLANS[planCode].name} dibuat (${formatRupiah(payload.order.amountIdr)}). ` +
          (payload.paymentError
            ? `${payload.paymentError} Order tetap tercatat; selesaikan pembayaran manual atau coba tombol Bayar Xendit pada order.`
            : "Selesaikan pembayaran manual, lalu admin utama mengonfirmasi dan kredit langsung terbit.")
      );
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat order");
    } finally {
      setBusy(null);
    }
  }

  async function payOrder(orderId: string) {
    setBusy(orderId);
    setError("");
    try {
      const response = await fetch(`/api/orders/${orderId}/pay`, {
        method: "POST",
        headers: await authHeaders(),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal membuat tautan pembayaran");
      if (payload.paymentUrl) {
        window.location.assign(payload.paymentUrl);
        return;
      }
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat tautan pembayaran");
    } finally {
      setBusy(null);
    }
  }

  async function cancelOrder(orderId: string) {
    setBusy(orderId);
    setError("");
    try {
      const response = await fetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        headers: await authHeaders(),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal membatalkan order");
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan order");
    } finally {
      setBusy(null);
    }
  }

  async function upgradeTrial() {
    if (!trialInvitationId) return;
    setBusy("upgrade");
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/invitations/${trialInvitationId}/upgrade-vendor`,
        { method: "POST", headers: await authHeaders() }
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal upgrade trial");
      setMessage(
        "Undangan trial ter-upgrade: aktif 12 bulan, RSVP & ucapan terbuka, 1 kredit terpakai."
      );
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal upgrade trial");
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="admin-card" style={{ marginBottom: 20 }}>
        <div className="admin-skeleton h-6 w-48" aria-label="Memuat saldo kredit" />
      </div>
    );
  }

  return (
    <div className="admin-card" style={{ marginBottom: 20 }}>
      <strong>Kredit undangan</strong>
      {schemaMissing ? (
        <p className="admin-p" style={{ marginTop: 6 }}>
          Fitur kredit belum diaktifkan admin utama (SQL kredit belum dijalankan).
        </p>
      ) : (
        <>
          <p className="admin-p" style={{ marginTop: 6 }}>
            Sisa kredit: <strong>{credit?.available ?? 0} undangan</strong>
            {credit?.nextExpiryAt
              ? ` · ${credit.nextExpiryCredits} kredit terdekat kedaluwarsa ${formatDate(credit.nextExpiryAt)}`
              : ""}
            {credit && credit.expired > 0
              ? ` · ${credit.expired} kredit sudah kedaluwarsa`
              : ""}
            . Kredit berlaku 12 bulan sejak dibeli dan tidak hangus bulanan;
            setiap undangan klien aktif 12 bulan.
          </p>

          {trialInvitationId && (credit?.available ?? 0) > 0 && (
            <button
              className="admin-btn admin-btn-primary"
              style={{ marginTop: 10 }}
              disabled={busy !== null}
              onClick={upgradeTrial}
            >
              {busy === "upgrade"
                ? "Meng-upgrade…"
                : "Upgrade Undangan Trial (pakai 1 kredit)"}
            </button>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 10,
              marginTop: 14,
            }}
          >
            {Object.values(VENDOR_PLANS).map((plan) => (
              <div
                key={plan.code}
                style={{
                  border: "1px solid var(--color-admin-border, #e2e8f0)",
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <strong>{plan.name}</strong>
                <p className="admin-p" style={{ margin: "4px 0" }}>
                  {plan.credits} kredit · {formatRupiah(plan.priceIdr)}
                </p>
                <button
                  className="admin-btn admin-btn-primary"
                  disabled={busy !== null}
                  onClick={() => buyCredit(plan.code, Boolean(trialInvitationId), "xendit")}
                >
                  {busy?.startsWith(plan.code)
                    ? "Menyiapkan pembayaran…"
                    : trialInvitationId
                      ? "Bayar Xendit + Upgrade Trial"
                      : "Bayar dengan Xendit"}
                </button>
                <button
                  className="admin-btn admin-btn-ghost"
                  style={{ marginTop: 6 }}
                  disabled={busy !== null}
                  onClick={() => buyCredit(plan.code, Boolean(trialInvitationId), "manual_transfer")}
                >
                  Order Manual
                </button>
              </div>
            ))}
          </div>

          {orders.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <strong>Order terakhir</strong>
              {orders.slice(0, 5).map((order) => (
                <div
                  key={order.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                    padding: "6px 0",
                    borderBottom: "1px solid var(--color-admin-border, #e2e8f0)",
                  }}
                >
                  <span className="admin-p">
                    {VENDOR_PLANS[order.productCode as VendorPlanCode]?.name ||
                      order.productCode}{" "}
                    · {order.credits} kredit · {formatRupiah(order.amountIdr)} ·{" "}
                    {STATUS_LABEL[order.paymentStatus] || order.paymentStatus}
                    {order.invitationId ? " · termasuk upgrade trial" : ""}
                  </span>
                  {order.paymentStatus === "pending" && (
                    <span style={{ display: "flex", gap: 6 }}>
                      <button
                        className="admin-btn admin-btn-primary"
                        disabled={busy !== null}
                        onClick={() => payOrder(order.id)}
                      >
                        Bayar Xendit
                      </button>
                      <button
                        className="admin-btn admin-btn-ghost"
                        disabled={busy !== null}
                        onClick={() => cancelOrder(order.id)}
                      >
                        Batalkan
                      </button>
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {message && (
        <p className="admin-p" role="status" style={{ marginTop: 10 }}>
          {message}
        </p>
      )}
      {error && (
        <p className="admin-p" role="alert" style={{ marginTop: 10, color: "#dc2626" }}>
          {error}
        </p>
      )}
    </div>
  );
}
