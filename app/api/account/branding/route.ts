import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import {
  brandingRight,
  extractInvitationStoragePath,
  validateBrandingProfile,
  PLAN_LABEL,
} from "@/lib/entitlements";
import {
  BATCH2_SQL_HINT,
  fetchBrandingProfile,
  isMissingBatch2Schema,
  resolveAccountPlan,
} from "@/lib/server-entitlements";
import { requireWorkspace, writeWorkspaceAudit } from "@/lib/server-workspace";
import { assetsBaseUrl, isOwnMediaOrigin } from "@/lib/media-url";

/**
 * Profil branding vendor milik akun login. Profil ini hanya sumber
 * snapshot: undangan yang sudah dibuat tidak berubah saat profil
 * diubah. Hak tampil ditentukan plan undangan (Starter/Bronze
 * branded + kredit Ulemika; Silver/Gold white-label).
 */
export async function GET(request: Request) {
  const auth = await requireAccount(request, { allowPending: true });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const resolved = await requireWorkspace(auth, request, "branding:read");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const plan = await resolveAccountPlan(auth.supabase, resolved.workspace.owner);
  const result = await fetchBrandingProfile(auth.supabase, resolved.workspace.ownerId);
  if (!result.ok) {
    return NextResponse.json({
      profile: null,
      plan,
      planLabel: PLAN_LABEL[plan],
      right: brandingRight(plan),
      schemaMissing: result.schemaMissing,
    });
  }
  return NextResponse.json({
    profile: result.profile,
    plan,
    planLabel: PLAN_LABEL[plan],
    right: brandingRight(plan),
    schemaMissing: false,
  });
}

export async function PUT(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const resolved = await requireWorkspace(auth, request, "branding:write");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { workspace } = resolved;
  if (workspace.owner.account_kind !== "vendor") {
    return NextResponse.json(
      { error: "Profil branding hanya untuk akun vendor." },
      { status: 403 }
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const validated = validateBrandingProfile(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const profile = validated.value;

  // Logo harus file branding hasil unggahan akun ini sendiri yang
  // sudah terkonfirmasi storage (dihitung kuota akun ini).
  if (profile.logoUrl) {
    // Host logo dipin ke origin media Ulemika sendiri: Supabase
    // proyek ini (unggahan lama) atau domain asset R2 (unggahan
    // baru). URL host lain yang path-nya meniru path storage
    // sendiri tetap ditolak, agar tamu tidak memuat gambar dari
    // host eksternal arbitrer.
    const supabaseOrigin = (() => {
      try {
        return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "").origin;
      } catch {
        return "";
      }
    })();
    let logoOrigin = "";
    try {
      logoOrigin = new URL(profile.logoUrl).origin;
    } catch {
      logoOrigin = "";
    }
    if (!isOwnMediaOrigin(logoOrigin, supabaseOrigin, assetsBaseUrl())) {
      return NextResponse.json(
        { error: "Logo brand harus diunggah lewat panel Branding Vendor, bukan URL eksternal." },
        { status: 400 }
      );
    }
    const path = extractInvitationStoragePath(profile.logoUrl);
    if (!path || !path.includes("/branding/")) {
      return NextResponse.json(
        { error: "Logo brand harus diunggah lewat panel Branding Vendor, bukan URL eksternal." },
        { status: 400 }
      );
    }
    const { data: object, error } = await auth.supabase
      .from("storage_objects")
      .select("account_id, status")
      .eq("path", path)
      .maybeSingle();
    if (error) {
      return NextResponse.json(
        { error: isMissingBatch2Schema(error) ? BATCH2_SQL_HINT : "Gagal memeriksa logo brand" },
        { status: isMissingBatch2Schema(error) ? 503 : 500 }
      );
    }
    if (!object || object.account_id !== workspace.ownerId || object.status !== "committed") {
      return NextResponse.json(
        { error: "Logo brand bukan file unggahan akun ini. Unggah ulang logo di panel Branding Vendor." },
        { status: 403 }
      );
    }
  }

  const { data, error } = await auth.supabase
    .from("vendor_branding_profiles")
    .upsert(
      {
        account_id: workspace.ownerId,
        brand_name: profile.brandName,
        logo_url: profile.logoUrl,
        accent_color: profile.accentColor,
        link_url: profile.linkUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "account_id" }
    )
    .select("brand_name, logo_url, accent_color, link_url, updated_at")
    .single();
  if (error) {
    return NextResponse.json(
      { error: isMissingBatch2Schema(error) ? BATCH2_SQL_HINT : "Gagal menyimpan profil branding" },
      { status: isMissingBatch2Schema(error) ? 503 : 500 }
    );
  }
  const plan = await resolveAccountPlan(auth.supabase, workspace.owner);
  if (workspace.ownerId !== auth.userId) {
    await writeWorkspaceAudit(auth.supabase, {
      actorId: auth.userId,
      ownerAccountId: workspace.ownerId,
      action: "branding_updated_by_actor",
      role: workspace.role,
      after: { brand_name: profile.brandName },
    });
  }
  return NextResponse.json({
    profile: {
      brandName: data.brand_name,
      logoUrl: data.logo_url,
      accentColor: data.accent_color,
      linkUrl: data.link_url,
      updatedAt: data.updated_at,
    },
    plan,
    planLabel: PLAN_LABEL[plan],
    right: brandingRight(plan),
    schemaMissing: false,
  });
}
