import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { isInternalStaff } from "@/lib/account-access";
import { requireWorkspace } from "@/lib/server-workspace";

type InvitationRow = {
  id: string; slug: string; template_version: string; is_active: boolean;
  created_at: string;
  content?: { couple?: { bride?: { shortName?: string }; groom?: { shortName?: string } } } | null;
};
type RsvpRow = { invitation_slug?: string | null; attendance?: string; created_at?: string };
type WishRow = { invitation_slug?: string | null; created_at?: string };

/** Real analytics from invitations/rsvp/wishes — no dummy numbers. */
export async function GET(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const resolved = await requireWorkspace(auth, request, "analytics:read");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  const superAdmin = isInternalStaff(auth.account) && !workspace.impersonation;
  let invQuery = auth.supabase.from("invitations")
    .select("id, slug, template_version, is_active, created_at, content, owner_id")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (!superAdmin) invQuery = invQuery.eq("owner_id", workspace.ownerId);
  let inv: { data: InvitationRow[] | null; error: { code?: string; message: string } | null } = await invQuery;
  if (inv.error && auth.account.legacy && isMissingInvitationOwnershipColumn(inv.error)) {
    inv = await auth.supabase.from("invitations")
      .select("id, slug, template_version, is_active, created_at, content")
      .order("created_at", { ascending: false });
  }
  if (inv.error) {
    console.error("[admin/analytics] failed:", inv.error.message);
    return NextResponse.json({ error: "Gagal memuat analitik" }, { status: 500 });
  }

  const invitations = (inv.data ?? []) as InvitationRow[];
  const bySlug = new Map(invitations.map((i) => [i.slug, {
    slug: i.slug,
    template: i.template_version,
    isActive: i.is_active,
    couple: [i.content?.couple?.bride?.shortName, i.content?.couple?.groom?.shortName]
      .filter(Boolean).join(" & ") || i.slug,
    hadir: 0, tidakHadir: 0, wishes: 0,
  }]));

  // Batch 6 (C-10): agregasi di SQL lewat RPC analytics_guest_counts
  // (GROUP BY per slug, tanpa batas 2.000 baris, tanpa menarik
  // nama/pesan tamu). Member dibatasi owner workspace-nya di RPC;
  // admin utama/operator (null) melihat semua. Bila SQL Batch 6
  // belum dijalankan, jatuh ke hitung lama di memori agar analitik
  // tidak mati — batas lamanya tetap berlaku sampai SQL jalan.
  type CountRow = { slug: string; hadir: number; tidak_hadir: number; wishes: number };
  const rpc = await auth.supabase.rpc("analytics_guest_counts", {
    p_owner_id: superAdmin ? null : workspace.ownerId,
  }) as { data: CountRow[] | null; error: { code?: string; message: string } | null };

  let totals = { rsvp: 0, hadir: 0, tidakHadir: 0, wishes: 0 };
  if (!rpc.error && rpc.data) {
    for (const row of rpc.data) {
      const target = bySlug.get(row.slug);
      if (!target) continue;
      target.hadir = Number(row.hadir) || 0;
      target.tidakHadir = Number(row.tidak_hadir) || 0;
      target.wishes = Number(row.wishes) || 0;
      totals.hadir += target.hadir;
      totals.tidakHadir += target.tidakHadir;
      totals.wishes += target.wishes;
    }
    totals.rsvp = totals.hadir + totals.tidakHadir;
  } else {
    const ownSlugs = invitations.map((i) => i.slug);
    let rsvpQuery = auth.supabase.from("rsvp")
      .select("invitation_slug, attendance, created_at")
      .order("created_at", { ascending: false }).limit(2000);
    let wishesQuery = auth.supabase.from("wishes")
      .select("invitation_slug, created_at")
      .order("created_at", { ascending: false }).limit(2000);
    if (!superAdmin) {
      rsvpQuery = rsvpQuery.in("invitation_slug", ownSlugs.length ? ownSlugs : ["__none__"]);
      wishesQuery = wishesQuery.in("invitation_slug", ownSlugs.length ? ownSlugs : ["__none__"]);
    }
    const [rsvp, wishes] = await Promise.all([rsvpQuery, wishesQuery]);
    const failed = [rsvp, wishes].find((r) => r.error);
    if (failed?.error) {
      console.error("[admin/analytics] failed:", failed.error.message);
      return NextResponse.json({ error: "Gagal memuat analitik" }, { status: 500 });
    }
    const rsvps = (rsvp.data ?? []) as RsvpRow[];
    const wishRows = (wishes.data ?? []) as WishRow[];
    for (const r of rsvps) {
      const row = r.invitation_slug ? bySlug.get(r.invitation_slug) : undefined;
      if (!row) continue;
      if (r.attendance === "Hadir") row.hadir += 1;
      else if (r.attendance === "Tidak Hadir") row.tidakHadir += 1;
    }
    for (const w of wishRows) {
      const row = w.invitation_slug ? bySlug.get(w.invitation_slug) : undefined;
      if (row) row.wishes += 1;
    }
    totals = {
      rsvp: totals.rsvp,
      hadir: totals.hadir,
      tidakHadir: totals.tidakHadir,
      wishes: totals.wishes,
    };
  }

  return NextResponse.json({
    totals: {
      invitations: invitations.length,
      active: invitations.filter((i) => i.is_active).length,
      inactive: invitations.filter((i) => !i.is_active).length,
      rsvp: totals.rsvp,
      hadir: totals.hadir,
      tidakHadir: totals.tidakHadir,
      wishes: totals.wishes,
    },
    perInvitation: [...bySlug.values()].sort(
      (a, b) => b.hadir + b.tidakHadir + b.wishes - (a.hadir + a.tidakHadir + a.wishes)
    ),
  });
}
