import type { SupabaseClient } from "@supabase/supabase-js";
import {
  escapeIlike,
  type CreateDirectUserInput,
  type InviteAccountInput,
} from "./admin-main.ts";
import { getSiteUrl } from "./site-url";

/**
 * Undang akun manual / dari leads (Tahap 6) maupun pembuatan akun
 * langsung oleh admin utama (Tahap 8, termasuk role Admin Website).
 * Email undangan dikirim Supabase Auth (service role); pembuatan langsung
 * memakai auth.admin.createUser sehingga akun langsung aktif tanpa
 * menunggu email konfirmasi. Kata sandi tidak pernah disimpan atau
 * dicatat di audit log.
 */

export type InviteResult =
  | {
      ok: true;
      accountId: string;
      email: string;
      invited: boolean;
      existing: boolean;
      idempotentReplay: boolean;
    }
  | { ok: false; status: number; error: string };

export const WEBSITE_ADMIN_SQL_HINT =
  "Role Admin Website belum aktif di database. Jalankan supabase/stage8_website_admin_role.sql di Supabase SQL Editor terlebih dahulu.";

const SITE_URL = getSiteUrl();

async function auditInvite(
  supabase: SupabaseClient,
  actorId: string,
  accountId: string,
  action: string,
  input: Pick<InviteAccountInput, "email" | "role" | "accountKind" | "reason" | "idempotencyKey">,
  leadId: string | null
): Promise<boolean> {
  const { error } = await supabase.from("account_audit_log").insert([
    {
      actor_id: actorId,
      account_id: accountId,
      action,
      after: {
        email: input.email,
        role: input.role,
        account_kind: input.accountKind,
        lead_id: leadId,
      },
      reason: input.reason,
      idempotency_key: input.idempotencyKey,
    },
  ]);
  if (error && error.code !== "23505") {
    console.error("[admin-invite] audit failed:", error.message);
    return false;
  }
  return true;
}

