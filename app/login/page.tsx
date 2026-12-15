"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import "../admin/admin.css";

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email atau kata sandi salah.";
  if (m.includes("email not confirmed")) return "Email belum dikonfirmasi. Periksa kotak masuk email Anda.";
  if (m.includes("rate limit") || m.includes("too many")) return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  if (m.includes("expired") || m.includes("invalid") && m.includes("token")) return "Tautan reset sudah kedaluwarsa atau tidak valid. Minta tautan baru lewat \"Lupa kata sandi?\".";
  if (m.includes("password should be") || m.includes("weak password")) return "Kata sandi baru terlalu lemah. Gunakan minimal 8 karakter.";
  if (m.includes("same password") || m.includes("different from the old")) return "Kata sandi baru harus berbeda dari kata sandi lama.";
  return message;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    // Recovery links land here either as #access_token=...&type=recovery
    // (implicit flow, session auto-detected by supabase-js) or ?code=...
    // (PKCE flow, must be exchanged). Errors arrive as error params.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    const isRecovery = hash.get("type") === "recovery" || query.get("type") === "recovery";
    const linkError = hash.get("error_description") || query.get("error_description");

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecovery(true);
        setError("");
        setMessage("Tautan reset diterima. Atur kata sandi baru Anda di bawah ini.");
      }
    });

    (async () => {
      if (linkError) {
        setError(friendlyAuthError(decodeURIComponent(linkError.replace(/\+/g, " "))));
        window.history.replaceState(null, "", window.location.pathname);
        return;
      }
      const code = query.get("code");
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        window.history.replaceState(null, "", window.location.pathname);
        if (cancelled) return;
        if (exchangeError) {
          setError(friendlyAuthError(exchangeError.message));
          return;
        }
        setRecovery(true);
        setMessage("Tautan reset diterima. Atur kata sandi baru Anda di bawah ini.");
        return;
      }
      if (isRecovery) {
        setRecovery(true);
        setMessage("Tautan reset diterima. Atur kata sandi baru Anda di bawah ini.");
        return;
      }
      const { data: { session } } = await supabase.auth.getSession();
      if (!cancelled && session) router.push("/admin");
    })();

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  const handleForgotPassword = async () => {
    setError("");
    setMessage("");
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Isi alamat email terlebih dahulu, lalu klik \"Lupa kata sandi?\" untuk menerima tautan reset.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Format alamat email tidak valid.");
      return;
    }
    setResetLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: `${window.location.origin}/login`,
    });
    setResetLoading(false);
    if (error) {
      setError(friendlyAuthError(error.message));
    } else {
      setMessage("Jika email tersebut terdaftar sebagai admin, tautan reset kata sandi sudah dikirim. Buka tautannya untuk mengatur kata sandi baru.");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setError(friendlyAuthError(error.message));
      setLoading(false);
    } else {
      router.push("/admin");
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (newPassword.length < 8) {
      setError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setError(friendlyAuthError(error.message));
      setLoading(false);
      return;
    }
    await supabase.auth.signOut();
    window.history.replaceState(null, "", window.location.pathname);
    setRecovery(false);
    setNewPassword("");
    setConfirmPassword("");
    setPassword("");
    setLoading(false);
    setMessage("Kata sandi berhasil diganti. Silakan masuk dengan kata sandi baru Anda.");
  };

  const spinner = (
    <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
  );

  return (
    <div className="admin-body admin-login-shell">
      <div className="admin-login-card-wrap animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-700 text-white text-2xl font-bold rounded-2xl shadow-lg mb-4">
            N
          </div>
          <h1 className="admin-h1">{recovery ? "Atur Kata Sandi Baru" : "Login Admin"}</h1>
          <p className="admin-p">
            {recovery
              ? "Buat kata sandi baru untuk akun admin Anda"
              : "Masuk untuk mengelola undangan Anda"}
          </p>
        </div>

        <div className="admin-card">
          {recovery ? (
            <form onSubmit={handleSetNewPassword} className="admin-login-form">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-red-600 text-sm font-medium" role="alert">
                  {error}
                </div>
              )}
              {message && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 text-sm font-medium" role="status">
                  {message}
                </div>
              )}

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="new-password">Kata Sandi Baru</label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  className="admin-input"
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="confirm-password">Ulangi Kata Sandi Baru</label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  className="admin-input"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="admin-btn admin-btn-primary w-full h-11 admin-login-submit"
                disabled={loading}
              >
                {loading ? spinner : "Simpan Kata Sandi Baru"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="admin-login-form">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-red-600 text-sm font-medium" role="alert">
                  {error}
                </div>
              )}
              {message && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 text-sm font-medium" role="status">
                  {message}
                </div>
              )}

              <div className="admin-form-group">
                <label className="admin-label" htmlFor="email">Alamat Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="admin-input"
                  placeholder="admin@nimantra.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="admin-form-group">
                <div className="flex items-center justify-between">
                  <label className="admin-label" htmlFor="password">Kata Sandi</label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={loading || resetLoading}
                    className="text-xs text-emerald-600 hover:underline font-medium disabled:opacity-50"
                  >
                    {resetLoading ? "Mengirim tautan…" : "Lupa kata sandi?"}
                  </button>
                </div>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  className="admin-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="admin-btn admin-btn-primary w-full h-11 admin-login-submit"
                disabled={loading || resetLoading}
              >
                {loading ? spinner : "Masuk"}
              </button>
            </form>
          )}
        </div>

        <p className="text-center mt-8 text-sm text-slate-500">
          &copy; 2026 Nimantra. Seluruh hak cipta dilindungi.
        </p>
      </div>
    </div>
  );
}
