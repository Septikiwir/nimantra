"use client";

/**
 * Six adat (Nusantara heritage) templates on the shared registry engine.
 * Each is an original visual variant — palette, typography feel, and an
 * original SVG ornament drawn for Nimantra (kawung geometry, Priangan
 * hills, gonjong roofline, frangipani, ulos weave stripes, pucuk rebung).
 * Reference sites informed the category only; no design, ornament, or
 * text is copied. Behaviour: InvitationEngine.
 */
import InvitationEngine from "@/components/templates/InvitationEngine";
import type { TemplateProps } from "@/lib/invitation-data";

export type { InvitationData } from "@/lib/invitation-data";

export function TemplateSoganKeraton(props: TemplateProps) {
  return <InvitationEngine variant="sogan-keraton" {...props} />;
}

export function TemplatePrianganTeduh(props: TemplateProps) {
  return <InvitationEngine variant="priangan-teduh" {...props} />;
}

export function TemplateSongketMinang(props: TemplateProps) {
  return <InvitationEngine variant="songket-minang" {...props} />;
}

export function TemplateKambojaBali(props: TemplateProps) {
  return <InvitationEngine variant="kamboja-bali" {...props} />;
}

export function TemplateUlosDanau(props: TemplateProps) {
  return <InvitationEngine variant="ulos-danau" {...props} />;
}

export function TemplatePucukMelayu(props: TemplateProps) {
  return <InvitationEngine variant="pucuk-melayu" {...props} />;
}
