import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoInvitation } from "../../CatalogPreview";
import { FloatingWhatsapp } from "../../LandingChrome";
import { loadLandingContent } from "@/lib/landing-server";
import { isTemplateId, templateLabel } from "@/lib/templates";

export const metadata: Metadata = {
  title: "Demo Template — Ulemika",
  description:
    "Undangan contoh untuk merasakan tampilan dan animasi template Ulemika. RSVP dan ucapan pada demo tidak dikirim.",
  robots: { index: false, follow: false },
};

/**
 * Demo katalog: undangan contoh per template (V1/V4 data pasangan
 * asli non-sensitif). Mode pratinjau membuat
 * kiriman tamu mati dan amplop digital kosong.
 *
 * Floating WhatsApp konsultasi tampil di demo (setelah user beraksi,
 * di atas banner contoh) — berbeda dari halaman undangan live
 * pelanggan yang tidak pernah menampilkan floating ini.
 */
export default async function DemoPage({
  params,
}: {
  params: Promise<{ template: string }>;
}) {
  const { template } = await params;
  const version = template.toLowerCase();
  if (!isTemplateId(version)) notFound();
  const content = await loadLandingContent();
  return (
    <main aria-label={`Demo template ${templateLabel(version)}`} style={{ maxWidth: "none", width: "100%", margin: 0 }}>
      <DemoInvitation version={version} />
      <FloatingWhatsapp content={content} lifted />
    </main>
  );
}
