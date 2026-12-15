"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import "../admin/admin.css";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Check if already logged in
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.push("/admin");
      }
    };
    checkUser();
  }, [router]);

  const handleForgotPassword = async () => {
    setError("");
    setMessage("");
    if (!email) {
      setError("Isi alamat email terlebih dahulu untuk menerima tautan reset password.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    setLoading(false);
    if (error) {
      setError(error.message);
    } else {
      setMessage("Tautan reset password sudah dikirim ke email. Buka tautannya, lalu ganti password di menu Pengaturan.");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push("/admin");
    }
  };

  return (
    <div className="admin-body admin-login-shell">
      <div className="admin-login-card-wrap animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-700 text-white text-2xl font-bold rounded-2xl shadow-lg mb-4">
            N
          </div>
          <h1 className="admin-h1">Login Admin</h1>
          <p className="admin-p">Masuk untuk mengelola undangan Anda</p>
        </div>

        <div className="admin-card">
          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-red-600 text-sm font-medium">
                {error}
              </div>
            )}
            {message && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 text-sm font-medium">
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
                <button type="button" onClick={handleForgotPassword} disabled={loading} className="text-xs text-emerald-600 hover:underline font-medium disabled:opacity-50">Lupa kata sandi?</button>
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
              className="admin-btn admin-btn-primary w-full h-11"
              disabled={loading}
            >
              {loading ? (
                <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                "Masuk"
              )}
            </button>
          </form>
        </div>

        <p className="text-center mt-8 text-sm text-slate-500">
          &copy; 2026 Nimantra. Seluruh hak cipta dilindungi.
        </p>
      </div>
    </div>
  );
}
