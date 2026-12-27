import type { Metadata } from "next";
import AdminLayoutClient from "./AdminLayoutClient";

/** Area admin selalu noindex,nofollow dari kode (Fase 2 SEO CMS). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
