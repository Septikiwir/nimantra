import { NextResponse } from "next/server";
import { validateInviteAccount } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";
import { inviteAccount } from "@/lib/server-invite";
import { isUuid } from "@/lib/vendor-credit";

/**
 * Undang pengirim lead menjadi akun. Lead tidak membawa email, jadi
 * admin utama mengisi email tujuan; profil usaha/kota/WhatsApp diambil
 * dari lead dan lead ditandai terkonversi.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Kiriman tidak valid" }, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  const validated = validateInviteAccount(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const result = await inviteAccount(
    auth.supabase,
    auth.userId,
    {
      ...validated.value,
      role: "member",
      accountKind: validated.value.accountKind ?? "vendor",
    },
    id
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}
