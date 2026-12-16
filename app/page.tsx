import LandingClient from "./LandingClient";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
  type LandingContent,
} from "@/lib/landing-content";

// CMS edits appear within a minute without a redeploy.
export const revalidate = 60;

async function loadLandingContent(): Promise<LandingContent> {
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

export default async function Home() {
  const content = await loadLandingContent();
  return <LandingClient content={content} />;
}
