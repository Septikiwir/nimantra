/**
 * Struktur rute final ulemika:
 * - login pengguna        : /login
 * - dashboard pengguna    : /dashboard (pribadi + vendor)
 * - login admin           : /admin/login
 * - dashboard admin       : /admin (admin utama + operator)
 * - admin website         : /admin/landing (khusus promo & konten website)
 *
 * Modul murni ini dipakai guard layout, tujuan setelah login, dan
 * pemetaan bookmark lama /admin/... milik member ke /dashboard/...
 * agar tautan lama tidak pecah.
 */

export const USER_LOGIN_PATH = "/login";
export const MEMBER_HOME_PATH = "/dashboard";
export const ADMIN_LOGIN_PATH = "/admin/login";
export const ADMIN_HOME_PATH = "/admin";

const MEMBER_SUBPATHS = ["new", "edit", "guests", "analytics", "settings"] as const;

/** Petakan path lama member di /admin ke padanannya di /dashboard. */
export function memberPathForAdminPath(pathname: string): string {
  if (pathname === ADMIN_HOME_PATH) return MEMBER_HOME_PATH;
  for (const sub of MEMBER_SUBPATHS) {
    const prefix = `${ADMIN_HOME_PATH}/${sub}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return `${MEMBER_HOME_PATH}/${sub}${pathname.slice(prefix.length)}`;
    }
  }
  // Halaman khusus admin (users/leads/landing/promo) bukan milik member.
  return MEMBER_HOME_PATH;
}

/** Tujuan setelah login berdasarkan peran dan status akun di server. */
export function destinationForRole(
  role: "super_admin" | "operator" | "website_admin" | "member",
  status: string,
  intent?: string | null
): string {
  if (role === "member" && status === "pending_onboarding") {
    return intent ? `/onboarding?intent=${intent}` : "/onboarding";
  }
  if (role === "website_admin") return `${ADMIN_HOME_PATH}/landing`;
  return role === "member" ? MEMBER_HOME_PATH : ADMIN_HOME_PATH;
}
