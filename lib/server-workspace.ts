import { createHash, randomBytes, timingSafeEqual } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isOperator,
  isSuperAdmin,
  isWebsiteAdmin,
  type AccountRecord,
} from "./account-access.ts";
import {
  fetchAccountRow,
  hasImpersonationHeader,
  toAccountRecord,
  type AdminAuthResult,
} from "./server-auth.ts";
import {
  IMPERSONATION_HEADER,
  WORKSPACE_HEADER,
  inviteClaimable,
  maskEmail,
  teamCan,
  teamSeatLimit,
  type TeamMemberRole,
  type TeamRole,
  type WorkspacePermission,
} from "./workspace-access.ts";
import { isUuid } from "./vendor-credit.ts";

/**
 * Konteks aktor/workspace Batch 3 Tahap 7 (server-only).
 *
 * Prinsip anti confused-deputy / IDOR:
 * - owner_id dari browser (header workspace) TIDAK pernah dipercaya:
 *   setiap request memeriksa membership aktif actor -> owner di DB.
 * - Undangan menentukan workspace-nya sendiri lewat owner_id baris
 *   undangan; header workspace yang tidak cocok tidak memberi akses.
 * - Impersonasi: token acak hanya dikirim sekali ke admin utama,
 *   DB hanya menyimpan hash SHA-256, grant terikat sesi super_admin
 *   asal (actor_id harus sama), maks 15 menit, bisa dicabut langsung.
 *   Mutasi sudah ditolak di requireAccount; di sini baca dibatasi ke
 *   data target saja.
 * - Pra-SQL: tabel belum ada -> fitur baru 503/nonaktif jujur, akun
 *   lama (workspace sendiri) tetap jalan seperti sebelumnya.
 */

export const BATCH3_SQL_HINT =
  "Fitur staf/operator/impersonasi belum diaktifkan. Jalankan supabase/stage7_staff_operator_impersonation.sql di Supabase SQL Editor.";

export function isMissingBatch3Schema(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const message = error.message || "";
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST202" ||
    error.code === "PGRST204" ||
    error.code === "PGRST205" ||
    (/(vendor_team_members|impersonation_grants|team_invite|claim_team|create_vendor_invitation_as_actor|end_impersonation)/.test(
      message
    ) &&
      /(does not exist|schema cache|relation|function|column)/i.test(message))
  );
}

type AuthOk = Extract<AdminAuthResult, { ok: true }>;

export type WorkspaceContext = {
  /** Pengguna login sebenarnya. */
  actor: AccountRecord;
  actorId: string;
  /** Pemilik workspace efektif (kredit/storage/tier/branding miliknya). */
  owner: AccountRecord;
  ownerId: string;
  /** Peran aktor di workspace ini. */
  role: TeamRole | "super_admin" | "operator" | "website_admin" | "impersonation";
  /** True bila workspace adalah akun aktor sendiri. */
  isOwnWorkspace: boolean;
  impersonation: {
    grantId: string;
    targetId: string;
    expiresAt: string;
    reason: string;
  } | null;
};

export type WorkspaceResult =
  | { ok: true; workspace: WorkspaceContext }
  | { ok: false; status: number; error: string; schemaMissing?: boolean };

function fail(status: number, error: string, schemaMissing = false): WorkspaceResult {
  return { ok: false, status, error, schemaMissing };
}

export function workspaceCan(
  workspace: WorkspaceContext,
  permission: WorkspacePermission
): boolean {
  if (workspace.role === "super_admin") return true;
  if (workspace.role === "website_admin") {
    // Admin Website hanya mengelola Promo dan Konten Website (tidak
    // pernah mengakses undangan, tamu, analitik, leads, tim, atau order).
    return false;
  }
  if (workspace.role === "operator") {
    // Operator support: baca + bantu edit undangan yang sudah ada.
    return (
      permission === "invitation:read" ||
      permission === "invitation:edit" ||
      permission === "upload" ||
      permission === "guests:read" ||
      permission === "share:read" ||
      permission === "analytics:read"
    );
  }
  if (workspace.role === "impersonation") {
    // Baca-saja: hanya izin baca, tidak pernah checkout/tim/branding tulis.
    return permission.endsWith(":read");
  }
  return teamCan(workspace.role, permission);
}