export async function inviteAccount(
  supabase: SupabaseClient,
  actorId: string,
  input: InviteAccountInput,
  leadId: string | null
): Promise<InviteResult> {
  // Replay idempoten: kunci yang sama mengembalikan akun yang sama.
  const { data: replay } = await supabase
    .from("account_audit_log")
    .select("account_id, action")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (replay?.account_id) {
    return {
      ok: true,
      accountId: String(replay.account_id),
      email: input.email,
      invited: false,
      existing: true,
      idempotentReplay: true,
    };
  }

  // Preflight skema Tahap 6 sebelum efek samping apa pun (email).
  const preflight = await supabase
    .from("accounts")
    .select("user_id, source_lead_id, invited_by, invited_at")
    .limit(1);
  if (preflight.error) {
    return {
      ok: false,
      status: 503,
      error:
        "Fitur undang akun belum aktif. Jalankan supabase/admin_main_stage6.sql di Supabase SQL Editor terlebih dahulu.",
    };
  }

  let lead: Record<string, unknown> | null = null;
  if (leadId) {
    const { data, error } = await supabase
      .from("lead_submissions")
      .select(
        "id, kind, status, name, whatsapp, payload, converted_account_id, invite_claim_email"
      )
      .eq("id", leadId)
      .maybeSingle();
    if (error) {
      console.error("[admin-invite] lead lookup failed:", error.message);
      return {
        ok: false,
        status: 503,
        error:
          "Fitur undang akun belum aktif. Jalankan supabase/admin_main_stage6.sql di Supabase SQL Editor terlebih dahulu.",
      };
    }
    if (!data) return { ok: false, status: 404, error: "Kiriman tidak ditemukan" };
    lead = data as Record<string, unknown>;
    if (lead.kind === "newsletter") {
      return { ok: false, status: 400, error: "Lead newsletter tidak bisa diundang menjadi akun" };
    }
    if (lead.converted_account_id) {
      return {
        ok: true,
        accountId: String(lead.converted_account_id),
        email: input.email,
        invited: false,
        existing: true,
        idempotentReplay: true,
      };
    }
    // Klaim lead atomik untuk satu email tujuan.
    const { data: claimed, error: claimError } = await supabase
      .from("lead_submissions")
      .update({
        invite_claim_email: input.email,
        invite_claimed_at: new Date().toISOString(),
      })
      .eq("id", leadId)
      .is("converted_account_id", null)
      .or(`invite_claim_email.is.null,invite_claim_email.eq.${input.email}`)
      .select("id");
    if (claimError) {
      console.error("[admin-invite] lead claim failed:", claimError.message);
      return { ok: false, status: 500, error: "Gagal mengklaim kiriman" };
    }
    if (!claimed || claimed.length === 0) {
      return {
        ok: false,
        status: 409,
        error: "Kiriman ini sedang/sudah diundang ke email lain",
      };
    }
  }

  const { data: existing, error: existingError } = await supabase
    .from("accounts")
    .select("user_id, email, status, invited_at")
    .ilike("email", escapeIlike(input.email))
    .maybeSingle();
  if (existingError) {
    console.error("[admin-invite] account lookup failed:", existingError.message);
    return { ok: false, status: 500, error: "Gagal memeriksa akun" };
  }

  const payload =
    lead && lead.payload && typeof lead.payload === "object"
      ? (lead.payload as Record<string, unknown>)
      : {};
  const displayName =
    input.displayName || (typeof lead?.name === "string" ? lead.name : "");
  const businessName =
    input.businessName ||
    (typeof payload.businessName === "string" ? payload.businessName : null);
  const serviceCity =
    input.serviceCity ||
    (typeof payload.city === "string" ? payload.city : null);
  const whatsapp =
    input.whatsapp || (typeof lead?.whatsapp === "string" ? lead.whatsapp : null);

  async function linkLead(accountId: string): Promise<boolean> {
    if (!leadId) return true;
    const { error } = await supabase
      .from("lead_submissions")
      .update({
        converted_account_id: accountId,
        converted_at: new Date().toISOString(),
        converted_by: actorId,
        status: lead?.kind === "partner" ? "vendor" : "won",
      })
      .eq("id", leadId)
      .is("converted_account_id", null);
    if (error) {
      console.error("[admin-invite] lead link failed:", error.message);
      return false;
    }
    return true;
  }

  if (existing) {
    const accountId = String(existing.user_id);
    const isPendingInvite =
      existing.status === "pending_onboarding" && Boolean(existing.invited_at);
    if (isPendingInvite) {
      // Kirim ulang undangan untuk akun pending yang kehilangan email.
      const { error: resendError } = await supabase.auth.admin.inviteUserByEmail(
        input.email,
        {
          data: { full_name: displayName, invited_by_admin: true },
          redirectTo: `${SITE_URL}/auth/callback`,
        }
      );
      if (resendError && !/already|registered|exists/i.test(resendError.message)) {
        console.error("[admin-invite] resend failed:", resendError.message);
        return {
          ok: false,
          status: 502,
          error: "Kirim ulang undangan gagal. Periksa konfigurasi email Supabase Auth.",
        };
      }
      await linkLead(accountId);
      await auditInvite(supabase, actorId, accountId, "account_invite_resent", input, leadId);
      return {
        ok: true,
        accountId,
        email: input.email,
        invited: true,
        existing: true,
        idempotentReplay: false,
      };
    }
    if (!(await linkLead(accountId))) {
      return { ok: false, status: 500, error: "Akun ada, tetapi kiriman gagal ditandai terkonversi" };
    }
    await auditInvite(
      supabase, actorId, accountId, "account_invite_existing_linked", input, leadId
    );
    return {
      ok: true,
      accountId,
      email: input.email,
      invited: false,
      existing: true,
      idempotentReplay: false,
    };
  }

  const { data: invited, error: inviteError } =
    await supabase.auth.admin.inviteUserByEmail(input.email, {
      data: { full_name: displayName, invited_by_admin: true },
      redirectTo: `${SITE_URL}/auth/callback`,
    });

  let accountId = invited?.user?.id ?? null;
  if (inviteError || !accountId) {
    const message = inviteError?.message || "";
    if (/already|registered|exists/i.test(message)) {
      // Pulihkan auth user yatim dari kegagalan sebelumnya: cari user-nya
      // lalu buat baris akunnya sekarang.
      const { data: listed } = await supabase.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const orphan = listed?.users?.find(
        (user) => user.email?.toLowerCase() === input.email
      );
      if (!orphan) {
        return {
          ok: false,
          status: 409,
          error:
            "Email sudah terdaftar di Supabase Auth tetapi tidak ditemukan untuk dipulihkan. Minta pengguna login sekali, lalu coba lagi.",
        };
      }
      accountId = orphan.id;
    } else {
      console.error("[admin-invite] invite failed:", message);
      return {
        ok: false,
        status: 502,
        error:
          "Email undangan gagal dikirim. Periksa konfigurasi email Supabase Auth dan allowlist redirect, lalu coba lagi.",
      };
    }
  }

  const isStaffRole = input.role !== "member";
  const now = new Date().toISOString();
  const { error: insertError } = await supabase.from("accounts").insert([
    {
      user_id: accountId,
      email: input.email,
      display_name: displayName.slice(0, 80),
      account_kind: isStaffRole ? null : input.accountKind,
      role: input.role,
      status: isStaffRole ? "active" : "pending_onboarding",
      whatsapp,
      business_name: businessName,
      service_city: serviceCity,
      auth_provider: "email",
      trial_state: isStaffRole ? "revoked" : "available",
      source_lead_id: leadId,
      invited_by: actorId,
      invited_at: now,
      updated_at: now,
    },
  ]);
  if (insertError && insertError.code === "23514" && input.role === "website_admin") {
    return { ok: false, status: 503, error: WEBSITE_ADMIN_SQL_HINT };
  }
  if (insertError && insertError.code !== "23505") {
    console.error("[admin-invite] account insert failed:", insertError.message);
    return {
      ok: false,
      status: 500,
      error:
        "Undangan terkirim tetapi baris akun gagal dibuat. Coba undang ulang email yang sama untuk memulihkannya.",
    };
  }
  if (insertError?.code === "23505") {
    // Baris dibuat provisioning lebih dulu: lengkapi profil undangan
    // selama akun masih pending onboarding.
    await supabase
      .from("accounts")
      .update({
        account_kind: isStaffRole ? null : input.accountKind,
        role: input.role,
        status: isStaffRole ? "active" : "pending_onboarding",
        trial_state: isStaffRole ? "revoked" : "available",
        whatsapp,
        business_name: businessName,
        service_city: serviceCity,
        source_lead_id: leadId,
        invited_by: actorId,
        invited_at: now,
        updated_at: now,
      })
      .eq("user_id", accountId)
      .eq("status", "pending_onboarding");
  }

  if (!(await linkLead(accountId))) {
    return {
      ok: false,
      status: 500,
      error: "Akun terundang, tetapi kiriman gagal ditandai terkonversi",
    };
  }
  await auditInvite(supabase, actorId, accountId, "account_invited", input, leadId);

  return {
    ok: true,
    accountId,
    email: input.email,
    invited: true,
    existing: false,
    idempotentReplay: false,
  };
}

