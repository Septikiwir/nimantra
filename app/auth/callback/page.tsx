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
import "../../admin/admin.css";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const providerError = params.get("error_description") || params.get("error");
        if (providerError) throw new Error(providerError);
        const code = params.get("code");
        if (code) {
          const { error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        }
        const account = await provisionAccount();
        if (active) router.replace(destinationForAccount(account, intentFromLocation()));
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Login Google gagal. Silakan coba lagi."
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="admin-body admin-login-shell">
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
              <p className="admin-p">Memproses login Google…</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
