import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
  validateInvitationPayload,
} from "@/lib/server-auth";
import { isSuperAdmin } from "@/lib/account-access";
import { isPersonalPackageCode, isVendorPlanCode } from "@/lib/plans";
import { isIdempotencyKey, mapRpcError } from "@/lib/vendor-credit";
import {
  trialExpiresAt,
  validatePersonalContent,
  validateTrialContent,
  validateVendorContent,
} from "@/lib/trial";

/**
 * Buat undangan. Pemilik dan entitlement selalu ditentukan server:
 *
 * - super_admin: internal, tanpa masa kedaluwarsa.
 * - member vendor berplan/kredit: vendor_plan lewat RPC transaksional
 *   yang memotong tepat 1 kredit FIFO; undangan klien aktif 12 bulan,
 *   galeri maks 50 foto. Kredit habis tidak mematikan undangan lama,
 *   hanya menolak pembuatan baru (402). Hapus undangan tidak
 *   mengembalikan kredit (ledger permanen).
 * - member pribadi berhak paket lunas: undangan paket lewat RPC yang
 *   mengonsumsi tepat 1 hak; masa aktif 6/12/24 bulan, galeri
 *   10/30/50, video hanya Premium.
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
  if (auth.account.account_kind === "vendor" && (isVendorPlanCode(planCode) || planCode === "manual")) {
    const check = validateVendorContent(content, planCode);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    // Kunci idempotensi dari klien: retry pembuatan yang sama tidak
    // memotong kredit dua kali. Tanpa kunci, server membuatkan satu
    // untuk request ini saja (tetap atomik, hanya tidak bisa di-retry).
    const headerKey = request.headers.get("idempotency-key");
    const idempotencyKey = isIdempotencyKey(headerKey)
      ? headerKey
      : `srv-${crypto.randomUUID()}`;
    const { data, error } = await auth.supabase.rpc("create_vendor_invitation", {
      p_account_id: auth.userId,
      p_slug: validated.value.slug,
      p_template_version: validated.value.template_version,
      p_content: content,
      p_is_active: validated.value.is_active ?? true,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      const mapped = mapRpcError(error);
      if (mapped.status >= 500) {
        console.error("[invitations] vendor credit create failed:", error.message);
      }
      return NextResponse.json({ error: mapped.error }, { status: mapped.status });
    }
    const invitation = data as Record<string, unknown>;
    if (invitation.deleted_at) {
      return NextResponse.json(
        { error: "Undangan dari permintaan ini sudah dihapus. Buat undangan baru." },
        { status: 409 }
      );
    }
    return NextResponse.json({
      data: [invitation],
      idempotentReplay: Boolean(invitation.idempotent_replay),
    });
  }

  // Jalur paket pribadi: hak lunas tertua yang belum dikonsumsi.
  if (auth.account.account_kind === "personal") {
    const { data: entitlement } = await auth.supabase
      .from("orders")
      .select("id, product_code")
      .eq("account_id", auth.userId)
      .eq("product_type", "personal_package")
      .eq("payment_status", "paid")
      .is("invitation_id", null)
      .is("consumed_at", null)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (entitlement && isPersonalPackageCode(entitlement.product_code)) {
      const check = validatePersonalContent(content, entitlement.product_code);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      const headerKey = request.headers.get("idempotency-key");
      const idempotencyKey = isIdempotencyKey(headerKey)
        ? headerKey
        : `srv-${crypto.randomUUID()}`;
      const { data, error } = await auth.supabase.rpc(
        "create_personal_invitation",
        {
          p_account_id: auth.userId,
          p_slug: validated.value.slug,
          p_template_version: validated.value.template_version,
          p_content: content,
          p_is_active: validated.value.is_active ?? true,
          p_idempotency_key: idempotencyKey,
        }
      );
      if (error) {
        const mapped = mapRpcError(error);
        if (mapped.status >= 500) {
          console.error("[invitations] personal create failed:", error.message);
        }
        return NextResponse.json(
          { error: mapped.error },
          { status: mapped.status }
        );
      }
      const invitation = data as Record<string, unknown>;
      if (invitation.deleted_at) {
        return NextResponse.json(
          { error: "Undangan dari permintaan ini sudah dihapus. Buat undangan baru." },
          { status: 409 }
        );
      }
      return NextResponse.json({
        data: [invitation],
        idempotentReplay: Boolean(invitation.idempotent_replay),
      });
    }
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