export type CreateDirectResult =
  | {
      ok: true;
      accountId: string;
      email: string;
      role: CreateDirectUserInput["role"];
      idempotentReplay: boolean;
    }
  | { ok: false; status: number; error: string };

/**
 * Buat akun langsung dengan email + kata sandi dari /admin/users
 * (untuk staf seperti Admin Website/Operator maupun member). Akun non-member
 * langsung active tanpa onboarding member; kata sandi tidak disimpan atau
 * dicatat di audit log.
 */
export async function createDirectAccount(
  supabase: SupabaseClient,
  actorId: string,
  input: CreateDirectUserInput
): Promise<CreateDirectResult> {
  const { data: replay } = await supabase
    .from("account_audit_log")
    .select("account_id")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (replay?.account_id) {
    return {
      ok: true,
      accountId: String(replay.account_id),
      email: input.email,
      role: input.role,
      idempotentReplay: true,
    };
  }

  const preflight = await supabase
    .from("accounts")
    .select("user_id, source_lead_id, invited_by, invited_at")
    .limit(1);
  if (preflight.error) {
    return {
      ok: false,
      status: 503,
      error:
        "Fitur kelola akun belum lengkap. Jalankan supabase/admin_main_stage6.sql di Supabase SQL Editor terlebih dahulu.",
    };
  }

  const { data: existing, error: existingError } = await supabase
    .from("accounts")
    .select("user_id, email")
    .ilike("email", escapeIlike(input.email))
    .maybeSingle();
  if (existingError) {
    console.error("[admin-create-user] account lookup failed:", existingError.message);
    return { ok: false, status: 500, error: "Gagal memeriksa akun" };
  }
  if (existing) {
    return {
      ok: false,
      status: 409,
      error:
        "Email ini sudah terdaftar sebagai akun. Ubah role lewat tombol Detail di daftar pengguna.",
    };
  }

  const { data: created, error: createError } =
    await supabase.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.displayName,
        created_by_admin: true,
      },
    });
  const accountId = created?.user?.id ?? null;
  if (createError || !accountId) {
    const message = createError?.message || "";
    if (/already|registered|exists/i.test(message)) {
      return {
        ok: false,
        status: 409,
        error:
          "Email sudah ada di Supabase Auth (belum punya profil akun). Gunakan fitur Kirim Undangan Email agar akun dipulihkan.",
      };
    }
    console.error("[admin-create-user] auth create failed:", message);
    return { ok: false, status: 500, error: "Gagal membuat akun pengguna baru" };
  }

  const isStaffRole = input.role !== "member";
  const now = new Date().toISOString();
  const { error: insertError } = await supabase.from("accounts").insert([
    {
      user_id: accountId,
      email: input.email,
      display_name: input.displayName.slice(0, 80),
      account_kind: isStaffRole ? null : input.accountKind,
      role: input.role,
      status: isStaffRole ? "active" : "pending_onboarding",
      auth_provider: "email",
      trial_state: isStaffRole ? "revoked" : "available",
      invited_by: actorId,
      invited_at: now,
      updated_at: now,
    },
  ]);

  if (insertError) {
    // Roll back Auth user baru bila insert DB ditolak (mis. constraint role lama).
    await supabase.auth.admin.deleteUser(accountId).catch(() => {});
    if (insertError.code === "23514" && input.role === "website_admin") {
      return { ok: false, status: 503, error: WEBSITE_ADMIN_SQL_HINT };
    }
    console.error("[admin-create-user] account insert failed:", insertError.message);
    return { ok: false, status: 500, error: "Gagal menyimpan profil akun baru" };
  }

  await auditInvite(
    supabase,
    actorId,
    accountId,
    "account_created_direct",
    {
      email: input.email,
      role: input.role,
      accountKind: isStaffRole ? null : input.accountKind,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
    },
    null
  );

  return {
    ok: true,
    accountId,
    email: input.email,
    role: input.role,
    idempotentReplay: false,
  };
}
