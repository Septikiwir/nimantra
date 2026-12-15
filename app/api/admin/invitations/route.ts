import { NextResponse } from "next/server";
import { requireAuthenticatedAdmin } from "@/lib/server-auth";

/**
 * Admin invitation list. Reads go through the authenticated server route
 * (service role) so they keep working after RLS restricts anon reads to
 * active invitations only — inactive invitations must stay visible here.
 */
export async function GET(request: Request) {
  const auth = await requireAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { data, error } = await auth.supabase
    .from("invitations")
    .select("id, slug, template_version, is_active, created_at, content")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[admin/invitations] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat daftar undangan" }, { status: 500 });
  }
  return NextResponse.json({ data: data ?? [] });
}
