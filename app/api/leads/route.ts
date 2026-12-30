import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { validateLeadInput } from "@/lib/lead-validation";
import { IMPERSONATION_HEADER } from "@/lib/workspace-access";
import { clientIp, consumeRateLimit, hashIp } from "@/lib/server-whatsapp";
import { createHmac } from "node:crypto";

/**
 * Public write path for landing lead forms (order + partner).
 * Same pattern as guest RSVP/wishes: validated server-side, honeypot,
 * persistent rate limit per IP-hash+kind, inserted with the service-role
 * client. The `lead_submissions` table has RLS on with no anon
 * policies, so this route is the only way in and only the admin API
 * (authenticated) can read submissions back.
 */

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SECONDS = 10 * 60;
const buckets = new Map<string, { count: number; resetAt: number }>();

function rateLimitedMemory(key: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_SECONDS * 1000 });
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
  // Rate limit persisten bersama antar instance; IP mentah tidak
  // disimpan, hanya hash. Fallback in-memory bila RPC belum ada.
  const ip = clientIp(request) || "unknown";
  const pepper = process.env.WHATSAPP_CLAIM_PEPPER || "";
  const ipHash =
    pepper.length >= 32
      ? hashIp(ip, pepper)
      : createHmac("sha256", serviceKey)
          .update(`nimantra:public-rate-limit-ip:v1:${ip}`)
          .digest("hex");
  const bucket = `lead:${lead.kind}:${ipHash}`.slice(0, 200);
  const limited = await consumeRateLimit(
    supabase,
    bucket,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_SECONDS
  );
  const isLimited = limited.ok
    ? !limited.allowed
    : rateLimitedMemory(bucket);
  if (isLimited) {
    return NextResponse.json(
      { error: "Terlalu banyak kiriman, coba lagi beberapa menit lagi." },
      { status: 429 }
    );
  }
  if (lead.kind === "newsletter") {
    const { data: existing } = await supabase
      .from("lead_submissions")
      .select("id")
      .eq("kind", "newsletter")
      .eq("payload->>email", lead.payload.email)
      .limit(1);
    if (existing?.length) return NextResponse.json({ ok: true, duplicate: true }, { status: 200 });
  }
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
