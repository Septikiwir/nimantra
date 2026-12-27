import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountRecord } from "./account-access.ts";
import { isSuperAdmin } from "./account-access.ts";
import {
  brandingRight,
  collectContentStrings,
  extractInvitationStoragePath,
  parseBrandingSnapshot,
  planKeyForAccount,
  storageQuotaBytes,
  type BrandingProfileInput,
  type BrandingSnapshot,
  type PlanKey,
} from "./entitlements.ts";

/**
 * Server-only Batch 2 Tahap 7: profil branding vendor, pemakaian
 * storage per akun, dan verifikasi kepemilikan file Ulemika yang
 * dirujuk content undangan. Semua keputusan hak ada di
 * lib/entitlements.ts (murni, dites); file ini hanya membaca DB.
 */

export function isMissingBatch2Schema(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const message = error.message || "";
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST202" ||
    error.code === "PGRST204" ||
    error.code === "PGRST205" ||
    (/(storage_objects|vendor_branding_profiles|storage_quota_override|reserve_storage|commit_storage|release_storage|mark_storage_deleted|set_storage_quota_override|register_legacy_storage)/.test(
      message
    ) &&
      /(does not exist|schema cache|relation|function|column)/i.test(message))
  );
}

export const BATCH2_SQL_HINT =
  "Fitur tier/branding/storage belum diaktifkan. Jalankan supabase/stage7_template_branding_storage.sql di Supabase SQL Editor.";

/** Plan efektif akun; pribadi mengikuti hak paket lunas tertua. */
export async function resolveAccountPlan(
  supabase: SupabaseClient,
  account: AccountRecord
): Promise<PlanKey> {
  let personalEntitlementCode: string | null = null;
  if (account.account_kind === "personal" && !isSuperAdmin(account)) {
    const { data } = await supabase
      .from("orders")
      .select("product_code")
      .eq("account_id", account.user_id)
      .eq("product_type", "personal_package")
      .eq("payment_status", "paid")
      .is("invitation_id", null)
      .is("consumed_at", null)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    personalEntitlementCode =
      typeof data?.product_code === "string" ? data.product_code : null;
  }
  return planKeyForAccount({
    role: account.role,
    account_kind: account.account_kind,
    current_plan_code: account.current_plan_code,
    personalEntitlementCode,
  });
}

export type StorageUsage = {
  committedBytes: number;
  reservedBytes: number;
  legacyBytes: number;
  legacyCount: number;
  objectCount: number;
  quotaBytes: number | null;
  overrideBytes: number | null;
  schemaMissing: boolean;
};

function isMissingPerfRpc(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    (/does not exist|schema cache|could not find the function/i.test(error.message || "") &&
      /account_storage_summary/i.test(error.message || ""))
  );
}

