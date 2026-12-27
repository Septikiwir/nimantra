import type { Metadata } from "next";
import { cleanPortalSlug } from "@/lib/guest-portal";
import GuestPortalClient from "./GuestPortalClient";

export const metadata: Metadata = {
  title: "Portal Pengantin — Kirim Undangan Tamu | Ulemika",
  description:
    "Kelola daftar nama tamu, sesuaikan pesan undangan WhatsApp, dan bagikan tautan personal undangan Anda.",
  robots: { index: false, follow: false },
};

export default async function TamuPortalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawId = typeof sp?.id === "string" ? sp.id : "";
  const initialSlug = cleanPortalSlug(rawId);

  return <GuestPortalClient initialSlug={initialSlug} />;
}
