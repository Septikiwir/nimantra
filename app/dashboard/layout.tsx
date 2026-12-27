import type { Metadata } from "next";
import DashboardLayoutClient from "./DashboardLayoutClient";

/** Dashboard member selalu noindex,nofollow dari kode (Fase 2 SEO CMS). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayoutClient>{children}</DashboardLayoutClient>;
}
