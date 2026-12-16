"use client";

/**
 * Six scene templates on the shared registry engine: Mihrab Zamrud
 * (Islami modern), Hong Emas (Tionghoa kontemporer), Surat Sepia
 * (vintage letter), Kapel Putih (pemberkatan), Angin Samudra (pantai),
 * and Ilustrasi Berdua (playful, no photos). Each is an original visual
 * variant — one whole scene, one iconic binding object, one material
 * (see lib/templates.ts visual metadata). Reference sites informed the
 * categories only; no design, ornament, or text is copied.
 * Behaviour: InvitationEngine.
 */
import InvitationEngine from "@/components/templates/InvitationEngine";
import type { TemplateProps } from "@/lib/invitation-data";

export type { InvitationData } from "@/lib/invitation-data";

export function TemplateMihrabZamrud(props: TemplateProps) {
  return <InvitationEngine variant="mihrab-zamrud" {...props} />;
}

export function TemplateHongEmas(props: TemplateProps) {
  return <InvitationEngine variant="hong-emas" {...props} />;
}

export function TemplateSuratSepia(props: TemplateProps) {
  return <InvitationEngine variant="surat-sepia" {...props} />;
}

export function TemplateKapelPutih(props: TemplateProps) {
  return <InvitationEngine variant="kapel-putih" {...props} />;
}

export function TemplateAnginSamudra(props: TemplateProps) {
  return <InvitationEngine variant="angin-samudra" {...props} />;
}

export function TemplateIlustrasiBerdua(props: TemplateProps) {
  return <InvitationEngine variant="ilustrasi-berdua" {...props} />;
}
