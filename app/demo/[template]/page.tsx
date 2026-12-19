import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoInvitation } from "../../CatalogPreview";
import { isTemplateId, templateLabel } from "@/lib/templates";

export const metadata: Metadata = {
  title: "Demo Template — Nimantra",
  description:
    "Undangan contoh dengan data fiktif untuk merasakan tampilan dan animasi template Nimantra. RSVP dan ucapan pada demo tidak dikirim.",
  robots: { index: false, follow: false },
};

/**
 * Demo katalog: undangan contoh fiktif per template. Tidak pernah
 * menautkan undangan pelanggan sungguhan; mode pratinjau membuat
 * kiriman tamu mati dan amplop digital kosong.
 */
export default async function DemoPage({
  params,
}: {
  params: Promise<{ template: string }>;
}) {
  const { template } = await params;
  const version = template.toLowerCase();
  if (!isTemplateId(version)) notFound();
  return (
    <main aria-label={`Demo template ${templateLabel(version)}`} style={{ maxWidth: "none", width: "100%", margin: 0 }}>
      <DemoInvitation version={version} />
    </main>
  );
}