export function requirePermission(
  workspace: WorkspaceContext,
  permission: WorkspacePermission
): { ok: true } | { ok: false; status: number; error: string } {
  if (workspaceCan(workspace, permission)) return { ok: true };
  return {
    ok: false,
    status: 403,
    error: "Peranmu di workspace ini tidak mengizinkan tindakan tersebut.",
  };
}

async function fetchOwnerAccount(
  supabase: SupabaseClient,
  ownerId: string
): Promise<AccountRecord | null> {
  const { data, error } = await fetchAccountRow(supabase, ownerId);
  if (error || !data) return null;
  return toAccountRecord(data as Record<string, unknown>);
}

/** Hash token impersonasi/undangan tim; mentahnya tidak pernah disimpan. */
export function hashSecretToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function newSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

export function secretTokenMatches(token: string, storedHash: string): boolean {
  const actual = Buffer.from(hashSecretToken(token), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

type GrantRow = {
  id: string;
  actor_id: string;
  target_account_id: string;
  token_hash: string;
  reason: string;
  expires_at: string;
  ended_at: string | null;
  revoked_at: string | null;
};

/**
 * Verifikasi grant impersonasi dari header. Token saja tidak cukup:
 * sesi login harus super_admin yang sama dengan pembuat grant.
 */
export async function resolveImpersonation(
  auth: AuthOk,
  request: Request
): Promise<
  | { ok: true; grant: GrantRow; target: AccountRecord }
  | { ok: false; status: number; error: string; schemaMissing?: boolean }
> {
  const token = request.headers.get(IMPERSONATION_HEADER)?.trim() || "";
  if (!token) return { ok: false, status: 403, error: "Token impersonasi tidak ada" };
  if (!isSuperAdmin(auth.account)) {
    return {
      ok: false,
      status: 403,
      error: "Impersonasi hanya untuk admin utama dengan sesi asalnya.",
    };
  }
  const { data, error } = await auth.supabase
    .from("impersonation_grants")
    .select("id, actor_id, target_account_id, token_hash, reason, expires_at, ended_at, revoked_at")
    .eq("token_hash", hashSecretToken(token))
    .maybeSingle();
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return { ok: false, status: 503, error: BATCH3_SQL_HINT, schemaMissing: true };
    }
    console.error("[impersonation] grant lookup failed:", error.message);
    return { ok: false, status: 500, error: "Gagal memeriksa impersonasi" };
  }
  const grant = data as GrantRow | null;
  if (
    !grant ||
    grant.actor_id !== auth.userId ||
    grant.ended_at ||
    grant.revoked_at ||
    new Date(grant.expires_at).getTime() <= Date.now() ||
    !secretTokenMatches(token, grant.token_hash)
  ) {
    return {
      ok: false,
      status: 403,
      error: "Sesi impersonasi tidak berlaku, kedaluwarsa, atau sudah diakhiri.",
    };
  }
  const target = await fetchOwnerAccount(auth.supabase, grant.target_account_id);
  if (!target || target.role !== "member") {
    return { ok: false, status: 403, error: "Target impersonasi tidak valid" };
  }
  return { ok: true, grant, target };
}

/**
 * Audit dengan aktor + pemilik workspace + peran. Kegagalan audit pada
 * aksi sensitif dilaporkan pemanggil; helper ini tidak menelan error
 * secara diam-diam untuk aksi yang wajib teraudit.
 */
