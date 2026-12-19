"use client";

/** Tim vendor — Tahap E. Akun pribadi mendapat penjelasan jujur. */
import React from "react";
import Link from "next/link";
import TeamPanel from "../../admin/TeamPanel";
import { useMemberContext } from "../useMemberContext";

export default function MemberTimPage() {
  const { account, loading, error, isVendorWorkspace } = useMemberContext();

  if (loading) {
    return (
      <div className="admin-card member-page-card" aria-busy="true">
        <h1 className="member-sr-only">Tim Workspace</h1><div className="admin-skeleton h-6 w-48" role="status" aria-label="Memuat tim" />
      </div>
    );
  }
  if (error || !account) {
    return (
      <div className="admin-card member-page-card" role="alert">
        <h1 className="member-page-title">Tim</h1>
        <p className="admin-p">{error || "Akun tidak dapat dimuat."}</p>
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => window.location.reload()}>
          Coba Lagi
        </button>
      </div>
    );
  }
  if (!isVendorWorkspace) {
    return (
      <div className="admin-card member-page-card" role="status">
        <h1 className="member-page-title">Tim</h1>
        <p className="admin-p">
          Fitur tim khusus akun vendor: staf dengan peran admin, editor, dan
          pengamat yang bekerja di workspace yang sama. Akun pribadi tidak
          memakai seat tim. Lihat <Link href="/dashboard/paket">Paket Saya</Link>{" "}
          atau <Link href="/dashboard/branding">Storage Saya</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="member-page">
      <header className="member-page-head">
        <h1 className="member-page-title">Tim</h1>
        <p className="admin-p">
          Undang staf dengan akun mereka sendiri — tanpa berbagi kata sandi
          pemilik. Seat mengikuti plan vendor dan termasuk pemilik.
        </p>
      </header>
      <TeamPanel member />
    </div>
  );
}
