import type { LandingContent } from "./landing-content.ts";

/**
 * Resolusi nomor + tautan WhatsApp murni tanpa hook (Lighthouse
 * Tahap 5): shell landing kini server component, jadi href CTA hero
 * dihitung di server; hook client `useWhatsapp` memakai fungsi yang
 * sama persis agar perilaku tidak berubah.
 */
const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
  /[^0-9]/g,
  ""
);

export function resolveWhatsappNumber(content: LandingContent): string {
  return ENV_WHATSAPP || content.contact.whatsapp;
}

export function buildWaHref(whatsapp: string, message?: string): string {
  return whatsapp
    ? `https://wa.me/${whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`
    : "/contact-us";
}
