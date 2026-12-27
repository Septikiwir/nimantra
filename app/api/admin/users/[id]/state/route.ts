import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { validateSensitiveReason } from "@/lib/admin-main";
import { WEBSITE_ADMIN_SQL_HINT } from "@/lib/server-invite";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";
import { userPayload } from "@/lib/admin-user-payload";

const ACTIONS = ["suspend", "activate", "set_role", "set_kind", "set_status"] as const;

/**
 * Ubah status/role/jenis akun. Pengaman super admin terakhir dan
 * larangan mengubah diri sendiri ditegakkan RPC di database.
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
  const action = input.action;
  if (typeof action !== "string" || !(ACTIONS as readonly string[]).includes(action)) {
    return NextResponse.json({ error: "Aksi tidak valid" }, { status: 400 });
  }
  const value = typeof input.value === "string" ? input.value : null;
  const validatedReason = validateSensitiveReason(body);
  if (!validatedReason.ok) {
    return NextResponse.json({ error: validatedReason.error }, { status: 400 });
  }
  const reason = validatedReason.reason;

  const { data, error } = await auth.supabase.rpc("admin_set_account_state", {
    p_account_id: id,
    p_actor_id: auth.userId,
    p_action: action,
    p_value: value,
    p_reason: reason,
  });
  if (error) {
    if (
      action === "set_role" &&
      value === "website_admin" &&
      (error.message || "").startsWith("INVALID_ROLE")
    ) {
      return NextResponse.json({ error: WEBSITE_ADMIN_SQL_HINT }, { status: 503 });
    }
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) {
      console.error("[admin-users] state change failed:", error.message);
    }
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  return NextResponse.json({
    user: userPayload(data as Record<string, unknown>),
  });
}
