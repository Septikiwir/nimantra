import { IMPERSONATION_HEADER } from "./workspace-access.ts";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { validateRsvpInput, validateWishInput } from "./guest-validation";
import { invitationExpired } from "./trial";

/**
 * Server-only handling for public guest submissions (RSVP + wishes).
 *
 * Guests are not authenticated, so these routes are the one public write
 * path. Everything is validated here and inserted with the service-role
 * client; the browser no longer inserts into `rsvp`/`wishes` directly with
 * the anon key. Once the RLS policies in the PR description are applied,
 * the anon role can only read, and this route is the only way in.
 *
 * Rate limiting is an in-memory fixed window per IP + slug + kind. On
 * serverless each instance has its own map, so the effective limit is
 * per-instance rather than global; it still stops naive spam floods from a
 * single source. Move to a shared store (e.g. Upstash) if abuse appears.
 */

/** Hardcoded legacy invitation page; it has no row in `invitations`. */
const LEGACY_SLUG = "fizah-hanif";

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "unknown";
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

function getServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    const missing = [
      ...(!url ? ["NEXT_PUBLIC_SUPABASE_URL"] : []),
      ...(!serviceKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
    ];
    console.error(
      `[guest-submissions] Supabase configuration missing: ${missing.join(", ")} not set`
    );
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type ParsedBody =
  | { ok: true; input: Record<string, unknown> }
  | { ok: false; response: NextResponse };

async function parseBody(request: Request): Promise<ParsedBody> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }),
    };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request body must be a JSON object" },
        { status: 400 }
      ),
    };
  }
  return { ok: true, input: body as Record<string, unknown> };
}

async function assertInvitationActive(
  supabase: SupabaseClient,
  slug: string
): Promise<NextResponse | null> {
  if (slug === LEGACY_SLUG) return null;
  let { data, error }: {
    data: Record<string, unknown> | null;
    error: { code?: string; message: string } | null;
  } = await supabase
    .from("invitations")
    .select(
      "slug, is_active, entitlement_type, expires_at, guest_submissions_enabled, deleted_at"
    )
    .eq("slug", slug)
    .maybeSingle();

  // Database lama sebelum kolom entitlement: perilaku lama dipertahankan.
  if (
    error &&
    (error.code === "42703" ||
      error.code === "PGRST204" ||
      /(entitlement_type|expires_at|guest_submissions_enabled|deleted_at)/.test(
        error.message || ""
      ))
  ) {
    ({ data, error } = await supabase
      .from("invitations")
      .select("slug, is_active")
      .eq("slug", slug)
      .maybeSingle());
  }

  if (error) {
    console.error(
      `[guest-submissions] invitations lookup failed slug=${slug} code=${error.code ?? "unknown"} message=${error.message}`
    );
    return NextResponse.json({ error: "Failed to verify invitation" }, { status: 500 });
  }
  const row = data as {
    is_active?: boolean;
    entitlement_type?: string | null;
    expires_at?: string | null;
    guest_submissions_enabled?: boolean | null;
    deleted_at?: string | null;
  } | null;
  if (!row || row.is_active !== true || row.deleted_at) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }
  if (invitationExpired(row.expires_at)) {
    return NextResponse.json(
      { error: "Undangan sudah tidak aktif" },
      { status: 410 }
    );
  }
  if (row.entitlement_type === "trial" || row.guest_submissions_enabled === false) {
    return NextResponse.json(
      { error: "RSVP dan ucapan belum dibuka untuk undangan trial" },
      { status: 403 }
    );
  }
  return null;
}

function rowFor(slug: string, fields: Record<string, unknown>) {
  // Always store the slug explicitly, including the legacy page: its
  // display reads without a slug filter, so this does not change what it
  // shows, and it avoids failing if invitation_slug is NOT NULL.
  return { ...fields, invitation_slug: slug };
}

export async function handleGuestRsvp(request: Request): Promise<NextResponse> {
  if (request.headers.get(IMPERSONATION_HEADER)) {
    return NextResponse.json(
      { error: "Mode impersonasi baca-saja: kiriman tamu ditolak." },
      { status: 403 }
    );
  }
  const parsed = await parseBody(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.input;

  const validated = validateRsvpInput(input);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const common = validated.value;

  if (isRateLimited(`rsvp:${getClientIp(request)}:${common.slug}`)) {
    return NextResponse.json(
      { error: "Too many submissions, please try again later" },
      { status: 429 }
    );
  }

  const supabase = getServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase configuration missing" },
      { status: 500 }
    );
  }
  const inactive = await assertInvitationActive(supabase, common.slug);
  if (inactive) return inactive;

  const { error } = await supabase
    .from("rsvp")
    .insert([rowFor(common.slug, { name: common.name, attendance: common.attendance })]);
  if (error) {
    console.error(
      `[guest-submissions] rsvp insert failed slug=${common.slug} code=${error.code ?? "unknown"} message=${error.message}`
    );
    return NextResponse.json({ error: "Failed to save RSVP" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function handleGuestWish(request: Request): Promise<NextResponse> {
  if (request.headers.get(IMPERSONATION_HEADER)) {
    return NextResponse.json(
      { error: "Mode impersonasi baca-saja: kiriman tamu ditolak." },
      { status: 403 }
    );
  }
  const parsed = await parseBody(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.input;

  const validated = validateWishInput(input);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const common = validated.value;
  const message = common.message;

  if (isRateLimited(`wishes:${getClientIp(request)}:${common.slug}`)) {
    return NextResponse.json(
      { error: "Too many submissions, please try again later" },
      { status: 429 }
    );
  }

  const supabase = getServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase configuration missing" },
      { status: 500 }
    );
  }
  const inactive = await assertInvitationActive(supabase, common.slug);
  if (inactive) return inactive;

  const { error } = await supabase
    .from("wishes")
    .insert([rowFor(common.slug, { name: common.name, message })]);
  if (error) {
    console.error(
      `[guest-submissions] wishes insert failed slug=${common.slug} code=${error.code ?? "unknown"} message=${error.message}`
    );
    return NextResponse.json({ error: "Failed to save wish" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
