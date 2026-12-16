"use client";

/**
 * Six adat (Nusantara heritage) templates on the shared registry engine.
 * Each is an original visual variant — one layered landscape scene, one
 * iconic binding object, and one material (see lib/templates.ts visual
 * metadata): gunungan-sawah, Priangan ridges, gonjong rumah gadang,
 * split gate with frangipani, lake waves with weave stripes, and
 * pucuk rebung by a river. Motif bands remain as section dividers only.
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
