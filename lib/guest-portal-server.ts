import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isReligionKey, type ReligionKey } from "./religious-presets.ts";

/**
 * Server-only helper untuk memuat metadata undangan Portal Pengantin
 * (`tamu.<domain>/?id=<slug>`) tanpa login maupun PIN.
 */

export function createPortalServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface PortalInvitationRecord {
  id: string;
  slug: string;
  templateVersion: string | null;
  entitlementType: string | null;
  religion: ReligionKey | null;
  brideName: string;
  groomName: string;
  coupleNames: string;
}

export async function loadPortalInvitationBySlug(
  supabase: SupabaseClient,
  slug: string
): Promise<
  | { ok: true; invitation: PortalInvitationRecord }
  | { ok: false; status: number; error: string }
> {
  const { data: row, error } = await supabase
    .from("invitations")
    .select("id, slug, template_version, deleted_at, entitlement_type, content")
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    console.error("[tamu] invitation lookup failed:", error.message);
    return { ok: false, status: 500, error: "Gagal memeriksa undangan" };
  }
  if (!row || row.deleted_at) {
    return { ok: false, status: 404, error: "Undangan tidak ditemukan" };
  }
  const content = (row.content || {}) as {
    couple?: { bride?: { shortName?: string }; groom?: { shortName?: string } };
    media?: { religion?: unknown };
  };
  const brideName = content.couple?.bride?.shortName?.trim() || "";
  const groomName = content.couple?.groom?.shortName?.trim() || "";
  const coupleNames =
    [brideName, groomName].filter(Boolean).join(" & ") || row.slug;
  return {
    ok: true,
    invitation: {
      id: row.id as string,
      slug: row.slug as string,
      templateVersion: (row.template_version as string | null) ?? null,
      entitlementType: (row.entitlement_type as string | null) ?? null,
      religion: isReligionKey(content.media?.religion) ? content.media.religion : null,
      brideName,
      groomName,
      coupleNames,
    },
  };
}
