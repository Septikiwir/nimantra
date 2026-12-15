import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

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

const MAX_NAME_LENGTH = 80;
const MAX_MESSAGE_LENGTH = 500;
const MAX_GUEST_COUNT = 10;
const ATTENDANCE_VALUES = ["Hadir", "Tidak Hadir"] as const;
const SLUG_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;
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

function validateCommon(
  input: Record<string, unknown>,
  allowedFields: readonly string[]
): { ok: true; name: string; slug: string } | { ok: false; error: string } {
  for (const key of Object.keys(input)) {
    if (!allowedFields.includes(key)) {
      return { ok: false, error: `Unexpected field: ${key}` };
    }
  }
  // Honeypot: real guests never fill the hidden `website` field.
  if (typeof input.website === "string" && input.website.trim() !== "") {
    return { ok: false, error: "Submission rejected" };
  }
  if (typeof input.name !== "string" || input.name.trim() === "") {
    return { ok: false, error: "name is required" };
  }
  const name = input.name.trim();
  if (name.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `name must be at most ${MAX_NAME_LENGTH} characters` };
  }
  if (typeof input.slug !== "string") {
    return { ok: false, error: "slug is required" };
  }
  const slug = input.slug.trim().toLowerCase();
  if (slug.length < 3 || slug.length > 80 || !SLUG_PATTERN.test(slug)) {
    return { ok: false, error: "slug is invalid" };
  }
  return { ok: true, name, slug };
}

async function assertInvitationActive(
  supabase: SupabaseClient,
  slug: string
): Promise<NextResponse | null> {
  if (slug === LEGACY_SLUG) return null;
  const { data, error } = await supabase
    .from("invitations")
    .select("slug")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    console.error(
      `[guest-submissions] invitations lookup failed slug=${slug} code=${error.code ?? "unknown"} message=${error.message}`
    );
    return NextResponse.json({ error: "Failed to verify invitation" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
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
  const parsed = await parseBody(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.input;

  const common = validateCommon(input, [
    "name",
    "slug",
    "attendance",
    "guestCount",
    "website",
  ]);
  if (!common.ok) {
    return NextResponse.json({ error: common.error }, { status: 400 });
  }
  if (
    typeof input.attendance !== "string" ||
    !(ATTENDANCE_VALUES as readonly string[]).includes(input.attendance)
  ) {
    return NextResponse.json(
      { error: `attendance must be one of ${ATTENDANCE_VALUES.join(", ")}` },
      { status: 400 }
    );
  }
  // Templates do not collect a guest count yet and `rsvp` has no column for
  // it; validate it if a future form sends one, but do not store it.
  if (input.guestCount !== undefined) {
    if (
      typeof input.guestCount !== "number" ||
      !Number.isInteger(input.guestCount) ||
      input.guestCount < 1 ||
      input.guestCount > MAX_GUEST_COUNT
    ) {
      return NextResponse.json(
        { error: `guestCount must be an integer between 1 and ${MAX_GUEST_COUNT}` },
        { status: 400 }
      );
    }
  }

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
    .insert([rowFor(common.slug, { name: common.name, attendance: input.attendance })]);
  if (error) {
    console.error(
      `[guest-submissions] rsvp insert failed slug=${common.slug} code=${error.code ?? "unknown"} message=${error.message}`
    );
    return NextResponse.json({ error: "Failed to save RSVP" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function handleGuestWish(request: Request): Promise<NextResponse> {
  const parsed = await parseBody(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.input;

  const common = validateCommon(input, ["name", "slug", "message", "website"]);
  if (!common.ok) {
    return NextResponse.json({ error: common.error }, { status: 400 });
  }
  if (typeof input.message !== "string" || input.message.trim() === "") {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }
  const message = input.message.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: `message must be at most ${MAX_MESSAGE_LENGTH} characters` },
      { status: 400 }
    );
  }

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
