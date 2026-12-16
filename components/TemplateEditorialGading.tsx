"use client";

/**
 * Editorial Gading — modern editorial pilot on the shared registry engine.
 * Character: marbled ivory, magazine cover with a giant date numeral
 * breaking an asymmetric grid, paper-seal binding object, editorial
 * gallery. Behaviour: InvitationEngine.
 */
import InvitationEngine from "@/components/templates/InvitationEngine";
import type { TemplateProps } from "@/lib/invitation-data";

export type { InvitationData } from "@/lib/invitation-data";

export default function TemplateEditorialGading(props: TemplateProps) {
  return <InvitationEngine variant="editorial-gading" {...props} />;
}
