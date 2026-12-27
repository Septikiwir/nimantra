import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { isInternalStaff } from "@/lib/account-access";
import { requireWorkspace } from "@/lib/server-workspace";

type LightInvitationRow = {
  id: string;
  slug: string;
  template_version: string;
  is_active: boolean;
  created_at: string;
  owner_id?: string | null;
  entitlement_type?: string | null;
  package_code?: string | null;
  expires_at?: string | null;
  guest_submissions_enabled?: boolean | null;
  bride_name?: string | null;
  bride_photo?: string | null;
  groom_name?: string | null;
  groom_photo?: string | null;
  opening_photo?: string | null;
  hero_photo?: string | null;
  date_display?: string | null;
  display_date?: string | null;
  content?: Record<string, unknown> | null;
};

const LIGHT_INVITATION_SELECT =
  "id, slug, template_version, is_active, created_at, owner_id, entitlement_type, package_code, expires_at, guest_submissions_enabled, bride_name:content->couple->bride->>shortName, bride_photo:content->couple->bride->>photo, groom_name:content->couple->groom->>shortName, groom_photo:content->couple->groom->>photo, opening_photo:content->media->>openingPhoto, hero_photo:content->media->>heroPhoto, date_display:content->event->>dateDisplay, display_date:content->event->>displayDate";

function toDashboardInvitation(row: LightInvitationRow) {
  if (row.content && typeof row.content === "object") return row;
  const dateText = row.date_display || row.display_date || undefined;
  return {
    id: row.id,
    slug: row.slug,
    template_version: row.template_version,
    is_active: row.is_active,
    created_at: row.created_at,
    owner_id: row.owner_id,
    entitlement_type: row.entitlement_type,
    package_code: row.package_code,
    expires_at: row.expires_at,
    guest_submissions_enabled: row.guest_submissions_enabled,
    content: {
      couple: {
        bride: {
          ...(row.bride_name ? { shortName: row.bride_name } : {}),
          ...(row.bride_photo ? { photo: row.bride_photo } : {}),
        },
        groom: {
          ...(row.groom_name ? { shortName: row.groom_name } : {}),
          ...(row.groom_photo ? { photo: row.groom_photo } : {}),
        },
      },
      media: {
        ...(row.opening_photo ? { openingPhoto: row.opening_photo } : {}),
        ...(row.hero_photo ? { heroPhoto: row.hero_photo } : {}),
      },
      event: {
        ...(dateText ? { dateDisplay: dateText, displayDate: dateText } : {}),
      },
    },
  };
}

/**
 * Daftar undangan admin. Admin utama/operator melihat semua (operator
 * support baca+edit); member melihat workspace efektifnya (sendiri
 * atau vendor tempat ia staf aktif, divalidasi server); impersonasi
 * hanya undangan target.
 *
 * Hanya mengekstrak field ringan yang dipakai kartu daftar agar blob
 * JSONB `content` utuh (galeri/cerita/rekening) tidak membebani DB & egress.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const resolved = await requireWorkspace(auth, request, "invitation:read");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  let query = auth.supabase
    .from("invitations")
    .select(LIGHT_INVITATION_SELECT as "*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (!isInternalStaff(auth.account) || workspace.impersonation) {
    query = query.eq("owner_id", workspace.ownerId);
  }
  let { data, error }: {
    data: LightInvitationRow[] | null;
    error: { code?: string; message: string } | null;
  } = (await query) as unknown as {
    data: LightInvitationRow[] | null;
    error: { code?: string; message: string } | null;
  };

  if (error && auth.account.legacy && isMissingInvitationOwnershipColumn(error)) {
    ({ data, error } = (await auth.supabase
      .from("invitations")
      .select("id, slug, template_version, is_active, created_at, content")
      .order("created_at", { ascending: false })) as unknown as {
      data: LightInvitationRow[] | null;
      error: { code?: string; message: string } | null;
    });
  } else if (error && /->|PGRST/.test(error.message || "")) {
    // Fallback jika versi PostgREST tidak mendukung ekstraksi path JSONB.
    let fallbackQuery = auth.supabase
      .from("invitations")
      .select(
        "id, slug, template_version, is_active, created_at, content, owner_id, entitlement_type, package_code, expires_at, guest_submissions_enabled"
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (!isInternalStaff(auth.account) || workspace.impersonation) {
      fallbackQuery = fallbackQuery.eq("owner_id", workspace.ownerId);
    }
    ({ data, error } = (await fallbackQuery) as unknown as {
      data: LightInvitationRow[] | null;
      error: { code?: string; message: string } | null;
    });
  }

  if (error) {
    console.error("[admin/invitations] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat daftar undangan" }, { status: 500 });
  }
  return NextResponse.json({ data: (data ?? []).map(toDashboardInvitation) });
}
