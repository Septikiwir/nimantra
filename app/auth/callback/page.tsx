"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  destinationForAccount,
  intentFromLocation,
  provisionAccount,
} from "@/lib/account-client";
import { supabase } from "@/lib/supabase";
import { clearWorkspaceContext } from "@/lib/workspace-client";
import { useToast } from "../../Toast";
import "../../admin/admin.css";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const { showToast, toastNode } = useToast();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        // Tautan undangan/recovery Supabase membawa token atau error di
        // hash. Baca, bersihkan dari URL segera, dan hanya terima type
        // yang diharapkan agar token asing tidak memasang sesi.
        const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const hashError = hash.get("error_description") || hash.get("error");
        const hashType = hash.get("type");
        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");
        if (window.location.hash) {
          window.history.replaceState(
            null, "", window.location.pathname + window.location.search
          );
        }
        const providerError =
          params.get("error_description") || params.get("error") || hashError;
        if (providerError) throw new Error(providerError);
        const code = params.get("code");
        let inviteFlow = false;
        // Sesi baru (Google/undangan) tidak mewarisi workspace atau
        // impersonasi sesi sebelumnya di browser yang sama.
        clearWorkspaceContext();
        if (code) {
          const { error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        } else if (accessToken && refreshToken) {
          if (!["invite", "recovery", "signup", "magiclink"].includes(hashType || "")) {
            throw new Error("Tautan masuk tidak dikenal. Minta undangan baru.");
          }
          inviteFlow = hashType === "invite" || hashType === "recovery";
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) throw sessionError;
        } else {
          throw new Error("Tautan masuk tidak lengkap atau sudah kedaluwarsa.");
        }
        if (inviteFlow) {
          if (active) router.replace("/auth/set-password");
          return;
        }
        const account = await provisionAccount();
        if (active) router.replace(destinationForAccount(account, intentFromLocation()));
      } catch (err) {
        if (active) {
          const message =
            err instanceof Error
              ? err.message
              : "Login Google gagal. Silakan coba lagi.";
          setError(message);
          showToast("error", message);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="admin-body admin-login-shell">
      {toastNode}
      <div className="admin-login-card-wrap animate-fade-in">
        <div className="admin-card text-center">
          {error ? (
            <>
              <h1 className="admin-h1">Login belum berhasil</h1>
              <p className="admin-p" role="alert">{error}</p>
              <Link href="/login" className="admin-btn admin-btn-primary w-full h-11">
                Kembali ke halaman masuk
              </Link>
            </>
          ) : (
            <>
              <span
                className="inline-block w-8 h-8 border-2 border-emerald-600/30 border-t-emerald-600 rounded-full animate-spin"
                role="status"
                aria-label="Memproses login"
              />
              <p className="admin-p">Memproses login…</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
