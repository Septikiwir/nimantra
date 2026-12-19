import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { listWorkspaces, requireWorkspace } from "@/lib/server-workspace";

/**
 * Workspace yang boleh dipilih aktor + workspace efektif request ini.
 * Pilihan browser divalidasi ulang di server; daftar ini hanya untuk
 * switcher UI, bukan sumber hak.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const [listed, current] = await Promise.all([
    listWorkspaces(auth),
    requireWorkspace(auth, request),
  ]);
  return NextResponse.json({
    workspaces: listed.workspaces,
    schemaMissing: listed.schemaMissing,
    current: current.ok
      ? {
          ownerId: current.workspace.ownerId,
          role: current.workspace.role,
          isOwnWorkspace: current.workspace.isOwnWorkspace,
          impersonation: current.workspace.impersonation
            ? {
                targetId: current.workspace.impersonation.targetId,
                expiresAt: current.workspace.impersonation.expiresAt,
              }
            : null,
        }
      : null,
    currentError: current.ok ? null : current.error,
  });
}
