import { NextResponse } from "next/server";
import { validateInviteAccount } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";
import { inviteAccount } from "@/lib/server-invite";

/** Undang akun manual oleh admin utama (email undangan Supabase Auth). */
export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json().catch(() => null);
  const validated = validateInviteAccount(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const result = await inviteAccount(auth.supabase, auth.userId, validated.value, null);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}
