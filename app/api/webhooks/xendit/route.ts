import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import {
  parseXenditWebhook,
  readXenditConfig,
  verifyCallbackToken,
} from "@/lib/xendit";
import { applyXenditEvent, createServiceClient } from "@/lib/server-xendit";
import { reportServerError } from "@/lib/observability";

/**
 * Webhook invoice Xendit: https://nimantra.vercel.app/api/webhooks/xendit
 *
 * Keamanan: Xendit tidak menandatangani payload; header x-callback-token
 * dibandingkan constant-time dengan XENDIT_CALLBACK_TOKEN env server.
 * Token salah/kosong = 401 dan tidak ada yang diterapkan. Event yang
 * terverifikasi diterapkan atomik + idempoten di RPC
 * apply_xendit_webhook; aktivasi memakai RPC konfirmasi yang sama
 * dengan konfirmasi manual admin utama.
 *
 * Kode respons: 200 untuk event yang sudah dicatat (termasuk nominal
 * tidak cocok / order tidak dikenal, agar Xendit berhenti mengulang dan
 * admin utama menindaklanjuti dari audit), 500 hanya bila penerapan
 * gagal sementara sehingga Xendit mengulang pengiriman.
 */
export async function POST(request: Request) {
  const configResult = readXenditConfig();
  if (!configResult.ok) {
    return NextResponse.json(
      { error: "Webhook Xendit belum diaktifkan" },
      { status: 503 }
    );
  }
  const token = request.headers.get("x-callback-token");
  if (!verifyCallbackToken(token, configResult.config.callbackToken)) {
    return NextResponse.json({ error: "Token webhook tidak valid" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const event = parseXenditWebhook(body);
  if (!event) {
    return NextResponse.json({ error: "Payload webhook tidak dikenali" }, { status: 400 });
  }
  const supabase = createServiceClient();
  if (!supabase) {
    await reportServerError("xendit.webhook.config_missing", "service client unavailable");
    return NextResponse.json({ error: "Konfigurasi server belum lengkap" }, { status: 500 });
  }
  const applied = await applyXenditEvent(supabase, event, body);
  if (!applied.ok) {
    // Tanpa payload mentah/data pembeli: cukup status + pesan server.
    await reportServerError("xendit.webhook.failed", applied.error, {
      status: applied.status,
    });
    return NextResponse.json({ error: applied.error }, { status: applied.status });
  }
  revalidateTag("invitations", "max");
  return NextResponse.json({ ok: true, result: applied.result });
}
