"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  destinationForAccount,
  intentFromLocation,
  provisionAccount,
} from "@/lib/account-client";
import { intentLabel, publicSignupEnabled } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import "../admin/admin.css";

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

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [intent, setIntent] = useState<ReturnType<typeof intentFromLocation>>(null);
  const signupEnabled = publicSignupEnabled();

  useEffect(() => {
    const checkUser = async () => {
      setIntent(intentFromLocation());
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      try {
        const account = await provisionAccount();
        router.replace(destinationForAccount(account, intentFromLocation()));
      } catch {
        router.replace("/admin");
      }
    };
    checkUser();
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setError(friendlyAuthError(error.message));
      setLoading(false);
    } else {
      try {
        const account = await provisionAccount();
        router.replace(destinationForAccount(account, intent));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal memeriksa akun");
        setLoading(false);
      }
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
      setError(friendlyAuthError(error.message));
      setGoogleLoading(false);
    }
  };

  return (
    <div className="admin-body admin-login-shell">
      <div className="admin-login-card-wrap animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-700 text-white text-2xl font-bold rounded-2xl shadow-lg mb-4">
            N
          </div>
          <h1 className="admin-h1">Masuk Nimantra</h1>
          <p className="admin-p">
            {intent
              ? `Lanjut dengan ${intentLabel(intent)}`
              : "Masuk untuk mengelola undangan Anda"}
          </p>
        </div>

        <div className="admin-card">
          <form onSubmit={handleLogin} className="admin-login-form">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-red-600 text-sm font-medium" role="alert">
                {error}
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
              <label className="admin-label" htmlFor="password">Kata Sandi</label>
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
              disabled={loading}
            >
              {loading ? (
                <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                "Masuk"
              )}
            </button>
          </form>
          {signupEnabled && (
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
                Belum punya akun? Daftar otomatis dengan Google.
              </p>
            </>
          )}
        </div>

        <p className="text-center mt-8 text-sm text-slate-500">
          &copy; 2026 Nimantra. Seluruh hak cipta dilindungi.
        </p>
      </div>
    </div>
  );
}
