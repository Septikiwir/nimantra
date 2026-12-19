import { cache } from "react";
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
export const loadLandingContent = cache(async (): Promise<LandingContent> => {
  try {
    const query = supabase
      .from("landing_content")
      .select("content")
      .eq("id", "main")
      .maybeSingle();

    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 2500)
    );

    const result = await Promise.race([query, timeout]);
    if (!result || result.error || !result.data)
      return normalizeLandingContent(DEFAULT_LANDING_CONTENT);
    return normalizeLandingContent(result.data.content);
  } catch {
    return normalizeLandingContent(DEFAULT_LANDING_CONTENT);
  }
});

export const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
  /[^0-9]/g,
  ""
);
