import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
  | { ok: true; supabase: SupabaseClient; userId: string }
  | { ok: false; status: number; error: string };

export async function requireAuthenticatedAdmin(
  request: Request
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

  return { ok: true, supabase, userId: user.id };
}

const TEMPLATE_VERSIONS = ["v1", "v2", "v3", "v4"] as const;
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
      !(TEMPLATE_VERSIONS as readonly string[]).includes(input.template_version)
    ) {
      return {
        ok: false,
        error: `template_version must be one of ${TEMPLATE_VERSIONS.join(", ")}`,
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
