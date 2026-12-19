import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { claimTeamInvites } from "@/lib/server-workspace";

/**
 * Klaim undangan tim setelah login (Google/email). Hanya undangan
 * yang emailnya sama persis dengan email sesi terverifikasi dan
 * belum kedaluwarsa yang menjadi aktif; RPC memeriksa seat lagi
 * secara atomik. Dipanggil layout admin sekali per sesi.
 */
export async function POST(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const result = await claimTeamInvites(auth);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({
    claimed: result.claimed,
    schemaMissing: result.schemaMissing,
  });
}
