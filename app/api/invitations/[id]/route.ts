import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
  requireInvitationOwner,
  validateInvitationPayload,
} from "@/lib/server-auth";
import {
  validatePersonalContent,
  validateTrialContent,
  validateVendorContent,
} from "@/lib/trial";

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
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  // Batas entitlement ditegakkan juga saat edit. Pemilik tetap boleh
  // preview/edit setelah trial kedaluwarsa; yang berhenti hanya akses
  // tamu. Entitlement dan expires_at tidak bisa diubah dari browser
  // karena validateInvitationPayload hanya menerima allowlist field.
  if (validated.value.content) {
    const content = validated.value.content as Record<string, unknown>;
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
  }

  const { data, error } = await auth.supabase
    .from("invitations")
    .update(validated.value)
    .eq("id", id)
    .select();

  if (error) {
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
