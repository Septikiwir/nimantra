"use client";

import React from "react";
import { adminFetch } from "@/lib/admin-client";
import { authHeaders } from "@/lib/client-auth";
import { TEAM_ROLE_LABEL, type TeamMemberRole } from "@/lib/workspace-access";
import { useToast } from "../Toast";
import { isLikelyEmail } from "@/lib/member-plan-display";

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
export default function TeamPanel({ member = false }: { member?: boolean } = {}) {
  const { showToast, toastNode } = useToast();
  const toast = (type: "success" | "error" | "warning", text: string) => {
    if (member) showToast(type, text);
  };
  const [revokeTarget, setRevokeTarget] = React.useState<Member | null>(null);
  const [emailError, setEmailError] = React.useState("");
  const revokeCancelRef = React.useRef<HTMLButtonElement | null>(null);
  const revokeTriggerRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!revokeTarget) return;
    revokeCancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setRevokeTarget(null);
        revokeTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revokeTarget]);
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
      const text = err instanceof Error ? err.message : "Gagal memuat tim";
      setError(text);
      toast("error", text);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (!team && !error) return null;
  if (team?.personal) return null;

  const canManage = team?.role === "owner" || team?.role === "admin";
  const memberSurface = member;

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (member && !isLikelyEmail(email)) {
      setEmailError(
        email.trim()
          ? "Format email staf belum valid. Contoh: staf@usaha.co.id"
          : "Email staf wajib diisi."
      );
      toast("warning", "Periksa email staf di bawah field undang.");
      return;
    }
    setEmailError("");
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
      toast("success", `Staf ${email} diundang sebagai ${TEAM_ROLE_LABEL[role]}.`);
      await load();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal mengundang staf";
      setError(text);
      toast("error", `Gagal mengundang staf: ${text}`);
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
      toast("success", `Peran ${member.email} diubah menjadi ${TEAM_ROLE_LABEL[nextRole]}.`);
      await load();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal mengubah peran";
      setError(text);
      toast("error", `Gagal mengubah peran: ${text}`);
    } finally {
      setBusy(false);
    }
  }

  function askRevoke(member: Member, trigger: HTMLButtonElement) {
    if (memberSurface) {
      revokeTriggerRef.current = trigger;
      setRevokeTarget(member);
      return;
    }
    if (!window.confirm(`Cabut akses ${member.email} sekarang?`)) return;
    void revoke(member);
  }

  async function revoke(member: Member) {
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
      toast("success", `Akses ${member.email} dicabut dan berlaku segera.`);
      setRevokeTarget(null);
      revokeTriggerRef.current?.focus();
      await load();
    } catch (err) {
      const text = err instanceof Error ? err.message : "Gagal mencabut akses";
      setError(text);
      toast("error", `Gagal mencabut akses: ${text}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={member ? "admin-card member-team-card" : "admin-card"} style={{ marginBottom: 20 }} aria-label="Tim workspace">
      {member && toastNode}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "baseline" }}>
        <strong style={{ fontSize: 16 }} role="heading" aria-level={2}>Tim Workspace</strong>
        {team && !member && (
          <span className="admin-badge admin-badge-blue">
            Seat {team.seatsUsed}/{team.seatLimit} termasuk pemilik
          </span>
        )}
        {team?.ownerLabel && (
          <span className="admin-p" style={{ fontSize: 13 }}>{team.ownerLabel}</span>
        )}
      </div>
      {!member && (
        <p className="admin-p" style={{ marginTop: 6 }}>
          Viewer membaca undangan/tamu/analitik. Editor membuat &amp; mengedit
          undangan memakai kredit pemilik. Admin staf juga mengelola tim,
          branding, dan melihat kredit/order — checkout tetap pemilik.
        </p>
      )}
      {member && team && (
        <>
          <div className="member-seat-bar" role="status" aria-label={`Seat terpakai ${team.seatsUsed} dari ${team.seatLimit}`}>
            <span>
              Seat terpakai <strong>{team.seatsUsed}/{team.seatLimit}</strong> termasuk
              pemilik{team.seatsUsed >= team.seatLimit ? " — seat penuh, naik plan untuk menambah staf." : "."}
            </span>
            <span className="member-seat-meter" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (team.seatsUsed / Math.max(1, team.seatLimit)) * 100)}%` }} />
            </span>
          </div>
          <ul className="member-role-list">
            <li><strong>Pengamat (viewer):</strong> membaca undangan, tamu, dan analitik; tidak bisa mengubah apa pun.</li>
            <li><strong>Editor:</strong> membuat &amp; mengedit undangan memakai kredit pemilik.</li>
            <li><strong>Admin staf:</strong> seperti editor, plus mengelola tim &amp; branding dan melihat kredit/order.</li>
            <li><strong>Khusus pemilik:</strong> checkout/beli kredit, menghapus undangan, mengganti slug, dan transfer kepemilikan.</li>
          </ul>
        </>
      )}

      {team?.schemaMissing && (
        <p className="admin-alert" role="status" style={{ marginTop: 12 }}>
          {team.hint || (member ? "Fitur tim belum aktif. Hubungi admin Nimantra untuk mengaktifkannya." : "Fitur tim belum diaktifkan di server.")}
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

      {member && team && team.members.length === 0 && !team.schemaMissing && (
        <div className="member-empty-note" role="status">
          Belum ada staf. Undang staf pertama lewat email di bawah — mereka
          masuk dengan akun sendiri, tanpa berbagi kata sandi pemilik.
        </div>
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
                background:
                  member.status === "revoked" ? "var(--member-surface-soft, #f1f5f9)" : undefined,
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
                    onClick={(event) => askRevoke(member, event.currentTarget)}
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
          noValidate={member || undefined}
          style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16, alignItems: "start" }}
        >
          <div style={{ flex: "2 1 220px", display: "grid", gap: 6 }}>
            {member && <label className="admin-label" htmlFor="team-invite-email">Email staf</label>}
            <input
              id={member ? "team-invite-email" : undefined}
              className="admin-input"
              style={{ minHeight: 44 }}
              type="email"
              required={!member}
              placeholder="Email staf"
              aria-label="Email staf"
              aria-invalid={member && emailError ? true : undefined}
              aria-describedby={member && emailError ? "team-invite-email-error" : undefined}
              value={email}
              onChange={(event) => { setEmail(event.target.value); setEmailError(""); }}
            />
            {member && emailError && (
              <p id="team-invite-email-error" className="member-field-warning" role="alert">
                {emailError}
              </p>
            )}
          </div>
          <div style={{ flex: "1 1 150px", display: "grid", gap: 6 }}>
            {member && <label className="admin-label" htmlFor="team-invite-role">Peran staf baru</label>}
          <select
            id={member ? "team-invite-role" : undefined}
            className="admin-input"
            style={{ minHeight: 44 }}
            aria-label="Peran staf baru"
            value={role}
            onChange={(event) => setRole(event.target.value as TeamMemberRole)}
          >
            <option value="admin">Admin staf</option>
            <option value="editor">Editor</option>
            <option value="viewer">Pengamat</option>
          </select>
          </div>
          <button
            type="submit"
            className="admin-btn admin-btn-primary"
            style={{ minHeight: 44, marginTop: member ? 26 : 0 }}
            disabled={busy}
          >
            {busy ? "Mengundang…" : "Undang staf"}
          </button>
        </form>
      )}

      {member && revokeTarget && (
        <>
          <div
            className="member-modal-backdrop"
            onClick={() => { if (!busy) { setRevokeTarget(null); revokeTriggerRef.current?.focus(); } }}
          />
          <div className="member-modal" role="dialog" aria-modal="true" aria-labelledby="team-revoke-title">
            <h2 id="team-revoke-title">Cabut Akses Staf?</h2>
            <p>
              Akses <strong>{revokeTarget.email}</strong> ({TEAM_ROLE_LABEL[revokeTarget.role]})
              dicabut sekarang dan berlaku segera. Undangan yang sudah dibuat
              staf ini tetap milik workspace pemilik.
            </p>
            <div className="member-modal-actions">
              <button
                type="button"
                ref={revokeCancelRef}
                className="admin-btn admin-btn-ghost"
                disabled={busy}
                onClick={() => { setRevokeTarget(null); revokeTriggerRef.current?.focus(); }}
              >
                Batal
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-danger"
                disabled={busy}
                onClick={() => void revoke(revokeTarget)}
              >
                {busy ? "Mencabut…" : "Ya, Cabut Akses"}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
