"use client";

import React, { useCallback, useEffect, useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import { PERSONAL_PACKAGES, VENDOR_PLANS } from "@/lib/plans";
import { formatRupiah } from "../CheckoutQuote";
import { useToast } from "../../Toast";

type Coupon = {
  id: string;
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  scope: "all" | "personal" | "vendor";
  productCodes: string[];
  minSpendIdr: number;
  maxDiscountIdr: number | null;
  startsAt: string | null;
  endsAt: string | null;
  totalQuota: number | null;
  perAccountQuota: number | null;
  isActive: boolean;
  internalNote: string | null;
  quotaUsed: number;
  redemptionCounts: Record<string, number>;
};

type Redemption = {
  id: string;
  couponCode: string | null;
  orderId: string;
  buyer: string | null;
  status: string;
  discountIdr: number;
  createdAt: string;
};

type AuditRow = { id: string; couponCode: string | null; action: string; createdAt: string };

const SCOPE_LABEL: Record<string, string> = {
  all: "Semua produk",
  personal: "Paket pribadi",
  vendor: "Kredit vendor",
};
const STATUS_LABEL: Record<string, string> = {
  reserved: "Reservasi (order pending)",
  consumed: "Terpakai (lunas)",
  released: "Dilepas (batal/kedaluwarsa)",
  refunded: "Refund penuh (kuota tetap terpakai)",
};

function formatWib(value: string | null): string {
  if (!value) return "—";
  return `${new Date(value).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

/** Nilai datetime-local ditafsirkan sebagai waktu WIB (UTC+7). */
function wibInputToIso(value: string): string | null {
  if (!value) return null;
  return new Date(`${value}:00+07:00`).toISOString();
}
function isoToWibInput(value: string | null): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

const emptyForm = {
  code: "",
  discountType: "percent" as "percent" | "fixed",
  discountValue: "10",
  scope: "all" as "all" | "personal" | "vendor",
  productCodes: [] as string[],
  minSpendIdr: "",
  maxDiscountIdr: "",
  startsAt: "",
  endsAt: "",
  totalQuota: "",
  perAccountQuota: "",
  isActive: true,
  internalNote: "",
};

/**
 * Halaman promo (Admin Utama & Admin Website): CRUD kupon, redemption,
 * dan audit. Operator/staf/member/impersonasi tidak bisa membuka
 * halaman ini (guard layout + API requireWebsiteOrSuperAdmin). Tidak ada kupon dummy.
 */
export default function AdminPromoPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const { showToast } = useToast();
  useEffect(() => { if (message) showToast("success", message); }, [message, showToast]);
  useEffect(() => { if (error) showToast("error", error); }, [error, showToast]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/promo", {
        headers: await authHeaders(),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal memuat kupon");
      setCoupons(payload.coupons || []);
      setRedemptions(payload.redemptions || []);
      setAudit(payload.audit || []);
      setSchemaMissing(Boolean(payload.promoSchemaMissing));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat kupon");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(coupon: Coupon) {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue),
      scope: coupon.scope,
      productCodes: coupon.productCodes,
      minSpendIdr: coupon.minSpendIdr ? String(coupon.minSpendIdr) : "",
      maxDiscountIdr: coupon.maxDiscountIdr ? String(coupon.maxDiscountIdr) : "",
      startsAt: isoToWibInput(coupon.startsAt),
      endsAt: isoToWibInput(coupon.endsAt),
      totalQuota: coupon.totalQuota ? String(coupon.totalQuota) : "",
      perAccountQuota: coupon.perAccountQuota ? String(coupon.perAccountQuota) : "",
      isActive: coupon.isActive,
      internalNote: coupon.internalNote || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const numberOrNull = (value: string) => (value.trim() ? Number(value) : null);
    try {
      const response = await fetch(
        editingId ? `/api/admin/promo/${editingId}` : "/api/admin/promo",
        {
          method: editingId ? "PATCH" : "POST",
          headers: await authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({
            code: form.code,
            discountType: form.discountType,
            discountValue: Number(form.discountValue),
            scope: form.scope,
            productCodes: form.productCodes,
            minSpendIdr: numberOrNull(form.minSpendIdr),
            maxDiscountIdr: numberOrNull(form.maxDiscountIdr),
            startsAt: wibInputToIso(form.startsAt),
            endsAt: wibInputToIso(form.endsAt),
            totalQuota: numberOrNull(form.totalQuota),
            perAccountQuota: numberOrNull(form.perAccountQuota),
            isActive: form.isActive,
            internalNote: form.internalNote || null,
          }),
        }
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal menyimpan kupon");
      setMessage(
        editingId
          ? `Kupon ${payload.coupon.code} diperbarui dan tercatat di audit.`
          : `Kupon ${payload.coupon.code} dibuat dan tercatat di audit.`
      );
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kupon");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(coupon: Coupon) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/promo/${coupon.id}`, {
        method: "PATCH",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ ...coupon, isActive: !coupon.isActive }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal mengubah kupon");
      setMessage(
        coupon.isActive
          ? `Kupon ${coupon.code} dinonaktifkan. Reservasi order pending tetap dihormati sampai selesai.`
          : `Kupon ${coupon.code} diaktifkan kembali.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah kupon");
    } finally {
      setBusy(false);
    }
  }

  const productOptions =
    form.scope === "personal"
      ? Object.values(PERSONAL_PACKAGES).map((p) => ({ code: p.code, name: p.name }))
      : form.scope === "vendor"
        ? Object.values(VENDOR_PLANS).map((p) => ({ code: p.code, name: `Kredit ${p.name}` }))
        : [
            ...Object.values(PERSONAL_PACKAGES).map((p) => ({ code: p.code, name: p.name })),
            ...Object.values(VENDOR_PLANS).map((p) => ({ code: p.code, name: `Kredit ${p.name}` })),
          ];

  if (loading) {
    return (
      <div className="admin-card">
        <div className="admin-skeleton h-6 w-48" aria-label="Memuat promo" />
      </div>
    );
  }

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-h1">Promo &amp; Kupon</h1>
          <p className="admin-p">Buat dan kelola kupon diskon paket pribadi dan kredit vendor.</p>
        </div>
      </div>
      <div className="admin-card" style={{ marginBottom: 16 }}>
        <strong>{editingId ? "Ubah kupon promo" : "Buat kupon promo"}</strong>
        <p className="admin-p" style={{ marginTop: 6 }}>
          Khusus admin utama. Kode tidak peka huruf besar/kecil dan unik.
          Diskon dihitung atas sisa bayar setelah prorata, satu kode per
          order, tidak berlaku order Rp0/pemberian manual. Masa berlaku
          memakai waktu WIB. Kuota dihitung dari reservasi order pending,
          pemakaian lunas, dan refund penuh.
        </p>
        {schemaMissing ? (
          <p className="admin-p" role="alert" style={{ marginTop: 10, color: "#dc2626" }}>
            Fitur promo belum diaktifkan. Jalankan
            supabase/stage7_promo_prorata.sql di Supabase SQL Editor.
          </p>
        ) : (
          <form onSubmit={submit} style={{ marginTop: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, alignItems: "end" }}>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-code">Kode kupon</label>
                <input id="promo-code" className="admin-input" required value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="HEMAT10" autoComplete="off" />
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-type">Tipe diskon</label>
                <select id="promo-type" className="admin-input" value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value as "percent" | "fixed" })}>
                  <option value="percent">Persen (%)</option>
                  <option value="fixed">Nominal (Rp)</option>
                </select>
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-value">
                  Nilai diskon {form.discountType === "percent" ? "(1-100%)" : "(Rp)"}
                </label>
                <input id="promo-value" className="admin-input" required type="number" min={1}
                  max={form.discountType === "percent" ? 100 : undefined}
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: e.target.value })} />
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-scope">Berlaku untuk</label>
                <select id="promo-scope" className="admin-input" value={form.scope}
                  onChange={(e) => setForm({ ...form, scope: e.target.value as Coupon["scope"], productCodes: [] })}>
                  <option value="all">Semua produk</option>
                  <option value="personal">Paket pribadi</option>
                  <option value="vendor">Kredit vendor</option>
                </select>
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-min">Minimum sisa bayar (Rp, opsional)</label>
                <input id="promo-min" className="admin-input" type="number" min={0}
                  value={form.minSpendIdr}
                  onChange={(e) => setForm({ ...form, minSpendIdr: e.target.value })} />
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-max">Maksimum diskon (Rp, opsional)</label>
                <input id="promo-max" className="admin-input" type="number" min={0}
                  value={form.maxDiscountIdr}
                  onChange={(e) => setForm({ ...form, maxDiscountIdr: e.target.value })} />
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-start">Mulai (WIB, opsional)</label>
                <input id="promo-start" className="admin-input" type="datetime-local"
                  value={form.startsAt}
                  onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-end">Berakhir (WIB, opsional)</label>
                <input id="promo-end" className="admin-input" type="datetime-local"
                  value={form.endsAt}
                  onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-quota">Kuota total (opsional)</label>
                <input id="promo-quota" className="admin-input" type="number" min={1}
                  value={form.totalQuota}
                  onChange={(e) => setForm({ ...form, totalQuota: e.target.value })} />
              </div>
              <div className="admin-form-group">
                <label className="admin-label" htmlFor="promo-quota-account">Kuota per akun (opsional)</label>
                <input id="promo-quota-account" className="admin-input" type="number" min={1}
                  value={form.perAccountQuota}
                  onChange={(e) => setForm({ ...form, perAccountQuota: e.target.value })} />
              </div>
            </div>
            <div className="admin-form-group" style={{ marginTop: 12 }}>
              <span className="admin-label">Produk spesifik (kosong = semua dalam scope)</span>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 6 }}>
                {productOptions.map((option) => (
                  <label key={option.code} className="admin-p" style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 44 }}>
                    <input type="checkbox"
                      checked={form.productCodes.includes(option.code)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          productCodes: e.target.checked
                            ? [...form.productCodes, option.code]
                            : form.productCodes.filter((c) => c !== option.code),
                        })
                      } />
                    {option.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="admin-form-group" style={{ marginTop: 8 }}>
              <label className="admin-label" htmlFor="promo-note">Catatan internal (tidak tampil ke pembeli)</label>
              <input id="promo-note" className="admin-input" value={form.internalNote}
                onChange={(e) => setForm({ ...form, internalNote: e.target.value })}
                placeholder="Contoh: kampanye vendor mitra Juli" />
            </div>
            <label className="admin-p" style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 44, marginTop: 8 }}>
              <input type="checkbox" checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Kupon aktif
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <button className="admin-btn admin-btn-primary" disabled={busy} type="submit">
                {busy ? "Menyimpan…" : editingId ? "Simpan Perubahan" : "Buat Kupon"}
              </button>
              {editingId && (
                <button className="admin-btn admin-btn-ghost" disabled={busy} type="button"
                  onClick={() => { setEditingId(null); setForm(emptyForm); }}>
                  Batal Ubah
                </button>
              )}
            </div>
          </form>
        )}
        {message && <p className="admin-p" role="status" style={{ marginTop: 10 }}>{message}</p>}
        {error && <p className="admin-p" role="alert" style={{ marginTop: 10, color: "#dc2626" }}>{error}</p>}
      </div>

      <div className="admin-card" style={{ marginBottom: 16 }}>
        <strong>Kupon ({coupons.length})</strong>
        {coupons.length === 0 && (
          <p className="admin-p" style={{ marginTop: 6 }}>
            Belum ada kupon. Buat kupon pertama lewat formulir di atas.
          </p>
        )}
        {coupons.map((coupon) => (
          <div key={coupon.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "10px 0", borderBottom: "1px solid var(--color-admin-border, #e2e8f0)" }}>
            <span className="admin-p">
              <strong>{coupon.code}</strong> ·{" "}
              {coupon.discountType === "percent"
                ? `${coupon.discountValue}%`
                : formatRupiah(coupon.discountValue)}{" "}
              · {SCOPE_LABEL[coupon.scope]}
              {coupon.productCodes.length > 0 ? ` (${coupon.productCodes.join(", ")})` : ""}
              {coupon.minSpendIdr > 0 ? ` · min sisa bayar ${formatRupiah(coupon.minSpendIdr)}` : ""}
              {coupon.maxDiscountIdr ? ` · maks diskon ${formatRupiah(coupon.maxDiscountIdr)}` : ""}
              <br />
              {formatWib(coupon.startsAt)} s.d. {formatWib(coupon.endsAt)} · kuota terpakai{" "}
              {coupon.quotaUsed}
              {coupon.totalQuota ? `/${coupon.totalQuota}` : " (tanpa batas total)"}
              {coupon.perAccountQuota ? ` · maks ${coupon.perAccountQuota}/akun` : ""} ·{" "}
              {coupon.isActive ? "aktif" : "nonaktif"}
              {coupon.internalNote ? ` · catatan: ${coupon.internalNote}` : ""}
            </span>
            <span style={{ display: "flex", gap: 8, alignItems: "start" }}>
              <button className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => startEdit(coupon)}>
                Ubah
              </button>
              <button className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => toggleActive(coupon)}>
                {coupon.isActive ? "Nonaktifkan" : "Aktifkan"}
              </button>
            </span>
          </div>
        ))}
      </div>

      <div className="admin-card" style={{ marginBottom: 16 }}>
        <strong>Redemption terakhir ({redemptions.length})</strong>
        {redemptions.length === 0 && <p className="admin-p" style={{ marginTop: 6 }}>Belum ada pemakaian kupon.</p>}
        {redemptions.map((row) => (
          <p key={row.id} className="admin-p" style={{ padding: "4px 0" }}>
            {row.couponCode || "—"} · {row.buyer || "pembeli"} · diskon {formatRupiah(row.discountIdr)} ·{" "}
            {STATUS_LABEL[row.status] || row.status} · {formatWib(row.createdAt)} · order{" "}
            {row.orderId.slice(0, 8)}
          </p>
        ))}
      </div>

      <div className="admin-card">
        <strong>Audit promo terakhir</strong>
        {audit.length === 0 && <p className="admin-p" style={{ marginTop: 6 }}>Belum ada audit promo.</p>}
        {audit.map((row) => (
          <p key={row.id} className="admin-p" style={{ padding: "4px 0" }}>
            {row.action} · {row.couponCode || "—"} · {formatWib(row.createdAt)}
          </p>
        ))}
      </div>
    </div>
  );
}
