import type { Metadata } from "next";

/** Onboarding selalu noindex,nofollow dari kode (Fase 2 SEO CMS). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
