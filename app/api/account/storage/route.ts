import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { PLAN_LABEL } from "@/lib/entitlements";
import {
  fetchStorageUsage,
  resolveAccountPlan,
} from "@/lib/server-entitlements";
import { requireWorkspace } from "@/lib/server-workspace";

/** Pemakaian storage akun login untuk dashboard (terpakai + sisa). */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const resolved = await requireWorkspace(auth, request, "storage:read");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const plan = await resolveAccountPlan(auth.supabase, resolved.workspace.owner);
  const usage = await fetchStorageUsage(auth.supabase, resolved.workspace.owner, plan);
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
