import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { workspaceForInvitationOwner } from "@/lib/server-workspace";
import type { WorkspacePermission } from "@/lib/workspace-access";
import { isReligionKey } from "@/lib/religious-presets";
import {
  addInvitationShareGuests,
  loadInvitationShareState,
  removeInvitationShareGuest,
  saveInvitationShareTemplate,
  toggleInvitationShareGuestSent,
} from "@/lib/server-share";

/**
 * Share terpersonalisasi per undangan (admin/vendor login): template teks
 * kiriman dan daftar nama tamu (status terkirim ditandai manual).
 */

async function resolveInvitation(
  request: Request,
  slug: string,
  permission: WorkspacePermission
) {
  const auth = await requireAccount(request);
  if (!auth.ok) return { ok: false as const, status: auth.status, error: auth.error };
  if (!slug) return { ok: false as const, status: 400, error: "Slug wajib diisi" };
  const { data: row, error } = await auth.supabase
    .from("invitations")
    .select("id, slug, owner_id, deleted_at, content")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !row || row.deleted_at) {
    return { ok: false as const, status: 404, error: "Undangan tidak ditemukan" };
  }
  const owned = await workspaceForInvitationOwner(
    auth,
    request,
    row.owner_id ?? null,
    permission
  );
  if (!owned.ok) return { ok: false as const, status: owned.status, error: owned.error };
  const rawReligion = (
    row.content as { media?: { religion?: unknown } } | null
  )?.media?.religion;
  return {
    ok: true as const,
    auth,
    invitation: {
      id: row.id as string,
      slug: row.slug as string,
      religion: isReligionKey(rawReligion) ? rawReligion : null,
    },
    workspace: owned.workspace,
  };
}

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug")?.trim() || "";
  const resolved = await resolveInvitation(request, slug, "share:read");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { auth, invitation } = resolved;
  const result = await loadInvitationShareState(
    auth.supabase,
    invitation.id,
    invitation.religion
  );
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, shareSchemaMissing: result.shareSchemaMissing },
      { status: result.status }
    );
  }
  return NextResponse.json({
    template: result.data.template,
    religion: invitation.religion,
    guests: result.data.guests,
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const resolved = await resolveInvitation(request, slug, "share:write");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { auth, invitation } = resolved;

  if (input.template !== undefined) {
    const saved = await saveInvitationShareTemplate(
      auth.supabase,
      invitation.id,
      input.template,
      auth.userId
    );
    if (!saved.ok) {
      return NextResponse.json({ error: saved.error }, { status: saved.status });
    }
    return NextResponse.json(saved.data);
  }

  const added = await addInvitationShareGuests(auth.supabase, invitation.id, {
    namesText: input.namesText,
    name: input.name,
  });
  if (!added.ok) {
    return NextResponse.json({ error: added.error }, { status: added.status });
  }
  return NextResponse.json(added.data);
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const resolved = await resolveInvitation(request, slug, "share:write");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const toggled = await toggleInvitationShareGuestSent(
    resolved.auth.supabase,
    resolved.invitation.id,
    input.id,
    input.sent
  );
  if (!toggled.ok) {
    return NextResponse.json({ error: toggled.error }, { status: toggled.status });
  }
  return NextResponse.json(toggled.data);
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const resolved = await resolveInvitation(request, slug, "share:write");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const removed = await removeInvitationShareGuest(
    resolved.auth.supabase,
    resolved.invitation.id,
    input.id
  );
  if (!removed.ok) {
    return NextResponse.json({ error: removed.error }, { status: removed.status });
  }
  return NextResponse.json(removed.data);
}
