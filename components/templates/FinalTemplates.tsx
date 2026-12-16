"use client";

/**
 * Final six scene templates on the shared registry engine: Taman Sage
 * (floral garden), Noir Sinematik (luxury film night), Beludru Burgundy
 * (classic velvet), Pastel Seoul (Korean pastel), Taman Kaca (glasshouse
 * fairytale), and Terakota Rustic (warm clay). Each is an original visual
 * variant — one whole scene, one iconic binding object, one material
 * (see lib/templates.ts visual metadata). Reference sites informed the
 * categories only; no design, ornament, or text is copied.
 * Behaviour: InvitationEngine.
 */
import InvitationEngine from "@/components/templates/InvitationEngine";
import type { TemplateProps } from "@/lib/invitation-data";

export type { InvitationData } from "@/lib/invitation-data";

export function TemplateTamanSage(props: TemplateProps) {
  return <InvitationEngine variant="taman-sage" {...props} />;
}

export function TemplateNoirSinematik(props: TemplateProps) {
  return <InvitationEngine variant="noir-sinematik" {...props} />;
}

export function TemplateBeludruBurgundy(props: TemplateProps) {
  return <InvitationEngine variant="beludru-burgundy" {...props} />;
}

export function TemplatePastelSeoul(props: TemplateProps) {
  return <InvitationEngine variant="pastel-seoul" {...props} />;
}

export function TemplateTamanKaca(props: TemplateProps) {
  return <InvitationEngine variant="taman-kaca" {...props} />;
}

export function TemplateTerakotaRustic(props: TemplateProps) {
  return <InvitationEngine variant="terakota-rustic" {...props} />;
}
