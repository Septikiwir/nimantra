"use client";

import { useEffect } from "react";

/** Boundary error global (B-07): halaman tidak lagi putih kosong. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[nimantra] page error", error.digest || error.message);
  }, [error]);

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        background: "#f7f4ec",
        color: "#14213d",
        fontFamily: "inherit",
      }}
    >
      <div style={{ maxWidth: 440, textAlign: "center" }}>
        <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Ada yang tidak beres</h1>
        <p style={{ lineHeight: 1.6, margin: "0 0 24px" }}>
          Halaman ini gagal dimuat. Coba lagi sebentar lagi — data undanganmu
          tidak berubah karena kesalahan ini.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            minHeight: 44,
            padding: "0 24px",
            borderRadius: 999,
            border: "none",
            background: "#0156fc",
            color: "#fff",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Coba Lagi
        </button>
      </div>
    </main>
  );
}
