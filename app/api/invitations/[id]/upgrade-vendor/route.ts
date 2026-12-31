import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";

/**
 * Upgrade undangan trial vendor memakai 1 kredit yang sudah dimiliki:
 * undangan yang sama aktif selamanya, RSVP & ucapan terbuka.
 * Idempoten: upgrade ulang tidak memotong kredit lagi.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.account.account_kind !== "vendor") {
    return NextResponse.json(
      { error: "Hanya akun vendor yang bisa upgrade dengan kredit" },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Undangan tidak valid" }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("upgrade_trial_with_credit", {
    p_account_id: auth.userId,
    p_invitation_id: id,
  });
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[invitations] trial upgrade failed:", error.message);
    }
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const invitation = data as Record<string, unknown>;
  return NextResponse.json({
    data: [invitation],
    idempotentReplay: Boolean(invitation.idempotent_replay),
  });
}
