"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { destinationForAccount, provisionAccount } from "@/lib/account-client";
import { supabase } from "@/lib/supabase";
import { useToast } from "../../Toast";
import "../../admin/admin.css";

/**
 * Atur kata sandi setelah menerima undangan akun / tautan recovery.
 * Tanpa langkah ini penerima undangan tidak bisa login email+kata sandi
 * setelah sesi tautan berakhir.
 */
export default function SetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { showToast, toastNode } = useToast();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      showToast("warning", "Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi kata sandi tidak sama.");
      showToast("warning", "Konfirmasi kata sandi tidak sama.");
      return;
    }
    setBusy(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Sesi undangan berakhir. Minta admin utama mengirim ulang undangan.");
      }
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      const account = await provisionAccount();
      showToast("success", "Kata sandi tersimpan.");
      router.replace(destinationForAccount(account));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal mengatur kata sandi";
      setError(message);
      showToast("error", message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-body admin-login-shell">
      {toastNode}
      <div className="admin-login-card-wrap animate-fade-in">
        <div className="admin-card">
          <h1 className="admin-h1">Atur Kata Sandi</h1>
          <p className="admin-p" style={{ marginBottom: 16 }}>
            Buat kata sandi untuk akun nimantra Anda, lalu lanjutkan onboarding.
          </p>
          {error && (
            <div className="admin-alert error" role="alert" style={{ marginBottom: 16 }}>
              {error}
            </div>
          )}
          <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
            <label style={{ display: "grid", gap: 6 }}>
              <span className="admin-label">Kata sandi baru</span>
              <input
                className="admin-input"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span className="admin-label">Ulangi kata sandi</span>
              <input
                className="admin-input"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </label>
            <button className="admin-btn admin-btn-primary" disabled={busy} type="submit">
              {busy ? "Menyimpan…" : "Simpan Kata Sandi"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
