import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { PLAN_LABEL } from "@/lib/entitlements";
import {
  fetchStorageUsage,
  resolveAccountPlan,
} from "@/lib/server-entitlements";

/** Pemakaian storage akun login untuk dashboard (terpakai + sisa). */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const plan = await resolveAccountPlan(auth.supabase, auth.account);
  const usage = await fetchStorageUsage(auth.supabase, auth.account, plan);
  const usedBytes = usage.committedBytes + usage.reservedBytes;
  return NextResponse.json({
    plan,
    planLabel: PLAN_LABEL[plan],
    usedBytes,
    committedBytes: usage.committedBytes,
    reservedBytes: usage.reservedBytes,
    legacyBytes: usage.legacyBytes,
    legacyCount: usage.legacyCount,
    objectCount: usage.objectCount,
    quotaBytes: usage.quotaBytes,
    remainingBytes:
      usage.quotaBytes === null
        ? null
        : Math.max(0, usage.quotaBytes - usedBytes),
    overrideBytes: usage.overrideBytes,
    schemaMissing: usage.schemaMissing,
  });
}