export async function fetchStorageUsage(
  supabase: SupabaseClient,
  account: AccountRecord,
  plan: PlanKey
): Promise<StorageUsage> {
  const [override, rpcSummary] = await Promise.all([
    supabase
      .from("accounts")
      .select("storage_quota_override_bytes")
      .eq("user_id", account.user_id)
      .maybeSingle(),
    supabase
      .rpc("account_storage_summary", { p_account_id: account.user_id })
      .maybeSingle(),
  ]);
  const overrideBytes =
    !override.error && typeof override.data?.storage_quota_override_bytes === "number"
      ? override.data.storage_quota_override_bytes
      : null;

  if (!rpcSummary.error && rpcSummary.data) {
    const row = rpcSummary.data as Record<string, unknown>;
    return {
      committedBytes: Number(row.committed_bytes) || 0,
      reservedBytes: Number(row.reserved_bytes) || 0,
      legacyBytes: Number(row.legacy_bytes) || 0,
      legacyCount: Number(row.legacy_count) || 0,
      objectCount: Number(row.object_count) || 0,
      quotaBytes: storageQuotaBytes(plan, overrideBytes),
      overrideBytes,
      schemaMissing: false,
    };
  }

  if (rpcSummary.error && !isMissingPerfRpc(rpcSummary.error)) {
    return {
      committedBytes: 0,
      reservedBytes: 0,
      legacyBytes: 0,
      legacyCount: 0,
      objectCount: 0,
      quotaBytes: storageQuotaBytes(plan, overrideBytes),
      overrideBytes,
      schemaMissing: isMissingBatch2Schema(rpcSummary.error),
    };
  }

  const { data, error } = await supabase
    .from("storage_objects")
    .select("bytes, status, reserved_until")
    .eq("account_id", account.user_id)
    .limit(10000);
  if (error) {
    return {
      committedBytes: 0,
      reservedBytes: 0,
      legacyBytes: 0,
      legacyCount: 0,
      objectCount: 0,
      quotaBytes: storageQuotaBytes(plan, overrideBytes),
      overrideBytes,
      schemaMissing: isMissingBatch2Schema(error),
    };
  }
  const now = Date.now();
  let committedBytes = 0;
  let reservedBytes = 0;
  let legacyBytes = 0;
  let legacyCount = 0;
  let objectCount = 0;
  for (const row of data || []) {
    const bytes = typeof row.bytes === "number" ? row.bytes : 0;
    if (row.status === "committed") {
      committedBytes += bytes;
      objectCount += 1;
    } else if (row.status === "reserved") {
      const until = row.reserved_until ? Date.parse(row.reserved_until) : 0;
      if (until > now) reservedBytes += bytes;
    } else if (row.status === "legacy_unmetered") {
      legacyBytes += bytes;
      legacyCount += 1;
    }
  }
  return {
    committedBytes,
    reservedBytes,
    legacyBytes,
    legacyCount,
    objectCount,
    quotaBytes: storageQuotaBytes(plan, overrideBytes),
    overrideBytes,
    schemaMissing: false,
  };
}

export async function fetchBrandingProfile(
  supabase: SupabaseClient,
  accountId: string
): Promise<
  | { ok: true; profile: (BrandingProfileInput & { updatedAt: string | null }) | null }
  | { ok: false; schemaMissing: boolean; error: string }
> {
  const { data, error } = await supabase
    .from("vendor_branding_profiles")
    .select("brand_name, logo_url, accent_color, link_url, updated_at")
    .eq("account_id", accountId)
    .maybeSingle();
  if (error) {
    return {
      ok: false,
      schemaMissing: isMissingBatch2Schema(error),
      error: error.message,
    };
  }
  if (!data) return { ok: true, profile: null };
  return {
    ok: true,
    profile: {
      brandName: data.brand_name || "",
      logoUrl: data.logo_url || "",
      accentColor: data.accent_color || "#0156fc",
      linkUrl: data.link_url || "",
      updatedAt: data.updated_at || null,
    },
  };
}

/**
 * Bekukan snapshot branding untuk satu undangan. Hak plan diperiksa,
 * profil harus ada, dan logo (bila ada) harus file branding hasil
 * unggahan akun itu sendiri yang sudah terkonfirmasi storage —
 * URL logo akun lain / eksternal ditolak.
 */
export async function buildBrandingSnapshot(
  supabase: SupabaseClient,
  account: AccountRecord,
  plan: PlanKey
): Promise<
  | { ok: true; snapshot: BrandingSnapshot }
  | { ok: false; status: number; error: string }