export async function writeWorkspaceAudit(
  supabase: SupabaseClient,
  input: {
    actorId: string;
    ownerAccountId: string;
    action: string;
    role: string;
    before?: unknown;
    after?: unknown;
    reason?: string | null;
    idempotencyKey?: string | null;
  }
): Promise<boolean> {
  const { error } = await supabase.from("account_audit_log").insert([
    {
      actor_id: input.actorId,
      account_id: input.ownerAccountId,
      action: input.action,
      before: input.before ?? null,
      after: {
        ...(input.after && typeof input.after === "object" && !Array.isArray(input.after)
          ? (input.after as Record<string, unknown>)
          : { value: input.after ?? null }),
        actor_user_id: input.actorId,
        owner_account_id: input.ownerAccountId,
        workspace_role: input.role,
      },
      reason: input.reason ?? null,
      ...(input.idempotencyKey ? { idempotency_key: input.idempotencyKey } : {}),
    },
  ]);
  if (error && error.code !== "23505") {
    console.error("[workspace-audit] failed:", error.message);
    return false;
  }
  return true;
}

/**
 * Workspace efektif untuk request daftar/dashboard/buat-undangan.
 * Header workspace divalidasi ke membership aktif setiap request.
 */
export async function requireWorkspace(
  auth: AuthOk,
  request: Request,
  permission?: WorkspacePermission
): Promise<WorkspaceResult> {
  if (hasImpersonationHeader(request)) {
    const resolved = await resolveImpersonation(auth, request);
    if (!resolved.ok) return resolved;
    const workspace: WorkspaceContext = {
      actor: auth.account,
      actorId: auth.userId,
      owner: resolved.target,
      ownerId: resolved.target.user_id,
      role: "impersonation",
      isOwnWorkspace: false,
      impersonation: {
        grantId: resolved.grant.id,
        targetId: resolved.target.user_id,
        expiresAt: resolved.grant.expires_at,
        reason: resolved.grant.reason,
      },
    };
    if (permission) {
      const allowed = requirePermission(workspace, permission);
      if (!allowed.ok) return allowed;
    }
    return { ok: true, workspace };
  }

  const requested = request.headers.get(WORKSPACE_HEADER)?.trim() || "";
  if (!requested || requested === auth.userId) {
    const role: WorkspaceContext["role"] = isSuperAdmin(auth.account)
      ? "super_admin"
      : isOperator(auth.account)
        ? "operator"
        : isWebsiteAdmin(auth.account)
          ? "website_admin"
          : "owner";
    const workspace: WorkspaceContext = {
      actor: auth.account,
      actorId: auth.userId,
      owner: auth.account,
      ownerId: auth.userId,
      role,
      isOwnWorkspace: true,
      impersonation: null,
    };
    if (permission) {
      const allowed = requirePermission(workspace, permission);
      if (!allowed.ok) return allowed;
    }
    return { ok: true, workspace };
  }

  if (!isUuid(requested)) return fail(400, "Workspace tidak valid");
  if (isSuperAdmin(auth.account) || isOperator(auth.account) || isWebsiteAdmin(auth.account)) {
    // Staf/admin internal tidak pernah memakai workspace vendor.
    return fail(403, "Staf internal tidak memakai workspace vendor.");
  }
  const { data, error } = await auth.supabase
    .from("vendor_team_members")
    .select("role, status")
    .eq("owner_account_id", requested)
    .eq("member_user_id", auth.userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) {
    if (isMissingBatch3Schema(error)) return fail(503, BATCH3_SQL_HINT, true);
    console.error("[workspace] membership lookup failed:", error.message);
    return fail(500, "Gagal memeriksa workspace");
  }
  if (!data) return fail(403, "Kamu bukan staf aktif workspace tersebut.");
  const owner = await fetchOwnerAccount(auth.supabase, requested);
  if (!owner || owner.account_kind !== "vendor" || owner.role !== "member") {
    return fail(403, "Workspace vendor tidak valid");
  }
  if (owner.status === "suspended") {
    return fail(403, "Workspace vendor sedang dinonaktifkan.");
  }
  const workspace: WorkspaceContext = {
    actor: auth.account,
    actorId: auth.userId,
    owner,
    ownerId: owner.user_id,
    role: data.role as TeamMemberRole,
    isOwnWorkspace: false,
    impersonation: null,
  };
  if (permission) {
    const allowed = requirePermission(workspace, permission);
    if (!allowed.ok) return allowed;
  }
  return { ok: true, workspace };
}

