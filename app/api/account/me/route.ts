import { NextResponse } from "next/server";
import { accountPayload, requireAccount } from "@/lib/server-auth";
import { creditSummaryPayload, fetchCreditSummary } from "@/lib/server-credit";

/**
 * Profil akun login untuk sidebar/dashboard. Role dibaca dari tabel
 * accounts di server; browser tidak bisa menentukan role sendiri.
 * Akun pending tetap boleh membaca profilnya untuk onboarding/status,
 * tetapi API data admin menolaknya sampai status active.
 * Vendor menerima ringkasan saldo kredit (lot FIFO) untuk dashboard.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  let credit = null;
  let creditSchemaMissing = false;
  if (auth.account.account_kind === "vendor") {
    const result = await fetchCreditSummary(auth.supabase, auth.userId);
    if (result.ok) {
      credit = creditSummaryPayload(result.summary);
    } else {
      creditSchemaMissing = result.missingSchema;
      if (!result.missingSchema) {
        console.error("[account-me] credit summary failed:", result.error);
      }
    }
  }
  return NextResponse.json({
    account: accountPayload(auth.account),
    credit,
    creditSchemaMissing,
  });
}
