"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { authHeaders } from "@/lib/client-auth";
import {
  WORKSPACE_CHANGED_EVENT,
  getImpersonationSession,
  getSelectedWorkspace,
  setImpersonationSession,
  setSelectedWorkspace,
  type ImpersonationSession,
} from "@/lib/workspace-client";
import { TEAM_ROLE_LABEL, type TeamRole } from "@/lib/workspace-access";

type WorkspaceOption = {
  ownerId: string;
  label: string;
  accountKind: string | null;
  planCode: string | null;
  role: string;
  isOwn: boolean;
  seatLimit: number;
};

function roleLabel(role: string): string {
  if (role === "super_admin") return "Admin utama";
  if (role === "website_admin") return "Admin website";
  if (role === "operator") return "Operator";
  return TEAM_ROLE_LABEL[role as TeamRole] || role;
}

/**
 * Banner impersonasi (wajib jelas, hitung mundur, tombol akhiri) +
 * switcher workspace vendor. Pilihan workspace hanya petunjuk UI;
 * server memvalidasi membership setiap request.
 */
export default function WorkspaceChrome({
  accountRole,
}: {
  accountRole: string | null;
}) {
  const router = useRouter();
  const [impersonation, setImpersonation] =
    React.useState<ImpersonationSession | null>(null);
  const [workspaces, setWorkspaces] = React.useState<WorkspaceOption[]>([]);
  const [selected, setSelected] = React.useState<string>("");
  const [now, setNow] = React.useState(() => Date.now());
  const [ending, setEnding] = React.useState(false);

  const refresh = React.useCallback(async () => {
    setImpersonation(getImpersonationSession());
    try {
      const response = await fetch("/api/account/workspaces", {
        headers: await authHeaders(),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(payload?.workspaces)) return;
      const options = payload.workspaces as WorkspaceOption[];
      setWorkspaces(options);
      const stored = getSelectedWorkspace();
      const valid = options.find((option) => option.ownerId === stored);
      if (stored && !valid) {
        // Membership dicabut / akun berganti: kembali ke workspace sendiri.
        setSelectedWorkspace(null);
        setSelected(options.find((option) => option.isOwn)?.ownerId || "");
        router.refresh();
        return;
      }
      setSelected(
        valid?.ownerId ||
          options.find((option) => option.isOwn)?.ownerId ||
          ""
      );
    } catch {
      // Switcher gagal dimuat tidak memblokir dashboard sendiri.
    }
  }, [router]);

  React.useEffect(() => {
    void refresh();
    const onChange = () => void refresh();
    window.addEventListener(WORKSPACE_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(WORKSPACE_CHANGED_EVENT, onChange);
  }, [refresh]);

  React.useEffect(() => {
    if (!impersonation) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [impersonation]);

  async function endImpersonation() {
    if (!impersonation || ending) return;
    setEnding(true);
    try {
      await fetch("/api/admin/impersonation", {
        method: "DELETE",
        headers: await authHeaders(),
      });
    } catch {
      // Grant kedaluwarsa sendiri maks 15 menit; bersihkan UI tetap.
    } finally {
      setImpersonationSession(null);
      setImpersonation(null);
      setEnding(false);
      router.replace("/admin/users");
      router.refresh();
    }
  }

  if (impersonation) {
    const remaining = Math.max(
      0,
      Math.ceil((new Date(impersonation.expiresAt).getTime() - now) / 1000)
    );
    const minutes = Math.floor(remaining / 60);
    const seconds = String(remaining % 60).padStart(2, "0");
    return (
      <div
        role="alert"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 12,
          padding: "12px 16px",
          marginBottom: 16,
          borderRadius: 14,
          border: "2px solid #b45309",
          background: "#fffbeb",
          color: "#78350f",
        }}
      >
        <strong>Mode impersonasi baca-saja</strong>
        <span>
          Melihat sebagai {impersonation.targetLabel}. Semua perubahan
          ditolak server. Sisa {minutes}:{seconds}.
        </span>
        <button
          type="button"
          className="admin-btn"
          style={{
            marginLeft: "auto",
            minHeight: 44,
            background: "#92400e",
            color: "#fff",
            borderColor: "#92400e",
          }}
          onClick={endImpersonation}
          disabled={ending}
        >
          {ending ? "Mengakhiri…" : "Akhiri impersonasi"}
        </button>
      </div>
    );
  }

  if (accountRole !== "member" || workspaces.length <= 1) return null;

  return (
    <div
      className="admin-card"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 12,
        marginBottom: 16,
        padding: "12px 16px",
      }}
    >
      <label
        htmlFor="workspace-switcher"
        style={{ fontWeight: 700, fontSize: 14 }}
      >
        Workspace
      </label>
      <select
        id="workspace-switcher"
        className="admin-input"
        style={{ width: "auto", minWidth: 240, minHeight: 44, flex: "1 1 240px" }}
        value={selected}
        onChange={(event) => {
          const ownerId = event.target.value;
          const option = workspaces.find((item) => item.ownerId === ownerId);
          setSelected(ownerId);
          setSelectedWorkspace(option?.isOwn ? null : ownerId);
          router.refresh();
          window.location.reload();
        }}
      >
        {workspaces.map((option) => (
          <option key={option.ownerId} value={option.ownerId}>
            {option.label} — {roleLabel(option.role)}
            {option.isOwn ? " (saya)" : ""}
          </option>
        ))}
      </select>
      <span className="admin-p" style={{ fontSize: 13 }}>
        Kredit, storage, tier, dan branding mengikuti pemilik workspace.
      </span>
    </div>
  );
}
