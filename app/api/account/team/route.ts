import { NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/admin-main";
import { requireAccount } from "@/lib/server-auth";
import {
  BATCH3_SQL_HINT,
  TEAM_MEMBER_COLUMNS,
  hashSecretToken,
  isMissingBatch3Schema,
  newSecretToken,
  requireWorkspace,
  writeWorkspaceAudit,
  type TeamMemberRow,
} from "@/lib/server-workspace";
import { isIdempotencyKey, isUuid, mapRpcError } from "@/lib/vendor-credit";
import { enforceRateLimits } from "@/lib/server-whatsapp";
import {
  TEAM_INVITE_TTL_DAYS,
  isTeamMemberRole,
  maskEmail,
  seatsUsed,
  teamSeatLimit,
} from "@/lib/workspace-access";
import { getSiteUrl } from "@/lib/site-url";

/**
 * Multi-staf vendor. Workspace dari header divalidasi server setiap
 * request; owner/admin mengelola staf non-owner, editor/viewer hanya
 * membaca daftar. Seat (termasuk owner) ditegakkan RPC atomik.
 * Undangan lewat email Supabase Auth (set-password) untuk akun baru;
 * akun yang sudah ada menerima notifikasi dan mengklaim saat login
 * dengan email yang sama persis. Token undangan hanya disimpan hash
 * dan tidak pernah menjadi bearer credential.
 */

const SITE_URL = getSiteUrl();

function memberPayload(row: TeamMemberRow, canSeeEmail: boolean) {
  return {
    id: row.id,
    // UUID akun anggota hanya untuk pengelola tim (owner/admin staf);
    // viewer/editor tidak perlu identitas akun anggota lain.
    memberUserId: canSeeEmail ? row.member_user_id : null,
    email: canSeeEmail ? row.invited_email : maskEmail(row.invited_email),
    role: row.role,
    status: row.status,
    expiresAt: row.expires_at,
    acceptedAt: row.accepted_at,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
  };
}

export async function GET(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const resolved = await requireWorkspace(auth, request, "team:read");
  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error, schemaMissing: Boolean(resolved.schemaMissing) },
      { status: resolved.status }
    );
  }
  const { workspace } = resolved;
  if (workspace.owner.account_kind !== "vendor") {
    return NextResponse.json({
      members: [],
      seatLimit: 0,
      seatsUsed: 1,
      role: workspace.role,
      ownerId: workspace.ownerId,
      personal: true,
      schemaMissing: false,
    });
  }
  const { data, error } = await auth.supabase
    .from("vendor_team_members")
    .select(TEAM_MEMBER_COLUMNS)
    .eq("owner_account_id", workspace.ownerId)
    .order("created_at", { ascending: true });
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return NextResponse.json({
        members: [],
        seatLimit: teamSeatLimit("vendor", workspace.owner.current_plan_code),
        seatsUsed: 1,
        role: workspace.role,
        ownerId: workspace.ownerId,
        schemaMissing: true,
        hint: BATCH3_SQL_HINT,
      });
    }
    console.error("[team] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat tim" }, { status: 500 });
  }
  const rows = (data ?? []) as TeamMemberRow[];
  const canSeeEmail =
    workspace.role === "owner" || workspace.role === "admin" || workspace.role === "super_admin";
  return NextResponse.json({
    members: rows.map((row) => memberPayload(row, canSeeEmail)),
    seatLimit: teamSeatLimit("vendor", workspace.owner.current_plan_code),
    seatsUsed: seatsUsed(
      rows.map((row) => ({ status: row.status, expiresAt: row.expires_at }))
    ),
    role: workspace.role,
    ownerId: workspace.ownerId,
    ownerLabel:
      workspace.owner.business_name ||
      workspace.owner.display_name ||
      maskEmail(workspace.owner.email),
    schemaMissing: false,
  });
}

