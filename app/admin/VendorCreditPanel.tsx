"use client";

import React, { useCallback, useEffect, useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import { VENDOR_PLANS, type VendorPlanCode } from "@/lib/plans";
import CheckoutQuote, {
  orderBreakdownText,
  type Breakdown,
} from "./CheckoutQuote";
import { useToast } from "../Toast";
import ManualPaymentInstructions from "./ManualPaymentInstructions";
import type { ManualPaymentInstructions as ManualInstructions } from "@/lib/manual-payment";
import { isManualPaymentMethod } from "@/lib/manual-payment";

import {
  orderStatusChipClass,
  orderStatusLabel,
  vendorPlanFeatures,
} from "@/lib/member-plan-display";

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
  subtotalIdr?: number | null;
  prorataCreditIdr?: number;
  discountIdr?: number;
  couponCode?: string | null;
  paymentStatus: string;
  paymentMethod?: string | null;
  expiresAt?: string | null;
  manualPaymentClaimedAt?: string | null;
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
 * Panel kredit vendor di dashboard: saldo, beli kredit (Xendit atau
 * manual), upgrade bundle dengan konversi prorata kredit lama atau
 * top-up biasa, kode kupon, rincian quote sebelum bayar, order
 * terakhir, dan upgrade undangan trial memakai kredit. Snapshot order
 * selalu ditentukan server dan quote basi ditolak.
 */
export default function VendorCreditPanel({
  trialInvitationId,
  onChanged,
  member = false,
  currentPlanCode = null,
}: {
  trialInvitationId: string | null;
  onChanged: () => void;
  /** Permukaan member (/dashboard/kredit): kartu harga biru + toast.
      Default false = tampilan/perilaku admin lama persis. */
  member?: boolean;
  currentPlanCode?: string | null;
}) {
  const { showToast, toastNode } = useToast();
  const toast = (type: "success" | "error" | "warning", text: string) => {
    if (member) showToast(type, text);
  };
  const [credit, setCredit] = useState<CreditSummary | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [xenditEnabled, setXenditEnabled] = useState(false);
  const [manualPayment, setManualPayment] = useState<ManualInstructions | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [convertUpgrade, setConvertUpgrade] = useState(true);
  const [quotes, setQuotes] = useState<Record<string, Breakdown>>({});
  const [quoteBusy, setQuoteBusy] = useState<string | null>(null);
  const [couponError, setCouponError] = useState("");
  const [loadedPlanCode, setLoadedPlanCode] = useState<string | null>(null);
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
      if (me?.account?.currentPlanCode) setLoadedPlanCode(me.account.currentPlanCode);
      setSchemaMissing(Boolean(me?.creditSchemaMissing || orderPayload?.creditSchemaMissing));
      setXenditEnabled(orderPayload?.xenditEnabled === true);
      setManualPayment(orderPayload?.manualPayment ?? null);
      if (Array.isArray(orderPayload?.orders)) setOrders(orderPayload.orders);
    } catch {
      setError("Gagal memuat saldo kredit");
      toast("error", "Gagal memuat saldo kredit");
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
          couponCode: couponCode.trim() || null,
          vendorMode: convertUpgrade ? "upgrade" : "topup",
          expectedTotalIdr: quotes[planCode]?.totalIdr ?? null,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        if (payload?.code === "QUOTE_STALE" && payload?.breakdown) {
          setQuotes((prev) => ({ ...prev, [planCode]: payload.breakdown }));
        }
        throw new Error(payload?.error || "Gagal membuat order");
      }
      delete checkoutKeys.current[intentKey];
      if (payload.manualPayment) setManualPayment(payload.manualPayment);
      if (["expired", "cancelled", "rejected"].includes(payload.order?.paymentStatus)) {
        throw new Error("Order sebelumnya sudah kedaluwarsa/dibatalkan. Buat order baru untuk membayar.");
      }
      if (payload.paymentUrl) {
        toast("success", "Pembayaran Xendit siap — mengalihkan ke halaman bayar.");
        window.location.assign(payload.paymentUrl);
        return;
      }
      if (payload.paymentError) {
        toast("warning", "Order tercatat, tetapi tautan Xendit gagal disiapkan. Selesaikan manual atau coba tombol Bayar Xendit pada order.");
      } else {
        toast("success", `Order kredit ${VENDOR_PLANS[planCode].name} dibuat.`);
      }
      setMessage(
        `Order kredit ${VENDOR_PLANS[planCode].name} dibuat (${formatRupiah(payload.order.amountIdr)}). ` +
          (payload.paymentError
            ? `${payload.paymentError} Order tetap tercatat; selesaikan pembayaran manual atau coba tombol Bayar Xendit pada order.`
            : "Selesaikan pembayaran manual, lalu admin utama mengonfirmasi dan kredit langsung terbit.") +
          " Ikuti instruksi dan batas pembayaran pada order di bawah, lalu tandai Sudah Transfer sebelum batas itu."
      );
      await load();
      onChanged();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal membuat order";
      setError(text);
      if (/kupon|promo/i.test(text)) setCouponError(text);
      toast("error", `Checkout gagal: ${text}`);
    } finally {
      setBusy(null);
    }
  }

  async function fetchQuote(planCode: VendorPlanCode) {
    setQuoteBusy(planCode);
    setError("");
    setCouponError("");
    try {
      const response = await fetch("/api/orders/quote", {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          planCode,
          invitationId: trialInvitationId,
          couponCode: couponCode.trim() || null,
          vendorMode: convertUpgrade ? "upgrade" : "topup",
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal menghitung rincian");
      setQuotes((prev) => ({ ...prev, [planCode]: payload.breakdown }));
      setCouponError("");
      if (couponCode.trim()) {
        toast(
          payload.breakdown?.discountIdr > 0 ? "success" : "warning",
          payload.breakdown?.discountIdr > 0
            ? "Kode kupon valid dan diterapkan pada rincian."
            : "Kode kupon tidak memberi diskon pada rincian ini."
        );
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal menghitung rincian";
      setError(text);
      if (/kupon|promo/i.test(text)) setCouponError(text);
      toast("error", couponCode.trim() ? `Kode kupon tidak valid: ${text}` : text);
    } finally {
      setQuoteBusy(null);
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
        toast("success", "Pembayaran Xendit siap — mengalihkan ke halaman bayar.");
        window.location.assign(payload.paymentUrl);
        return;
      }
      toast("success", "Order diperbarui.");
      await load();
      onChanged();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal membuat tautan pembayaran";
      setError(text);
      toast("error", `Bayar Xendit gagal: ${text}`);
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
      toast("success", "Order dibatalkan.");
      await load();
      onChanged();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal membatalkan order";
      setError(text);
      toast("error", text);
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
      toast("success", "Undangan trial ter-upgrade. RSVP & ucapan terbuka, 1 kredit terpakai.");
      await load();
      onChanged();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal upgrade trial";
      setError(text);
      toast("error", `Upgrade trial gagal: ${text}`);
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div className={member ? "admin-card member-price-panel" : "admin-card"} style={{ marginBottom: 20 }} aria-busy="true">
        <div className="admin-skeleton h-6 w-48" role="status" aria-label="Memuat saldo kredit" />
      </div>
    );
  }

  const effectivePlanCode = currentPlanCode || loadedPlanCode;
  return (
    <div className={member ? "admin-card member-price-panel" : "admin-card"} style={{ marginBottom: 20 }}>
      {member && toastNode}
      <strong className={member ? "member-panel-title" : undefined} role={member ? "heading" : undefined} aria-level={member ? 2 : undefined}>
        {member ? "Kredit Vendor" : "Kredit undangan"}
      </strong>
      {member && !schemaMissing && (
        <div className="member-credit-hero" role="status">
          <div>
            <span className="member-credit-eyebrow">Saldo kredit</span>
            <strong className="member-credit-balance">{credit?.available ?? 0} kredit</strong>
            <span className="member-credit-sub">
              {credit?.nextExpiryAt
                ? `Lot terdekat: ${credit.nextExpiryCredits} kredit kedaluwarsa ${formatDate(credit.nextExpiryAt)}`
                : "Belum ada lot kredit aktif"}
              {effectivePlanCode
                ? ` · Paket Vendor saat ini: ${VENDOR_PLANS[effectivePlanCode as VendorPlanCode]?.name || effectivePlanCode}`
                : ""}
            </span>
          </div>
          <span className="member-credit-note">
            1 kredit = 1 undangan klien aktif 12 bulan. Kredit berlaku 12
            bulan sejak dibeli, tidak hangus bulanan.
          </span>
        </div>
      )}
      {schemaMissing ? (
        <p className="admin-p" style={{ marginTop: 6 }}>
          {member
            ? "Fitur kredit belum aktif. Hubungi admin Nimantra untuk mengaktifkannya."
            : "Fitur kredit belum diaktifkan admin utama (SQL kredit belum dijalankan)."}
        </p>
      ) : (
        <>
          {/* Member: hero saldo di atas sudah merangkum; paragraf ini
              hanya untuk permukaan lama dan catatan kredit kedaluwarsa. */}
          {member && credit && credit.expired > 0 && (
            <p className="admin-p" style={{ marginTop: 6 }}>
              {credit.expired} kredit sudah kedaluwarsa dan tidak bisa dipakai lagi.
            </p>
          )}
          {!member && (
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
          )}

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

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 14, alignItems: "end" }}>
            <div className="admin-form-group" style={{ flex: "1 1 220px", maxWidth: 340 }}>
              <label className="admin-label" htmlFor="vendor-coupon">
                Kode kupon (opsional)
              </label>
              <input
                id="vendor-coupon"
                className="admin-input"
                value={couponCode}
                onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); setQuotes({}); setCouponError(""); }}
                placeholder="Contoh: VENDOR10"
                autoComplete="off"
                aria-invalid={member && couponError ? true : undefined}
                aria-describedby={member && couponError ? "vendor-coupon-error" : undefined}
              />
              {member && couponError && (
                <p id="vendor-coupon-error" className="member-field-warning" role="alert">
                  {couponError}
                </p>
              )}
            </div>
            <label className="admin-p" style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 44 }}>
              <input
                type="checkbox"
                checked={convertUpgrade}
                onChange={(event) => { setConvertUpgrade(event.target.checked); setQuotes({}); }}
              />
              Upgrade paket: nilai sisa kredit lama dikonversi jadi potongan
              (paket sama/lebih kecil tetap top up biasa)
            </label>
          </div>
          <p className="admin-p" style={{ marginTop: 4 }}>
            Satu kode kupon per order, dihitung setelah prorata. Klik Lihat
            Rincian pada paket tujuan sebelum bayar.
          </p>

          <div
            className={member ? "member-price-grid member-price-grid-4" : undefined}
            style={
              member
                ? undefined
                : {
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: 10,
                    marginTop: 14,
                  }
            }
          >
            {Object.values(VENDOR_PLANS).map((plan) => (
              <div
                key={plan.code}
                className={
                  member
                    ? `member-price-card${effectivePlanCode === plan.code ? " member-price-card-current" : ""}`
                    : undefined
                }
                style={
                  member
                    ? undefined
                    : {
                        border: "1px solid var(--color-admin-border, #e2e8f0)",
                        borderRadius: 12,
                        padding: 12,
                      }
                }
              >
                {member && effectivePlanCode === plan.code && (
                  <span className="member-price-badge">Paket Vendor saat ini</span>
                )}
                <strong className={member ? "member-price-name" : undefined}>{plan.name}</strong>
                <p className={member ? "member-price-amount" : "admin-p"} style={member ? undefined : { margin: "4px 0" }}>
                  {member ? formatRupiah(plan.priceIdr) : `${plan.credits} kredit · ${formatRupiah(plan.priceIdr)}`}
                  {member && <span className="member-price-note"> {plan.credits} kredit</span>}
                </p>
                {member && (
                  <ul className="member-price-features">
                    {vendorPlanFeatures(plan.code).map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                )}
                <button
                  className="admin-btn admin-btn-ghost"
                  style={{ marginBottom: 6 }}
                  disabled={quoteBusy !== null}
                  onClick={() => fetchQuote(plan.code)}
                >
                  {quoteBusy === plan.code ? "Menghitung…" : "Lihat Rincian"}
                </button>
                {quotes[plan.code] && <CheckoutQuote breakdown={quotes[plan.code]} member={member} />}
                {xenditEnabled && (
                <button
                  className="admin-btn admin-btn-primary"
                  style={{ marginTop: 8 }}
                  disabled={busy !== null}
                  onClick={() => buyCredit(plan.code, Boolean(trialInvitationId), "xendit")}
                >
                  {busy?.startsWith(plan.code)
                    ? "Menyiapkan pembayaran…"
                    : trialInvitationId
                      ? "Bayar Xendit + Upgrade Trial"
                      : "Bayar dengan Xendit"}
                </button>
                )}
                <button
                  className={xenditEnabled ? "admin-btn admin-btn-ghost" : "admin-btn admin-btn-primary"}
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
              <strong role={member ? "heading" : undefined} aria-level={member ? 3 : undefined}>Order terakhir</strong>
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
                    · {order.credits} kredit · {formatRupiah(order.amountIdr)}
                    {orderBreakdownText(order)} ·{" "}
                    {member ? (
                      <span className={orderStatusChipClass(order.paymentStatus)}>
                        {orderStatusLabel(order.paymentStatus)}
                      </span>
                    ) : (
                      STATUS_LABEL[order.paymentStatus] || order.paymentStatus
                    )}
                    {order.invitationId ? " · termasuk upgrade trial" : ""}
                  </span>
                  {member && order.paymentStatus === "pending" && isManualPaymentMethod(order.paymentMethod) && (
                    <ManualPaymentInstructions
                      order={order}
                      instructions={manualPayment}
                      productLabel={VENDOR_PLANS[order.productCode as VendorPlanCode]?.name || order.productCode}
                      onChanged={() => { void load(); onChanged(); }}
                    />
                  )}
                  {order.paymentStatus === "pending" && (
                    <span style={{ display: "flex", gap: 6 }}>
                      {xenditEnabled && (
                        <button
                          className="admin-btn admin-btn-primary"
                          disabled={busy !== null}
                          onClick={() => payOrder(order.id)}
                        >
                          Bayar Xendit
                        </button>
                      )}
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
