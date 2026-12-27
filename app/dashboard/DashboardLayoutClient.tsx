"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { destinationForRole } from "@/lib/dashboard-routes";
import {
  fetchAccountOverview,
  invalidateAccountCache,
  type ClientAccount,
} from "@/lib/account-client";
import {
  WORKSPACE_CHANGED_EVENT,
  getImpersonationSession,
  setImpersonationSession,
  setSelectedWorkspace,
} from "@/lib/workspace-client";
import MemberShell, { type MemberCredit } from "./MemberShell";
import styles from "./member.module.css";
import "@/lib/display-fonts";
// Halaman bersama (daftar/form/tamu/analitik/pengaturan) masih memakai
// kelas admin-*; gaya biru member menimpanya hanya di scope shell
// member (member.module.css), dashboard admin tidak berubah.
import "../admin/admin.css";

/**
 * Dashboard pengguna/vendor di /dashboard.
 * - Tanpa sesi            -> /login (login pengguna)
 * - Admin utama/operator  -> /admin (dashboard admin, tidak disentuh)
 * - Impersonasi           -> /admin (banner + shell admin seperti semula)
 * - Member pending        -> /onboarding
 * - Member suspended      -> halaman khusus di dalam shell member
 */
export default function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [account, setAccount] = React.useState<ClientAccount | null>(null);
  const [credit, setCredit] = React.useState<MemberCredit>(null);
  const [email, setEmail] = React.useState("");
  const [ready, setReady] = React.useState(false);
  const leavingRef = React.useRef(false);

  React.useEffect(() => {
    document.body.style.display = "block";
    document.body.style.justifyContent = "initial";
    document.body.style.width = "100%";
    document.body.style.minHeight = "100vh";
    return () => {
      document.body.style.display = "";
      document.body.style.justifyContent = "";
      document.body.style.width = "";
      document.body.style.minHeight = "";
    };
  }, []);

  React.useEffect(() => {
    let active = true;

    const claimTeamInBackground = (accessToken: string, userId: string) => {
      const claimKey = `ulemika:team-claimed:${userId}`;
      try {
        if (typeof window !== "undefined" && window.sessionStorage.getItem(claimKey) === "1") {
          return;
        }
      } catch {
        // Ignore.
      }
      fetch("/api/account/team/claim", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      })
        .then((res) => res.json().catch(() => null))
        .then((data) => {
          try {
            if (typeof window !== "undefined") {
              window.sessionStorage.setItem(claimKey, "1");
            }
          } catch {
            // Ignore.
          }
          if (data?.claimed > 0 && typeof window !== "undefined") {
            invalidateAccountCache();
            window.dispatchEvent(new Event(WORKSPACE_CHANGED_EVENT));
          }
        })
        .catch(() => {});
    };

    const loadAccount = async (accessToken: string) => {
      if (getImpersonationSession()) {
        router.replace("/admin");
        return;
      }
      try {
        const overview = await fetchAccountOverview({ accessToken });
        if (!active) return;
        const next = overview.account;
        if (next.role !== "member") {
          router.replace(destinationForRole(next.role, next.status));
          return;
        }
        if (next.status === "pending_onboarding") {
          router.replace("/onboarding");
          return;
        }
        setAccount(next);
        setCredit(overview.credit);
        setReady(true);
        claimTeamInBackground(accessToken, next.userId);
      } catch {
        if (active) router.replace("/login");
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      if (!session) {
        router.replace("/login");
        return;
      }
      setEmail(session.user.email || "");
      void loadAccount(session.access_token);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        if (leavingRef.current) return;
        router.replace("/login");
      } else {
        setEmail(session.user.email || "");
        void loadAccount(session.access_token);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const handleLogout = async () => {
    leavingRef.current = true;
    invalidateAccountCache();
    setImpersonationSession(null);
    setSelectedWorkspace(null);
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  if (!ready || !account) {
    return (
      <div className={styles.loadingWrap}>
        <span className={styles.spinner} role="status" aria-label="Memeriksa sesi" />
      </div>
    );
  }

  return (
    <MemberShell account={account} credit={credit} email={email} onLogout={handleLogout}>
      {account.status === "suspended" ? (
        <div className="admin-card" style={{ maxWidth: 640, margin: "40px auto" }}>
          <h1 className="admin-h1">Akun dinonaktifkan</h1>
          <p className="admin-p">
            Akun ini sedang dinonaktifkan. Hubungi admin Ulemika bila ini keliru.
          </p>
          <div className="flex gap-3" style={{ marginTop: 20 }}>
            <Link href="/contact-us" className="admin-btn admin-btn-primary">
              Hubungi admin
            </Link>
            <button type="button" className="admin-btn" onClick={handleLogout}>
              Keluar
            </button>
          </div>
        </div>
      ) : (
        children
      )}
    </MemberShell>
  );
}
