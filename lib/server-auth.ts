import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEMPLATE_IDS, isTemplateId } from "./templates.ts";
import {
  accountGate,
  canAccessInvitation,
  isOperator,
  isSuperAdmin,
  isWebsiteAdmin,
  type AccountRecord,
} from "./account-access.ts";
import {
  IMPERSONATION_HEADER,
  impersonationAllowsMethod,
} from "./workspace-access.ts";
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

export type AuthUserResult =
  | {
      ok: true;
      supabase: SupabaseClient;
      user: {
        id: string;
        email: string;
        provider: string;
        displayName: string;
      };
    }
  | { ok: false; status: number; error: string };

const supabaseClientPool = new Map<string, SupabaseClient>();

/**
 * Reuse Supabase client per (url, key) agar koneksi HTTP keep-alive tidak
 * diinisialisasi ulang pada setiap request API.
 */
export function getSharedSupabaseClient(url: string, key: string): SupabaseClient {
  const poolKey = `${url}\n${key}`;
  let client = supabaseClientPool.get(poolKey);
  if (!client) {
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    if (supabaseClientPool.size > 16) supabaseClientPool.clear();
    supabaseClientPool.set(poolKey, client);
  }
  return client;
}

const AUTH_USER_CACHE_TTL_MS = 20_000;
const AUTH_USER_CACHE_MAX = 500;
type CachedAuthUser = {
  user: { id: string; email: string; provider: string; displayName: string };
  expiresAtMs: number;
};
const verifiedTokenCache = new Map<string, CachedAuthUser>();

function readJwtExpMs(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    ) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Verifikasi access token Supabase Auth; belum memeriksa baris accounts. */
export async function verifyAuthUser(request: Request): Promise<AuthUserResult> {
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
  if (!token) return { ok: false, status: 401, error: "Unauthorized" };

  const serviceClient = getSharedSupabaseClient(supabaseUrl, supabaseServiceKey);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = Date.now();
  const cached = verifiedTokenCache.get(tokenHash);
  if (cached && cached.expiresAtMs > now) {
    return {
      ok: true,
      supabase: serviceClient,
      user: cached.user,
    };
  }
  if (cached) verifiedTokenCache.delete(tokenHash);

  const authClient = getSharedSupabaseClient(supabaseUrl, supabaseAnonKey);
  const {
    data: { user },
    error,
  } = await authClient.auth.getUser(token);
  if (error || !user) return { ok: false, status: 401, error: "Unauthorized" };

  const metadata = (user.user_metadata || {}) as Record<string, unknown>;
  const displayName =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "";
  const resolvedUser = {
    id: user.id,
    email: user.email || "",
    provider:
      typeof user.app_metadata?.provider === "string"
        ? user.app_metadata.provider
        : "email",
    displayName,
  };
  const jwtExpMs = readJwtExpMs(token);
  const validUntil = jwtExpMs
    ? Math.min(jwtExpMs - 2_000, now + AUTH_USER_CACHE_TTL_MS)
    : now + AUTH_USER_CACHE_TTL_MS;
  if (validUntil > now) {
    if (verifiedTokenCache.size >= AUTH_USER_CACHE_MAX) {
      for (const [k, v] of verifiedTokenCache) {
        if (v.expiresAtMs <= now) verifiedTokenCache.delete(k);
      }
      if (verifiedTokenCache.size >= AUTH_USER_CACHE_MAX) {
        const oldestKey = verifiedTokenCache.keys().next().value;
        if (oldestKey) verifiedTokenCache.delete(oldestKey);
      }
    }
    verifiedTokenCache.set(tokenHash, {
      user: resolvedUser,
      expiresAtMs: validUntil,
    });
  }

  return {
    ok: true,
    supabase: serviceClient,
    user: resolvedUser,
  };
}

const ACCOUNT_COLUMNS =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, quota_override, whatsapp, business_name, service_city, signup_intent";
const ACCOUNT_COLUMNS_BASE =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, plan_expires_at, quota_override";

function isMissingOnboardingColumn(error: { code?: string; message?: string } | null) {
  return Boolean(
    error &&
      (error.code === "42703" ||
        error.code === "PGRST204" ||
        (/signup_intent/.test(error.message || "") &&
          /(does not exist|schema cache|column)/i.test(error.message || "")))
  );
}

