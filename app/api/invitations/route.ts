import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
  validateInvitationPayload,
} from "@/lib/server-auth";
import { isSuperAdmin } from "@/lib/account-access";
import { isPersonalPackageCode, isVendorPlanCode } from "@/lib/plans";
import { isIdempotencyKey, mapRpcError } from "@/lib/vendor-credit";
import {
  validatePersonalContent,
  validateVendorContent,
} from "@/lib/trial";
import {
  templateAccess,
  type PlanKey,
} from "@/lib/entitlements";
import {
  buildBrandingSnapshot,
  verifyContentStorageOwnership,
} from "@/lib/server-entitlements";
import { stripDeletedStorageReferences } from "@/lib/server-media-references";
import {
  BATCH3_SQL_HINT,
  isMissingBatch3Schema,
  requireWorkspace,
} from "@/lib/server-workspace";

/**
 * Buat undangan. Pemilik dan entitlement selalu ditentukan server:
 *
 * - super_admin: internal, tanpa masa kedaluwarsa.
 * - member vendor berplan/kredit: vendor_plan lewat RPC transaksional
 *   yang memotong tepat 1 kredit FIFO; undangan klien aktif selamanya,
 *   galeri maks 50 foto. Kredit habis tidak mematikan undangan lama,
 *   hanya menolak pembuatan baru (402). Hapus undangan tidak
 *   mengembalikan kredit (ledger permanen).
 * - member pribadi berhak paket lunas (legacy): undangan paket lewat RPC
 *   yang mengonsumsi tepat 1 hak; masa aktif 6/12/24 bulan, galeri 10/30/50.
 * - akun tanpa hak paket/kredit: ditolak (403); pembuatan undangan trial
 *   gratis telah dinonaktifkan.
 */
