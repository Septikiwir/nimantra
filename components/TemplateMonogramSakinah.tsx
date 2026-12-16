"use client";

/**
 * Monogram Sakinah — syar'i no-photo pilot on the shared registry engine.
 * Character: ivory, deep sakinah green, sand gold; monogram + arch ornament
 * and typography carry the design, couple/gallery photos are never shown.
 * Behaviour: InvitationEngine.
 */
import InvitationEngine from "@/components/templates/InvitationEngine";
import type { TemplateProps } from "@/lib/invitation-data";

export type { InvitationData } from "@/lib/invitation-data";

export default function TemplateMonogramSakinah(props: TemplateProps) {
  return <InvitationEngine variant="monogram-sakinah" {...props} />;
}
