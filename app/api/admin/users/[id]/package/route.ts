import { NextResponse } from "next/server";
import { validateSensitiveReason } from "@/lib/admin-main";
import { PERSONAL_PACKAGES, isPersonalPackageCode } from "@/lib/plans";
import { requireSuperAdmin } from "@/lib/server-auth";
import { orderPayload } from "@/lib/server-credit";
import { isIdempotencyKey, isUuid, mapRpcError } from "@/lib/vendor-credit";

/**
 * Beri paket pribadi manual tanpa checkout (kompensasi/mitra awal).
 * Snapshot fitur dari lib/plans.ts di server; dengan invitationId
 * meng-upgrade undangan target, tanpa target menjadi hak buat 1 undangan.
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
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  if (!isPersonalPackageCode(input.packageCode)) {
    return NextResponse.json({ error: "Paket pribadi tidak valid" }, { status: 400 });
  }
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return NextResponse.json({ error: "Kunci idempotency tidak valid" }, { status: 400 });
  }
  const reason = validateSensitiveReason(body);
  if (!reason.ok) {
    return NextResponse.json({ error: reason.error }, { status: 400 });
  }
  let invitationId: string | null = null;
  if (input.invitationId != null && input.invitationId !== "") {
    if (!isUuid(input.invitationId)) {
      return NextResponse.json({ error: "Undangan target tidak valid" }, { status: 400 });
    }
    invitationId = input.invitationId;
  }
  const plan = PERSONAL_PACKAGES[input.packageCode];
  const { data, error } = await auth.supabase.rpc("admin_grant_personal_package", {
    p_account_id: id,
    p_actor_id: auth.userId,
    p_package_code: plan.code,
    p_active_months: plan.activeMonths,
    p_gallery_max: plan.galleryMax,
    p_background_video: plan.backgroundVideo,
    p_invitation_id: invitationId,
    p_reason: reason.reason,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) {
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-users] grant package failed:", error.message);
    }
    return NextResponse.json(
      {
        error:
          mapped.status === 503
            ? "Fitur admin utama Tahap 6 belum diaktifkan. Jalankan supabase/admin_main_stage6.sql di Supabase SQL Editor."
            : mapped.error,
      },
      { status: mapped.status }
    );
  }
  const result = data as {
    order: Record<string, unknown>;
    activated?: boolean;
    idempotent_replay?: boolean;
  };
  return NextResponse.json({
    order: orderPayload(result.order),
    activated: Boolean(result.activated),
    idempotentReplay: Boolean(result.idempotent_replay),
  });
}