export async function POST(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  // Workspace efektif: editor/admin staf membuat undangan atas nama
  // vendor pemilik (kredit owner terpotong, aktor tercatat); viewer
  // dan operator ditolak; impersonasi sudah ditolak sebagai mutasi.
  const resolved = await requireWorkspace(auth, request, "invitation:create");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  const ownerAccount = workspace.owner;
  const isStaffCreate = !workspace.isOwnWorkspace;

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
  const rawContent = (validated.value.content || {}) as Record<
    string,
    unknown
  >;
  // Snapshot branding tidak pernah dipercaya dari browser: dibuang di
  // sini, lalu server membekukan snapshot sah bila vendor memilihnya.
  const { brandingSnapshot: _ignoredBranding, ...submittedContent } = rawContent;
  void _ignoredBranding;
  // Referensi file yang sudah terhapus permanen tidak boleh ikut
  // tersimpan, termasuk dari form basi.
  const content = await stripDeletedStorageReferences(
    auth.supabase,
    submittedContent
  );
  const brandingEnabled =
    Boolean(body) &&
    typeof body === "object" &&
    (body as Record<string, unknown>).brandingEnabled === true;

  const tierError = (plan: PlanKey) => {
    const access = templateAccess(plan, validated.value.template_version || "");
    return access.allowed
      ? null
      : NextResponse.json({ error: access.message }, { status: 403 });
  };
  const brandingForbidden = () =>
    NextResponse.json(
      {
        error:
          "Branding vendor hanya untuk undangan vendor berplan. Akun pribadi, trial, dan internal tidak memakai white-label.",
      },
      { status: 403 }
    );

  if (!isSuperAdmin(auth.account)) {
    const ownership = await verifyContentStorageOwnership(
      auth.supabase,
      ownerAccount,
      content
    );
    if (!ownership.ok) {
      return NextResponse.json(
        { error: ownership.error },
        { status: ownership.status }
      );
    }
  }

  if (isSuperAdmin(auth.account)) {
    if (brandingEnabled) return brandingForbidden();
    const ownedValue = {
      ...validated.value,
      content,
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
        .insert([{ ...validated.value, content }])
        .select());
    }
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    revalidateTag(`invitation:${validated.value.slug}`, "max");
    return NextResponse.json({ data });
  }

  const planCode = ownerAccount.current_plan_code;
  if (ownerAccount.account_kind === "vendor" && (isVendorPlanCode(planCode) || planCode === "manual")) {
    const check = validateVendorContent(content, planCode);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
    // Lot FIFO tertua yang akan terpotong menentukan tier/branding
    // undangan ini, bukan plan terakhir yang dibeli akun.
    const { data: nextLot } = await auth.supabase
      .from("vendor_credit_lots")
      .select("plan_code")
      .eq("account_id", workspace.ownerId)
      .gt("credits_remaining", 0)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order("expires_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    const vendorPlan = (
      typeof nextLot?.plan_code === "string" ? nextLot.plan_code : planCode
    ) as PlanKey;
    const vendorTierError = tierError(vendorPlan);
    if (vendorTierError) return vendorTierError;
    let vendorContent = content;
    if (
      brandingEnabled &&
      workspace.role !== "owner" &&
      workspace.role !== "admin"
    ) {
      return NextResponse.json(
        { error: "Branding hanya bisa dipilih pemilik atau admin staf vendor." },
        { status: 403 }
      );
    }
    if (brandingEnabled) {
      const branding = await buildBrandingSnapshot(
        auth.supabase,
        ownerAccount,
        vendorPlan
      );
      if (!branding.ok) {
        return NextResponse.json(
          { error: branding.error },
          { status: branding.status }
        );
      }
      vendorContent = { ...content, brandingSnapshot: branding.snapshot };
    }
    // Kunci idempotensi dari klien: retry pembuatan yang sama tidak
    // memotong kredit dua kali. Tanpa kunci, server membuatkan satu
    // untuk request ini saja (tetap atomik, hanya tidak bisa di-retry).
    const headerKey = request.headers.get("idempotency-key");
    const idempotencyKey = isIdempotencyKey(headerKey)
      ? headerKey
      : `srv-${crypto.randomUUID()}`;
    const { data, error } = isStaffCreate
      ? await auth.supabase.rpc("create_vendor_invitation_as_actor", {
          p_actor_id: auth.userId,
          p_owner_account_id: workspace.ownerId,
          p_slug: validated.value.slug,
          p_template_version: validated.value.template_version,
          p_content: vendorContent,
          p_is_active: validated.value.is_active ?? true,
          p_idempotency_key: idempotencyKey,
        })
      : await auth.supabase.rpc("create_vendor_invitation", {
          p_account_id: auth.userId,
          p_slug: validated.value.slug,
          p_template_version: validated.value.template_version,
          p_content: vendorContent,
          p_is_active: validated.value.is_active ?? true,
          p_idempotency_key: idempotencyKey,
        });
    if (error) {
      if (isStaffCreate && isMissingBatch3Schema(error)) {
        return NextResponse.json({ error: BATCH3_SQL_HINT }, { status: 503 });
      }
      if ((error.message || "").startsWith("TEMPLATE_TIER_LOCKED")) {
        return tierError(vendorPlan) ??
          NextResponse.json({ error: "Template terkunci untuk plan ini." }, { status: 403 });
      }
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
    revalidateTag(`invitation:${validated.value.slug}`, "max");
    return NextResponse.json({
      data: [invitation],
      idempotentReplay: Boolean(invitation.idempotent_replay),
    });
  }

  if (isStaffCreate) {
    return NextResponse.json(
      {
        error:
          "Staf hanya bisa membuat undangan vendor berplan memakai kredit pemilik. Trial dan paket pribadi hanya dibuat pemilik akun.",
      },
      { status: 403 }
    );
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
      if (brandingEnabled) return brandingForbidden();
      const personalTierError = tierError(
        entitlement.product_code as PlanKey
      );
      if (personalTierError) return personalTierError;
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
        if ((error.message || "").startsWith("TEMPLATE_TIER_LOCKED")) {
          return tierError(entitlement.product_code as PlanKey) ??
            NextResponse.json({ error: "Template terkunci untuk paket ini." }, { status: 403 });
        }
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
      revalidateTag(`invitation:${validated.value.slug}`, "max");
      return NextResponse.json({
        data: [invitation],
        idempotentReplay: Boolean(invitation.idempotent_replay),
      });
    }
  }

  // Pembuatan undangan trial gratis telah dinonaktifkan: akun tanpa
  // paket/kredit berbayar wajib membeli kredit vendor atau memesan
  // undangan pribadi lewat tim Ulemika.
  return NextResponse.json(
    {
      error:
        "Fitur akun trial sudah tidak tersedia. Gunakan akun vendor dengan saldo kredit aktif, atau pesan undangan pribadi lewat tim Ulemika.",
    },
    { status: 403 }
  );
}

