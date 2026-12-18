"use client";

import React, { useEffect, useState } from "react";

/**
 * Pembungkus halaman tamu untuk undangan trial.
 *
 * - Tanda trial selalu terlihat.
 * - Nama tamu di opening tidak ditampilkan: parameter ?to= dibuang dari
 *   URL sebelum template dirender, karena template (termasuk V1–V4 yang
 *   tidak boleh diubah) membaca nama tamu dari URL saat mount.
 * - Form RSVP/ucapan tidak bisa dikirim dari UI: submit dicegat di fase
 *   capture dan tamu diberi tahu. API server juga menolak, jadi ini
 *   bukan satu-satunya penjaga.
 */
export default function TrialGuestShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    let changed = false;
    for (const param of ["to", "guest", "nama"]) {
      if (url.searchParams.has(param)) {
        url.searchParams.delete(param);
        changed = true;
      }
    }
    if (changed) {
      window.history.replaceState(null, "", url.toString());
    }
    setReady(true);
  }, []);

  function blockSubmit(event: React.FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    setNotice(true);
  }

  return (
    <div onSubmitCapture={blockSubmit}>
      <div
        role="note"
        style={{
          position: "fixed",
          top: 12,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 9999,
          background: "rgba(1, 86, 252, 0.95)",
          color: "#fff",
          fontFamily: "sans-serif",
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: "0.04em",
          padding: "6px 14px",
          borderRadius: 999,
          boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
          pointerEvents: "none",
          whiteSpace: "nowrap",
        }}
      >
        Undangan Trial · RSVP &amp; ucapan belum dibuka
      </div>
      {notice && (
        <div
          role="alert"
          style={{
            position: "fixed",
            bottom: 20,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            background: "#111827",
            color: "#fff",
            fontFamily: "sans-serif",
            fontSize: 14,
            padding: "12px 18px",
            borderRadius: 12,
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            maxWidth: "calc(100vw - 32px)",
            textAlign: "center",
          }}
        >
          RSVP dan ucapan belum dibuka pada undangan trial ini.
          <button
            type="button"
            onClick={() => setNotice(false)}
            style={{
              marginLeft: 12,
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.5)",
              color: "#fff",
              borderRadius: 8,
              padding: "2px 10px",
              cursor: "pointer",
            }}
          >
            Tutup
          </button>
        </div>
      )}
      {ready ? (
        children
      ) : (
        <div
          style={{
            minHeight: "100dvh",
            display: "grid",
            placeItems: "center",
            fontFamily: "sans-serif",
            color: "#334155",
          }}
        >
          Memuat undangan…
        </div>
      )}
    </div>
  );
}
