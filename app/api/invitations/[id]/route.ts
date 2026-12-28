import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
  validateInvitationPayload,
} from "@/lib/server-auth";
import {
  workspaceForInvitationOwner,
  writeWorkspaceAudit,
} from "@/lib/server-workspace";
import { isSuperAdmin } from "@/lib/account-access";
import {
  validatePersonalContent,
  validateTrialContent,
  validateVendorContent,
} from "@/lib/trial";
import {
  canChangeTemplate,
  planKeyForInvitation,
} from "@/lib/entitlements";
import {
  buildBrandingSnapshot,
  verifyContentStorageOwnership,
} from "@/lib/server-entitlements";
import { stripDeletedStorageReferences } from "@/lib/server-media-references";

async function loadInvitation(
  auth: Extract<Awaited<ReturnType<typeof requireAccount>>, { ok: true }>,
  id: string
) {
  const { data, error } = await auth.supabase
    .from("invitations")
    .select("id, slug, template_version, owner_id, deleted_at, entitlement_type, package_code, expires_at, guest_submissions_enabled")
    .eq("id", id)
    .maybeSingle();
  if (error || !data || data.deleted_at) return null;
  return data;
}

async function resolveId(context: { params: Promise<{ id?: string }> }) {
  const params = await context.params;
  const id = params?.id;
  if (!id || id === "undefined" || id === "null") return null;
  return id;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = await resolveId(context);
  if (!id) {
    return NextResponse.json({ error: "Invalid or missing ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const invitationRow = await loadInvitation(auth, id);
  if (!invitationRow) {
    return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
  }
  const owned = await workspaceForInvitationOwner(
    auth,
    request,
    invitationRow.owner_id ?? null,
    "invitation:edit"
  );
  if (!owned.ok) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }
  const workspace = owned.workspace;
  const ownedInvitation = invitationRow;
  const validated = validateInvitationPayload(body, { partial: true });
  const brandingChoice =
    body && typeof body === "object" && "brandingEnabled" in body
      ? (body as Record<string, unknown>).brandingEnabled === true
      : null;
  if (!validated.ok && brandingChoice === null) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const value = validated.ok ? { ...validated.value } : {};
  if (
    value.slug &&
    value.slug !== ownedInvitation.slug &&
    workspace.role !== "owner" &&
    workspace.role !== "super_admin"
  ) {
    return NextResponse.json(
      { error: "Mengubah slug hanya boleh pemilik workspace atau admin utama." },
      { status: 403 }
    );
  }
  const plan = planKeyForInvitation(
    ownedInvitation.entitlement_type,
    ownedInvitation.package_code
  );

  // Tier template saat GANTI template. Template yang sama selalu
  // boleh (grandfather): undangan lama di atas haknya tetap bisa
  // diedit kontennya. Admin utama yang mengedit undangan member
  // tetap tunduk entitlement undangan itu; undangan internal/legacy
  // bebas. Trigger SQL menegakkan aturan yang sama di database.
  if (value.template_version) {
    const access = canChangeTemplate(
      plan,
      ownedInvitation.template_version,
      value.template_version
    );
    if (!access.allowed) {
      return NextResponse.json({ error: access.message }, { status: 403 });
    }
  }

  // Content lama dibutuhkan untuk: mempertahankan snapshot branding
  // yang sudah dibekukan, dan grandfather path media legacy.
  let existingContent: Record<string, unknown> | null = null;
  if (value.content || brandingChoice !== null) {
    const { data: row, error: rowError } = await auth.supabase
      .from("invitations")
      .select("content")
      .eq("id", id)
      .maybeSingle();
    if (rowError) {
      console.error("[invitations] existing content failed:", rowError.message);
      return NextResponse.json({ error: "Gagal memeriksa undangan" }, { status: 500 });
    }
    existingContent =
      row?.content && typeof row.content === "object" && !Array.isArray(row.content)
        ? (row.content as Record<string, unknown>)
        : {};
  }

  if (value.content || brandingChoice !== null) {
    const submitted = (value.content || existingContent || {}) as Record<
      string,
      unknown
    >;
    const { brandingSnapshot: _ignored, ...submittedContent } = submitted;
    void _ignored;
    // Simpan dari form basi tidak boleh menghidupkan referensi foto
    // yang sudah dihapus permanen dari storage.
    const content = await stripDeletedStorageReferences(
      auth.supabase,
      submittedContent
    );

    // Batas entitlement ditegakkan juga saat edit. Pemilik tetap boleh
    // preview/edit setelah trial kedaluwarsa; yang berhenti hanya akses
    // tamu. Entitlement dan expires_at tidak bisa diubah dari browser
    // karena validateInvitationPayload hanya menerima allowlist field.
    const check =
      ownedInvitation.entitlement_type === "trial"
        ? validateTrialContent(content)
        : ownedInvitation.entitlement_type === "vendor_plan"
          ? validateVendorContent(content, ownedInvitation.package_code)
          : ownedInvitation.entitlement_type === "personal_package"
            ? validatePersonalContent(content, ownedInvitation.package_code)
            : { ok: true as const };
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    if (!isSuperAdmin(auth.account)) {
      const ownership = await verifyContentStorageOwnership(
        auth.supabase,
        workspace.owner,
        content,
        existingContent
      );
      if (!ownership.ok) {
        return NextResponse.json(
          { error: ownership.error },
          { status: ownership.status }
        );
      }
    }

    // Pilihan branding per undangan: true = bekukan snapshot profil
    // vendor saat ini; false = lepas branding; tidak dikirim =
    // snapshot lama dipertahankan apa adanya.
    if (brandingChoice === true) {
      if (
        workspace.role !== "owner" &&
        workspace.role !== "admin" &&
        !(workspace.role === "super_admin" && workspace.isOwnWorkspace)
      ) {
        return NextResponse.json(
          { error: "Branding hanya bisa dipilih pemilik atau admin staf vendor undangan ini." },
          { status: 403 }
        );
      }
      const branding = await buildBrandingSnapshot(auth.supabase, workspace.owner, plan);
      if (!branding.ok) {
        return NextResponse.json(
          { error: branding.error },
          { status: branding.status }
        );
      }
      value.content = { ...content, brandingSnapshot: branding.snapshot };
    } else if (brandingChoice === false) {
      value.content = content;
    } else {
      const previousSnapshot = existingContent?.brandingSnapshot;
      value.content = previousSnapshot
        ? { ...content, brandingSnapshot: previousSnapshot }
        : content;
    }
  }

  if (Object.keys(value).length === 0) {
    return NextResponse.json({ error: "No updatable fields provided" }, { status: 400 });
  }

  // Ganti slug: slug tujuan tidak boleh dipakai undangan lain
  // (termasuk yang terhapus), dan RSVP/ucapan yang terikat string
  // slug lama ikut pindah agar tidak diwarisi akun lain yang kelak
  // membuat undangan dengan slug lama.
  const slugRenamed =
    Boolean(value.slug) && value.slug !== ownedInvitation.slug;
  if (slugRenamed) {
    const { data: conflict, error: conflictError } = await auth.supabase
      .from("invitations")
      .select("id")
      .eq("slug", value.slug as string)
      .neq("id", id)
      .limit(1)
      .maybeSingle();
    if (conflictError) {
      console.error("[invitations] slug conflict check failed:", conflictError.message);
      return NextResponse.json({ error: "Gagal memeriksa slug" }, { status: 500 });
    }
    if (conflict) {
      return NextResponse.json(
        { error: "Slug sudah dipakai. Pilih slug lain." },
        { status: 409 }
      );
    }
  }

  const { data, error } = await auth.supabase
    .from("invitations")
    .update(value)
    .eq("id", id)
    .select();

  if (error) {
    if ((error.message || "").includes("TEMPLATE_TIER_LOCKED")) {
      const access = canChangeTemplate(
        plan,
        ownedInvitation.template_version,
        value.template_version || ""
      );
      return NextResponse.json(
        { error: access.message || "Template terkunci untuk paket undangan ini." },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (slugRenamed) {
    for (const table of ["rsvp", "wishes"] as const) {
      const { error: migrateError } = await auth.supabase
        .from(table)
        .update({ invitation_slug: value.slug as string })
        .eq("invitation_slug", ownedInvitation.slug);
      if (migrateError) {
        console.error(
          `[invitations] slug rename migrate ${table} failed:`,
          migrateError.message
        );
        return NextResponse.json(
          {
            error:
              "Slug berubah tetapi data tamu gagal dipindahkan. Hubungi admin Ulemika.",
          },
          { status: 500 }
        );
      }
    }
  }

  if (workspace.ownerId !== auth.userId) {
    await writeWorkspaceAudit(auth.supabase, {
      actorId: auth.userId,
      ownerAccountId: workspace.ownerId,
      action: "invitation_edited_by_actor",
      role: workspace.role,
      after: { invitation_id: id, slug: ownedInvitation.slug, fields: Object.keys(value) },
    });
  }
  revalidateTag(`invitation:${ownedInvitation.slug}`, "max");
  if (slugRenamed && value.slug) {
    revalidateTag(`invitation:${value.slug}`, "max");
  }
  return NextResponse.json({ data });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = await resolveId(context);
  if (!id) {
    return NextResponse.json({ error: "Invalid or missing ID" }, { status: 400 });
  }

  const invitationRow = await loadInvitation(auth, id);
  if (!invitationRow) {
    return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
  }
  const owned = await workspaceForInvitationOwner(
    auth,
    request,
    invitationRow.owner_id ?? null,
    "invitation:delete"
  );
  if (!owned.ok) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

  // Soft delete: slug tidak langsung dipakai ulang dan jejak kuota/audit
  // tahap berikutnya tidak hilang. Undangan langsung nonaktif untuk tamu.
  // File media tetap tersimpan (dan tetap dihitung storage) sampai
  // dihapus lewat hapus media; menghapus undangan tidak diam-diam
  // menghapus file klien.
  let { error } = await auth.supabase
    .from("invitations")
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq("id", id);
  if (error && auth.account.legacy && isMissingInvitationOwnershipColumn(error)) {
    ({ error } = await auth.supabase.from("invitations").delete().eq("id", id));
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (owned.workspace.ownerId !== auth.userId) {
    await writeWorkspaceAudit(auth.supabase, {
      actorId: auth.userId,
      ownerAccountId: owned.workspace.ownerId,
      action: "invitation_deleted_by_actor",
      role: owned.workspace.role,
      after: { invitation_id: id, slug: invitationRow.slug },
    });
  }
  if (invitationRow.slug) {
    revalidateTag(`invitation:${invitationRow.slug}`, "max");
  }

  return NextResponse.json({ success: true });
}
