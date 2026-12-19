"use client";

import React, { useCallback, useEffect, useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import {
  PERSONAL_PACKAGES,
  isPersonalPackageCode,
  type PersonalPackageCode,
} from "@/lib/plans";
import {
  canUpgradeToPackage,
  personalOrderSnapshot,
} from "@/lib/personal-package";

type OrderRow = {
  id: string;
  productType: string;
  productCode: string;
  amountIdr: number;
  paymentStatus: string;
  invitationId: string | null;
  consumedAt: string | null;
  createdAt: string;
};

type Entitlement = {
  orderId: string;
  packageCode: string;
  activeMonths: number | null;
  galleryMax: number | null;
  backgroundVideo: boolean | null;
};

export type PanelInvitation = {
  id: string;
  slug: string;
  entitlement_type?: string | null;
  package_code?: string | null;
  expires_at?: string | null;
};

function formatRupiah(value: number): string {
  return `Rp ${value.toLocaleString("id-ID")}`;
}
function formatDate(value: string | null | undefined): string {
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
 * Panel paket pribadi di dashboard member: beli paket, upgrade undangan
 * trial / paket lebih rendah (bayar selisih), hak paket siap pakai, dan
 * riwayat order. Harga tampil cerminan lib/plans.ts; snapshot order
 * selalu ditentukan server.
 */
export default function PersonalPackagePanel({
  invitations,
  onChanged,
}: {
  invitations: PanelInvitation[];
  onChanged: () => void;
}) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [targetId, setTargetId] = useState<string>("");
  const [intentPackage, setIntentPackage] = useState<string | null>(null);
  const [targetTouched, setTargetTouched] = useState(false);
  useEffect(() => {
    if (targetTouched) return;
    const trial = invitations.find((inv) => inv.entitlement_type === "trial");
    if (trial) setTargetId(trial.id);
  }, [invitations, targetTouched]);
  const checkoutKeys = React.useRef<Record<string, string>>({});

  const upgradeTargets = invitations.filter(
    (inv) =>
      inv.entitlement_type === "trial" ||
      (inv.entitlement_type === "personal_package" &&
        inv.package_code !== "premium")
  );
  const target = upgradeTargets.find((inv) => inv.id === targetId) || null;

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
      if (isPersonalPackageCode(me?.account?.signupIntent)) {
        setIntentPackage(me.account.signupIntent);
      }
      if (Array.isArray(me?.personalEntitlements)) {
        setEntitlements(me.personalEntitlements);
      }
      setSchemaMissing(
        Boolean(me?.personalSchemaMissing || orderPayload?.creditSchemaMissing)
      );
      if (Array.isArray(orderPayload?.orders)) {
        setOrders(
          orderPayload.orders.filter(
            (order: OrderRow) => order.productType === "personal_package"
          )
        );
      }
    } catch {
      setError("Gagal memuat paket dan order");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function buyPackage(packageCode: PersonalPackageCode, method: "xendit" | "manual_transfer" = "xendit") {
    const intentKey = `${packageCode}:${target?.id || "new"}:${method}`;
    checkoutKeys.current[intentKey] ||= `checkout-${crypto.randomUUID()}`;
    setBusy(intentKey);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          packageCode,
          paymentMethod: method,
          invitationId: target?.id || null,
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
        `Order ${PERSONAL_PACKAGES[packageCode].name} dibuat (${formatRupiah(payload.order.amountIdr)}). ` +
          (payload.paymentError
            ? `${payload.paymentError} Order tetap tercatat; selesaikan pembayaran manual atau coba tombol Bayar Xendit pada order.`
            : target
              ? "Selesaikan pembayaran manual; setelah admin utama mengonfirmasi, undangan yang sama langsung ter-upgrade dan RSVP & ucapan terbuka."
              : "Selesaikan pembayaran manual; setelah admin utama mengonfirmasi, paket siap dipakai membuat undangan.")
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

  if (loading) {
    return (
      <div className="admin-card" style={{ marginBottom: 20 }}>
        <div className="admin-skeleton h-6 w-48" aria-label="Memuat paket pribadi" />
      </div>
    );
  }

  const paidInvitations = invitations.filter(
    (inv) => inv.entitlement_type === "personal_package"
  );

  return (
    <div className="admin-card" style={{ marginBottom: 20 }}>
      <strong>Paket pribadi</strong>
      {schemaMissing ? (
        <p className="admin-p" style={{ marginTop: 6 }}>
          Fitur paket pribadi belum diaktifkan admin utama (SQL paket belum
          dijalankan).
        </p>
      ) : (
        <>
          {entitlements.length > 0 && (
            <p className="admin-p" style={{ marginTop: 6 }}>
              Paket siap pakai:{" "}
              <strong>
                {entitlements
                  .map(
                    (item) =>
                      PERSONAL_PACKAGES[
                        item.packageCode as PersonalPackageCode
                      ]?.name || item.packageCode
                  )
                  .join(", ")}
              </strong>
              . Buat undangan baru untuk memakainya; masa aktif berjalan sejak
              undangan dibuat.
            </p>
          )}
          {intentPackage && orders.length === 0 && entitlements.length === 0 && (
            <p className="admin-p" style={{ marginTop: 6 }}>
              Pilihan awalmu:{" "}
              <strong>
                {PERSONAL_PACKAGES[intentPackage as PersonalPackageCode].name}
              </strong>
              . Buat order di bawah, selesaikan pembayaran manual, lalu admin
              utama mengonfirmasi.
            </p>
          )}
          {paidInvitations.map((inv) => (
            <p className="admin-p" key={inv.id} style={{ marginTop: 6 }}>
              /{inv.slug}:{" "}
              <strong>
                {isPersonalPackageCode(inv.package_code)
                  ? PERSONAL_PACKAGES[inv.package_code].name
                  : inv.package_code}
              </strong>{" "}
              aktif sampai {formatDate(inv.expires_at)}.
            </p>
          ))}

          <div className="admin-form-group" style={{ marginTop: 14 }}>
            <label className="admin-label" htmlFor="personal-target">
              Paket ini untuk
            </label>
            <select
              id="personal-target"
              className="admin-input"
              value={targetId}
              onChange={(event) => { setTargetTouched(true); setTargetId(event.target.value); }}
            >
              <option value="">Undangan baru</option>
              {upgradeTargets.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  Upgrade /{inv.slug} (
                  {inv.entitlement_type === "trial"
                    ? "trial"
                    : isPersonalPackageCode(inv.package_code)
                      ? PERSONAL_PACKAGES[inv.package_code].name
                      : inv.package_code}
                  )
                </option>
              ))}
            </select>
            {target?.entitlement_type === "personal_package" && (
              <p className="admin-p" style={{ marginTop: 6 }}>
                Upgrade antar paket membayar selisih harga dan masa aktif
                dihitung ulang sejak pembayaran dikonfirmasi.
              </p>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
              gap: 10,
              marginTop: 14,
            }}
          >
            {Object.values(PERSONAL_PACKAGES).map((plan) => {
              const allowed =
                !target ||
                canUpgradeToPackage(
                  target.entitlement_type,
                  target.package_code,
                  plan.code
                );
              const snapshot = personalOrderSnapshot(
                plan.code,
                target?.entitlement_type === "personal_package"
                  ? target.package_code
                  : null
              );
              return (
                <div
                  key={plan.code}
                  style={{
                    border:
                      intentPackage === plan.code
                        ? "2px solid var(--color-admin-primary, #2563eb)"
                        : "1px solid var(--color-admin-border, #e2e8f0)",
                    borderRadius: 12,
                    padding: 12,
                    opacity: allowed ? 1 : 0.55,
                  }}
                >
                  <strong>{plan.name}</strong>
                  <p className="admin-p" style={{ margin: "4px 0" }}>
                    {formatRupiah(snapshot.amountIdr)}
                    {target?.entitlement_type === "personal_package"
                      ? " (selisih upgrade)"
                      : " sekali bayar"}
                  </p>
                  <p className="admin-p" style={{ margin: "4px 0" }}>
                    Aktif {plan.activeMonths} bulan · galeri {plan.galleryMax}{" "}
                    foto · musik, nama tamu, QRIS
                    {plan.backgroundVideo ? " · video" : " · tanpa video"}
                  </p>
                  <button
                    className="admin-btn admin-btn-primary"
                    disabled={busy !== null || !allowed}
                    onClick={() => buyPackage(plan.code, "xendit")}
                  >
                    {busy?.startsWith(plan.code)
                      ? "Menyiapkan pembayaran…"
                      : allowed
                        ? target
                          ? "Bayar Xendit, Upgrade Paket"
                          : "Bayar dengan Xendit"
                        : "Tidak Bisa Turun Paket"}
                  </button>
                  {allowed && (
                    <button
                      className="admin-btn admin-btn-ghost"
                      style={{ marginTop: 6 }}
                      disabled={busy !== null}
                      onClick={() => buyPackage(plan.code, "manual_transfer")}
                    >
                      Order Manual
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {orders.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <strong>Riwayat order paket</strong>
              {orders.slice(0, 8).map((order) => (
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
                    {PERSONAL_PACKAGES[order.productCode as PersonalPackageCode]
                      ?.name || order.productCode}{" "}
                    · {formatRupiah(order.amountIdr)} ·{" "}
                    {STATUS_LABEL[order.paymentStatus] || order.paymentStatus}
                    {order.invitationId ? " · upgrade undangan" : ""}
                    {order.paymentStatus === "paid" && !order.consumedAt
                      ? " · siap dipakai"
                      : ""}{" "}
                    · {formatDate(order.createdAt)}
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
