import { cache } from "react";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { supabase } from "./supabase";
import { getSharedSupabaseClient } from "./server-auth";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingContent,
} from "./landing-content";
import {
  assetsBaseUrl,
  mediaBackendFromEnv,
  rewriteMediaUrlsDeep,
} from "./media-url";

class LandingFetchError extends Error {}

export async function isLandingDraftPreview(): Promise<boolean> {
  try {
    const dm = await draftMode();
    return dm.isEnabled;
  } catch {
    return false;
  }
}

async function fetchDraftLandingWithMeta(): Promise<{
  content: LandingContent;
  updatedAt: string | null;
} | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;

  const admin = getSharedSupabaseClient(supabaseUrl, serviceKey);
  const { data, error } = await admin
    .from("landing_content_drafts")
    .select("content, updated_at")
    .eq("id", "main")
    .maybeSingle();

  if (error || !data) return null;
  return {
    content: normalizeLandingContent(data.content),
    updatedAt: typeof data.updated_at === "string" ? data.updated_at : null,
  };
}

const fetchCachedLandingWithMeta = unstable_cache(
  async (): Promise<{ content: LandingContent; updatedAt: string | null }> => {
    const query = supabase
      .from("landing_content")
      .select("content, updated_at")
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
      return {
        content: normalizeLandingContent(DEFAULT_LANDING_CONTENT),
        updatedAt: null,
      };
    }
    return {
      content: normalizeLandingContent(result.data.content),
      updatedAt:
        typeof result.data.updated_at === "string" ? result.data.updated_at : null,
    };
  },
  ["landing-content-main"],
  { revalidate: 60, tags: ["landing-content"] }
);

// Satu pintu baca dokumen CMS landing untuk landing dan halaman
// turunannya (/katalog, /harga, /contoh, /vendor, /blog, /about-us, /contact-us, adat).
// Hanya membaca draf dari `landing_content_drafts` saat Next.js Draft Mode aktif.
export const loadLandingContentWithMeta = cache(
  async (): Promise<{ content: LandingContent; updatedAt: string | null }> => {
    // Rewrite URL media CMS lama (foto blog dll.) ke assets R2 hanya
    // saat flag r2, di luar cache agar membalik flag langsung berlaku
    // pada request berikutnya tanpa mengubah data tersimpan.
    const rewrite = (result: {
      content: LandingContent;
      updatedAt: string | null;
    }) => ({
      ...result,
      content: rewriteMediaUrlsDeep(
        result.content,
        mediaBackendFromEnv(),
        assetsBaseUrl()
      ),
    });
    try {
      if (await isLandingDraftPreview()) {
        const draft = await fetchDraftLandingWithMeta();
        if (draft) return rewrite(draft);
      }
      return rewrite(await fetchCachedLandingWithMeta());
    } catch {
      return rewrite({
        content: normalizeLandingContent(DEFAULT_LANDING_CONTENT),
        updatedAt: null,
      });
    }
  }
);

export const loadLandingContent = cache(async (): Promise<LandingContent> => {
  const { content } = await loadLandingContentWithMeta();
  return content;
});

export const ENV_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
  /[^0-9]/g,
  ""
);
