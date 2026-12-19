"use client";

/** Boundary terakhir bila root layout sendiri gagal render. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: "24px",
          background: "#f7f4ec",
          color: "#14213d",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ maxWidth: 440, textAlign: "center" }}>
          <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Ada yang tidak beres</h1>
          <p style={{ lineHeight: 1.6, margin: "0 0 24px" }}>
            Nimantra gagal dimuat. Coba lagi sebentar lagi.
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
      </body>
    </html>
  );
}
