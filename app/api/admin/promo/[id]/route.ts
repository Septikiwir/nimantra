import { NextResponse } from "next/server";
import { isWebsiteAdmin } from "@/lib/account-access";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import { WEBSITE_ADMIN_SQL_HINT } from "@/lib/server-invite";
import { validateCouponInput } from "@/lib/promo-prorata";
import {
  PROMO_SQL_HINT,
  couponPayload,
  isMissingPromoSchema,
} from "@/lib/server-promo";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";

/**
 * Ubah/nonaktifkan kupon: admin utama atau admin website, lewat RPC atomik yang
 * mencatat audit promo_updated/promo_deactivated/promo_reactivated.
 * Reservasi yang sudah ada tetap dihormati sampai order selesai;
 * menonaktifkan hanya menghentikan pemakaian baru.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id?: string }> }
) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: "Kupon tidak valid" }, { status: 400 });
  const body = await request.json().catch(() => null);
  const validated = validateCouponInput(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });
  const { data, error } = await auth.supabase.rpc("admin_upsert_promo_coupon", {
    p_actor_id: auth.userId,
    p_coupon_id: id,
    p_definition: validated.value,
  });
  if (error) {
    if (isMissingPromoSchema(error)) {
      return NextResponse.json({ error: PROMO_SQL_HINT }, { status: 503 });
    }
    if (
      isWebsiteAdmin(auth.account) &&
      (error.message || "").startsWith("NOT_SUPER_ADMIN")
    ) {
      return NextResponse.json({ error: WEBSITE_ADMIN_SQL_HINT }, { status: 503 });
    }
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) console.error("[admin-promo] update failed:", error.message);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const result = data as { coupon: Record<string, unknown>; action: string };
  return NextResponse.json({ coupon: couponPayload(result.coupon), action: result.action });
}
