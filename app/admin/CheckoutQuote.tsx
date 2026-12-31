"use client";

import React from "react";

export type Breakdown = {
  productType: string;
  productCode: string;
  subtotalIdr: number;
  prorataCreditIdr: number;
  payableBeforeDiscountIdr: number;
  discountIdr: number;
  totalIdr: number;
  couponCode: string | null;
  vendorConversion: boolean;
  quoteExpiresAt: string;
  personalProrata: {
    previousPackageCode: string;
    basisIdr: number;
    totalDays: number;
    remainingDays: number;
    remainingValueIdr: number;
    creditIdr: number;
    forfeitedIdr: number;
    expiresAt: string;
  } | null;
  vendorProrata: {
    currentPlanCode: string | null;
    creditsConverted: number;
    remainingValueIdr: number;
    creditIdr: number;
    forfeitedIdr: number;
    lots: {
      lotId: string;
      planCode: string;
      creditsConverted: number;
      creditsTotal: number;
      basisIdr: number;
      valueIdr: number;
      expiresAt: string;
    }[];
  } | null;
};

export function formatRupiah(value: number): string {
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        padding: "3px 0",
        fontWeight: strong ? 700 : 400,
      }}
    >
      <span>{label}</span>
      <span style={{ whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}

/**
 * Rincian checkout sebelum bayar: subtotal, kredit prorata (dengan
 * rumus/angka transparan), diskon kupon, total. Angka dari quote
 * server; order dibuat dengan hitung ulang atomik dan quote basi
 * ditolak, jadi rincian ini tidak bisa dimanipulasi dari browser.
 */
export default function CheckoutQuote({
  breakdown,
  member = false,
}: {
  breakdown: Breakdown;
  /** Permukaan member (/dashboard): latar biru muda + tabular-nums.
      Default lama persis untuk admin. */
  member?: boolean;
}) {
  const personal = breakdown.personalProrata;
  const vendor = breakdown.vendorProrata;
  return (
    <div
      role="status"
      aria-label="Rincian pembayaran"
      className={member ? "member-checkout-quote" : undefined}
      style={
        member
          ? undefined
          : {
              border: "1px solid var(--color-admin-border, #e2e8f0)",
              borderRadius: 10,
              padding: "10px 12px",
              marginTop: 10,
              fontSize: "0.875rem",
              background: "var(--color-admin-primary-50, #f0fdf4)",
            }
      }
    >
      <Row label="Subtotal harga paket" value={formatRupiah(breakdown.subtotalIdr)} />
      {breakdown.prorataCreditIdr > 0 && (
        <Row
          label="Kredit prorata nilai sisa"
          value={`− ${formatRupiah(breakdown.prorataCreditIdr)}`}
        />
      )}
      {breakdown.discountIdr > 0 && (
        <Row
          label={`Diskon kupon ${breakdown.couponCode || ""}`}
          value={`− ${formatRupiah(breakdown.discountIdr)}`}
        />
      )}
      <div style={{ borderTop: "1px solid var(--color-admin-border, #e2e8f0)", marginTop: 4, paddingTop: 4 }}>
        <Row label="Total bayar" value={formatRupiah(breakdown.totalIdr)} strong />
      </div>
      {personal && personal.creditIdr > 0 && (
        <p className="admin-p" style={{ marginTop: 6 }}>
          Prorata paket lama: sisa {personal.remainingDays} dari {personal.totalDays} hari ×
          basis {formatRupiah(personal.basisIdr)} = nilai sisa{" "}
          {formatRupiah(personal.remainingValueIdr)}
          {personal.forfeitedIdr > 0
            ? `, dibatasi harga paket baru (kelebihan ${formatRupiah(personal.forfeitedIdr)} tidak dikembalikan tunai)`
            : ""}
          . Masa aktif paket baru berjalan penuh sejak pembayaran terkonfirmasi
          {breakdown.totalIdr === 0 ? ", termasuk order Rp0 ini yang langsung aktif" : ""}.
        </p>
      )}
      {breakdown.vendorConversion && vendor && (
        <p className="admin-p" style={{ marginTop: 6 }}>
          Konversi kredit lama: {vendor.creditsConverted} kredit belum terpakai dari{" "}
          {vendor.lots.length} lot (nilai sisa {formatRupiah(vendor.remainingValueIdr)})
          {vendor.forfeitedIdr > 0
            ? `, dibatasi harga bundle tujuan (kelebihan ${formatRupiah(vendor.forfeitedIdr)} tidak dikembalikan tunai)`
            : ""}
          . Saat lunas, kredit lama ditarik dan lot bundle tujuan terbit penuh berlaku
          selamanya, jadi saldo tidak dobel.
        </p>
      )}
      <p className="admin-p" style={{ marginTop: 4 }}>
        Rincian berlaku 15 menit; bila saldo/nilai berubah, order ditolak dan rincian
        terbaru ditampilkan.
      </p>
    </div>
  );
}

/** Baris breakdown ringkas untuk riwayat order. */
export function orderBreakdownText(order: {
  subtotalIdr?: number | null;
  prorataCreditIdr?: number;
  discountIdr?: number;
  couponCode?: string | null;
  amountIdr: number;
}): string {
  const parts: string[] = [];
  if (order.subtotalIdr != null && order.subtotalIdr !== order.amountIdr) {
    parts.push(`subtotal ${formatRupiah(order.subtotalIdr)}`);
  }
  if (order.prorataCreditIdr) parts.push(`prorata −${formatRupiah(order.prorataCreditIdr)}`);
  if (order.discountIdr) {
    parts.push(`kupon ${order.couponCode || ""} −${formatRupiah(order.discountIdr)}`);
  }
  return parts.length > 0 ? ` (${parts.join(" · ")})` : "";
}
