import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { validateLeadInput } from "@/lib/lead-validation";
import { IMPERSONATION_HEADER } from "@/lib/workspace-access";

/**
 * Public write path for landing lead forms (order + partner).
 * Same pattern as guest RSVP/wishes: validated server-side, honeypot,
 * in-memory rate limit per IP+kind, inserted with the service-role
 * client. The `lead_submissions` table has RLS on with no anon
 * policies, so this route is the only way in and only the admin API
 * (authenticated) can read submissions back.
 */

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const buckets = new Map<string, { count: number; resetAt: number }>();

function clientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "unknown";
}

function rateLimited(key: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

export async function POST(request: Request) {
  if (request.headers.get(IMPERSONATION_HEADER)) {
    return NextResponse.json(
      { error: "Mode impersonasi baca-saja: kiriman ditolak." },
      { status: 403 }
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }
  const validated = validateLeadInput(body as Record<string, unknown>);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const lead = validated.value;

  if (rateLimited(`lead:${clientIp(request)}:${lead.kind}`)) {
    return NextResponse.json(
      { error: "Terlalu banyak kiriman, coba lagi beberapa menit lagi." },
      { status: 429 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("[leads] Supabase configuration missing");
    return NextResponse.json(
      { error: "Penyimpanan belum aktif. Salin ringkasanmu dan hubungi kami lewat halaman kontak." },
      { status: 503 }
    );
  }
  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.from("lead_submissions").insert([
    {
      kind: lead.kind,
      name: lead.name,
      whatsapp: lead.whatsapp,
      source: lead.source,
      payload: lead.payload,
    },
  ]);
  if (error) {
    console.error(`[leads] insert failed kind=${lead.kind} code=${error.code ?? "unknown"} message=${error.message}`);
    // 42P01 = table missing: supabase/lead_submissions.sql belum dijalankan.
    const missing =
      error.code === "42P01" ||
      error.code === "23514" ||
      /lead_submissions/.test(error.message);
    return NextResponse.json(
      {
        error: missing
          ? "Penyimpanan belum aktif. Salin ringkasanmu dan hubungi kami lewat halaman kontak."
          : "Gagal menyimpan kiriman. Coba lagi, atau salin ringkasanmu untuk dikirim manual.",
      },
      { status: missing ? 503 : 500 }
    );
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
