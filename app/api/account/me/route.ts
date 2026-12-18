import { NextResponse } from "next/server";
import { accountPayload, requireAccount } from "@/lib/server-auth";

/**
 * Profil akun login untuk sidebar/dashboard. Role dibaca dari tabel
 * accounts di server; browser tidak bisa menentukan role sendiri.
 * Akun pending tetap boleh membaca profilnya untuk onboarding/status,
 * tetapi API data admin menolaknya sampai status active.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  return NextResponse.json({ account: accountPayload(auth.account) });
}
