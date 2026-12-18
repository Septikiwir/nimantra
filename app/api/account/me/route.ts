import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";

/**
 * Profil akun login untuk sidebar/dashboard. Role dibaca dari tabel
 * accounts di server; browser tidak bisa menentukan role sendiri.
 * Akun pending tetap boleh membaca profilnya (onboarding tahap berikut),
 * tetapi API data admin menolaknya sampai status active.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { account } = auth;
  return NextResponse.json({
    account: {
      userId: account.user_id,
      email: account.email,
      displayName: account.display_name,
      accountKind: account.account_kind,
      role: account.role,
      status: account.status,
      trialState: account.trial_state,
      currentPlanCode: account.current_plan_code,
      planExpiresAt: account.plan_expires_at,
      quotaOverride: account.quota_override,
      legacy: Boolean(account.legacy),
    },
  });
}
