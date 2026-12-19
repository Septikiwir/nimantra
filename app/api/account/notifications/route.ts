import { NextResponse } from "next/server";
import { notificationPayload } from "@/lib/notifications";
import { requireAccount } from "@/lib/server-auth";
import { generateNotificationsForAccount } from "@/lib/server-notifications";
import {
  consumeRateLimit,
  isMissingStage7Schema,
} from "@/lib/server-whatsapp";
import { RATE_LIMITS } from "@/lib/whatsapp-claim";
import { requireWorkspace } from "@/lib/server-workspace";

/**
 * Daftar notifikasi in-app akun login sendiri (terbaru dulu) +
 * jumlah belum dibaca. Generator oportunistik jalan paling sering
 * sekali per 15 menit per akun (rate limit persisten) agar ambang
 * trial/kredit/plan tertangkap walau cron belum diatur. Sebelum SQL
 * Tahap 7 dijalankan: daftar kosong jujur dengan schemaMissing, bukan
 * error yang merusak dashboard.
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const resolved = await requireWorkspace(auth, request);
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  // Generator menulis notifikasi: tidak pernah jalan saat impersonasi.
  if (auth.account.role === "member" && !workspace.impersonation) {
    const gate = await consumeRateLimit(
      auth.supabase,
      `notification_generate:account:${auth.userId}`,
      RATE_LIMITS.notificationGenerateAccount.limit,
      RATE_LIMITS.notificationGenerateAccount.windowSeconds
    );
    if (gate.ok && gate.allowed) {
      const generated = await generateNotificationsForAccount(auth.supabase, {
        user_id: auth.userId,
        account_kind: auth.account.account_kind,
        role: auth.account.role,
        status: auth.account.status,
        current_plan_code: auth.account.current_plan_code,
      });
      if (!generated.ok && !generated.missingSchema) {
        console.error("[notifications] generate failed:", generated.error);
      }
    }
  }

  // Notifikasi adalah data akun, bukan workspace: staf vendor
  // (viewer/editor/admin) tidak membaca notifikasi pemilik.
  // Satu-satunya pengecualian impersonasi admin utama ke target.
  const notificationAccountId = workspace.impersonation
    ? workspace.ownerId
    : auth.userId;
  const { data, error } = await auth.supabase
    .from("account_notifications")
    .select("id, kind, severity, title, body, href, read_at, created_at")
    .eq("account_id", notificationAccountId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    if (isMissingStage7Schema(error)) {
      return NextResponse.json({
        notifications: [],
        unreadCount: 0,
        schemaMissing: true,
      });
    }
    console.error("[notifications] list failed:", error.message);
    return NextResponse.json(
      { error: "Gagal memuat notifikasi" },
      { status: 500 }
    );
  }
  const rows = (data || []) as Record<string, unknown>[];
  return NextResponse.json({
    notifications: rows.map(notificationPayload),
    unreadCount: rows.filter((row) => !row.read_at).length,
    schemaMissing: false,
  });
}
