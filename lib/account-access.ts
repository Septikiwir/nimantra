import type { AccountKind, AccountRole, AccountStatus } from "./plans.ts";

/**
 * Keputusan akses murni untuk fondasi role/isolasi.
 * Dipisah dari Supabase agar aturan isolasi bisa dites tanpa database.
 */

export type AccountRecord = {
  user_id: string;
  email: string;
  display_name: string;
  account_kind: AccountKind | null;
  role: AccountRole;
  status: AccountStatus;
  trial_state: string;
  current_plan_code: string | null;
  plan_expires_at: string | null;
  quota_override: number | null;
  whatsapp?: string | null;
  business_name?: string | null;
  service_city?: string | null;
  signup_intent?: string | null;
  /** True hanya selama transisi sebelum SQL/backfill super admin selesai. */
  legacy?: boolean;
};

export function isSuperAdmin(account: Pick<AccountRecord, "role">): boolean {
  return account.role === "super_admin";
}

export function isOperator(account: Pick<AccountRecord, "role">): boolean {
  return account.role === "operator";
}

/** Staf internal Nimantra (super_admin penuh, operator terbatas). */
export function isInternalStaff(account: Pick<AccountRecord, "role">): boolean {
  return isSuperAdmin(account) || isOperator(account);
}

/**
 * Super admin boleh semua; operator boleh membaca/mengedit undangan
 * untuk support (izin eksplisit Batch 3, tanpa buat/hapus); member
 * hanya undangan miliknya sendiri. Akses staf vendor TIDAK lewat
 * fungsi ini: itu konteks workspace di lib/server-workspace.ts.
 */
export function canAccessInvitation(
  account: Pick<AccountRecord, "role" | "user_id">,
  ownerId: string | null | undefined
): boolean {
  if (isInternalStaff(account)) return true;
  return Boolean(ownerId) && ownerId === account.user_id;
}

/**
 * Upload saat membuat undangan terjadi sebelum baris undangan ada.
 * Member boleh upload ke slug yang belum terdaftar, tetapi tidak boleh
 * upload ke slug undangan milik akun lain.
 */
export function canUploadToSlug(
  account: Pick<AccountRecord, "role" | "user_id">,
  existingOwnerId: string | null | undefined,
  invitationExists: boolean
): boolean {
  if (isSuperAdmin(account)) return true;
  // Operator hanya boleh upload ke undangan yang sudah ada (bantu edit),
  // tidak membuat slug baru.
  if (isOperator(account)) return invitationExists;
  if (!invitationExists) return true;
  return canAccessInvitation(account, existingOwnerId);
}

export type AccountGate =
  | { ok: true }
  | { ok: false; status: number; error: string };

export function accountGate(
  account: Pick<AccountRecord, "role" | "status">,
  options: { allowPending?: boolean } = {}
): AccountGate {
  if (account.status === "suspended") {
    return { ok: false, status: 403, error: "Akun dinonaktifkan" };
  }
  if (
    (account.role === "member" || account.role === "operator") &&
    account.status !== "active" &&
    !options.allowPending
  ) {
    return {
      ok: false,
      status: 403,
      error: "Akun belum aktif. Selesaikan onboarding atau pembayaran terlebih dahulu.",
    };
  }
  return { ok: true };
}

/** Menu admin yang hanya untuk admin utama. */
export const SUPER_ADMIN_ONLY_PATHS = ["/admin/landing", "/admin/users"] as const;

/** Leads boleh dilihat operator (baca saja); mutasinya tetap super_admin. */
export const OPERATOR_VISIBLE_PATHS = ["/admin/leads"] as const;

export function canSeeAdminPath(
  account: Pick<AccountRecord, "role">,
  path: string
): boolean {
  if (isSuperAdmin(account)) return true;
  if (isOperator(account)) {
    // Operator: dashboard, analitik, tamu, leads (baca), pengaturan.
    // CMS, pengguna, dan buat undangan baru ditolak.
    if (path.startsWith("/admin/new")) return false;
    return !SUPER_ADMIN_ONLY_PATHS.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`)
    );
  }
  if (path === "/admin/leads" || path.startsWith("/admin/leads/")) return false;
  return !SUPER_ADMIN_ONLY_PATHS.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}
