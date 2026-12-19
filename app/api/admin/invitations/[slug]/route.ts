import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { workspaceForInvitationOwner } from "@/lib/server-workspace";

/** Single invitation for the edit form, including inactive ones (RLS-safe). */
export async function GET(
  request: Request,
  context: { params: Promise<{ slug?: string }> }
) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const slug = decodeURIComponent((await context.params)?.slug || "");
  if (!slug) return NextResponse.json({ error: "Slug tidak valid" }, { status: 400 });

  const { data: row, error: rowError } = await auth.supabase
    .from("invitations")
    .select("id, owner_id, deleted_at")
    .eq("slug", slug)
    .maybeSingle();
  if (rowError && !(auth.account.legacy && isMissingInvitationOwnershipColumn(rowError))) {
    return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
  }
  if (!rowError && (!row || row.deleted_at)) {
    return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
  }
  if (!rowError) {
    const owned = await workspaceForInvitationOwner(
      auth,
      request,
      row?.owner_id ?? null,
      "invitation:read"
    );
    if (!owned.ok) return NextResponse.json({ error: owned.error }, { status: owned.status });
  }

  const { data, error } = await auth.supabase
    .from("invitations")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    console.error("[admin/invitations] detail failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat undangan" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ data });
}
