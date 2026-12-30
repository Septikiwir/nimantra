import { NextResponse } from "next/server";
import { getSharedSupabaseClient } from "@/lib/server-auth";
import { clientIp, consumeRateLimit, hashIp } from "@/lib/server-whatsapp";
import { normalizeInquiryPayload } from "@/lib/website-inquiry";

const MAX_EVENT_BYTES = 2_048;

export async function POST(request: Request) {
  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_EVENT_BYTES) {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid" }, { status: 400 });
  }

  const event = normalizeInquiryPayload(body);
  if (!event) {
    return NextResponse.json({ error: "Tipe event inquiry tidak dikenal" }, { status: 400 });
  }

  // Pratinjau tautan dan crawler bukan pengunjung manusia; jangan
  // masukkan ke jumlah pengunjung. User-agent tidak disimpan.
  if (
    event.eventType === "page_view" &&
    /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|slack|headless|lighthouse|pagespeed/i.test(
      request.headers.get("user-agent") ?? ""
    )
  ) {
    return NextResponse.json({ ok: true, skipped: true }, { status: 202 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ ok: true, skipped: true }, { status: 202 });
  }

  const supabase = getSharedSupabaseClient(supabaseUrl, serviceKey);
  const ip = clientIp(request);
  const pepper = (
    process.env.RATE_LIMIT_PEPPER ||
    process.env.WHATSAPP_IP_PEPPER ||
    "ulemika-inquiry-v1"
  ).trim();
  if (ip && pepper) {
    const rate = await consumeRateLimit(
      supabase,
      `website_inquiry:ip:${hashIp(ip, pepper)}`,
      60,
      60
    );
    if (rate.ok && !rate.allowed) {
      return NextResponse.json({ error: "Terlalu banyak permintaan" }, { status: 429 });
    }
  }

  const { error } = await supabase.rpc("record_website_inquiry", {
    p_event_type: event.eventType,
    p_source_path: event.sourcePath,
    p_target_key: event.targetKey,
    p_utm_source: event.utmSource,
  });

  if (error) {
    // Jangan gagalkan UI pengunjung maupun bocorkan detail tabel jika SQL Stage 9 belum dijalankan.
    return NextResponse.json({ ok: true, skipped: true }, { status: 202 });
  }

  return NextResponse.json({ ok: true }, { status: 202 });
}
