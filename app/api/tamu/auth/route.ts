import { NextResponse } from "next/server";
import { cleanPortalSlug } from "@/lib/guest-portal";
import {
  createPortalServiceClient,
  loadPortalInvitationBySlug,
} from "@/lib/guest-portal-server";

/**
 * Mengambil metadata undangan Portal Pengantin (`tamu.<domain>/?id=<slug>`)
 * secara langsung tanpa login akun dan tanpa PIN.
 */
export async function GET(request: Request) {
  const supabase = createPortalServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Konfigurasi server portal tamu belum lengkap" },
      { status: 500 }
    );
  }

  const rawSlug = new URL(request.url).searchParams.get("id") || "";
  const slug = cleanPortalSlug(rawSlug);
  if (!slug) {
    return NextResponse.json(
      { error: "Parameter ?id=<slug> undangan wajib diisi" },
      { status: 400 }
    );
  }

  const loaded = await loadPortalInvitationBySlug(supabase, slug);
  if (!loaded.ok) {
    return NextResponse.json({ error: loaded.error }, { status: loaded.status });
  }
  const { invitation } = loaded;

  return NextResponse.json({
    ok: true,
    slug: invitation.slug,
    brideName: invitation.brideName,
    groomName: invitation.groomName,
    coupleNames: invitation.coupleNames,
    templateVersion: invitation.templateVersion,
    entitlementType: invitation.entitlementType,
    religion: invitation.religion,
  });
}
