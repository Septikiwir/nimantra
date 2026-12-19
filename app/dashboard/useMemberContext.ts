"use client";

import { useEffect, useState } from "react";
import {
  fetchMyAccount,
  fetchWorkspaceContext,
  type ClientAccount,
  type WorkspaceContextPayload,
} from "@/lib/account-client";

/**
 * Konteks akun + workspace untuk halaman member Tahap E.
 * Data dari endpoint lama ter-scope workspace; tidak ada API baru.
 */
export function useMemberContext() {
  const [account, setAccount] = useState<ClientAccount | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceContextPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchMyAccount(),
      fetchWorkspaceContext().then((ctx) => ctx.workspace).catch(() => null),
    ])
      .then(([nextAccount, nextWorkspace]) => {
        if (!active) return;
        setAccount(nextAccount);
        setWorkspace(nextWorkspace);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat akun");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isStaffWorkspace = Boolean(workspace && !workspace.isOwnWorkspace);
  const isVendorWorkspace =
    account?.accountKind === "vendor" || workspace?.ownerKind === "vendor";

  return { account, setAccount, workspace, loading, error, isStaffWorkspace, isVendorWorkspace };
}
