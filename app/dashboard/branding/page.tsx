"use client";

/**
 * Branding & Storage (vendor) / Storage Saya (pribadi) — Tahap E.
 * Pribadi tetap melihat meter storage agar fungsi tidak hilang.
 */
import React from "react";
import StorageBrandingPanel from "../../admin/StorageBrandingPanel";
import { useMemberContext } from "../useMemberContext";

export default function MemberBrandingPage() {
  const { account, workspace, loading, error, isVendorWorkspace } =
    useMemberContext();
  const title = isVendorWorkspace ? "Branding & Storage" : "Storage Saya";

  if (loading) {
    return (
      <div className="admin-card member-page-card" aria-busy="true">
        <h1 className="member-sr-only">Branding &amp; Storage</h1><div className="admin-skeleton h-6 w-48" role="status" aria-label="Memuat branding dan storage" />
      </div>
    );
  }
  if (error || !account) {
    return (
      <div className="admin-card member-page-card" role="alert">
        <h1 className="member-page-title">{title}</h1>
        <p className="admin-p">{error || "Akun tidak dapat dimuat."}</p>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => window.location.reload()}>
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="member-page">
      <header className="member-page-head">
        <h1 className="member-page-title">{title}</h1>
        <p className="admin-p">
          {isVendorWorkspace
            ? "Atur nama, logo, warna, dan tautan brand untuk undangan klien, dan pantau pemakaian storage akun."
            : "Pantau pemakaian storage akunmu. Branding khusus akun vendor."}
        </p>
      </header>
      <StorageBrandingPanel
        member
        readOnly={workspace?.role === "viewer" || workspace?.role === "editor"}
        accountKind={isVendorWorkspace ? "vendor" : account.accountKind}
      />
    </div>
  );
}
