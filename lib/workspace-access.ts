/**
 * Aturan murni Batch 3 Tahap 7: operator internal, multi-staf vendor,
 * dan impersonasi baca-saja. Dipisah dari Supabase agar matriks izin
 * bisa dites tanpa database. Penegakan server ada di
 * lib/server-workspace.ts + route; file ini tidak pernah dipercaya
 * dari browser (browser hanya memakai label yang sama untuk UI).
 */

export const TEAM_ROLES = ["owner", "admin", "editor", "viewer"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** Peran yang boleh disimpan di tabel membership (owner implisit). */
export const TEAM_MEMBER_ROLES = ["admin", "editor", "viewer"] as const;
export type TeamMemberRole = (typeof TEAM_MEMBER_ROLES)[number];

export const TEAM_STATUSES = ["invited", "active", "revoked"] as const;
export type TeamStatus = (typeof TEAM_STATUSES)[number];

export function isTeamMemberRole(value: unknown): value is TeamMemberRole {
  return value === "admin" || value === "editor" || value === "viewer";
}

/**
 * Seat termasuk owner. Plan vendor tanpa kode berbayar (trial vendor)
 * mendapat 2 seat agar staf bisa disiapkan sebelum upgrade; personal
 * tidak multi-staf sama sekali (0 = fitur tidak tersedia).
 */
export const TEAM_SEAT_LIMITS: Record<string, number> = {
  starter: 2,
  bronze: 5,
  silver: 10,
  gold: 20,
  manual: 5,
};

export function teamSeatLimit(
  accountKind: string | null | undefined,
  planCode: string | null | undefined
): number {
  if (accountKind !== "vendor") return 0;
  if (planCode && planCode in TEAM_SEAT_LIMITS) return TEAM_SEAT_LIMITS[planCode];
  return 2;
}

/** Seat terpakai = owner (1) + membership invited/active yang belum kedaluwarsa. */
export function seatsUsed(
  members: { status: string; expiresAt?: string | null }[],
  now: Date = new Date()
): number {
  let used = 1;
  for (const member of members) {
    if (member.status === "active") used += 1;
    else if (
      member.status === "invited" &&
      (!member.expiresAt || new Date(member.expiresAt).getTime() > now.getTime())
    ) {
      used += 1;
    }
  }
  return used;
}

export const WORKSPACE_PERMISSIONS = [
  "invitation:read",
  "invitation:create",
  "invitation:edit",
  "invitation:delete",
  "upload",
  "guests:read",
  "guests:moderate",
  "share:read",
  "share:write",
  "analytics:read",
  "branding:read",
  "branding:write",
  "storage:read",
  "credit:read",
  "orders:read",
  "team:read",
  "team:manage",
  "checkout",
  "workspace:delete",
  "ownership:transfer",
] as const;
export type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number];

const VIEWER: WorkspacePermission[] = [
  "invitation:read",
  "guests:read",
  "share:read",
  "analytics:read",
  "branding:read",
  "storage:read",
  "team:read",
];

const EDITOR: WorkspacePermission[] = [
  ...VIEWER,
  "invitation:create",
  "invitation:edit",
  "upload",
  "guests:moderate",
  "share:write",
];

const ADMIN: WorkspacePermission[] = [
  ...EDITOR,
  "branding:write",
  "credit:read",
  "orders:read",
  "team:manage",
];

const OWNER: WorkspacePermission[] = [
  ...ADMIN,
  "invitation:delete",
  "checkout",
  "workspace:delete",
  "ownership:transfer",
];

export const TEAM_PERMISSION_MATRIX: Record<TeamRole, readonly WorkspacePermission[]> = {
  viewer: VIEWER,
  editor: EDITOR,
  admin: ADMIN,
  owner: OWNER,
};

export function teamCan(role: TeamRole, permission: WorkspacePermission): boolean {
  return TEAM_PERMISSION_MATRIX[role].includes(permission);
}

/**
 * Admin staf boleh mengelola staf non-owner, tetapi tidak boleh
 * mengangkat siapa pun menjadi owner dan tidak boleh menyentuh owner.
 * Owner boleh semuanya kecuali menjadikan dirinya bukan owner lewat
 * jalur tim (transfer ownership bukan fitur batch ini).
 */
export function canManageTeamMember(input: {
  actorRole: TeamRole;
  targetRole: TeamRole;
  nextRole?: TeamMemberRole | null;
  actorIsTarget: boolean;
}): boolean {
  if (input.targetRole === "owner") return false;
  if (input.actorRole === "owner") return true;
  if (input.actorRole !== "admin") return false;
  // Admin tidak bisa mengubah/mencabut dirinya sendiri lewat jalur ini
  // agar tidak mengunci workspace; owner yang mencabut admin.
  if (input.actorIsTarget) return false;
  return true;
}

/** Undangan tim kedaluwarsa 7 hari; klaim hanya email yang sama persis. */
export const TEAM_INVITE_TTL_DAYS = 7;

export function inviteClaimable(input: {
  status: string;
  invitedEmail: string;
  actorEmail: string;
  expiresAt: string | null;
  now?: Date;
}): boolean {
  if (input.status !== "invited") return false;
  if (
    !input.invitedEmail ||
    input.invitedEmail.trim().toLowerCase() !==
      input.actorEmail.trim().toLowerCase()
  ) {
    return false;
  }
  if (input.expiresAt) {
    const now = input.now ?? new Date();
    if (new Date(input.expiresAt).getTime() <= now.getTime()) return false;
  }
  return true;
}

