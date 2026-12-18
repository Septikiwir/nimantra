import { NextResponse } from "next/server";
import {
  requireAccount,
  requireInvitationOwner,
} from "@/lib/server-auth";

/** Single invitation for the edit form, including inactive ones (RLS-safe). */
export async function GET(
  request: Request,
  context: { params: Promise<{ slug?: string }> }
) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const slug = decodeURIComponent((await context.params)?.slug || "");
  if (!slug) return NextResponse.json({ error: "Slug tidak valid" }, { status: 400 });

  const owned = await requireInvitationOwner(auth, { slug });
  if (!owned.ok) return NextResponse.json({ error: owned.error }, { status: owned.status });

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
