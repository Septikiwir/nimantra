import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isUuid, mapRpcError } from "@/lib/vendor-credit";
import { userPayload } from "../../route";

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
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length > 500) {
    return NextResponse.json({ error: "Alasan terlalu panjang" }, { status: 400 });
  }
  if (action === "suspend" && reason.length < 3) {
    return NextResponse.json(
      { error: "Alasan suspend wajib diisi" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc("admin_set_account_state", {
    p_account_id: id,
    p_actor_id: auth.userId,
    p_action: action,
    p_value: value,
    p_reason: reason || null,
  });
  if (error) {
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
