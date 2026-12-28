"use client";

import React, { useState, useSyncExternalStore } from "react";
import { portalUrlsForInvitation } from "@/lib/guest-portal";
import { SITE_URL } from "@/lib/site-url";

const noopSubscribe = () => () => {};

/**
 * Kartu informasi Portal Pengantin tanpa login & tanpa PIN (`tamu.<domain>/?id=<slug>`).
 */
export function PortalAccessCard({
  slug,
  coupleNames,
}: {
  slug: string;
  coupleNames: string;
}) {
  const origin = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => SITE_URL
  );
  const [copied, setCopied] = useState(false);

  const { subdomainUrl, directUrl } = portalUrlsForInvitation(origin, slug);

  async function copyInfo() {
    const text =
      `Portal Pengantin — Kirim Tamu Undangan ${coupleNames}\n\n` +
      `Link: ${subdomainUrl}\n` +
      `Alternatif: ${directUrl}`;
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
          <h2 className="admin-h2">Portal Pengantin (Tanpa Login &amp; Tanpa PIN)</h2>
          <p className="admin-p">
            Bagikan tautan ini ke pengantin agar mereka bisa langsung menambah nama
            tamu, mengatur pesan, dan mengirim undangan WhatsApp tanpa login akun
            atau PIN.
          </p>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          onClick={copyInfo}
        >
          {copied ? "✓ Link Disalin" : "Salin Link Portal"}
        </button>
      </div>

      <div
        className="grid grid-cols-1 md:grid-cols-2 gap-3"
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
      </div>
    </section>
  );
}
