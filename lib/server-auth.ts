import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEMPLATE_IDS, isTemplateId } from "./templates.ts";
import {
  accountGate,
  canAccessInvitation,
  isSuperAdmin,
  type AccountRecord,
} from "./account-access.ts";
import { isAccountRole } from "./plans.ts";

export type { AccountRecord } from "./account-access.ts";

/**
 * Server-only helpers for the admin mutation APIs.
 *
 * The browser admin UI signs in with Supabase Auth (see app/login) and sends
 * the session access token as `Authorization: Bearer <token>`. Every mutation
 * route must verify that token with Supabase Auth before touching data with
 * the service-role client. The service-role key is read only from the server
 * environment and must never be exposed to the browser.
 *
 * Next step (separate PR): move to @supabase/ssr + middleware so the admin
 * session is also enforced server-side for page loads, and rely on RLS
 * `authenticated` policies instead of the service role where possible.
 */

export type AdminAuthResult =
  | {
      ok: true;
      supabase: SupabaseClient;
      userId: string;
      userEmail: string;
      account: AccountRecord;
    }
  | { ok: false; status: number; error: string };

function isMissingAccountsTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (/accounts/.test(error.message || "") &&
      /(does not exist|schema cache|relation)/i.test(error.message || ""))
  );
}

export function isMissingInvitationOwnershipColumn(
  error: { code?: string; message?: string } | null
) {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    (/(owner_id|entitlement_type|package_code|expires_at|guest_submissions_enabled|quota_period|published_at|deleted_at)/.test(
      error.message || ""
    ) &&
      /(does not exist|schema cache|column)/i.test(error.message || ""))
  );
}

function legacySuperAdmin(userId: string, email: string): AccountRecord {
  return {
    user_id: userId,
    email,
    display_name: "",
    account_kind: null,
    role: "super_admin",
    status: "active",
    trial_state: "available",
    current_plan_code: null,
    plan_expires_at: null,
    quota_override: null,
    legacy: true,
  };
}

/**
 * Verifikasi token, lalu baca role dari tabel `accounts` (sumber kebenaran,
 * bukan user_metadata yang bisa diubah pengguna).
 *
 * Transisi aman: selama SQL fondasi belum dijalankan, atau tabel accounts
 * ada tetapi belum ada satu pun super_admin hasil backfill, akun lama yang
 * sudah bisa login tetap berfungsi sebagai admin utama (mode legacy).
 * Begitu satu super_admin tercatat, akun login tanpa baris accounts
 * ditolak dari admin. Pendaftaran publik belum dibuka pada tahap ini.
 */
export async function requireAccount(
  request: Request,
  options: { allowPending?: boolean } = {}
): Promise<AdminAuthResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    return { ok: false, status: 500, error: "Supabase configuration missing" };
  }

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";

  if (!token) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
    error,
  } = await authClient.auth.getUser(token);

  if (error || !user) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const userEmail = user.email || "";

  const { data, error: accountError } = await supabase
    .from("accounts")
    .select(
      "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, quota_override"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (accountError) {
    if (isMissingAccountsTable(accountError)) {
      return {
        ok: true,
        supabase,
        userId: user.id,
        userEmail,
        account: legacySuperAdmin(user.id, userEmail),
      };
    }
    console.error("[account-auth] account lookup failed:", accountError.message);
    return { ok: false, status: 500, error: "Gagal memeriksa akun" };
  }

  if (!data) {
    const { data: superAdmins, error: superError } = await supabase
      .from("accounts")
      .select("user_id")
      .eq("role", "super_admin")
      .limit(1);
    if (superError && !isMissingAccountsTable(superError)) {
      console.error("[account-auth] super admin lookup failed:", superError.message);
      return { ok: false, status: 500, error: "Gagal memeriksa akun" };
    }
    if (!superAdmins || superAdmins.length === 0) {
      return {
        ok: true,
        supabase,
        userId: user.id,
        userEmail,
        account: legacySuperAdmin(user.id, userEmail),
      };
    }
    return {
      ok: false,
      status: 403,
      error: "Akun belum terdaftar sebagai pengguna Nimantra",
    };
  }

  const account: AccountRecord = {
    user_id: data.user_id,
    email: data.email || userEmail,
    display_name: data.display_name || "",
    account_kind:
      data.account_kind === "personal" || data.account_kind === "vendor"
        ? data.account_kind
        : null,
    role: isAccountRole(data.role) ? data.role : "member",
    status:
      data.status === "pending_onboarding" ||
      data.status === "pending_payment" ||
      data.status === "active" ||
      data.status === "suspended"
        ? data.status
        : "pending_onboarding",
    trial_state: data.trial_state || "available",
    current_plan_code: data.current_plan_code ?? null,
    plan_expires_at: data.plan_expires_at ?? null,
    quota_override: data.quota_override ?? null,
  };

  const gate = accountGate(account, options);
  if (!gate.ok) return gate;

  return { ok: true, supabase, userId: user.id, userEmail, account };
}

