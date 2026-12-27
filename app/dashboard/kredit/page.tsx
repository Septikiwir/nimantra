"use client";

/** Kredit Saya (vendor) — Tahap E. Pribadi diarahkan ke Paket Saya. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import VendorCreditPanel from "../../admin/VendorCreditPanel";
import { adminFetch } from "@/lib/admin-client";
import { fetchMyAccount } from "@/lib/account-client";
import { useMemberContext } from "../useMemberContext";

type InvitationRow = { id: string; entitlement_type?: string | null };

export default function MemberKreditPage() {
  const router = useRouter();
  const { account, setAccount, loading, error, isStaffWorkspace, isVendorWorkspace } =
    useMemberContext();
  const [trialInvitationId, setTrialInvitationId] = useState<string | null>(null);

  const loadInvitations = useCallback(async () => {
    try {
      const { data } = await adminFetch<{ data: InvitationRow[] }>(
        "/api/admin/invitations"
      );
      setTrialInvitationId(
        data.find((inv) => inv.entitlement_type === "trial")?.id || null
      );
    } catch {
      setTrialInvitationId(null);
    }
  }, []);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  useEffect(() => {
    if (!loading && account && !isStaffWorkspace && account.accountKind !== "vendor") {
      router.replace("/dashboard/paket");
    }
  }, [loading, account, isStaffWorkspace, router]);

  if (loading) {
    return (
      <div className="admin-card member-page-card" aria-busy="true">
        <h1 className="member-sr-only">Kredit Vendor</h1><div className="admin-skeleton h-6 w-48" role="status" aria-label="Memuat kredit" />
      </div>
    );
  }
  if (error || !account) {
    return (
      <div className="admin-card member-page-card" role="alert">
        <h1 className="member-page-title">Kredit Saya</h1>
        <p className="admin-p">{error || "Akun tidak dapat dimuat."}</p>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => window.location.reload()}>
          Coba Lagi
        </button>
      </div>
    );
  }
  if (!isStaffWorkspace && account.accountKind !== "vendor") {
    return (
      <div className="admin-card member-page-card" role="status">
        <h1 className="member-page-title">Kredit Saya</h1>
        <p className="admin-p">
          Akun pribadi memakai paket, bukan kredit vendor. Mengalihkan ke{" "}
          <Link href="/dashboard/paket">Paket Saya</Link>…
        </p>
      </div>
    );
  }
  if (isStaffWorkspace) {
    return (
      <div className="admin-card member-page-card" role="status">
        <h1 className="member-page-title">Kredit Saya</h1>
        <p className="admin-p">
          Kamu staf di workspace {isVendorWorkspace ? "vendor" : "pemilik lain"}.
          Checkout dan top up kredit khusus pemilik workspace, jadi saldo dan
          order pemilik tidak ditampilkan di sini. Lihat{" "}
          <Link href="/dashboard/tim">Tim</Link> untuk hak peranmu.
        </p>
      </div>
    );
  }

  return (
    <div className="member-page">
      <header className="member-page-head">
        <h1 className="member-page-title">Kredit Saya</h1>
        <p className="admin-p">
          Kredit prabayar untuk undangan klien. Bayar lewat Xendit atau order
          manual yang dikonfirmasi admin utama.
        </p>
      </header>
      <VendorCreditPanel
        member
        trialInvitationId={trialInvitationId}
        currentPlanCode={account.currentPlanCode}
        onChanged={() => {
          void loadInvitations();
          fetchMyAccount({ fresh: true }).then(setAccount).catch(() => {});
        }}
      />
    </div>
  );
}
