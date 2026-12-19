import LandingClient from "./LandingClient";
import { loadLandingContent } from "@/lib/landing-server";

// CMS edits appear within a minute without a redeploy.
export const revalidate = 60;

export default async function Home() {
  const content = await loadLandingContent();
  return <LandingClient content={content} />;
}
