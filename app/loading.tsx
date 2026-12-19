/** Loading global ringan (B-07) agar navigasi tidak terasa membeku. */
export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Memuat halaman"
      style={{
        minHeight: "60dvh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        color: "#475569",
      }}
    >
      <p role="status">Memuat…</p>
    </main>
  );
}