export async function fetchAccountRow(supabase: SupabaseClient, userId: string) {
  let result = await supabase
    .from("accounts")
    .select(ACCOUNT_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();
  if (result.error && isMissingOnboardingColumn(result.error)) {
    result = await supabase
      .from("accounts")
      .select(ACCOUNT_COLUMNS_BASE)
      .eq("user_id", userId)
      .maybeSingle();
  }
  return result;
}

export function toAccountRecord(
  data: Record<string, unknown>,
  fallbackEmail = ""
): AccountRecord {
  return {
    user_id: String(data.user_id),
    email: typeof data.email === "string" && data.email ? data.email : fallbackEmail,
    display_name: typeof data.display_name === "string" ? data.display_name : "",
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
    trial_state: typeof data.trial_state === "string" ? data.trial_state : "available",
    current_plan_code:
      typeof data.current_plan_code === "string" ? data.current_plan_code : null,
    plan_expires_at:
      typeof data.plan_expires_at === "string" ? data.plan_expires_at : null,
    quota_override:
      typeof data.quota_override === "number" ? data.quota_override : null,
    whatsapp: typeof data.whatsapp === "string" ? data.whatsapp : null,
    business_name:
      typeof data.business_name === "string" ? data.business_name : null,
    service_city: typeof data.service_city === "string" ? data.service_city : null,
    signup_intent:
      typeof data.signup_intent === "string" ? data.signup_intent : null,
  };
}

/** Bentuk akun yang aman dikirim ke browser pemiliknya. */
export function accountPayload(account: AccountRecord) {
  return {
    userId: account.user_id,
    email: account.email,
    displayName: account.display_name,
    accountKind: account.account_kind,
    role: account.role,
    status: account.status,
    trialState: account.trial_state,
    currentPlanCode: account.current_plan_code,
    planExpiresAt: account.plan_expires_at,
    quotaOverride: account.quota_override,
    whatsapp: account.whatsapp ?? null,
    businessName: account.business_name ?? null,
    serviceCity: account.service_city ?? null,
    signupIntent: account.signup_intent ?? null,
    legacy: Boolean(account.legacy),
  };
}

/**
 * Verifikasi token, lalu baca role dari tabel `accounts` (sumber kebenaran,
 * bukan user_metadata yang bisa diubah pengguna).
 *
 * Fail-closed: akun login tanpa baris accounts selalu ditolak,
 * termasuk bila tabel accounts belum ada atau belum ada super_admin.
 * Mode transisi legacy (login mana pun = admin utama) sudah dimatikan
 * setelah backfill super_admin produksi terkonfirmasi; bootstrap
 * admin baru lewat SQL backfill, bukan fallback login.
 */
export function hasImpersonationHeader(request: Request): boolean {
  return Boolean(request.headers.get(IMPERSONATION_HEADER)?.trim());
}

export async function requireAccount(
  request: Request,
  options: { allowPending?: boolean } = {}
): Promise<AdminAuthResult> {
  // Impersonasi baca-saja mutlak: header impersonasi apa pun pada
  // metode mutasi ditolak sebelum sesi diperiksa (fail-closed, token
  // palsu hanya memblokir pemanggilnya sendiri). Mengakhiri
  // impersonasi memakai route khusus verifyAuthUser, bukan jalur ini.
  if (
    hasImpersonationHeader(request) &&
    !impersonationAllowsMethod(request.method)
  ) {
    return {
      ok: false,
      status: 403,
      error:
        "Mode impersonasi baca-saja: semua perubahan ditolak. Akhiri impersonasi untuk kembali sebagai admin utama.",
    };
  }
  const auth = await verifyAuthUser(request);
  if (!auth.ok) return auth;
  const { supabase, user } = auth;
  const userEmail = user.email;

  const { data, error: accountError } = await fetchAccountRow(supabase, user.id);
  if (accountError) {
    if (isMissingAccountsTable(accountError)) {
      return {
        ok: false,
        status: 503,
        error:
          "Tabel akun belum dibuat. Jalankan supabase/accounts_foundation.sql di Supabase SQL Editor.",
      };
    }
    console.error("[account-auth] account lookup failed:", accountError.message);
    return { ok: false, status: 500, error: "Gagal memeriksa akun" };
  }

  if (!data) {
    return {
      ok: false,
      status: 403,
      error: "Akun belum terdaftar sebagai pengguna Ulemika",
    };
  }

  const account = toAccountRecord(data as Record<string, unknown>, userEmail);
  const gate = accountGate(account, options);
  if (!gate.ok) return gate;
  return { ok: true, supabase, userId: user.id, userEmail, account };
}

export async function requireSuperAdmin(
  request: Request
): Promise<AdminAuthResult> {
  // Token impersonasi tidak pernah memberi hak admin utama: selama
  // header impersonasi terpasang, seluruh API khusus super_admin
  // (termasuk ekspor/unduhan sensitif dan memulai impersonasi
  // berantai) ditolak, baca maupun tulis.
  if (hasImpersonationHeader(request)) {
    return {
      ok: false,
      status: 403,
      error:
        "Mode impersonasi baca-saja: API admin utama tidak tersedia. Akhiri impersonasi terlebih dahulu.",
    };
  }
  const auth = await requireAccount(request);
  if (!auth.ok) return auth;
  if (!isSuperAdmin(auth.account)) {
    return { ok: false, status: 403, error: "Khusus admin utama" };
  }
  return auth;
}

/**
 * Staf internal: super_admin penuh atau operator terbatas. Route yang
 * memakai helper ini WAJIB membedakan mutasi sensitif sendiri
 * (operator hanya baca + bantu edit undangan); helper ini tidak
 * memberi operator hak super_admin.
 */
export async function requireInternalStaff(
  request: Request
): Promise<AdminAuthResult> {
  // Scope impersonasi hanya data target: API staf internal (leads)
  // tidak tersedia selama header impersonasi terpasang.
  if (hasImpersonationHeader(request)) {
    return {
      ok: false,
      status: 403,
      error:
        "Mode impersonasi baca-saja: API staf internal tidak tersedia. Akhiri impersonasi terlebih dahulu.",
    };
  }
  const auth = await requireAccount(request);
  if (!auth.ok) return auth;
  if (!isSuperAdmin(auth.account) && !isOperator(auth.account)) {
    return { ok: false, status: 403, error: "Khusus staf Ulemika" };
  }
  return auth;
}

/**
 * Pengelola website: super_admin penuh atau website_admin (khusus
 * Promo dan Konten Website). Operator, member, dan sesi impersonasi
 * ditolak server.
 */
export async function requireWebsiteOrSuperAdmin(
  request: Request
): Promise<AdminAuthResult> {
  if (hasImpersonationHeader(request)) {
    return {
      ok: false,
      status: 403,
      error:
        "Mode impersonasi baca-saja: API website dan promo tidak tersedia. Akhiri impersonasi terlebih dahulu.",
    };
  }
  const auth = await requireAccount(request);
  if (!auth.ok) return auth;
  if (!isSuperAdmin(auth.account) && !isWebsiteAdmin(auth.account)) {
    return {
      ok: false,
      status: 403,
      error: "Khusus admin utama atau admin website",
    };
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
  template_version?: string | null;
  owner_id: string | null;
  deleted_at?: string | null;
  entitlement_type?: string | null;
  package_code?: string | null;
  expires_at?: string | null;
  guest_submissions_enabled?: boolean | null;
};

/**
 * Ambil undangan berdasarkan id/slug dan tegakkan kepemilikan dasar.
 * Route workspace Batch 3 memakai workspaceForInvitationOwner dengan
 * izin eksplisit; helper lama ini tidak membedakan viewer/editor/
 * operator sehingga tidak boleh dipakai untuk mutasi baru.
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
    .select("id, slug, template_version, owner_id, deleted_at, entitlement_type, package_code, expires_at, guest_submissions_enabled")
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
    template_version: row.template_version ?? null,
    owner_id: row.owner_id ?? null,
    deleted_at: row.deleted_at ?? null,
    entitlement_type: row.entitlement_type ?? null,
    package_code: row.package_code ?? null,
    expires_at: row.expires_at ?? null,
    guest_submissions_enabled: row.guest_submissions_enabled ?? null,
  };
  if (!canAccessInvitation(auth.account, invitation.owner_id)) {
    return { ok: false, status: 404, error: "Undangan tidak ditemukan" };
  }
  return { ok: true, invitation };
}

const SLUG_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

/**
 * Slug rute sistem + legacy tidak boleh diklaim undangan pengguna:
 * fizah-hanif adalah halaman legacy hardcoded yang kiriman tamunya
 * melewati cek trial/aktif, slug lain menabrak rute aplikasi.
 */
export const RESERVED_SLUGS = new Set([
  "fizah-hanif",
  "tamu",
  "admin",
  "dashboard",
  "login",
  "katalog",
  "harga",
  "contoh",
  "vendor",
  "blog",
  "about-us",
  "contact-us",
  "kontak",
  "api",
  "auth",
  "onboarding",
  "undangan-digital-adat-jawa",
  "undangan-digital-adat-sunda",
  "undangan-digital-adat-minang",
  "undangan-digital-adat-bali",
  "undangan-digital-adat-batak",
  "undangan-digital-adat-melayu",
  "undangan-digital-adat-tionghoa",
]);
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
    if (RESERVED_SLUGS.has(slug) || slug.startsWith("undangan-digital-adat-")) {
      return { ok: false, error: "slug tersebut dicadangkan sistem, pilih slug lain" };
    }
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