export async function requireSuperAdmin(
  request: Request
): Promise<AdminAuthResult> {
  const auth = await requireAccount(request);
  if (!auth.ok) return auth;
  if (!isSuperAdmin(auth.account)) {
    return { ok: false, status: 403, error: "Khusus admin utama" };
  }
  return auth;
}

/**
 * Nama lama dipertahankan dan kini berarti khusus admin utama, agar route
 * yang belum diperbarui gagal tertutup, bukan terbuka untuk member.
 */
export async function requireAuthenticatedAdmin(
  request: Request
): Promise<AdminAuthResult> {
  return requireSuperAdmin(request);
}

export type OwnedInvitation = {
  id: string;
  slug: string;
  owner_id: string | null;
  deleted_at?: string | null;
};

/**
 * Ambil undangan berdasarkan id/slug dan tegakkan kepemilikan.
 * Member yang mengakses undangan akun lain menerima 404 agar keberadaan
 * undangan itu tidak bocor.
 */
export async function requireInvitationOwner(
  auth: Extract<AdminAuthResult, { ok: true }>,
  key: { id?: string; slug?: string }
): Promise<
  | { ok: true; invitation: OwnedInvitation }
  | { ok: false; status: number; error: string }
> {
  const column = key.id ? "id" : "slug";
  const value = key.id || key.slug || "";
  if (!value) return { ok: false, status: 400, error: "Undangan tidak valid" };

  let result = await auth.supabase
    .from("invitations")
    .select("id, slug, owner_id, deleted_at")
    .eq(column, value)
    .maybeSingle();

  if (result.error && isMissingInvitationOwnershipColumn(result.error)) {
    if (!auth.account.legacy) {
      return {
        ok: false,
        status: 503,
        error:
          "Kolom kepemilikan undangan belum dibuat. Jalankan supabase/accounts_foundation.sql di Supabase SQL Editor.",
      };
    }
    result = await auth.supabase
      .from("invitations")
      .select("id, slug")
      .eq(column, value)
      .maybeSingle();
  }

  if (result.error) {
    console.error("[account-auth] invitation lookup failed:", result.error.message);
    return { ok: false, status: 500, error: "Gagal memeriksa undangan" };
  }
  const row = result.data as OwnedInvitation | null;
  if (!row || row.deleted_at) {
    return { ok: false, status: 404, error: "Undangan tidak ditemukan" };
  }
  const invitation: OwnedInvitation = {
    id: row.id,
    slug: row.slug,
    owner_id: row.owner_id ?? null,
    deleted_at: row.deleted_at ?? null,
  };
  if (!canAccessInvitation(auth.account, invitation.owner_id)) {
    return { ok: false, status: 404, error: "Undangan tidak ditemukan" };
  }
  return { ok: true, invitation };
}

const SLUG_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
const MAX_CONTENT_BYTES = 200_000;

export type InvitationPayload = {
  slug?: string;
  template_version?: string;
  content?: Record<string, unknown>;
  is_active?: boolean;
};

/**
 * Allowlist validation for invitation create/update. Only the columns the
 * admin form actually sends are accepted; anything else (id, created_at, ...)
 * is dropped instead of being forwarded to the database.
 */
export function validateInvitationPayload(
  body: unknown,
  options: { partial: boolean }
): { ok: true; value: InvitationPayload } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  const input = body as Record<string, unknown>;
  const value: InvitationPayload = {};

  if ("slug" in input) {
    if (typeof input.slug !== "string") {
      return { ok: false, error: "slug must be a string" };
    }
    const slug = input.slug.trim().toLowerCase();
    if (slug.length < 3 || slug.length > 80 || !SLUG_PATTERN.test(slug)) {
      return {
        ok: false,
        error:
          "slug must be 3-80 characters of lowercase letters, numbers, hyphens or underscores",
      };
    }
    value.slug = slug;
  } else if (!options.partial) {
    return { ok: false, error: "slug is required" };
  }

  if ("template_version" in input) {
    if (
      typeof input.template_version !== "string" ||
      !isTemplateId(input.template_version)
    ) {
      return {
        ok: false,
        error: `template_version must be one of ${TEMPLATE_IDS.join(", ")}`,
      };
    }
    value.template_version = input.template_version;
  } else if (!options.partial) {
    return { ok: false, error: "template_version is required" };
  }

  if ("content" in input) {
    if (
      !input.content ||
      typeof input.content !== "object" ||
      Array.isArray(input.content)
    ) {
      return { ok: false, error: "content must be an object" };
    }
    if (JSON.stringify(input.content).length > MAX_CONTENT_BYTES) {
      return { ok: false, error: "content is too large" };
    }
    value.content = input.content as Record<string, unknown>;
  } else if (!options.partial) {
    return { ok: false, error: "content is required" };
  }

  if ("is_active" in input) {
    if (typeof input.is_active !== "boolean") {
      return { ok: false, error: "is_active must be a boolean" };
    }
    value.is_active = input.is_active;
  } else if (!options.partial) {
    value.is_active = true;
  }

  if (options.partial && Object.keys(value).length === 0) {
    return { ok: false, error: "No updatable fields provided" };
  }

  return { ok: true, value };
}
