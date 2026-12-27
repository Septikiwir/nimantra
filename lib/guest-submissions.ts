import { IMPERSONATION_HEADER } from "./workspace-access.ts";
import { type SupabaseClient } from "@supabase/supabase-js";
import { getSharedSupabaseClient } from "./server-auth.ts";
import { NextResponse } from "next/server";
import { validateRsvpInput, validateWishInput } from "./guest-validation";
import { invitationExpired } from "./trial";
import { clientIp, consumeRateLimit, hashIp } from "./server-whatsapp";
import { createHmac } from "node:crypto";

/**
 * Server-only handling for public guest submissions (RSVP + wishes).
 *
 * Guests are not authenticated, so these routes are the one public write
 * path. Everything is validated here and inserted with the service-role
 * client; the browser no longer inserts into `rsvp`/`wishes` directly with
 * the anon key. Once the RLS policies in the PR description are applied,
 * the anon role can only read, and this route is the only way in.
 *
 * Rate limit persisten per IP-hash + slug + kind lewat RPC
 * consume_rate_limit (berbagi antar instance serverless). IP mentah
 * tidak disimpan. Bila RPC/skema belum tersedia, fallback in-memory
 * per instance tetap menahan banjir spam naif.
 */

/** Hardcoded legacy invitation page; it has no row in `invitations`. */
const LEGACY_SLUG = "fizah-hanif";

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimitedMemory(key: string, max: number): boolean {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    // Pembersihan berkala agar Map tidak tumbuh tanpa batas.
    if (rateLimitBuckets.size > 5000) {
      for (const [k, v] of rateLimitBuckets) {
        if (v.resetAt <= now) rateLimitBuckets.delete(k);
      }
    }
    rateLimitBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > max;
}

/** Hash IP dengan kunci server yang selalu ada (service key). */
function publicIpHash(request: Request): string {
  const ip = clientIp(request) || "unknown";
  const pepper = process.env.WHATSAPP_CLAIM_PEPPER || "";
  if (pepper.length >= 32) return hashIp(ip, pepper);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "nimantra-rate-limit";
  return createHmac("sha256", key)
    .update(`nimantra:public-rate-limit-ip:v1:${ip}`)
    .digest("hex");
}

async function isRateLimited(
  supabase: SupabaseClient,
  request: Request,
  action: string,
  slug: string,
  max: number
): Promise<boolean> {
  const bucket = `${action}:${slug}:${publicIpHash(request)}`.slice(0, 200);
  const result = await consumeRateLimit(
    supabase,
    bucket,
    max,
    RATE_LIMIT_WINDOW_MS / 1000
  );
  if (result.ok) return !result.allowed;
  console.error(`[guest-submissions] persistent rate limit unavailable: ${result.error}`);
  return isRateLimitedMemory(bucket, max);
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
  return getSharedSupabaseClient(url, serviceKey);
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

  const supabase = getServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase configuration missing" },
      { status: 500 }
    );
  }
  if (await isRateLimited(supabase, request, "rsvp", common.slug, RATE_LIMIT_MAX)) {
    return NextResponse.json(
      { error: "Terlalu banyak kiriman. Coba lagi beberapa menit lagi." },
      { status: 429 }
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

  const supabase = getServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase configuration missing" },
      { status: 500 }
    );
  }
  if (await isRateLimited(supabase, request, "wishes", common.slug, RATE_LIMIT_MAX)) {
    return NextResponse.json(
      { error: "Terlalu banyak kiriman. Coba lagi beberapa menit lagi." },
      { status: 429 }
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

const READ_RATE_LIMIT_MAX = 60;

/**
 * Baca ucapan + hitungan RSVP satu undangan untuk tamu, lewat server.
 * Menggantikan query anon langsung dari browser yang bisa dihilangkan
 * filternya untuk mengunduh ucapan semua undangan. Trial/kiriman
 * ditutup mengembalikan daftar kosong, bukan baris lama per slug.
 */
export async function handleGuestWishesRead(
  request: Request
): Promise<NextResponse> {
  const slug = new URL(request.url).searchParams.get("slug")?.trim() || "";
  if (!slug || slug.length > 80) {
    return NextResponse.json({ error: "Slug tidak valid" }, { status: 400 });
  }
  const supabase = getServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase configuration missing" },
      { status: 500 }
    );
  }
  // Jalankan rate-limit + verifikasi aktif undangan paralel agar cache-miss
  // /api/wishes hemat 1 roundtrip jaringan ke Supabase.
  const [limited, inactive] = await Promise.all([
    isRateLimited(supabase, request, "wishes-read", slug, READ_RATE_LIMIT_MAX),
    assertInvitationActive(supabase, slug),
  ]);
  if (limited) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi beberapa menit lagi." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (inactive) {
    if (inactive.status === 403) {
      return NextResponse.json(
        {
          wishes: [],
          stats: { hadir: 0, tidakHadir: 0 },
          rsvpAttendance: [],
          closed: true,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    return inactive;
  }
  const [wishRes, hadirRes, tidakRes] = await Promise.all([
    supabase
      .from("wishes")
      .select("id, name, message, created_at")
      .eq("invitation_slug", slug)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("rsvp")
      .select("*", { count: "exact", head: true })
      .eq("invitation_slug", slug)
      .eq("attendance", "Hadir"),
    supabase
      .from("rsvp")
      .select("*", { count: "exact", head: true })
      .eq("invitation_slug", slug)
      .eq("attendance", "Tidak Hadir"),
  ]);
  if (wishRes.error || hadirRes.error || tidakRes.error) {
    console.error(
      `[guest-submissions] wishes read failed slug=${slug} code=${
        wishRes.error?.code ?? hadirRes.error?.code ?? tidakRes.error?.code ?? "unknown"
      }`
    );
    return NextResponse.json({ error: "Failed to load wishes" }, { status: 500 });
  }
  // Indikator kehadiran (V4) hanya untuk penulis ucapan yang tampil,
  // bukan seluruh daftar RSVP undangan ini.
  const wishes = wishRes.data ?? [];
  const authorNames = [...new Set(wishes.map((w) => w.name))];
  let rsvpAttendance: { name: string; attendance: string }[] = [];
  if (authorNames.length > 0) {
    const { data: matches, error: matchError } = await supabase
      .from("rsvp")
      .select("name, attendance")
      .eq("invitation_slug", slug)
      .in("name", authorNames);
    if (matchError) {
      console.error(
        `[guest-submissions] rsvp attendance read failed slug=${slug} code=${matchError.code ?? "unknown"}`
      );
      return NextResponse.json({ error: "Failed to load wishes" }, { status: 500 });
    }
    rsvpAttendance = matches ?? [];
  }
  return NextResponse.json(
    {
      wishes,
      stats: { hadir: hadirRes.count ?? 0, tidakHadir: tidakRes.count ?? 0 },
      rsvpAttendance,
      closed: false,
    },
    {
      headers: {
        // Data publik per slug: CDN menahan 30 detik, stale 2 menit
        // sambil revalidasi. Status tertutup/trial di atas no-store
        // agar perubahan hak tidak tertahan cache.
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
      },
    }
  );
}