/**
 * Konteks untuk satu undangan: owner_id undangan yang menentukan,
 * bukan header. Mengembalikan 404 untuk aktor tanpa hubungan apa pun
 * agar keberadaan undangan akun lain tidak bocor.
 */
export async function workspaceForInvitationOwner(
  auth: AuthOk,
  request: Request,
  ownerId: string | null,
  permission: WorkspacePermission
): Promise<WorkspaceResult> {
  if (hasImpersonationHeader(request)) {
    const resolved = await requireWorkspace(auth, request, permission);
    if (!resolved.ok) return resolved;
    if (ownerId !== resolved.workspace.ownerId) {
      return fail(404, "Undangan tidak ditemukan");
    }
    return resolved;
  }
  if (isSuperAdmin(auth.account)) {
    const owner =
      ownerId && ownerId !== auth.userId
        ? (await fetchOwnerAccount(auth.supabase, ownerId)) ?? auth.account
        : auth.account;
    return {
      ok: true,
      workspace: {
        actor: auth.account,
        actorId: auth.userId,
        owner,
        ownerId: ownerId ?? auth.userId,
        role: "super_admin",
        isOwnWorkspace: !ownerId || ownerId === auth.userId,
        impersonation: null,
      },
    };
  }
  if (isOperator(auth.account)) {
    const owner =
      ownerId && ownerId !== auth.userId
        ? (await fetchOwnerAccount(auth.supabase, ownerId)) ?? auth.account
        : auth.account;
    const workspace: WorkspaceContext = {
      actor: auth.account,
      actorId: auth.userId,
      owner,
      ownerId: ownerId ?? auth.userId,
      role: "operator",
      isOwnWorkspace: false,
      impersonation: null,
    };
    const allowed = requirePermission(workspace, permission);
    if (!allowed.ok) return allowed;
    return { ok: true, workspace };
  }
  if (isWebsiteAdmin(auth.account)) {
    return fail(403, "Admin website hanya dapat mengakses menu Promo dan Konten Website.");
  }
  if (ownerId && ownerId === auth.userId) {
    return {
      ok: true,
      workspace: {
        actor: auth.account,
        actorId: auth.userId,
        owner: auth.account,
        ownerId: auth.userId,
        role: "owner",
        isOwnWorkspace: true,
        impersonation: null,
      },
    };
  }
  if (!ownerId) return fail(404, "Undangan tidak ditemukan");
  const { data, error } = await auth.supabase
    .from("vendor_team_members")
    .select("role, status")
    .eq("owner_account_id", ownerId)
    .eq("member_user_id", auth.userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) {
    if (isMissingBatch3Schema(error)) return fail(404, "Undangan tidak ditemukan");
    console.error("[workspace] invitation membership failed:", error.message);
    return fail(500, "Gagal memeriksa undangan");
  }
  if (!data) return fail(404, "Undangan tidak ditemukan");
  const owner = await fetchOwnerAccount(auth.supabase, ownerId);
  if (!owner || owner.account_kind !== "vendor") {
    return fail(404, "Undangan tidak ditemukan");
  }
  if (owner.status === "suspended") {
    return fail(403, "Workspace vendor sedang dinonaktifkan.");
  }
  const workspace: WorkspaceContext = {
    actor: auth.account,
    actorId: auth.userId,
    owner,
    ownerId,
    role: data.role as TeamMemberRole,
    isOwnWorkspace: false,
    impersonation: null,
  };
  const allowed = requirePermission(workspace, permission);
  if (!allowed.ok) return allowed;
  return { ok: true, workspace };
}

