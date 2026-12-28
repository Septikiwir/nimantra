"use client";

/**
 * Kode QR check-in tamu, dimuat dynamic saat dibutuhkan (Lighthouse
 * Tahap 4). QR hanya tampil di modal kartu tamu setelah tombol QR
 * ditekan, jauh setelah cover dibuka — library qrcode.react tidak
 * boleh ikut bundle awal undangan/demo. Chunk dimuat saat komponen
 * pertama dirender (modal dibuka); selama menunggu, placeholder
 * kosong berukuran persis sama dengan QR-nya agar kartu tidak
 * bergeser (anti-CLS). Tampilan settled identik.
 */

import { useEffect, useState, type ComponentType } from "react";

type QrProps = {
  value: string;
  size: number;
  level?: "L" | "M" | "Q" | "H";
};

export default function LazyQrCode({ value, size, level }: QrProps) {
  const [QrCode, setQrCode] = useState<ComponentType<QrProps> | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("qrcode.react")
      .then((m) => {
        if (!cancelled) setQrCode(() => m.QRCodeSVG);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!QrCode) {
    return (
      <div
        style={{ width: size, height: size }}
        aria-hidden="true"
        data-lazy-qr-placeholder="true"
      />
    );
  }
  return <QrCode value={value} size={size} level={level} />;
}