export async function POST(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const resolved = await requireWorkspace(auth, request, "team:manage");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  if (workspace.owner.account_kind !== "vendor") {
    return NextResponse.json(
      { error: "Multi-staf hanya untuk akun vendor. Akun pribadi tidak memakai tim." },
      { status: 403 }
    );
  }
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const email = normalizeEmail(input.email);
  if (!email) return NextResponse.json({ error: "Email staf tidak valid" }, { status: 400 });
  if (!isTeamMemberRole(input.role)) {
    return NextResponse.json({ error: "Peran staf harus admin, editor, atau viewer" }, { status: 400 });
  }
  if (email === workspace.owner.email.trim().toLowerCase()) {
    return NextResponse.json({ error: "Pemilik workspace sudah menjadi owner" }, { status: 400 });
  }
  const idempotencyKey = isIdempotencyKey(input.idempotencyKey)
    ? input.idempotencyKey
    : `team-${crypto.randomUUID()}`;

  // Undangan tim membuat akun Auth + mengirim email: batasi per
  // aktor/IP agar tidak bisa mencetak akun/email massal.
  const limited = await enforceRateLimits(
    auth.supabase,
    request,
    "team_invite",
    auth.userId,
    { limit: 20, windowSeconds: 3600 },
    { limit: 40, windowSeconds: 3600 }
  );
  if (!limited.ok && !limited.missingSchema) {
    return NextResponse.json(
      { error: limited.error },
      {
        status: limited.status,
        headers: limited.retryAfterSeconds
          ? { "Retry-After": String(limited.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  // Akun tujuan yang sudah ada: staf internal tidak boleh menjadi
  // staf vendor (campur hak), akun suspended tidak bisa diundang.
  const { data: existing } = await auth.supabase
    .from("accounts")
    .select("user_id, email, role, status")
    .ilike("email", email.replace(/[%_]/g, "\\$&"))
    .maybeSingle();
  if (existing && existing.role !== "member") {
    return NextResponse.json(
      { error: "Email tersebut milik staf internal Ulemika dan tidak bisa menjadi staf vendor." },
      { status: 403 }
    );
  }
  if (existing && existing.status === "suspended") {
    return NextResponse.json({ error: "Akun tujuan sedang dinonaktifkan" }, { status: 403 });
  }

  // Reservasi seat ATOMIK lebih dulu lewat RPC (mengunci baris
  // owner): dua undangan bersamaan tidak lagi sama-sama lolos cek
  // seat lalu meninggalkan akun Auth yatim yang bisa onboarding
  // sendiri melewati signup tertutup. Akun Auth baru dibuat setelah
  // seat benar-benar tereservasi untuk email ini.
  const expiresAt = new Date(
    Date.now() + TEAM_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  const { data, error } = await auth.supabase.rpc("invite_team_member", {
    p_actor_id: auth.userId,
    p_owner_account_id: workspace.ownerId,
    p_email: email,
    p_role: input.role,
    p_token_hash: hashSecretToken(newSecretToken()),
    p_expires_at: expiresAt,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return NextResponse.json({ error: BATCH3_SQL_HINT }, { status: 503 });
    }
    const mapped = mapRpcError(error);
    if (mapped.status >= 500) console.error("[team] invite rpc failed:", error.message);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const member = data as TeamMemberRow & { idempotent_replay?: boolean };

  // Lepas reservasi bila pembuatan akun gagal, agar seat tidak
  // terkunci undangan yang emailnya tidak pernah terkirim dan
  // undangan yang sama bisa diulang.
  const releaseReservation = async () => {
    if (member.status !== "invited") return;
    await auth.supabase
      .from("vendor_team_members")
      .update({
        status: "revoked",
        revoked_at: new Date().toISOString(),
        revoked_by: auth.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", member.id)
      .eq("owner_account_id", workspace.ownerId)
      .eq("status", "invited");
  };

  // Akun baru: undang lewat Supabase Auth (set-password). Baris
  // accounts pending dibuat member pribadi; klaim tim saat login
  // mengaktifkannya. Kegagalan di sini melepas reservasi di atas
  // dan menghapus akun Auth yang baru dibuat agar tidak yatim.
  let invitedAuthUser = false;
  if (!existing) {
    const { data: invited, error: inviteError } =
      await auth.supabase.auth.admin.inviteUserByEmail(email, {
        data: { invited_to_team: workspace.ownerId },
        redirectTo: `${SITE_URL}/auth/callback`,
      });
    let accountId = invited?.user?.id ?? null;
    if (inviteError || !accountId) {
      const message = inviteError?.message || "";
      if (/already|registered|exists/i.test(message)) {
        const { data: listed } = await auth.supabase.auth.admin.listUsers({
          page: 1,
          perPage: 1000,
        });
        accountId =
          listed?.users?.find((user) => user.email?.toLowerCase() === email)?.id ?? null;
      }
      if (!accountId) {
        console.error("[team] invite email failed:", message);
        await releaseReservation();
        return NextResponse.json(
          { error: "Email undangan gagal dikirim. Periksa konfigurasi email Supabase Auth." },
          { status: 502 }
        );
      }
    } else {
      invitedAuthUser = true;
    }
    const now = new Date().toISOString();
    const { error: insertError } = await auth.supabase.from("accounts").insert([
      {
        user_id: accountId,
        email,
        display_name: "",
        account_kind: "personal",
        role: "member",
        status: "pending_onboarding",
        auth_provider: "email",
        trial_state: "available",
        invited_by: auth.userId,
        invited_at: now,
        updated_at: now,
      },
    ]);
    if (insertError && insertError.code !== "23505") {
      // Kolom invited_* belum ada (SQL Tahap 6 belum jalan) tidak
      // boleh menggagalkan undangan tim; coba bentuk minimal.
      const retry = await auth.supabase.from("accounts").insert([
        {
          user_id: accountId,
          email,
          account_kind: "personal",
          role: "member",
          status: "pending_onboarding",
          auth_provider: "email",
          trial_state: "available",
          updated_at: now,
        },
      ]);
      if (retry.error && retry.error.code !== "23505") {
        console.error("[team] account insert failed:", retry.error.message);
        // Bersihkan akun Auth yang baru dibuat + lepas seat, agar
        // tidak ada akun yatim yang bisa onboarding sendiri.
        if (invitedAuthUser) {
          await auth.supabase.auth.admin.deleteUser(accountId).catch(() => null);
        }
        await releaseReservation();
        return NextResponse.json(
          { error: "Baris akun gagal dibuat. Undang ulang email yang sama." },
          { status: 500 }
        );
      }
    }
    // Tautkan membership ke akun baru (klaim saat login tetap
    // berdasarkan email yang sama persis).
    await auth.supabase
      .from("vendor_team_members")
      .update({ member_user_id: accountId, updated_at: now })
      .eq("id", member.id)
      .eq("owner_account_id", workspace.ownerId)
      .eq("status", "invited");
    member.member_user_id = accountId;
  }

  // Notifikasi in-app untuk akun yang sudah ada (kind baru Batch 3;
  // pra-SQL notifikasi gagal diam-diam karena membership sudah sah).
  if (member.member_user_id && !member.idempotent_replay) {
    await auth.supabase.from("account_notifications").insert([
      {
        account_id: member.member_user_id,
        kind: "team_invited",
        severity: "info",
        title: "Undangan staf vendor",
        body: `Kamu diundang menjadi ${input.role} di workspace ${
          workspace.owner.business_name || "vendor"
        }. Login dengan email ini untuk mengaktifkan akses.`,
        href: "/dashboard",
        dedupe_key: `team-invited:${member.id}`,
      },
    ]);
  }

  return NextResponse.json(
    {
      member: memberPayload(member, true),
      invitedAuthUser,
      existingAccount: Boolean(existing),
      idempotentReplay: Boolean(member.idempotent_replay),
    },
    { status: member.idempotent_replay ? 200 : 201 }
  );
}

async function mutateMember(
  request: Request,
  action: "role" | "revoke"
) {
  const auth = await requireAccount(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const resolved = await requireWorkspace(auth, request, "team:manage");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  if (!isUuid(input.memberId)) {
    return NextResponse.json({ error: "Staf tidak valid" }, { status: 400 });
  }
  const reason =
    typeof input.reason === "string" && input.reason.trim().length >= 3
      ? input.reason.trim().slice(0, 500)
      : action === "revoke"
        ? "Akses staf dicabut"
        : "Peran staf diubah";

  if (action === "role") {
    if (!isTeamMemberRole(input.role)) {
      return NextResponse.json({ error: "Peran staf tidak valid" }, { status: 400 });
    }
    const { data, error } = await auth.supabase.rpc("set_team_member_role", {
      p_actor_id: auth.userId,
      p_owner_account_id: workspace.ownerId,
      p_member_id: input.memberId,
      p_role: input.role,
      p_reason: reason,
    });
    if (error) {
      if (isMissingBatch3Schema(error)) {
        return NextResponse.json({ error: BATCH3_SQL_HINT }, { status: 503 });
      }
      const mapped = mapRpcError(error);
      return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    }
    return NextResponse.json({ member: memberPayload(data as TeamMemberRow, true) });
  }

  const { data, error } = await auth.supabase.rpc("revoke_team_member", {
    p_actor_id: auth.userId,
    p_owner_account_id: workspace.ownerId,
    p_member_id: input.memberId,
    p_reason: reason,
  });
  if (error) {
    if (isMissingBatch3Schema(error)) {
      return NextResponse.json({ error: BATCH3_SQL_HINT }, { status: 503 });
    }
    const mapped = mapRpcError(error);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
  const member = data as TeamMemberRow;
  if (member.member_user_id) {
    await auth.supabase.from("account_notifications").insert([
      {
        account_id: member.member_user_id,
        kind: "team_revoked",
        severity: "warning",
        title: "Akses staf dicabut",
        body: `Aksesmu ke workspace ${workspace.owner.business_name || "vendor"} telah dicabut dan berlaku segera.`,
        href: "/dashboard",
        dedupe_key: `team-revoked:${member.id}:${member.revoked_at || ""}`,
      },
    ]);
  }
  await writeWorkspaceAudit(auth.supabase, {
    actorId: auth.userId,
    ownerAccountId: workspace.ownerId,
    action: "team_member_revoked_notified",
    role: workspace.role,
    after: { member_id: member.id },
    reason,
  });
  return NextResponse.json({ member: memberPayload(member, true) });
}

export async function PATCH(request: Request) {
  return mutateMember(request, "role");
}

export async function DELETE(request: Request) {
  return mutateMember(request, "revoke");
}
