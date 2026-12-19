"use client";

/**
 * Pengaturan member (/dashboard/settings) — Tahap E.
 * Profil ditampilkan jujur dari data akun: belum ada API update profil
 * di revamp ini, jadi nama/usaha/kota tidak berpura-pura bisa diedit.
 * Yang benar-benar bisa diubah: nomor WhatsApp (panel klaim trial) dan
 * kata sandi (Supabase Auth). Keluar menuju /login pengguna.
 */
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { clearWorkspaceContext } from "@/lib/workspace-client";
import { useToast } from "../../Toast";
import WhatsappTrialPanel from "../../admin/WhatsappTrialPanel";
import { useMemberContext } from "../useMemberContext";
import { planDisplayName } from "@/lib/member-plan-display";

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

export default function MemberSettingsPage() {
  const router = useRouter();
  const { showToast, toastNode } = useToast();
  const { account, loading, error, isStaffWorkspace } = useMemberContext();
  const [email, setEmail] = useState("");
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
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadAccount = useCallback(async () => {
    setLoadingAccount(true);
    setAccountError("");
    const { data, error: authError } = await supabase.auth.getUser();
    if (authError || !data.user) {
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
    }
    setLoadingAccount(false);
  }, []);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  const longEnough = password.length >= 8;
  const hasLetterAndNumber = /[A-Za-z]/.test(password) && /\d/.test(password);
  const confirmMismatch = confirm.length > 0 && password !== confirm;
  const canSubmit = longEnough && hasLetterAndNumber && password === confirm && !saving;

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    if (!longEnough || !hasLetterAndNumber || password !== confirm) {
      const text = !longEnough
        ? "Kata sandi baru minimal 8 karakter."
        : !hasLetterAndNumber
          ? "Kata sandi baru harus mengandung huruf dan angka."
          : "Konfirmasi kata sandi tidak sama.";
      setNotice({ type: "error", text });
      showToast("warning", text);
      return;
    }
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) {
      const text = passwordErrorMessage(updateError.message);
      setNotice({ type: "error", text });
      showToast("error", text);
    } else {
      setPassword("");
      setConfirm("");
      setShowPassword(false);
      setShowConfirm(false);
      setNotice({
        type: "success",
        text: "Kata sandi berhasil diganti. Gunakan kata sandi baru saat masuk berikutnya.",
      });
      showToast("success", "Kata sandi berhasil diganti.");
    }
  }

  async function logout() {
    setLoggingOut(true);
    setNotice(null);
    clearWorkspaceContext();
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setLoggingOut(false);
      const text = `Gagal keluar: ${signOutError.message}`;
      setNotice({ type: "error", text });
      showToast("error", text);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  const isVendor = account?.accountKind === "vendor";
  const kindLabel = isVendor ? "Vendor" : "Pribadi";
  const initial = (account?.displayName?.[0] || email.trim()[0] || "N").toUpperCase();

  return (
    <div className="member-page">
      {toastNode}
      <header className="member-page-head">
        <h1 className="member-page-title">Pengaturan</h1>
        <p className="admin-p">
          Profil akun {kindLabel.toLowerCase()}, nomor WhatsApp, dan keamanan
          sesi loginmu.
        </p>
      </header>

      {notice && (
        <div
          className={`admin-alert ${notice.type}`}
          role={notice.type === "error" ? "alert" : "status"}
          aria-live={notice.type === "error" ? "assertive" : "polite"}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => setNotice(null)}
            aria-label="Tutup pemberitahuan"
          >
            Tutup
          </button>
        </div>
      )}

      <section className="admin-card member-settings-card" aria-labelledby="member-profile-title">
        <h2 className="member-panel-title" id="member-profile-title">Profil</h2>
        {loading ? (
          <p className="admin-p" aria-busy="true">Memuat profil…</p>
        ) : error || !account ? (
          <div className="admin-alert error" role="alert">
            <span>{error || "Profil tidak dapat dimuat."}</span>
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => window.location.reload()}>
              Coba Lagi
            </button>
          </div>
        ) : (
          <>
            <div className="member-settings-account">
              <span className="member-settings-avatar" aria-hidden="true">{initial}</span>
              <div>
                <strong>{account.displayName || email || "Pengguna Nimantra"}</strong>
                <span>Akun {kindLabel} Nimantra</span>
              </div>
            </div>
            <dl className="member-settings-dl">
              <div><dt>Nama</dt><dd>{account.displayName || "—"}</dd></div>
              <div><dt>Jenis akun</dt><dd>{kindLabel}</dd></div>
              {isVendor && (
                <>
                  <div><dt>Nama usaha</dt><dd>{account.businessName || "—"}</dd></div>
                  <div><dt>Kota layanan</dt><dd>{account.serviceCity || "—"}</dd></div>
                </>
              )}
              <div>
                <dt>Status</dt>
                <dd>
                  {account.status === "active"
                    ? "Aktif"
                    : account.status === "pending_payment"
                      ? "Menunggu pembayaran"
                      : account.status === "suspended"
                        ? "Dinonaktifkan"
                        : "Menyiapkan akun"}
                  {account.currentPlanCode ? ` · ${planDisplayName(account.currentPlanCode)}` : ""}
                </dd>
              </div>
            </dl>
            <p className="admin-p">
              Nama{isVendor ? ", nama usaha, dan kota" : ""} di atas berasal
              dari onboarding dan saat ini belum bisa diubah dari halaman ini.
              Nomor WhatsApp bisa diganti di panel bawah; hubungi admin
              Nimantra bila data profil lain perlu dikoreksi.
            </p>
          </>
        )}
      </section>

      {!isStaffWorkspace && <WhatsappTrialPanel member />}

      <div className="member-settings-grid">
        <section className="admin-card member-settings-card" aria-labelledby="member-account-title">
          <h2 className="member-panel-title" id="member-account-title">Info Akun</h2>
          {loadingAccount ? (
            <p className="admin-p" aria-busy="true">Memuat info akun…</p>
          ) : accountError ? (
            <div className="admin-alert error" role="alert">
              <span>{accountError}</span>
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void loadAccount()}>
                Coba Lagi
              </button>
            </div>
          ) : (
            <dl className="member-settings-dl">
              <div><dt>Email</dt><dd>{email || account?.email || "—"}</dd></div>
              <div><dt>Terdaftar sejak</dt><dd>{formatWib(createdAt)}</dd></div>
              <div><dt>Login terakhir</dt><dd>{formatWib(lastSignIn)}</dd></div>
            </dl>
          )}
          <button
            type="button"
            className="admin-btn admin-btn-ghost member-settings-logout"
            onClick={() => void logout()}
            disabled={loggingOut}
          >
            {loggingOut ? "Keluar…" : "Keluar dari Akun"}
          </button>
        </section>

        <section className="admin-card member-settings-card" aria-labelledby="member-password-title">
          <h2 className="member-panel-title" id="member-password-title">Ganti Kata Sandi</h2>
          <p className="admin-p">
            Setelah berhasil, gunakan kata sandi baru saat masuk berikutnya.
          </p>
          <form onSubmit={changePassword} className="member-settings-form" noValidate>
            <div className="member-settings-field">
              <label className="admin-label" htmlFor="member-new-password">Kata Sandi Baru</label>
              <div className="member-settings-password-wrap">
                <input
                  id="member-new-password"
                  type={showPassword ? "text" : "password"}
                  className="admin-input"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimal 8 karakter, huruf dan angka"
                  aria-describedby="member-password-checks"
                  required
                />
                <button
                  type="button"
                  className="admin-btn admin-btn-ghost member-settings-eye"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Sembunyikan kata sandi baru" : "Tampilkan kata sandi baru"}
                >
                  {showPassword ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
              <ul className="member-settings-checks" id="member-password-checks" aria-label="Syarat kata sandi">
                <li className={longEnough ? "ok" : undefined}>
                  {longEnough ? "✓" : "•"} Minimal 8 karakter
                  <span className="member-sr-only">{longEnough ? " (terpenuhi)" : " (belum terpenuhi)"}</span>
                </li>
                <li className={hasLetterAndNumber ? "ok" : undefined}>
                  {hasLetterAndNumber ? "✓" : "•"} Mengandung huruf dan angka
                  <span className="member-sr-only">{hasLetterAndNumber ? " (terpenuhi)" : " (belum terpenuhi)"}</span>
                </li>
                <li className={confirm && password === confirm ? "ok" : undefined}>
                  {confirm && password === confirm ? "✓" : "•"} Konfirmasi sama
                  <span className="member-sr-only">{confirm && password === confirm ? " (terpenuhi)" : " (belum terpenuhi)"}</span>
                </li>
              </ul>
            </div>

            <div className="member-settings-field">
              <label className="admin-label" htmlFor="member-confirm-password">Ulangi Kata Sandi Baru</label>
              <div className="member-settings-password-wrap">
                <input
                  id="member-confirm-password"
                  type={showConfirm ? "text" : "password"}
                  className="admin-input"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  aria-invalid={confirmMismatch || undefined}
                  aria-describedby={confirmMismatch ? "member-confirm-error" : undefined}
                  required
                />
                <button
                  type="button"
                  className="admin-btn admin-btn-ghost member-settings-eye"
                  onClick={() => setShowConfirm((value) => !value)}
                  aria-label={showConfirm ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"}
                >
                  {showConfirm ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
              {confirmMismatch && (
                <p id="member-confirm-error" className="member-field-warning" role="alert">
                  Konfirmasi kata sandi tidak sama dengan kata sandi baru.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="admin-btn admin-btn-primary member-settings-submit"
              disabled={!canSubmit}
            >
              {saving ? "Menyimpan…" : "Simpan Kata Sandi"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