> {
  if (account.account_kind !== "vendor" || brandingRight(plan) === "none") {
    return {
      ok: false,
      status: 403,
      error:
        "Branding vendor hanya untuk akun vendor berplan Starter, Bronze, Silver, atau Gold. Akun pribadi dan trial tidak memakai white-label.",
    };
  }
  const profileResult = await fetchBrandingProfile(supabase, account.user_id);
  if (!profileResult.ok) {
    return {
      ok: false,
      status: profileResult.schemaMissing ? 503 : 500,
      error: profileResult.schemaMissing ? BATCH2_SQL_HINT : "Gagal membaca profil branding",
    };
  }
  if (!profileResult.profile || !profileResult.profile.brandName) {
    return {
      ok: false,
      status: 400,
      error:
        "Profil branding belum diisi. Isi nama brand (dan logo bila ada) di panel Branding Vendor pada dashboard, lalu simpan undangan lagi.",
    };
  }
  const profile = profileResult.profile;
  if (profile.logoUrl) {
    const path = extractInvitationStoragePath(profile.logoUrl);
    if (!path || !path.includes("/branding/")) {
      return {
        ok: false,
        status: 400,
        error: "Logo brand harus diunggah lewat panel Branding Vendor, bukan URL eksternal.",
      };
    }
    const { data: object, error } = await supabase
      .from("storage_objects")
      .select("account_id, status")
      .eq("path", path)
      .maybeSingle();
    if (error) {
      return {
        ok: false,
        status: isMissingBatch2Schema(error) ? 503 : 500,
        error: isMissingBatch2Schema(error) ? BATCH2_SQL_HINT : "Gagal memeriksa logo brand",
      };
    }
    if (!object || object.account_id !== account.user_id || object.status !== "committed") {
      return {
        ok: false,
        status: 403,
        error: "Logo brand bukan file unggahan akun ini. Unggah ulang logo di panel Branding Vendor.",
      };
    }
  }
  const snapshot = parseBrandingSnapshot(
    { ...profile, capturedAt: new Date().toISOString() },
    plan
  );
  if (!snapshot) {
    return { ok: false, status: 400, error: "Profil branding tidak valid. Periksa nama, warna, dan tautan brand." };
  }
  return { ok: true, snapshot };
}

/**
 * Content undangan tidak boleh merujuk file storage Ulemika milik
 * akun lain / tanpa metadata (bypass kuota + IDOR media). URL
 * eksternal bebas dan tidak dihitung. Path yang sudah ada di content
 * lama (grandfather media legacy) tetap boleh saat edit.
 */
export async function verifyContentStorageOwnership(
  supabase: SupabaseClient,
  account: AccountRecord,
  content: Record<string, unknown>,
  existingContent?: Record<string, unknown> | null
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (isSuperAdmin(account)) return { ok: true };
  const paths = [
    ...new Set(
      collectContentStrings(content)
        .map((url) => extractInvitationStoragePath(url))
        .filter((path): path is string => Boolean(path))
    ),
  ];
  if (paths.length === 0) return { ok: true };
  const existingPaths = new Set(
    existingContent
      ? collectContentStrings(existingContent)
          .map((url) => extractInvitationStoragePath(url))
          .filter((path): path is string => Boolean(path))
      : []
  );
  const fresh = paths.filter((path) => !existingPaths.has(path));
  if (fresh.length === 0) return { ok: true };

  const { data, error } = await supabase
    .from("storage_objects")
    .select("path, account_id, status")
    .in("path", fresh);
  if (error) {
    return {
      ok: false,
      status: isMissingBatch2Schema(error) ? 503 : 500,
      error: isMissingBatch2Schema(error)
        ? BATCH2_SQL_HINT
        : "Gagal memeriksa kepemilikan media",
    };
  }
  const owned = new Set(
    (data || [])
      .filter(
        (row) =>
          row.account_id === account.user_id &&
          (row.status === "committed" || row.status === "legacy_unmetered")
      )
      .map((row) => row.path as string)
  );
  const rejected = fresh.filter((path) => !owned.has(path));
  if (rejected.length > 0) {
    return {
      ok: false,
      status: 403,
      error:
        "Media Ulemika harus diunggah lewat form akun ini agar tercatat kuotanya. " +
        "URL file Ulemika dari akun lain atau tanpa catatan unggahan ditolak; " +
        "unggah ulang file tersebut, atau pakai URL eksternal milikmu sendiri.",
    };
  }
  return { ok: true };
}
