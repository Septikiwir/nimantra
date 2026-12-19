"use client";

import React from "react";
import { adminFetch } from "@/lib/admin-client";
import { authHeaders } from "@/lib/client-auth";
import { TEAM_ROLE_LABEL, type TeamMemberRole } from "@/lib/workspace-access";

type Member = {
  id: string;
  email: string;
  role: TeamMemberRole;
  status: string;
  expiresAt: string | null;
  acceptedAt: string | null;
};

type TeamPayload = {
  members: Member[];
  seatLimit: number;
  seatsUsed: number;
  role: string;
  ownerId: string;
  ownerLabel?: string;
  personal?: boolean;
  schemaMissing: boolean;
  hint?: string;
};

/**
 * Panel tim workspace vendor: daftar staf, seat, undang/ubah peran/
 * cabut (owner + admin staf). Editor/viewer hanya membaca. Semua
 * penegakan di server/RPC; panel ini hanya menampilkan hasilnya.
 */
export default function TeamPanel() {
  const [team, setTeam] = React.useState<TeamPayload | null>(null);
  const [error, setError] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<TeamMemberRole>("editor");
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const payload = await adminFetch<TeamPayload>("/api/account/team");
      setTeam(payload);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat tim");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (!team && !error) return null;
  if (team?.personal) return null;

  const canManage = team?.role === "owner" || team?.role === "admin";

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/account/team", {
        method: "POST",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          email,
          role,
          idempotencyKey: `team-ui-${crypto.randomUUID()}`,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal mengundang staf");
      setEmail("");
      setNotice(
        payload.invitedAuthUser
          ? "Undangan terkirim. Staf mengatur kata sandi lewat email, lalu akses aktif saat login."
          : "Undangan dibuat. Staf mengaktifkan akses saat login dengan email tersebut."
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengundang staf");
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(member: Member, nextRole: TeamMemberRole) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/team", {
        method: "PATCH",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ memberId: member.id, role: nextRole }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal mengubah peran");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah peran");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(member: Member) {
    if (!window.confirm(`Cabut akses ${member.email} sekarang?`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/team", {
        method: "DELETE",
        headers: await authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ memberId: member.id }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Gagal mencabut akses");
      setNotice("Akses staf dicabut dan berlaku segera.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencabut akses");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card" style={{ marginBottom: 20 }} aria-label="Tim workspace">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "baseline" }}>
        <strong style={{ fontSize: 16 }}>Tim Workspace</strong>
        {team && (
          <span className="admin-badge admin-badge-blue">
            Seat {team.seatsUsed}/{team.seatLimit} termasuk pemilik
          </span>
        )}
        {team?.ownerLabel && (
          <span className="admin-p" style={{ fontSize: 13 }}>{team.ownerLabel}</span>
        )}
      </div>
      <p className="admin-p" style={{ marginTop: 6 }}>
        Viewer membaca undangan/tamu/analitik. Editor membuat &amp; mengedit
        undangan memakai kredit pemilik. Admin staf juga mengelola tim,
        branding, dan melihat kredit/order — checkout tetap pemilik.
      </p>

      {team?.schemaMissing && (
        <p className="admin-alert" role="status" style={{ marginTop: 12 }}>
          {team.hint || "Fitur tim belum diaktifkan di server."}
        </p>
      )}
      {error && (
        <p className="admin-alert error" role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
      {notice && (
        <p className="admin-alert" role="status" style={{ marginTop: 12 }}>
          {notice}
        </p>
      )}

      {team && team.members.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0", display: "grid", gap: 10 }}>
          {team.members.map((member) => (
            <li
              key={member.id}
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                border: "1px solid var(--color-admin-border, #e2e8f0)",
                borderRadius: 12,
                opacity: member.status === "revoked" ? 0.55 : 1,
              }}
            >
              <span style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{member.email}</span>
              <span className="admin-badge admin-badge-gray">
                {TEAM_ROLE_LABEL[member.role]}
              </span>
              <span className="admin-badge admin-badge-gray">
                {member.status === "active"
                  ? "Aktif"
                  : member.status === "invited"
                    ? `Diundang${member.expiresAt ? ` · s.d. ${new Date(member.expiresAt).toLocaleDateString("id-ID")}` : ""}`
                    : "Dicabut"}
              </span>
              {canManage && member.status !== "revoked" && (
                <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <select
                    className="admin-input"
                    style={{ width: "auto", minHeight: 44 }}
                    value={member.role}
                    disabled={busy}
                    aria-label={`Peran ${member.email}`}
                    onChange={(event) =>
                      void changeRole(member, event.target.value as TeamMemberRole)
                    }
                  >
                    <option value="admin">Admin staf</option>
                    <option value="editor">Editor</option>
                    <option value="viewer">Pengamat</option>
                  </select>
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger"
                    style={{ minHeight: 44 }}
                    disabled={busy}
                    onClick={() => void revoke(member)}
                  >
                    Cabut
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && !team?.schemaMissing && (
        <form
          onSubmit={invite}
          style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}
        >
          <input
            className="admin-input"
            style={{ flex: "2 1 220px", minHeight: 44 }}
            type="email"
            required
            placeholder="Email staf"
            aria-label="Email staf"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <select
            className="admin-input"
            style={{ flex: "1 1 150px", minHeight: 44 }}
            aria-label="Peran staf baru"
            value={role}
            onChange={(event) => setRole(event.target.value as TeamMemberRole)}
          >
            <option value="admin">Admin staf</option>
            <option value="editor">Editor</option>
            <option value="viewer">Pengamat</option>
          </select>
          <button
            type="submit"
            className="admin-btn admin-btn-primary"
            style={{ minHeight: 44 }}
            disabled={busy}
          >
            {busy ? "Mengundang…" : "Undang staf"}
          </button>
        </form>
      )}
    </section>
  );
}
