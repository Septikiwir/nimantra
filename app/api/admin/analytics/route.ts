import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { isInternalStaff } from "@/lib/account-access";
import { requireWorkspace } from "@/lib/server-workspace";

type InvitationRow = {
  id: string;
  slug: string;
  template_version: string;
  is_active: boolean;
  created_at: string;
  bride_name?: string | null;
  groom_name?: string | null;
  content?: { couple?: { bride?: { shortName?: string }; groom?: { shortName?: string } } } | null;
};
type RsvpRow = { invitation_slug?: string | null; attendance?: string; created_at?: string };
type WishRow = { invitation_slug?: string | null; created_at?: string };

const ANALYTICS_INVITATION_SELECT =
  "id, slug, template_version, is_active, created_at, owner_id, bride_name:content->couple->bride->>shortName, groom_name:content->couple->groom->>shortName";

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

  const ownerFilter = superAdmin ? null : workspace.ownerId;
  const rpcPromise = auth.supabase.rpc("analytics_guest_counts", {
    p_owner_id: superAdmin ? null : workspace.ownerId,
  }) as unknown as Promise<{
    data: { slug: string; hadir: number; tidak_hadir: number; wishes: number }[] | null;
    error: { code?: string; message: string } | null;
  }>;

  let invQuery = auth.supabase
    .from("invitations")
    .select(ANALYTICS_INVITATION_SELECT as "*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (ownerFilter) invQuery = invQuery.eq("owner_id", ownerFilter);

  const [invInitial, rpc] = await Promise.all([
    invQuery as unknown as Promise<{
      data: InvitationRow[] | null;
      error: { code?: string; message: string } | null;
    }>,
    rpcPromise,
  ]);
  let inv = invInitial;
  if (inv.error && auth.account.legacy && isMissingInvitationOwnershipColumn(inv.error)) {
    inv = (await auth.supabase
      .from("invitations")
      .select("id, slug, template_version, is_active, created_at, content")
      .order("created_at", { ascending: false })) as unknown as {
      data: InvitationRow[] | null;
      error: { code?: string; message: string } | null;
    };
  } else if (inv.error && /->|PGRST/.test(inv.error.message || "")) {
    let fallbackInv = auth.supabase
      .from("invitations")
      .select("id, slug, template_version, is_active, created_at, content, owner_id")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (ownerFilter) fallbackInv = fallbackInv.eq("owner_id", ownerFilter);
    inv = (await fallbackInv) as unknown as {
      data: InvitationRow[] | null;
      error: { code?: string; message: string } | null;
    };
  }
  if (inv.error) {
    console.error("[admin/analytics] failed:", inv.error.message);
    return NextResponse.json({ error: "Gagal memuat analitik" }, { status: 500 });
  }

  const invitations = (inv.data ?? []) as InvitationRow[];
  const bySlug = new Map(
    invitations.map((i) => {
      const bride = i.bride_name ?? i.content?.couple?.bride?.shortName;
      const groom = i.groom_name ?? i.content?.couple?.groom?.shortName;
      return [
        i.slug,
        {
          slug: i.slug,
          template: i.template_version,
          isActive: i.is_active,
          couple: [bride, groom].filter(Boolean).join(" & ") || i.slug,
          hadir: 0,
          tidakHadir: 0,
          wishes: 0,
        },
      ];
    })
  );

  // Batch 6 (C-10): agregasi di SQL lewat RPC analytics_guest_counts
  // berjalan paralel dengan pembacaan daftar undangan ringan di atas.
  const totals = { rsvp: 0, hadir: 0, tidakHadir: 0, wishes: 0 };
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
    let rsvpQuery = auth.supabase
      .from("rsvp")
      .select("invitation_slug, attendance, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);
    let wishesQuery = auth.supabase
      .from("wishes")
      .select("invitation_slug, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);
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
    for (const row of bySlug.values()) {
      totals.hadir += row.hadir;
      totals.tidakHadir += row.tidakHadir;
      totals.wishes += row.wishes;
    }
    totals.rsvp = totals.hadir + totals.tidakHadir;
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
