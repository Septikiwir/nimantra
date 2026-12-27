import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DemoView from "./DemoView";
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
 * asli non-sensitif). Mode pratinjau membuat kiriman tamu mati dan
 * amplop digital memakai data contoh fiktif (bank, QRIS, alamat).
 *
 * Floating WhatsApp konsultasi di demo tersembunyi selama cover tertutup,
 * lalu tampil sebagai ikon WhatsApp saja tanpa panel chat setelah undangan
 * dibuka — berbeda dari halaman undangan live pelanggan yang tidak pernah
 * menampilkan floating ini.
 */
export default async function DemoPage({
  params,
  searchParams,
}: {
  params: Promise<{ template: string }>;
  searchParams: Promise<{ foto?: string }>;
}) {
  const { template } = await params;
  const { foto } = await searchParams;
  const version = template.toLowerCase();
  if (!isTemplateId(version)) notFound();
  const content = await loadLandingContent();
  return (
    <main aria-label={`Demo template ${templateLabel(version)}`} style={{ maxWidth: "none", width: "100%", margin: 0 }}>
      <DemoView version={version} content={content} noPhoto={foto === "0"} />
    </main>
  );
}