export type TeamMemberRow = {
  id: string;
  owner_account_id: string;
  member_user_id: string | null;
  invited_email: string;
  role: TeamMemberRole;
  status: string;
  expires_at: string | null;
  invited_by: string | null;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
};

export const TEAM_MEMBER_COLUMNS =
  "id, owner_account_id, member_user_id, invited_email, role, status, expires_at, invited_by, accepted_at, revoked_at, created_at, updated_at";

/**
 * Klaim undangan tim saat login: hanya email sesi yang sama persis
 * dengan email undangan, belum kedaluwarsa, status invited. RPC
 * mengunci baris + memeriksa seat lagi agar klaim bersamaan tidak
 * menembus batas. Akun pending hasil undangan staf diaktifkan
 * sebagai member pribadi (workspace sendiri tetap bisa onboarding
 * datanya; trial tetap butuh klaim WhatsApp saat buat undangan).
 */
export async function claimTeamInvites(
  auth: AuthOk
): Promise<
  | { ok: true; claimed: number; schemaMissing: boolean }
  | { ok: false; status: number; error: string }
> {
  if (isSuperAdmin(auth.account) || isOperator(auth.account) || isWebsiteAdmin(auth.account)) {
    return { ok: true, claimed: 0, schemaMissing: false };
  }
  const { data, error } = await auth.supabase.rpc("claim_team_invites", {
    p_member_user_id: auth.userId,
    p_email: auth.userEmail.trim().toLowerCase(),
  });
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return { ok: true, claimed: 0, schemaMissing: true };
    }
    console.error("[team] claim failed:", error.message);
    return { ok: false, status: 500, error: "Gagal mengklaim undangan tim" };
  }
  const claimed =
    data && typeof data === "object" && typeof (data as { claimed?: unknown }).claimed === "number"
      ? (data as { claimed: number }).claimed
      : 0;
  return { ok: true, claimed, schemaMissing: false };
}

/** Daftar workspace yang boleh dipilih aktor (sendiri + staf aktif). */
export async function listWorkspaces(auth: AuthOk) {
  const own = {
    ownerId: auth.userId,
    label:
      auth.account.business_name ||
      auth.account.display_name ||
      auth.account.email ||
      "Workspace saya",
    accountKind: auth.account.account_kind,
    planCode: auth.account.current_plan_code,
    role: (isSuperAdmin(auth.account)
      ? "super_admin"
      : isOperator(auth.account)
        ? "operator"
        : isWebsiteAdmin(auth.account)
          ? "website_admin"
          : "owner") as string,
    isOwn: true,
    seatLimit: teamSeatLimit(auth.account.account_kind, auth.account.current_plan_code),
  };
  if (isSuperAdmin(auth.account) || isOperator(auth.account) || isWebsiteAdmin(auth.account)) {
    return { workspaces: [own], schemaMissing: false };
  }
  const { data, error } = await auth.supabase
    .from("vendor_team_members")
    .select("owner_account_id, role")
    .eq("member_user_id", auth.userId)
    .eq("status", "active");
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return { workspaces: [own], schemaMissing: true };
    }
    console.error("[workspace] list failed:", error.message);
    return { workspaces: [own], schemaMissing: false };
  }
  const staff = [];
  for (const row of data ?? []) {
    const owner = await fetchOwnerAccount(auth.supabase, String(row.owner_account_id));
    if (!owner || owner.account_kind !== "vendor") continue;
    staff.push({
      ownerId: owner.user_id,
      label:
        owner.business_name ||
        owner.display_name ||
        maskEmail(owner.email) ||
        "Vendor",
      accountKind: owner.account_kind,
      planCode: owner.current_plan_code,
      role: String(row.role),
      isOwn: false,
      seatLimit: teamSeatLimit(owner.account_kind, owner.current_plan_code),
    });
  }
  return { workspaces: [own, ...staff], schemaMissing: false };
}

export { inviteClaimable };
