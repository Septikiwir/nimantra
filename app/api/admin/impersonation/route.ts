import { NextResponse } from "next/server";
import { validateSensitiveReason } from "@/lib/admin-main";
import {
  fetchAccountRow,
  hasImpersonationHeader,
  requireSuperAdmin,
  toAccountRecord,
  verifyAuthUser,
} from "@/lib/server-auth";
import {
  BATCH3_SQL_HINT,
  hashSecretToken,
  isMissingBatch3Schema,
  newSecretToken,
  resolveImpersonation,
  writeWorkspaceAudit,
} from "@/lib/server-workspace";
import { isUuid } from "@/lib/vendor-credit";
import {
  IMPERSONATION_MAX_MINUTES,
  maskEmail,
} from "@/lib/workspace-access";

/**
 * Impersonasi baca-saja untuk support (hanya admin utama).
 *
 * - Alasan wajib, target member (pribadi/vendor), grant DB maks
 *   15 menit, token acak hanya hash yang disimpan dan token mentah
 *   hanya dikembalikan sekali pada respons ini (header, bukan URL).
 * - Token tidak memberi role super_admin dan tidak berguna tanpa
 *   sesi super_admin asal yang sama (actor_id diperiksa tiap baca).
 * - Semua mutasi ditolak requireAccount; API super_admin ditolak
 *   requireSuperAdmin selama header impersonasi terpasang, termasuk
 *   memulai impersonasi berantai.
 * - Audit start/end + akses sensitif (order/kredit/tamu) dicatat
 *   route baca terkait.
 */

export async function POST(request: Request) {
  // requireSuperAdmin menolak bila header impersonasi sudah ada
  // (anti berantai) dan menolak operator/member.
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  if (!isUuid(input.targetAccountId)) {
    return NextResponse.json({ error: "Target impersonasi tidak valid" }, { status: 400 });
  }
  const reason = validateSensitiveReason(body);
  if (!reason.ok) return NextResponse.json({ error: reason.error }, { status: 400 });
  if (input.targetAccountId === auth.userId) {
    return NextResponse.json({ error: "Tidak bisa impersonasi akun sendiri" }, { status: 400 });
  }

  const { data: targetRow, error: targetError } = await fetchAccountRow(
    auth.supabase,
    input.targetAccountId
  );
  if (targetError || !targetRow) {
    return NextResponse.json({ error: "Akun target tidak ditemukan" }, { status: 404 });
  }
  const target = toAccountRecord(targetRow as Record<string, unknown>);
  if (target.role !== "member") {
    return NextResponse.json(
      { error: "Impersonasi hanya untuk akun member (pribadi/vendor), bukan staf internal." },
      { status: 403 }
    );
  }

  const token = newSecretToken();
  const expiresAt = new Date(
    Date.now() + IMPERSONATION_MAX_MINUTES * 60 * 1000
  ).toISOString();
  const { data, error } = await auth.supabase.rpc("start_impersonation", {
    p_actor_id: auth.userId,
    p_target_account_id: target.user_id,
    p_token_hash: hashSecretToken(token),
    p_reason: reason.reason,
    p_expires_at: expiresAt,
  });
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return NextResponse.json({ error: BATCH3_SQL_HINT }, { status: 503 });
    }
    console.error("[impersonation] start failed:", error.message);
    return NextResponse.json({ error: "Gagal memulai impersonasi" }, { status: 500 });
  }
  const grant = data as { id: string; expires_at: string };

  return NextResponse.json(
    {
      // Token mentah hanya pada respons ini; simpan di sessionStorage.
      token,
      grantId: grant.id,
      expiresAt: grant.expires_at,
      maxMinutes: IMPERSONATION_MAX_MINUTES,
      target: {
        userId: target.user_id,
        label:
          target.business_name || target.display_name || maskEmail(target.email),
        accountKind: target.account_kind,
        emailMasked: maskEmail(target.email),
      },
      readOnly: true,
    },
    { status: 201 }
  );
}

export async function GET(request: Request) {
  if (!hasImpersonationHeader(request)) {
    return NextResponse.json({ active: false });
  }
  const auth = await verifyAuthUser(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Bangun konteks akun aktor untuk verifikasi grant.
  const { data } = await fetchAccountRow(auth.supabase, auth.user.id);
  if (!data) return NextResponse.json({ active: false });
  const account = toAccountRecord(data as Record<string, unknown>, auth.user.email);
  const resolved = await resolveImpersonation(
    {
      ok: true,
      supabase: auth.supabase,
      userId: auth.user.id,
      userEmail: auth.user.email,
      account,
    },
    request
  );
  if (!resolved.ok) {
    return NextResponse.json(
      { active: false, error: resolved.error },
      { status: resolved.status }
    );
  }
  return NextResponse.json({
    active: true,
    grantId: resolved.grant.id,
    expiresAt: resolved.grant.expires_at,
    target: {
      userId: resolved.target.user_id,
      label:
        resolved.target.business_name ||
        resolved.target.display_name ||
        maskEmail(resolved.target.email),
      accountKind: resolved.target.account_kind,
      emailMasked: maskEmail(resolved.target.email),
    },
    readOnly: true,
  });
}

/**
 * Akhiri impersonasi: satu-satunya mutasi yang boleh selama mode
 * baca-saja. Memakai verifyAuthUser langsung (bukan requireAccount
 * yang menolak mutasi berheader impersonasi) dan tetap mewajibkan
 * sesi super_admin asal + token grant yang sama.
 */
export async function DELETE(request: Request) {
  const auth = await verifyAuthUser(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { data } = await fetchAccountRow(auth.supabase, auth.user.id);
  if (!data) return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 403 });
  const account = toAccountRecord(data as Record<string, unknown>, auth.user.email);
  const resolved = await resolveImpersonation(
    {
      ok: true,
      supabase: auth.supabase,
      userId: auth.user.id,
      userEmail: auth.user.email,
      account,
    },
    request
  );
  if (!resolved.ok) {
    // Grant sudah kedaluwarsa/tercabut: anggap selesai agar UI bersih.
    return NextResponse.json({ ended: true, alreadyInactive: true });
  }
  const { error } = await auth.supabase.rpc("end_impersonation", {
    p_actor_id: auth.user.id,
    p_grant_id: resolved.grant.id,
  });
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return NextResponse.json({ error: BATCH3_SQL_HINT }, { status: 503 });
    }
    console.error("[impersonation] end failed:", error.message);
    return NextResponse.json({ error: "Gagal mengakhiri impersonasi" }, { status: 500 });
  }
  await writeWorkspaceAudit(auth.supabase, {
    actorId: auth.user.id,
    ownerAccountId: resolved.target.user_id,
    action: "impersonation_ended_ui",
    role: "impersonation",
    after: { grant_id: resolved.grant.id },
    reason: resolved.grant.reason,
  });
  return NextResponse.json({ ended: true });
}
