import { cache } from "react";
import { unstable_cache } from "next/cache";
import { supabase } from "./supabase";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingContent,
} from "./landing-content";

class LandingFetchError extends Error {}

const fetchCachedLandingContent = unstable_cache(
  async (): Promise<LandingContent> => {
    const query = supabase
      .from("landing_content")
      .select("content")
      .eq("id", "main")
      .maybeSingle();

    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 2500)
    );

    const result = await Promise.race([query, timeout]);
    if (!result || result.error) {
      // Lempar error agar unstable_cache tidak men-cache kegagalan/timeout sementara.
      throw new LandingFetchError("landing_content unavailable");
    }
    if (!result.data) {
      return normalizeLandingContent(DEFAULT_LANDING_CONTENT);
    }
    return normalizeLandingContent(result.data.content);
  },
  ["landing-content-main"],
  { revalidate: 60, tags: ["landing-content"] }
);

// Satu pintu baca dokumen CMS landing untuk landing dan halaman
// turunannya (/katalog, /vendor, /blog, /about-us, /contact-us),
// agar isi, kontak, dan nomor WhatsApp tidak pernah berbeda antar
// halaman. Cache berlaku 60 detik lintas request dan langsung
// direvalidasi lewat revalidateTag("landing-content", "max") saat admin menyimpan.
export const loadLandingContent = cache(async (): Promise<LandingContent> => {
  try {
    return await fetchCachedLandingContent();
  } catch {
    return normalizeLandingContent(DEFAULT_LANDING_CONTENT);
  }
});

export const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
  /[^0-9]/g,
  ""
);
