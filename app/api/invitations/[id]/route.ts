import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
  requireInvitationOwner,
  validateInvitationPayload,
} from "@/lib/server-auth";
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

  const owned = await requireInvitationOwner(auth, { id });
  if (!owned.ok) {
    return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

  const validated = validateInvitationPayload(body, { partial: true });
  const brandingChoice =
    body && typeof body === "object" && "brandingEnabled" in body
      ? (body as Record<string, unknown>).brandingEnabled === true
      : null;
  if (!validated.ok && brandingChoice === null) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const value = validated.ok ? { ...validated.value } : {};
  const plan = planKeyForInvitation(
    owned.invitation.entitlement_type,
    owned.invitation.package_code
  );

  // Tier template saat GANTI template. Template yang sama selalu
  // boleh (grandfather): undangan lama di atas haknya tetap bisa
  // diedit kontennya. Admin utama yang mengedit undangan member
  // tetap tunduk entitlement undangan itu; undangan internal/legacy
  // bebas. Trigger SQL menegakkan aturan yang sama di database.
  if (value.template_version) {
    const access = canChangeTemplate(
      plan,
      owned.invitation.template_version,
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
    const { brandingSnapshot: _ignored, ...content } = submitted;
    void _ignored;

    // Batas entitlement ditegakkan juga saat edit. Pemilik tetap boleh
    // preview/edit setelah trial kedaluwarsa; yang berhenti hanya akses
    // tamu. Entitlement dan expires_at tidak bisa diubah dari browser
    // karena validateInvitationPayload hanya menerima allowlist field.
    const check =
      owned.invitation.entitlement_type === "trial"
        ? validateTrialContent(content)
        : owned.invitation.entitlement_type === "vendor_plan"
          ? validateVendorContent(content, owned.invitation.package_code)
          : owned.invitation.entitlement_type === "personal_package"
            ? validatePersonalContent(content, owned.invitation.package_code)
            : { ok: true as const };
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    if (!isSuperAdmin(auth.account)) {
      const ownership = await verifyContentStorageOwnership(
        auth.supabase,
        auth.account,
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
      if (isSuperAdmin(auth.account) && owned.invitation.owner_id !== auth.userId) {
        return NextResponse.json(
          { error: "Branding hanya bisa dipilih pemilik vendor undangan ini." },
          { status: 403 }
        );
      }
      const branding = await buildBrandingSnapshot(auth.supabase, auth.account, plan);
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

  const { data, error } = await auth.supabase
    .from("invitations")
    .update(value)
    .eq("id", id)
    .select();

  if (error) {
    if ((error.message || "").includes("TEMPLATE_TIER_LOCKED")) {
      const access = canChangeTemplate(
        plan,
        owned.invitation.template_version,
        value.template_version || ""
      );
      return NextResponse.json(
        { error: access.message || "Template terkunci untuk paket undangan ini." },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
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

  const owned = await requireInvitationOwner(auth, { id });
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

  return NextResponse.json({ success: true });
}
