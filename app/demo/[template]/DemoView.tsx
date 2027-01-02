"use client";

import { useEffect, useState } from "react";
import type { LandingContent } from "@/lib/landing-content";
import { DemoInvitation } from "../../CatalogPreview";
import LazyFloatingWhatsapp from "../../LazyFloatingWhatsapp";

/**
 * Wrapper demo interaktif: menyembunyikan tombol WhatsApp melayang selama
 * cover undangan masih tertutup (`opened === false`), lalu menampilkan versi
 * ikon WhatsApp saja tanpa panel chat setelah tamu menekan Buka Undangan.
 */
export default function DemoView({
  version,
  content,
  noPhoto = false,
  recordMode = false,
}: {
  version: string;
  content: LandingContent;
  noPhoto?: boolean;
  /**
   * Mode Rekam (token admin sah): floating WhatsApp dan pill demo
   * tidak dirender agar tidak masuk video promosi. Tombol musik tema
   * tetap tampil sesuai keputusan pemilik. Demo publik tidak berubah.
   */
  recordMode?: boolean;
}) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!recordMode) return;
    // Sinyal siap untuk skrip perekam: font selesai dan gambar yang
    // sudah ada di DOM selesai di-decode (maksimal tunggu 8 detik),
    // supaya frame pertama bukan cover abu-abu/foto belum termuat.
    let cancelled = false;
    const w = window as unknown as Record<string, unknown>;
    w.__ULEMIKA_RECORD_READY__ = false;
    const timeout = new Promise((resolve) => setTimeout(resolve, 8000));
    // Hanya gambar yang sudah termuat; decode paksa semua gambar
    // bisa membebani perekam pada tema bergaleri besar.
    const images = Array.from(document.images)
      .filter((img) => img.complete && img.naturalWidth > 0)
      .slice(0, 12)
      .map((img) => img.decode().catch(() => undefined));
    Promise.race([
      Promise.all([document.fonts.ready, ...images]),
      timeout,
    ]).then(() => {
      if (!cancelled) w.__ULEMIKA_RECORD_READY__ = true;
    });
    return () => {
      cancelled = true;
    };
  }, [recordMode]);

  return (
    <>
      <DemoInvitation
        key={`${version}:${noPhoto ? "nofoto" : "foto"}`}
        version={version}
        onOpenedChange={setOpened}
        noPhoto={noPhoto}
        demoMedia={content.demoMedia[version]}
        hideDemoPill={recordMode}
      />
      {recordMode && (
        <style>{`html{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}`}</style>
      )}
      {opened && !recordMode && (
        <LazyFloatingWhatsapp
          content={content}
          lifted
          iconOnly
          disablePanel
          columnAligned
        />
      )}
    </>
  );
}
