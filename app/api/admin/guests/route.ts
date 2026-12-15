import { NextResponse } from "next/server";
import { requireAuthenticatedAdmin } from "@/lib/server-auth";

const LEGACY_SLUG = "fizah-hanif";

/** RSVP + wishes for one invitation, plus spam moderation delete. */
export async function GET(request: Request) {
  const auth = await requireAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const slug = new URL(request.url).searchParams.get("slug")?.trim() || "";
  if (!slug) return NextResponse.json({ error: "Slug wajib diisi" }, { status: 400 });

  const filter = (q: ReturnType<typeof auth.supabase.from>) =>
    slug === LEGACY_SLUG
      ? q.select("*").or(`invitation_slug.eq.${LEGACY_SLUG},invitation_slug.is.null`)
      : q.select("*").eq("invitation_slug", slug);

  const [rsvp, wishes] = await Promise.all([
    filter(auth.supabase.from("rsvp")).order("created_at", { ascending: false }).limit(1000),
    filter(auth.supabase.from("wishes")).order("created_at", { ascending: false }).limit(1000),
  ]);
  const failed = [rsvp, wishes].find((r) => r.error);
  if (failed?.error) {
    console.error("[admin/guests] list failed:", failed.error.message);
    return NextResponse.json({ error: "Gagal memuat data tamu" }, { status: 500 });
  }
  return NextResponse.json({ rsvp: rsvp.data ?? [], wishes: wishes.data ?? [] });
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { type, id } = (body ?? {}) as { type?: unknown; id?: unknown };
  if ((type !== "rsvp" && type !== "wishes") || typeof id !== "string" || !id) {
    return NextResponse.json({ error: "type/id tidak valid" }, { status: 400 });
  }
  const { error } = await auth.supabase.from(type).delete().eq("id", id);
  if (error) {
    console.error("[admin/guests] delete failed:", error.message);
    return NextResponse.json({ error: "Gagal menghapus data tamu" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
