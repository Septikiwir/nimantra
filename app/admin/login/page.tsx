"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { fetchMyAccount } from "@/lib/account-client";
import LoginForm from "../../login/LoginForm";

/**
 * Login admin di /admin/login — hanya admin utama dan operator.
 * Login pengguna ada di /login, dashboard pengguna di /dashboard,
 * dashboard admin di /admin.
 * Sesi yang sudah ada diarahkan ke permukaan yang benar; akun member
 * yang mengisi form ini ditolak LoginForm dan diarahkan ke /login.
 */
export default function AdminLoginPage() {
  const router = useRouter();
  const [checked, setChecked] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (!session) {
        setChecked(true);
        return;
      }
      try {
        const account = await fetchMyAccount();
        if (!active) return;
        router.replace(account.role === "member" ? "/dashboard" : "/admin");
      } catch {
        if (active) setChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  if (!checked) {
    return (
      <div
        className="admin-body"
        style={{
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span
          className="inline-block w-8 h-8 border-2 border-emerald-600/30 border-t-emerald-600 rounded-full animate-spin"
          role="status"
          aria-label="Memeriksa sesi"
        />
      </div>
    );
  }

  return <LoginForm variant="admin" />;
}
