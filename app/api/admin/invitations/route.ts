import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { isSuperAdmin } from "@/lib/account-access";

/**
 * Daftar undangan admin. Admin utama melihat semua; member hanya miliknya.
 * Reads go through the authenticated server route (service role) so they
 * keep working after RLS restricts anon reads to active invitations only.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let query = auth.supabase
    .from("invitations")
    .select("id, slug, template_version, is_active, created_at, content, owner_id, entitlement_type, package_code, expires_at, guest_submissions_enabled")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (!isSuperAdmin(auth.account)) query = query.eq("owner_id", auth.userId);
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
