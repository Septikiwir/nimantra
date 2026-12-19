import Link from "next/link";

/** 404 bermerek (B-07), bukan halaman bawaan Next. */
export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        background: "#f7f4ec",
        color: "#14213d",
      }}
    >
      <div style={{ maxWidth: 440, textAlign: "center" }}>
        <p style={{ fontWeight: 800, color: "#0156fc", margin: "0 0 8px" }}>404</p>
        <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Halaman tidak ditemukan</h1>
        <p style={{ lineHeight: 1.6, margin: "0 0 24px" }}>
          Tautan yang kamu buka mungkin sudah berubah atau undangannya sudah
          tidak aktif.
        </p>
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: 44,
            padding: "0 24px",
            borderRadius: 999,
            background: "#0156fc",
            color: "#fff",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}
