"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  deriveWeddingPinFromDate,
  portalUrlsForInvitation,
} from "@/lib/guest-portal";

const noopSubscribe = () => () => {};

/**
 * Kartu informasi Portal Pengantin tanpa login (`tamu.<domain>/?id=<slug>`)
 * beserta PIN 6 digit otomatis (`DDMMYY`) dari Tanggal Acara (`YYYY-MM-DD`).
 */
export function PortalAccessCard({
  slug,
  coupleNames,
  eventDate,
  editHref,
}: {
  slug: string;
  coupleNames: string;
  eventDate?: string | null;
  editHref: string;
}) {
  const origin = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "https://nimantra.vercel.app"
  );
  const [copied, setCopied] = useState(false);

  const pin = deriveWeddingPinFromDate(eventDate);
  const { subdomainUrl, directUrl } = portalUrlsForInvitation(origin, slug);

  async function copyInfo() {
    const text =
      `Portal Pengantin — Kirim Tamu Undangan ${coupleNames}\n\n` +
      `Link: ${subdomainUrl}\n` +
      `Alternatif: ${directUrl}\n` +
      `PIN Masuk (6 digit tanggal nikah): ${pin || "(atur tanggal acara di admin)"}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback bila clipboard ditolak browser.
    }
  }

  return (
    <section
      className="admin-card admin-section-card"
      style={{ marginBottom: 20, background: "#f8fafc" }}
    >
      <div className="admin-guest-section-head">
        <div>
          <h2 className="admin-h2">Portal Pengantin (Tanpa Login Akun)</h2>
          <p className="admin-p">
            Bagikan tautan &amp; PIN ini ke pengantin agar mereka bisa menambah
            daftar tamu dan mengirim WhatsApp sendiri tanpa login admin/vendor.
          </p>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          disabled={!pin}
          onClick={copyInfo}
        >
          {copied ? "✓ Info Disalin" : "Salin Link & PIN"}
        </button>
      </div>

      {!pin ? (
        <div className="admin-alert error" role="alert" style={{ marginTop: 12 }}>
          <span>
            Tanggal Acara (format kalender) belum diisi pada undangan ini sehingga
            PIN 6 digit otomatis belum tersedia.
          </span>
          <Link href={`${editHref}#form-acara`} className="admin-btn admin-btn-ghost">
            Isi Tanggal Acara
          </Link>
        </div>
      ) : (
        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
          style={{ marginTop: 14 }}
        >
          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 12px",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b" }}>
              LINK SUBDOMAIN PORTAL
            </div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#0f172a",
                overflowWrap: "anywhere",
                marginTop: 4,
              }}
            >
              <a href={subdomainUrl} target="_blank" rel="noreferrer">
                {subdomainUrl}
              </a>
            </div>
          </div>

          <div
            style={{
              background: "#fff",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 12px",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b" }}>
              LINK ALTERNATIF DOMAIN UTAMA
            </div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#0f172a",
                overflowWrap: "anywhere",
                marginTop: 4,
              }}
            >
              <a href={directUrl} target="_blank" rel="noreferrer">
                {directUrl}
              </a>
            </div>
          </div>

          <div
            style={{
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              borderRadius: 12,
              padding: "10px 12px",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: "#065f46" }}>
              PIN OTOMATIS (TANGGAL NIKAH DDMMYY)
            </div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: "0.2em",
                color: "#047857",
                marginTop: 4,
              }}
            >
              {pin}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
