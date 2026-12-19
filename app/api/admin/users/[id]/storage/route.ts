import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isIdempotencyKey, isUuid } from "@/lib/vendor-credit";
import {
  BATCH2_SQL_HINT,
  isMissingBatch2Schema,
} from "@/lib/server-entitlements";

/**
 * Override kuota storage satu akun oleh admin utama. Alasan wajib,
 * tercatat di audit log lewat RPC set_storage_quota_override.
 * quotaBytes null = kembali ke kuota default plan.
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
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const input = (body || {}) as Record<string, unknown>;
  const quotaBytes =
    input.quotaBytes === null
      ? null
      : typeof input.quotaBytes === "number" &&
          Number.isFinite(input.quotaBytes) &&
          input.quotaBytes >= 0 &&
          input.quotaBytes <= 1024 * 1024 * 1024 * 1024
        ? Math.floor(input.quotaBytes)
        : undefined;
  if (quotaBytes === undefined) {
    return NextResponse.json(
      { error: "Kuota override harus angka byte >= 0 atau null untuk default plan." },
      { status: 400 }
    );
  }
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length < 3) {
    return NextResponse.json(
      { error: "Alasan override wajib diisi (minimal 3 karakter)." },
      { status: 400 }
    );
  }
  const idempotencyKey = isIdempotencyKey(input.idempotencyKey)
    ? input.idempotencyKey
    : `storage-override-${crypto.randomUUID()}`;

  const { data, error } = await auth.supabase.rpc(
    "set_storage_quota_override",
    {
      p_actor_id: auth.userId,
      p_account_id: id,
      p_quota_bytes: quotaBytes,
      p_reason: reason,
      p_idempotency_key: idempotencyKey,
    }
  );
  if (error) {
    const message = error.message || "";
    if (isMissingBatch2Schema(error)) {
      return NextResponse.json({ error: BATCH2_SQL_HINT }, { status: 503 });
    }
    if (message.startsWith("ACCOUNT_NOT_FOUND")) {
      return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
    }
    console.error("[admin-storage] override failed:", message);
    return NextResponse.json({ error: "Gagal mengubah override storage" }, { status: 500 });
  }
  return NextResponse.json({ storage: data });
}
