import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isMissingStage7Schema } from "@/lib/server-whatsapp";
import { isUuid } from "@/lib/vendor-credit";

/**
 * Lepas klaim nomor WhatsApp trial satu akun (admin utama saja).
 * Untuk kasus nomor daur ulang operator, salah ketik yang mengunci
 * pemilik asli, atau nomor berpindah tangan. Alasan wajib dan
 * tercatat di audit oleh RPC. Melepas klaim tidak mengembalikan
 * jatah trial akun tersebut — pemberian ulang trial adalah aksi
 * terpisah Tahap 6. Hash/nomor mentah tidak pernah dikembalikan.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Akun tidak valid" }, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  const reason =
    body && typeof body === "object" && typeof body.reason === "string"
      ? body.reason.trim()
      : "";
  if (reason.length < 3 || reason.length > 500) {
    return NextResponse.json(
      { error: "Alasan pelepasan wajib diisi (3-500 karakter)" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc("release_whatsapp_claim", {
    p_actor_id: auth.userId,
    p_account_id: id,
    p_reason: reason,
  });
  if (error) {
    if (isMissingStage7Schema(error)) {
      return NextResponse.json(
        {
          error:
            "Klaim nomor belum diaktifkan. Jalankan supabase/stage7_whatsapp_notifications.sql di Supabase SQL Editor.",
        },
        { status: 503 }
      );
    }
    console.error("[admin-users] whatsapp claim release failed:", error.message);
    return NextResponse.json(
      { error: "Gagal melepas klaim nomor" },
      { status: 500 }
    );
  }
  const result = (data || {}) as Record<string, unknown>;
  return NextResponse.json({
    success: true,
    released: result.released === true,
    status: result.status || "none",
  });
}
