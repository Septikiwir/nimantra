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
