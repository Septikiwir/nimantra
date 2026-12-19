"use client";

import { usePathname } from "next/navigation";
import { ADMIN_HOME_PATH, MEMBER_HOME_PATH } from "./dashboard-routes";

/**
 * Basis rute halaman bersama (daftar, buat/edit, tamu, analitik):
 * member membuka lewat /dashboard, admin/operator lewat /admin.
 * Tautan internal mengikuti basis yang sedang dibuka agar tidak ada
 * pihak yang terpental ke permukaan lain.
 */
export function useDashboardBase(): string {
  const pathname = usePathname() || "";
  return pathname === MEMBER_HOME_PATH || pathname.startsWith(`${MEMBER_HOME_PATH}/`)
    ? MEMBER_HOME_PATH
    : ADMIN_HOME_PATH;
}
