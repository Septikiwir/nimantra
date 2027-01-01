"use client";

import { useState } from "react";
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
}: {
  version: string;
  content: LandingContent;
  noPhoto?: boolean;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <>
      <DemoInvitation
        key={`${version}:${noPhoto ? "nofoto" : "foto"}`}
        version={version}
        onOpenedChange={setOpened}
        noPhoto={noPhoto}
        demoMedia={content.demoMedia[version]}
      />
      {opened && (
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
