"use client";

/** Paket Saya (pribadi) — Tahap E. Vendor diarahkan ke Kredit Saya. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PersonalPackagePanel, {
  type PanelInvitation,
} from "../../admin/PersonalPackagePanel";
import { adminFetch } from "@/lib/admin-client";
import { fetchMyAccount } from "@/lib/account-client";
import { useMemberContext } from "../useMemberContext";

export default function MemberPaketPage() {
  const router = useRouter();
  const { account, setAccount, loading, error, isStaffWorkspace, isVendorWorkspace } =
    useMemberContext();
  const [invitations, setInvitations] = useState<PanelInvitation[]>([]);

  const loadInvitations = useCallback(async () => {
    try {
      const { data } = await adminFetch<{ data: PanelInvitation[] }>(
        "/api/admin/invitations"
      );
      setInvitations(data);
    } catch {
      setInvitations([]);
    }
  }, []);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  useEffect(() => {
    if (!loading && account && !isStaffWorkspace && account.accountKind === "vendor") {
      router.replace("/dashboard/kredit");
    }
  }, [loading, account, isStaffWorkspace, router]);

  if (loading) {
    return (
      <div className="admin-card member-page-card" aria-busy="true">
        <h1 className="member-sr-only">Paket Saya</h1><div className="admin-skeleton h-6 w-48" role="status" aria-label="Memuat paket" />
      </div>
    );
  }
  if (error || !account) {
    return (
      <div className="admin-card member-page-card" role="alert">
        <h1 className="member-page-title">Paket Saya</h1>
        <p className="admin-p">{error || "Akun tidak dapat dimuat."}</p>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => window.location.reload()}>
          Coba Lagi
        </button>
      </div>
    );
  }
  if (!isStaffWorkspace && account.accountKind === "vendor") {
    return (
      <div className="admin-card member-page-card" role="status">
        <h1 className="member-page-title">Paket Saya</h1>
        <p className="admin-p">
          Akun vendor memakai kredit, bukan paket pribadi. Mengalihkan ke{" "}
          <Link href="/dashboard/kredit">Kredit Saya</Link>…
        </p>
      </div>
    );
  }
  if (isStaffWorkspace) {
    return (
      <div className="admin-card member-page-card" role="status">
        <h1 className="member-page-title">Paket Saya</h1>
        <p className="admin-p">
          Kamu sedang berada di workspace {isVendorWorkspace ? "vendor" : "pemilik lain"}.
          Checkout paket/kredit khusus pemilik workspace, jadi halaman ini tidak
          menampilkan order pemilik. Kelola undangan dari Beranda, atau lihat{" "}
          <Link href="/dashboard/branding">Branding &amp; Storage</Link> dan{" "}
          <Link href="/dashboard/tim">Tim</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="member-page">
      <header className="member-page-head">
        <h1 className="member-page-title">Paket Saya</h1>
        <p className="admin-p">
          Paket pribadi sekali bayar untuk undanganmu. Bayar lewat Xendit atau
          order manual yang dikonfirmasi admin utama.
        </p>
      </header>
      <PersonalPackagePanel
        member
        invitations={invitations}
        currentPlanCode={account.currentPlanCode}
        onChanged={() => {
          void loadInvitations();
          fetchMyAccount({ fresh: true }).then(setAccount).catch(() => {});
        }}
      />
    </div>
  );
}
