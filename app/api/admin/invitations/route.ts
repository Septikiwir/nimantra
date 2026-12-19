import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { isInternalStaff } from "@/lib/account-access";
import { requireWorkspace } from "@/lib/server-workspace";

/**
 * Daftar undangan admin. Admin utama/operator melihat semua (operator
 * support baca+edit); member melihat workspace efektifnya (sendiri
 * atau vendor tempat ia staf aktif, divalidasi server); impersonasi
 * hanya undangan target.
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
    .select("id, slug, template_version, is_active, created_at, content, owner_id, entitlement_type, package_code, expires_at, guest_submissions_enabled")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (!isInternalStaff(auth.account) || workspace.impersonation) {
    query = query.eq("owner_id", workspace.ownerId);
  }
  let { data, error }: { data: unknown[] | null; error: { code?: string; message: string } | null } = await query;

  if (error && auth.account.legacy && isMissingInvitationOwnershipColumn(error)) {
    ({ data, error } = await auth.supabase
      .from("invitations")
      .select("id, slug, template_version, is_active, created_at, content")
      .order("created_at", { ascending: false }));
  }

  if (error) {
    console.error("[admin/invitations] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat daftar undangan" }, { status: 500 });
  }
  return NextResponse.json({ data: data ?? [] });
}
