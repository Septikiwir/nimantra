"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  destinationForAccount,
  intentFromLocation,
  provisionAccount,
} from "@/lib/account-client";
import { destinationForRole } from "@/lib/dashboard-routes";
import { intentLabel, publicSignupEnabled } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import { clearWorkspaceContext } from "@/lib/workspace-client";
import { useToast } from "../Toast";
import "../admin/admin.css";
import "@/lib/display-fonts";
import BrandLogo from "@/components/BrandLogo";

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 7.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email atau kata sandi salah.";
  if (m.includes("email not confirmed")) return "Email belum dikonfirmasi. Periksa kotak masuk email Anda.";
  if (m.includes("rate limit") || m.includes("too many")) return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  return message;
}

/**
 * Form masuk bersama dengan dua pintu yang terpisah:
 * - variant "user" (/login, dari navbar): akun vendor & pengguna terdaftar.
 *   Google OAuth di bawah form email khusus pendaftaran Vendor Self-Serve.
 * - variant "admin" (ditampilkan di /admin saat belum masuk): khusus
 *   admin utama dan operator, tanpa Google/pendaftaran. Akun pengguna
 *   yang mencoba masuk lewat sini diarahkan ke /login, dan admin utama
 *   tetap bisa masuk lewat /admin seperti biasa.
 */
export default function LoginForm({ variant }: { variant: "user" | "admin" }) {
  const router = useRouter();
  const isAdmin = variant === "admin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notAdmin, setNotAdmin] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { showToast, toastNode } = useToast();
  const [intent, setIntent] = useState<ReturnType<typeof intentFromLocation>>(null);
  const signupEnabled = publicSignupEnabled();

  useEffect(() => {
    if (isAdmin) return;
    const checkUser = async () => {
      setIntent(intentFromLocation());
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      try {
        const account = await provisionAccount();
        router.replace(destinationForAccount(account, intentFromLocation()));
      } catch {
        router.replace("/dashboard");
      }
    };
    checkUser();
  }, [router, isAdmin]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNotAdmin(false);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      const message = friendlyAuthError(error.message);
      setError(message);
      showToast("error", message);
      setLoading(false);
      return;
    }
    try {
      const account = await provisionAccount();
      if (isAdmin && account.role === "member") {
        // Pintu admin hanya untuk admin utama/admin website/operator. Akun pengguna
        // tidak dikunci: sesi dilepas dan diarahkan ke halaman pengguna.
        clearWorkspaceContext();
        await supabase.auth.signOut();
        setNotAdmin(true);
        setError("Akun ini adalah akun pengguna, bukan admin. Masuk lewat halaman pengguna.");
        showToast("warning", "Akun ini adalah akun pengguna, bukan admin. Masuk lewat halaman pengguna.");
        setLoading(false);
        return;
      }
      router.replace(
        isAdmin
          ? destinationForRole(account.role, account.status, intent)
          : destinationForAccount(account, intent)
      );
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal memeriksa akun";
      setError(message);
      showToast("error", message);
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setError("");
    const callback = new URL("/auth/callback", window.location.origin);
    if (intent) callback.searchParams.set("intent", intent);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.toString() },
    });
    if (error) {
      const message = friendlyAuthError(error.message);
      setError(message);
      showToast("error", message);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="admin-body admin-login-shell">
      {toastNode}
      <div className="admin-login-card-wrap animate-fade-in">
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-16 h-16 text-white text-2xl font-bold rounded-2xl shadow-lg mb-4"
            style={{
              background: isAdmin
                ? "linear-gradient(140deg, #0148d2, #021d55)"
                : "linear-gradient(140deg, #0156fc, #0139a8)",
            }}
          >
            <BrandLogo variant="mark" tone="putih" height={44} alt="" />
          </div>
          <h1 className="admin-h1">{isAdmin ? "Masuk Admin" : "Masuk sebagai Pengguna"}</h1>
          <p className="admin-p">
            {isAdmin
              ? "Khusus admin utama, admin website, dan operator Ulemika"
              : intent
                ? `Lanjut dengan ${intentLabel(intent)}`
                : "Masuk untuk mengelola undanganmu"}
          </p>
        </div>

        <div className="admin-card">
          <form onSubmit={handleLogin} className="admin-login-form">
            {error && (
              <div id="login-error" className="p-3 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm font-medium" role="alert">
                {error}
                {notAdmin && (
                  <>
                    {" "}
                    <Link href="/login" className="underline font-semibold">
                      Ke halaman masuk pengguna
                    </Link>
                  </>
                )}
              </div>
            )}

            <div className="admin-form-group">
              <label className="admin-label" htmlFor="email">Alamat Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className="admin-input"
                placeholder={isAdmin ? "admin@nimantra.id" : "nama@email.com"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? "login-error" : undefined}
                required
              />
            </div>

            <div className="admin-form-group">
              <label className="admin-label" htmlFor="password">Kata Sandi</label>
              <div style={{ position: "relative" }}>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="admin-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? "login-error" : undefined}
                style={{ paddingRight: 52 }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={showPassword}
                style={{ position: "absolute", right: 2, top: "50%", transform: "translateY(-50%)", width: 44, height: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", cursor: "pointer", color: "#475569", fontSize: 13, fontWeight: 600 }}
              >
                {showPassword ? "Sembunyi" : "Lihat"}
              </button>
              </div>
            </div>

            <button
              type="submit"
              className="admin-btn admin-btn-primary w-full h-11 admin-login-submit"
              style={
                isAdmin
                  ? undefined
                  : { background: "linear-gradient(135deg, #0156fc, #0148d2)" }
              }
              disabled={loading}
              aria-label={loading ? "Sedang masuk" : undefined}
            >
              {loading ? (
                <>
                  <span aria-hidden="true" className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Sedang masuk…</span>
                </>
              ) : (
                "Masuk"
              )}
            </button>
          </form>
          {!isAdmin && signupEnabled && (
            <>
              <div className="text-center text-sm text-slate-400" aria-hidden="true" style={{ margin: "18px 0 14px" }}>
                — atau —
              </div>
              <button
                type="button"
                className="admin-btn w-full h-11"
                onClick={handleGoogle}
                disabled={googleLoading}
                style={{ border: "1px solid #cbd5e1", background: "#fff", fontWeight: 600 }}
              >
                <GoogleLogo />
                {googleLoading ? "Mengalihkan ke Google…" : "Lanjut dengan Google"}
              </button>
              <p className="text-center text-sm text-slate-500" style={{ margin: "14px 0 0" }}>
                Belum punya akun vendor? Daftar otomatis dengan Google.
              </p>
            </>
          )}
        </div>

        <p className="text-center mt-8 text-sm text-slate-500">
          &copy; 2026 Ulemika. Seluruh hak cipta dilindungi.
        </p>
      </div>
    </div>
  );
}
