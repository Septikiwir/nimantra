import { NextResponse } from "next/server";
import { hasImpersonationHeader, requireAccount } from "@/lib/server-auth";
import { isInternalStaff, isSuperAdmin } from "@/lib/account-access";
import {
  workspaceForInvitationOwner,
  writeWorkspaceAudit,
} from "@/lib/server-workspace";
import type { WorkspacePermission } from "@/lib/workspace-access";
import { isReligionKey } from "@/lib/religious-presets";

const LEGACY_SLUG = "fizah-hanif";

type GuestInvitationRow = {
  id: string;
  slug: string;
  template_version: string | null;
  owner_id: string | null;
  deleted_at: string | null;
  entitlement_type: string | null;
  package_code: string | null;
  expires_at: string | null;
  guest_submissions_enabled: boolean | null;
  bride_name?: string | null;
  groom_name?: string | null;
  event_date?: string | null;
  religion?: string | null;
};

const GUEST_INVITATION_SELECT =
  "id, slug, template_version, owner_id, deleted_at, entitlement_type, package_code, expires_at, guest_submissions_enabled, bride_name:content->couple->bride->>shortName, groom_name:content->couple->groom->>shortName, event_date:content->event->>date, religion:content->media->>religion";

async function resolveGuestInvitation(
  auth: Extract<Awaited<ReturnType<typeof requireAccount>>, { ok: true }>,
  request: Request,
  slug: string,
  permission: WorkspacePermission,
  withMeta = false
) {
  let { data: row, error } = (await auth.supabase
    .from("invitations")
    .select(
      (withMeta
        ? GUEST_INVITATION_SELECT
        : "id, slug, template_version, owner_id, deleted_at, entitlement_type, package_code, expires_at, guest_submissions_enabled") as "*"
    )
    .eq("slug", slug)
    .maybeSingle()) as unknown as {
    data: GuestInvitationRow | null;
    error: { code?: string; message: string } | null;
  };
  if (error && withMeta && /->|PGRST/.test(error.message || "")) {
    ({ data: row, error } = (await auth.supabase
      .from("invitations")
      .select(
        "id, slug, template_version, owner_id, deleted_at, entitlement_type, package_code, expires_at, guest_submissions_enabled"
      )
      .eq("slug", slug)
      .maybeSingle()) as unknown as {
      data: GuestInvitationRow | null;
      error: { code?: string; message: string } | null;
    });
  }
  if (error || !row || row.deleted_at) return null;
  const resolved = await workspaceForInvitationOwner(
    auth,
    request,
    row.owner_id ?? null,
    permission
  );
  if (!resolved.ok) return null;
  return { invitation: row, workspace: resolved.workspace };
}

/** RSVP + wishes for one invitation, plus spam moderation delete. */
export async function GET(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const slug = new URL(request.url).searchParams.get("slug")?.trim() || "";
  if (!slug) return NextResponse.json({ error: "Slug wajib diisi" }, { status: 400 });

  let invitationMeta: Record<string, unknown> | null = null;
  if (slug === LEGACY_SLUG) {
    // Data legacy bukan data target impersonasi: scope impersonasi
    // tidak boleh membaca RSVP/ucapan di luar akun target.
    if (hasImpersonationHeader(request) || !isInternalStaff(auth.account)) {
      return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
    }
  } else {
    const owned = await resolveGuestInvitation(auth, request, slug, "guests:read", true);
    if (!owned) {
      return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
    }
    if (owned.workspace.impersonation) {
      await writeWorkspaceAudit(auth.supabase, {
        actorId: auth.userId,
        ownerAccountId: owned.workspace.ownerId,
        action: "impersonation_sensitive_read",
        role: "impersonation",
        after: { scope: "guests", slug },
        reason: owned.workspace.impersonation.reason,
      });
    }
    invitationMeta = {
      id: owned.invitation.id,
      slug: owned.invitation.slug,
      templateVersion: owned.invitation.template_version ?? null,
      entitlementType: owned.invitation.entitlement_type ?? null,
      packageCode: owned.invitation.package_code ?? null,
      expiresAt: owned.invitation.expires_at ?? null,
      guestSubmissionsEnabled:
        owned.invitation.guest_submissions_enabled ?? null,
      eventDate: owned.invitation.event_date ?? null,
      religion: isReligionKey(owned.invitation.religion)
        ? owned.invitation.religion
        : null,
      coupleNames:
        [owned.invitation.bride_name, owned.invitation.groom_name]
          .filter(Boolean)
          .join(" & ") || slug,
    };
  }

  const filter = (q: ReturnType<typeof auth.supabase.from>, columns: string) =>
    slug === LEGACY_SLUG
      ? q.select(columns).or(`invitation_slug.eq.${LEGACY_SLUG},invitation_slug.is.null`)
      : q.select(columns).eq("invitation_slug", slug);

  const [rsvp, wishes] = await Promise.all([
    filter(auth.supabase.from("rsvp"), "id, name, attendance, created_at")
      .order("created_at", { ascending: false })
      .limit(1000),
    filter(auth.supabase.from("wishes"), "id, name, message, created_at")
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);
  const failed = [rsvp, wishes].find((r) => r.error);
  if (failed?.error) {
    console.error("[admin/guests] list failed:", failed.error.message);
    return NextResponse.json({ error: "Gagal memuat data tamu" }, { status: 500 });
  }
  return NextResponse.json({
    rsvp: rsvp.data ?? [],
    wishes: wishes.data ?? [],
    invitation: invitationMeta,
  });
}

export async function DELETE(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { type, id } = (body ?? {}) as { type?: unknown; id?: unknown };
  if ((type !== "rsvp" && type !== "wishes") || typeof id !== "string" || !id) {
    return NextResponse.json({ error: "type/id tidak valid" }, { status: 400 });
  }
  const { data: row, error: rowError } = await auth.supabase
    .from(type)
    .select("id, invitation_slug")
    .eq("id", id)
    .maybeSingle();
  if (rowError) {
    console.error("[admin/guests] lookup failed:", rowError.message);
    return NextResponse.json({ error: "Gagal menghapus data tamu" }, { status: 500 });
  }
  if (!row) return NextResponse.json({ success: true });
  const rowSlug = (row as { invitation_slug?: string | null }).invitation_slug;
  let auditWorkspace: { ownerId: string; role: string } | null = null;
  if (!rowSlug || rowSlug === LEGACY_SLUG) {
    if (!isSuperAdmin(auth.account)) {
      return NextResponse.json({ error: "Data tamu tidak ditemukan" }, { status: 404 });
    }
  } else {
    const owned = await resolveGuestInvitation(auth, request, rowSlug, "guests:moderate");
    if (!owned) {
      return NextResponse.json({ error: "Data tamu tidak ditemukan" }, { status: 404 });
    }
    auditWorkspace = { ownerId: owned.workspace.ownerId, role: owned.workspace.role };
  }
  const { error } = await auth.supabase.from(type).delete().eq("id", id);
  if (error) {
    console.error("[admin/guests] delete failed:", error.message);
    return NextResponse.json({ error: "Gagal menghapus data tamu" }, { status: 500 });
  }
  if (auditWorkspace && auditWorkspace.ownerId !== auth.userId) {
    await writeWorkspaceAudit(auth.supabase, {
      actorId: auth.userId,
      ownerAccountId: auditWorkspace.ownerId,
      action: "guest_moderated",
      role: auditWorkspace.role,
      after: { type, guest_row_id: id, slug: rowSlug },
    });
  }
  return NextResponse.json({ success: true });
}
