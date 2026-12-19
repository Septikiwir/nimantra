import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { isMissingStage7Schema } from "@/lib/server-whatsapp";
import { isUuid } from "@/lib/vendor-credit";

/**
 * Tandai notifikasi sendiri sebagai dibaca: { ids: [...] } atau
 * { all: true }. Filter account_id selalu dari sesi server, jadi id
 * notifikasi akun lain tidak berpengaruh apa pun (bukan bocor ada/
 * tidaknya).
 */
export async function POST(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json().catch(() => null);
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const all = input.all === true;
  const ids = Array.isArray(input.ids)
    ? input.ids.filter((id): id is string => isUuid(id)).slice(0, 100)
    : [];
  if (!all && ids.length === 0) {
    return NextResponse.json(
      { error: "Pilih notifikasi yang ditandai dibaca" },
      { status: 400 }
    );
  }

  let query = auth.supabase
    .from("account_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("account_id", auth.userId)
    .is("read_at", null);
  if (!all) query = query.in("id", ids);
  const { data, error } = await query.select("id");
  if (error) {
    if (isMissingStage7Schema(error)) {
      return NextResponse.json(
        {
          error:
            "Notifikasi belum diaktifkan. Jalankan supabase/stage7_whatsapp_notifications.sql di Supabase SQL Editor.",
        },
        { status: 503 }
      );
    }
    console.error("[notifications] mark read failed:", error.message);
    return NextResponse.json(
      { error: "Gagal menandai notifikasi" },
      { status: 500 }
    );
  }
  return NextResponse.json({ success: true, marked: data?.length || 0 });
}
