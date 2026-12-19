import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { generateNotificationsForAll } from "@/lib/server-notifications";
import { sweepExpiredOrders } from "@/lib/server-manual-payment";
import { secretMatches } from "@/lib/server-whatsapp";
import { logEvent, reportServerError } from "@/lib/observability";

/**
 * Generator notifikasi berkala untuk semua member.
 *
 * Hanya jalan dengan header Authorization: Bearer <CRON_SECRET>
 * (Vercel Cron mengirimnya otomatis bila env CRON_SECRET diatur;
 * jadwal di vercel.json). Tanpa secret yang cocok: 401 generik,
 * tidak ada data yang dibuat/dibaca. Generator idempoten (dedupe
 * key), jadi replay cron tidak menggandakan notifikasi.
 * Tidak mengirim email/WhatsApp — hanya baris in-app.
 */
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET || "";
  const authorization = request.headers.get("authorization") || "";
  const provided = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : null;
  if (secret.length < 16 || !secretMatches(provided, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Supabase configuration missing" },
      { status: 500 }
    );
  }
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Batch 3: kedaluwarsakan order pending melewati deadline dulu
  // (kecuali klaim manual tepat waktu), baru buat notifikasi.
  const sweep = await sweepExpiredOrders(supabase, null, 500);
  const result = await generateNotificationsForAll(supabase);
  if (!result.ok) {
    await reportServerError("cron.notifications.failed", result.error, {
      missingSchema: result.missingSchema,
      expiredOrders: sweep.expired,
    });
    return NextResponse.json(
      {
        error: result.missingSchema
          ? "Notifikasi belum diaktifkan. Jalankan supabase/stage7_whatsapp_notifications.sql di Supabase SQL Editor."
          : "Gagal membuat notifikasi",
      },
      { status: result.missingSchema ? 503 : 500 }
    );
  }
  logEvent("info", "cron.notifications.done", {
    expiredOrders: sweep.expired,
    accounts: result.accounts,
    inserted: result.inserted,
    truncated: result.truncated,
  });
  return NextResponse.json({
    success: true,
    expiredOrders: sweep.expired,
    accounts: result.accounts,
    inserted: result.inserted,
    truncated: result.truncated,
  });
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