/**
 * Operator internal Ulemika: support terbatas. Boleh dashboard
 * operasional, lihat undangan/tamu/analitik/leads, dan BANTU EDIT
 * undangan yang sudah ada (izin eksplisit batch ini). Semua sisanya
 * ditolak server, bukan hanya disembunyikan UI.
 */
export const OPERATOR_PERMISSIONS = [
  "dashboard:read",
  "invitation:read",
  "invitation:edit",
  "upload:existing",
  "guests:read",
  "share:read",
  "analytics:read",
  "leads:read",
] as const;
export type OperatorPermission = (typeof OPERATOR_PERMISSIONS)[number];

export const OPERATOR_DENIED = [
  "cms",
  "account_export",
  "role_change",
  "plan_change",
  "credit_change",
  "package_change",
  "order_confirm",
  "promo_admin",
  "checkout",
  "order_refund",
  "suspend",
  "whatsapp_claim_release",
  "impersonation",
  "secrets",
  "invitation:create",
  "invitation:delete",
  "guests:moderate",
  "share:write",
  "leads:write",
  "users:read",
  "orders:read",
  "storage_reconcile",
] as const;

export function operatorCan(permission: string): boolean {
  return (OPERATOR_PERMISSIONS as readonly string[]).includes(permission);
}

/** Path admin yang boleh dibuka operator (menu + guard halaman). */
export function operatorCanSeePath(path: string): boolean {
  if (path === "/admin" || path.startsWith("/admin/edit/")) return true;
  if (path.startsWith("/admin/analytics")) return true;
  if (path.startsWith("/admin/guests/")) return true;
  if (path === "/admin/leads") return true;
  if (path.startsWith("/admin/settings")) return true;
  if (path.startsWith("/admin/team")) return true;
  return false;
}

/**
 * Admin Website Ulemika: hanya mengelola Promo dan Konten Website (CMS
 * beserta upload gambar blog). Semua modul operasional klien/pengguna
 * dan keuangan ditolak penuh oleh server.
 */
export const WEBSITE_ADMIN_PERMISSIONS = [
  "cms:read",
  "cms:write",
  "promo:read",
  "promo:write",
  "blog:upload",
] as const;
export type WebsiteAdminPermission = (typeof WEBSITE_ADMIN_PERMISSIONS)[number];

export const WEBSITE_ADMIN_DENIED = [
  "dashboard:read",
  "invitation:read",
  "invitation:create",
  "invitation:edit",
  "invitation:delete",
  "upload:invitation",
  "upload:branding",
  "guests:read",
  "guests:moderate",
  "share:read",
  "share:write",
  "analytics:read",
  "leads:read",
  "leads:write",
  "users:read",
  "account_export",
  "role_change",
  "plan_change",
  "credit_change",
  "package_change",
  "orders:read",
  "order_confirm",
  "order_refund",
  "checkout",
  "suspend",
  "whatsapp_claim_release",
  "impersonation",
  "storage_reconcile",
] as const;

export function websiteAdminCan(permission: string): boolean {
  return (WEBSITE_ADMIN_PERMISSIONS as readonly string[]).includes(permission);
}

/** Path admin yang boleh dibuka Admin Website. */
export function websiteAdminCanSeePath(path: string): boolean {
  const pathname = path.split(/[?#]/, 1)[0] || path;
  if (pathname === "/admin/promo" || pathname.startsWith("/admin/promo/")) return true;
  if (pathname === "/admin/landing" || pathname.startsWith("/admin/landing/")) return true;
  if (pathname === "/admin/inquiry" || pathname.startsWith("/admin/inquiry/")) return true;
  if (pathname === "/admin/settings" || pathname.startsWith("/admin/settings/")) return true;
  return false;
}

/** Impersonasi: maks 15 menit, baca-saja mutlak. */
export const IMPERSONATION_MAX_MINUTES = 15;
export const IMPERSONATION_HEADER = "x-nimantra-impersonation";
export const WORKSPACE_HEADER = "x-nimantra-workspace";

export function isMutationMethod(method: string): boolean {
  return !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

/**
 * Selama impersonasi semua mutasi ditolak, termasuk mark-read
 * notifikasi. Satu-satunya pengecualian adalah mengakhiri impersonasi
 * itu sendiri, yang ditangani route khusus tanpa requireAccount.
 */
export function impersonationAllowsMethod(method: string): boolean {
  return !isMutationMethod(method);
}

/** Baca yang boleh saat impersonasi: data target saja, tanpa ekspor. */
export const IMPERSONATION_READ_SCOPES = [
  "dashboard",
  "invitation",
  "guests",
  "analytics",
  "orders",
  "credit",
  "storage",
  "branding",
  "notifications",
  "team",
] as const;

export function maskEmail(email: string | null | undefined): string {
  if (!email) return "";
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  const head = local.slice(0, 1);
  return `${head}***@${domain}`;
}

export function maskWhatsapp(value: string | null | undefined): string {
  if (!value) return "";
  const digits = value.replace(/\D/g, "");
  if (digits.length < 6) return "***";
  return `${digits.slice(0, 3)}****${digits.slice(-2)}`;
}

/** Samarkan field sensitif pada payload akun target impersonasi. */
export function maskAccountContact<T extends { email?: string; whatsapp?: string | null }>(
  account: T
): T {
  return {
    ...account,
    email: maskEmail(account.email),
    whatsapp: account.whatsapp ? maskWhatsapp(account.whatsapp) : account.whatsapp,
  };
}

export const TEAM_ROLE_LABEL: Record<TeamRole, string> = {
  owner: "Pemilik",
  admin: "Admin staf",
  editor: "Editor",
  viewer: "Pengamat",
};
