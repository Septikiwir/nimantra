"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchAccountOverview, invalidateAccountCache } from "@/lib/account-client";
import type { AccountRole } from "@/lib/plans";
import { supabase } from "@/lib/supabase";
import { clearWorkspaceContext } from "@/lib/workspace-client";
import { useToast } from "../../Toast";
import FizahReplacePanel from "../FizahReplacePanel";
import MediaCopyR2Panel from "../MediaCopyR2Panel";

type Notice = { type: "success" | "error"; text: string } | null;

function formatWib(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`;
}

function passwordErrorMessage(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("same") || lower.includes("different from the old")) {
    return "Kata sandi baru harus berbeda dari kata sandi lama.";
  }
  if (lower.includes("weak") || lower.includes("at least") || lower.includes("characters")) {
    return "Kata sandi terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.";
  }
  if (lower.includes("session") || lower.includes("jwt") || lower.includes("token")) {
    return "Sesi login sudah berakhir. Keluar lalu masuk lagi, kemudian coba ganti kata sandi.";
  }
  return `Gagal mengganti kata sandi: ${message}`;
}

export default function SettingsPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AccountRole | null>(null);
  const [lastSignIn, setLastSignIn] = useState("");
  const [createdAt, setCreatedAt] = useState("");
  const [loadingAccount, setLoadingAccount] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const { showToast } = useToast();
  useEffect(() => {
    if (notice) showToast(notice.type, notice.text);
  }, [notice, showToast]);

  const loadAccount = useCallback(async () => {
    setLoadingAccount(true);
    setAccountError("");
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      setEmail("");
      setLastSignIn("");
      setCreatedAt("");
      setAccountError(
        "Info akun tidak dapat dimuat. Sesi mungkin sudah berakhir — coba muat ulang, atau keluar lalu masuk lagi."
      );
    } else {
      setEmail(data.user.email || "");
      setLastSignIn(data.user.last_sign_in_at || "");
      setCreatedAt(data.user.created_at || "");
      fetchAccountOverview()
        .then((overview) => setRole(overview.account.role))
        .catch(() => {});
    }
    setLoadingAccount(false);
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const longEnough = password.length >= 8;
  const hasLetterAndNumber = /[A-Za-z]/.test(password) && /\d/.test(password);
  const confirmMismatch = confirm.length > 0 && password !== confirm;
  const canSubmit = longEnough && hasLetterAndNumber && password === confirm && !saving;

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!longEnough) {
      setNotice({ type: "error", text: "Kata sandi baru minimal 8 karakter." });
      return;
    }
    if (!hasLetterAndNumber) {
      setNotice({ type: "error", text: "Kata sandi baru harus mengandung huruf dan angka." });
      return;
    }
    if (password !== confirm) {
      setNotice({ type: "error", text: "Konfirmasi kata sandi tidak sama." });
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      setNotice({ type: "error", text: passwordErrorMessage(error.message) });
    } else {
      setPassword("");
      setConfirm("");
      setShowPassword(false);
      setShowConfirm(false);
      setNotice({
        type: "success",
        text: "Kata sandi berhasil diganti. Gunakan kata sandi baru saat masuk berikutnya.",
      });
    }
  }

  async function logout() {
    setLoggingOut(true);
    setNotice(null);
    const wasMember = role === "member";
    invalidateAccountCache();
    clearWorkspaceContext();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setLoggingOut(false);
      setNotice({ type: "error", text: `Gagal keluar: ${error.message}` });
      return;
    }
    router.replace(wasMember ? "/login" : "/admin/login");
    router.refresh();
  }

  const roleLabel =
    role === "super_admin"
      ? "Admin Utama Ulemika"
      : role === "website_admin"
        ? "Admin Website Ulemika"
        : role === "operator"
          ? "Operator Ulemika"
          : "Administrator Ulemika";

  const initial = (email.trim()[0] || "A").toUpperCase();

  return (
    <div className="animate-fade-in admin-settings-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-h1">Pengaturan</h1>
          <p className="admin-p">Akun admin yang sedang login dan keamanan sesi.</p>
        </div>
      </header>

      {notice && (
        <div className={`admin-alert ${notice.type}`} role="status" aria-live="polite">
          <span>{notice.text}</span>
          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-settings-alert-close"
            onClick={() => setNotice(null)}
            aria-label="Tutup pemberitahuan"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="admin-two-col admin-settings-grid">
        <section className="admin-card admin-section-card" aria-labelledby="settings-account-title">
          <h2 className="admin-h2" id="settings-account-title">Akun Login</h2>

          {loadingAccount ? (
            <div className="admin-settings-skeleton" aria-label="Memuat info akun">
              <span />
              <span />
              <span />
            </div>
          ) : accountError ? (
            <div className="admin-alert error" role="alert">
              <span>{accountError}</span>
              <button type="button" className="admin-btn admin-btn-ghost" onClick={loadAccount}>
                Coba Lagi
              </button>
            </div>
          ) : (
            <>
              <div className="admin-settings-account">
                <span className="admin-settings-avatar" aria-hidden="true">{initial}</span>
                <div className="admin-settings-account-text">
                  <strong>{email || "Administrator"}</strong>
                  <span>{roleLabel}</span>
                </div>
              </div>
              <dl className="admin-dl">
                <div>
                  <dt>Email</dt>
                  <dd>{email || "—"}</dd>
                </div>
                <div>
                  <dt>Login Terakhir</dt>
                  <dd>{formatWib(lastSignIn)}</dd>
                </div>
                <div>
                  <dt>Akun Dibuat</dt>
                  <dd>{formatWib(createdAt)}</dd>
                </div>
                <div>
                  <dt>Peran</dt>
                  <dd>{roleLabel}</dd>
                </div>
              </dl>
            </>
          )}

          <button
            type="button"
            className="admin-btn admin-btn-ghost admin-settings-logout"
            onClick={logout}
            disabled={loggingOut}
          >
            {loggingOut ? "Keluar…" : "Keluar dari Admin"}
          </button>
        </section>

        <section className="admin-card admin-section-card" aria-labelledby="settings-password-title">
          <h2 className="admin-h2" id="settings-password-title">Ganti Kata Sandi</h2>
          <p className="admin-p admin-settings-note">
            Kata sandi diganti langsung melalui Supabase Auth untuk akun di samping.
            Setelah berhasil, gunakan kata sandi baru saat masuk berikutnya.
          </p>
          <form onSubmit={changePassword} className="admin-form-stack" noValidate>
            <div className="admin-field">
              <label htmlFor="settings-new-password">Kata Sandi Baru</label>
              <div className="admin-settings-password-wrap">
                <input
                  id="settings-new-password"
                  type={showPassword ? "text" : "password"}
                  className="admin-input"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter, huruf dan angka"
                  required
                />
                <button
                  type="button"
                  className="admin-settings-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan kata sandi baru" : "Tampilkan kata sandi baru"}
                >
                  {showPassword ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
              <ul className="admin-settings-checks" aria-label="Syarat kata sandi">
                <li className={longEnough ? "ok" : undefined}>
                  {longEnough ? "✓" : "•"} Minimal 8 karakter
                </li>
                <li className={hasLetterAndNumber ? "ok" : undefined}>
                  {hasLetterAndNumber ? "✓" : "•"} Mengandung huruf dan angka
                </li>
              </ul>
            </div>

            <div className="admin-field">
              <label htmlFor="settings-confirm-password">Ulangi Kata Sandi Baru</label>
              <div className="admin-settings-password-wrap">
                <input
                  id="settings-confirm-password"
                  type={showConfirm ? "text" : "password"}
                  className={`admin-input${confirmMismatch ? " error" : ""}`}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  aria-invalid={confirmMismatch || undefined}
                  required
                />
                <button
                  type="button"
                  className="admin-settings-eye"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"}
                >
                  {showConfirm ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
              {confirmMismatch && (
                <span className="admin-settings-field-error" role="alert">
                  Konfirmasi kata sandi tidak sama.
                </span>
              )}
            </div>

            <div>
              <button type="submit" className="admin-btn admin-btn-primary admin-settings-submit" disabled={!canSubmit}>
                {saving ? "Menyimpan…" : "Simpan Kata Sandi"}
              </button>
            </div>
          </form>
        </section>
      </div>

      {role === "super_admin" && <FizahReplacePanel />}
      {role === "super_admin" && <MediaCopyR2Panel />}
    </div>
  );
}
