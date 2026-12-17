import { supabase } from "./supabase";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingContent,
} from "./landing-content";

// Satu pintu baca dokumen CMS landing untuk landing dan halaman
// turunannya (/katalog, /vendor, /blog, /about-us, /contact-us),
// agar isi, kontak, dan nomor WhatsApp tidak pernah berbeda antar
// halaman. CMS edits appear within a minute without a redeploy
// (setiap halaman memakai revalidate = 60).
export async function loadLandingContent(): Promise<LandingContent> {
  try {
    const { data, error } = await supabase
      .from("landing_content")
      .select("content")
      .eq("id", "main")
      .maybeSingle();
    if (error || !data) return DEFAULT_LANDING_CONTENT;
    return normalizeLandingContent(data.content);
  } catch {
    return DEFAULT_LANDING_CONTENT;
  }
}

export const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
  /[^0-9]/g,
  ""
);
