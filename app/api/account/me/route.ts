import { NextResponse } from "next/server";
import { accountPayload, requireAccount } from "@/lib/server-auth";
import {
  creditSummaryPayload,
  fetchCreditSummary,
  fetchPersonalEntitlements,
} from "@/lib/server-credit";
import { requireWorkspace, writeWorkspaceAudit } from "@/lib/server-workspace";
import { maskAccountContact } from "@/lib/workspace-access";

/**
 * Profil akun efektif untuk sidebar/dashboard.
 * - Normal: akun login sendiri (+ kredit/hak paket sendiri).
 * - Workspace staf: akun aktor tetap dirinya; kredit owner hanya
 *   untuk admin staf/owner (editor/viewer tidak melihat kredit).
 * - Impersonasi: akun target dengan email/WhatsApp tersamar +
 *   kredit target baca-saja; aktor asli dilaporkan terpisah dan
 *   akses kredit/order dicatat audit.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const resolved = await requireWorkspace(auth, request);
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  const effective = workspace.impersonation ? workspace.owner : auth.account;

  let credit = null;
  let creditSchemaMissing = false;
  const canSeeCredit =
    workspace.role === "owner" ||
    workspace.role === "admin" ||
    workspace.role === "impersonation" ||
    workspace.role === "super_admin";
  if (workspace.owner.account_kind === "vendor" && canSeeCredit) {
    const result = await fetchCreditSummary(auth.supabase, workspace.ownerId);
    if (result.ok) {
      credit = creditSummaryPayload(result.summary);
    } else {
      creditSchemaMissing = result.missingSchema;
      if (!result.missingSchema) {
        console.error("[account-me] credit summary failed:", result.error);
      }
    }
  }
  let personalEntitlements = null;
  let personalSchemaMissing = false;
  if (effective.account_kind === "personal" && workspace.isOwnWorkspace) {
    const result = await fetchPersonalEntitlements(auth.supabase, auth.userId);
    if (result.ok) {
      personalEntitlements = result.entitlements;
    } else {
      personalSchemaMissing = result.missingSchema;
      if (!result.missingSchema) {
        console.error("[account-me] personal entitlements failed:", result.error);
      }
    }
  }
  if (workspace.impersonation) {
    await writeWorkspaceAudit(auth.supabase, {
      actorId: auth.userId,
      ownerAccountId: workspace.ownerId,
      action: "impersonation_sensitive_read",
      role: "impersonation",
      after: { scope: "dashboard_credit" },
      reason: workspace.impersonation.reason,
    });
  }
  const payload = accountPayload(effective);
  return NextResponse.json({
    account: workspace.impersonation ? maskAccountContact(payload) : payload,
    actor: workspace.impersonation
      ? { userId: auth.userId, role: auth.account.role }
      : null,
    workspace: {
      ownerId: workspace.ownerId,
      role: workspace.role,
      isOwnWorkspace: workspace.isOwnWorkspace,
      ownerKind: workspace.owner.account_kind,
      ownerPlanCode: workspace.owner.current_plan_code,
    },
    impersonation: workspace.impersonation
      ? {
          targetId: workspace.impersonation.targetId,
          expiresAt: workspace.impersonation.expiresAt,
          readOnly: true,
        }
      : null,
    credit,
    creditSchemaMissing,
    personalEntitlements,
    personalSchemaMissing,
  });
}
