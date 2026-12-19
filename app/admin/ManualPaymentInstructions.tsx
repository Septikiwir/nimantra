"use client";

import React, { useState } from "react";
import { authHeaders } from "@/lib/client-auth";
import {
  manualPaymentReference,
  type ManualPaymentInstructions as Instructions,
} from "@/lib/manual-payment";
import { useToast } from "../Toast";

export type ManualOrder = {
  id: string;
  amountIdr: number;
  paymentMethod?: string | null;
  paymentStatus: string;
  expiresAt?: string | null;
  manualPaymentClaimedAt?: string | null;
};

export function formatDeadline(value: string | null | undefined): string {
  if (!value) return "—";
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value)) + " WIB"
  );
}

/**
 * Instruksi pembayaran manual order pending (Batch 3, member saja):
 * nominal persis, tujuan transfer dari env server (tidak dikarang),
 * referensi, deadline, langkah konfirmasi, dan tombol klaim
 * "sudah transfer" agar pembayaran tepat waktu tidak hangus.
 */
export default function ManualPaymentInstructions({
  order,
  instructions,
  productLabel,
  onChanged,
}: {
  order: ManualOrder;
  instructions: Instructions | null;
  productLabel: string;
  onChanged: () => void;
}) {
  const { showToast, toastNode } = useToast();
  const [busy, setBusy] = useState(false);
  const reference = manualPaymentReference(order.id);
  const claimed = Boolean(order.manualPaymentClaimedAt);
  const wa = instructions?.confirmationWhatsapp;
  const waText = encodeURIComponent(
    `Halo Nimantra, saya sudah transfer untuk ${productLabel} sebesar Rp ${order.amountIdr.toLocaleString("id-ID")} dengan referensi ${reference}. Mohon dikonfirmasi.`
  );

  async function claim() {
    setBusy(true);
    try {
      const response = await fetch(`/api/orders/${order.id}/manual-payment-claim`, {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ note: reference }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal menandai sudah transfer");
      showToast(
        "success",
        "Klaim transfer tercatat. Admin utama akan memeriksa dan mengonfirmasi pembayaranmu."
      );
      onChanged();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal menandai sudah transfer");
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", `${label} disalin.`);
    } catch {
      showToast("warning", `Salin manual ${label.toLowerCase()} ini: ${text}`);
    }
  }

  return (
    <div
      role="note"
      aria-label="Instruksi pembayaran manual"
      style={{
        marginTop: 8,
        padding: "12px 14px",
        borderRadius: 12,
        border: "1px solid var(--color-admin-border, #dbeafe)",
        background: "rgba(1, 86, 252, 0.05)",
        width: "100%",
      }}
    >
      {toastNode}
      <strong>Instruksi pembayaran manual</strong>
      <ol className="admin-p" style={{ margin: "8px 0 0", paddingLeft: 18, lineHeight: 1.7 }}>
        <li>
          Transfer tepat <strong>Rp {order.amountIdr.toLocaleString("id-ID")}</strong>
          {instructions?.configured ? (
            <>
              {" "}ke {instructions.bankName}{" "}
              <strong>{instructions.accountNumber}</strong> a.n.{" "}
              {instructions.accountHolder}.{" "}
              <button
                type="button"
                className="admin-btn admin-btn-ghost"
                style={{ minHeight: 44 }}
                onClick={() => copy(instructions.accountNumber || "", "Nomor tujuan")}
              >
                Salin nomor
              </button>
            </>
          ) : (
            <>
              {" "}— tujuan transfer belum diatur admin Nimantra di sistem.
              Jangan transfer ke nomor mana pun sebelum admin mengonfirmasi
              tujuan resminya kepadamu.
            </>
          )}
        </li>
        <li>
          Tulis berita transfer/referensi <strong>{reference}</strong>.{" "}
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            style={{ minHeight: 44 }}
            onClick={() => copy(reference, "Referensi")}
          >
            Salin referensi
          </button>
        </li>
        <li>
          Batas pembayaran: <strong>{formatDeadline(order.expiresAt)}</strong>.
          Jangan transfer setelah batas itu; order akan kedaluwarsa dan
          perlu dibuat ulang.
        </li>
        <li>
          Setelah transfer, tekan <strong>Sudah Transfer</strong> sebelum
          batas pembayaran agar order tidak kedaluwarsa otomatis, lalu
          admin utama memeriksa dan mengonfirmasi.
        </li>
      </ol>
      {instructions?.instructions && (
        <p className="admin-p" style={{ marginTop: 8 }}>{instructions.instructions}</p>
      )}
      {instructions?.qrisImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={instructions.qrisImageUrl}
          alt="QRIS pembayaran Nimantra"
          style={{ marginTop: 10, width: 200, maxWidth: "100%", borderRadius: 12 }}
        />
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
        {claimed ? (
          <span className="admin-p" role="status">
            Sudah ditandai transfer pada {formatDeadline(order.manualPaymentClaimedAt)}.
            Menunggu konfirmasi admin utama.
          </span>
        ) : (
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            style={{ minHeight: 44 }}
            disabled={busy}
            onClick={claim}
          >
            {busy ? "Mencatat…" : "Sudah Transfer"}
          </button>
        )}
        {wa && (
          <a
            className="admin-btn admin-btn-ghost"
            style={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}
            href={`https://wa.me/${wa}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Konfirmasi via WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
