import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
  validateInvitationPayload,
} from "@/lib/server-auth";
import { isSuperAdmin } from "@/lib/account-access";
import { isVendorPlanCode, VENDOR_PLANS } from "@/lib/plans";
import {
  trialExpiresAt,
  validateTrialContent,
  validateVendorContent,
} from "@/lib/trial";

/**
 * Buat undangan. Pemilik dan entitlement selalu ditentukan server:
 *
 * - super_admin: internal, tanpa masa kedaluwarsa.
 * - member vendor berplan: vendor_plan, undangan klien aktif 12 bulan,
 *   galeri maks 50 foto. Kuota/kredit ditegakkan Tahap 4.
 * - member tanpa plan: undangan trial satu-satunya — aktif 7 hari,
 *   galeri maks 10 foto, tanpa video/musik, RSVP & ucapan mati.
 *   Trial diklaim atomik di tabel accounts agar dua request bersamaan
 *   tidak menghasilkan dua undangan trial.
 * - member yang trialnya sudah terpakai: ditolak sampai upgrade.
 */
export async function POST(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validated = validateInvitationPayload(body, { partial: false });
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const content = (validated.value.content || {}) as Record<string, unknown>;
  const now = new Date();

  if (isSuperAdmin(auth.account)) {
    const ownedValue = {
      ...validated.value,
      owner_id: auth.userId,
      entitlement_type: "internal",
      guest_submissions_enabled: true,
    };
    let { data, error } = await auth.supabase
      .from("invitations")
      .insert([ownedValue])
      .select();
    if (error && auth.account.legacy && isMissingInvitationOwnershipColumn(error)) {
      ({ data, error } = await auth.supabase
        .from("invitations")
        .insert([validated.value])
        .select());
    }
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ data });
  }

  const planCode = auth.account.current_plan_code;
  if (isVendorPlanCode(planCode)) {
    const check = validateVendorContent(content, planCode);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    const expires = new Date(now);
    expires.setMonth(expires.getMonth() + VENDOR_PLANS[planCode].activeMonths);
    const { data, error } = await auth.supabase
      .from("invitations")
      .insert([
        {
          ...validated.value,
          owner_id: auth.userId,
          entitlement_type: "vendor_plan",
          package_code: planCode,
          expires_at: expires.toISOString(),
          published_at: now.toISOString(),
          guest_submissions_enabled: true,
        },
      ])
      .select();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ data });
  }

  // Jalur trial: hanya sekali per akun.
  if (auth.account.trial_state !== "available") {
    return NextResponse.json(
      {
        error:
          "Trial sudah terpakai. Upgrade ke paket atau plan untuk membuat undangan berikutnya.",
      },
      { status: 403 }
    );
  }
  const check = validateTrialContent(content);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  // Klaim trial atomik: hanya request yang mengubah available -> active
  // yang boleh lanjut membuat undangan.
  const { data: claimed, error: claimError } = await auth.supabase
    .from("accounts")
    .update({
      trial_state: "active",
      trial_started_at: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq("user_id", auth.userId)
    .eq("trial_state", "available")
    .select("user_id");
  if (claimError) {
    console.error("[invitations] trial claim failed:", claimError.message);
    return NextResponse.json(
      { error: "Gagal memulai trial. Coba lagi." },
      { status: 500 }
    );
  }
  if (!claimed || claimed.length === 0) {
    return NextResponse.json(
      {
        error:
          "Trial sudah terpakai. Upgrade ke paket atau plan untuk membuat undangan berikutnya.",
      },
      { status: 403 }
    );
  }

  const { data, error } = await auth.supabase
    .from("invitations")
    .insert([
      {
        ...validated.value,
        owner_id: auth.userId,
        entitlement_type: "trial",
        package_code: "trial",
        expires_at: trialExpiresAt(now),
        published_at: now.toISOString(),
        guest_submissions_enabled: false,
      },
    ])
    .select();

  if (error) {
    // Kembalikan klaim agar kegagalan simpan (mis. slug bentrok) tidak
    // membakar trial pengguna.
    await auth.supabase
      .from("accounts")
      .update({ trial_state: "available", trial_started_at: null })
      .eq("user_id", auth.userId)
      .eq("trial_state", "active")
      .is("trial_invitation_id", null);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const invitationId = (data?.[0] as { id?: string } | undefined)?.id;
  if (invitationId) {
    await auth.supabase
      .from("accounts")
      .update({ trial_invitation_id: invitationId })
      .eq("user_id", auth.userId);
  }
  return NextResponse.json({ data });
}
