import {
  PERSONAL_PACKAGES,
  PERSONAL_PACKAGE_RANK,
  isPersonalPackageCode,
  type PersonalPackageCode,
} from "./plans.ts";
import { isIdempotencyKey, isUuid } from "./vendor-credit.ts";
import { validateCheckoutExtras } from "./promo-prorata.ts";

/**
 * Aturan paket pribadi Tahap 5 sebagai fungsi murni: validasi checkout,
 * snapshot harga/fitur dari server, dan harga upgrade antar paket.
 * Penegakan atomik (aktivasi, konsumsi hak buat undangan) ada di RPC
 * supabase/personal_packages.sql.
 */

export type PersonalOrderInput = {
  packageCode: PersonalPackageCode;
  paymentMethod: "manual_transfer" | "qris_manual" | "xendit";
  paymentReference: string | null;
  invitationId: string | null;
  idempotencyKey: string;
  couponCode: string | null;
  expectedTotalIdr: number | null;
};

export function validatePersonalOrderInput(
  body: unknown
): { ok: true; value: PersonalOrderInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Data order tidak valid" };
  }
  const input = body as Record<string, unknown>;
  if (!isPersonalPackageCode(input.packageCode)) {
    return { ok: false, error: "Pilih paket pribadi terlebih dahulu" };
  }
  const paymentMethod =
    input.paymentMethod === "xendit"
      ? "xendit"
      : input.paymentMethod === "qris_manual"
        ? "qris_manual"
        : "manual_transfer";
  const paymentReference =
    typeof input.paymentReference === "string"
      ? input.paymentReference.trim().slice(0, 120) || null
      : null;
  let invitationId: string | null = null;
  if (input.invitationId != null && input.invitationId !== "") {
    if (!isUuid(input.invitationId)) {
      return { ok: false, error: "Undangan target tidak valid" };
    }
    invitationId = input.invitationId;
  }
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return { ok: false, error: "Kunci idempotensi order tidak valid" };
  }
  const extras = validateCheckoutExtras(input);
  if (!extras.ok) return extras;
  return {
    ok: true,
    value: {
      packageCode: input.packageCode,
      paymentMethod,
      paymentReference,
      invitationId,
      idempotencyKey: input.idempotencyKey,
      couponCode: extras.couponCode,
      expectedTotalIdr: extras.expectedTotalIdr,
    },
  };
}

/**
 * Snapshot order dari definisi server. Subtotal selalu harga penuh paket
 * baru; upgrade antar paket berbayar dikurangi kredit prorata nilai sisa
 * paket lama (lib/promo-prorata.ts), bukan lagi selisih harga penuh.
 * Masa aktif selalu durasi paket baru penuh sejak aktivasi.
 */
export function personalOrderSnapshot(
  packageCode: PersonalPackageCode,
  currentPackageCode: unknown
) {
  const plan = PERSONAL_PACKAGES[packageCode];
  const current = isPersonalPackageCode(currentPackageCode)
    ? PERSONAL_PACKAGES[currentPackageCode]
    : null;
  return {
    amountIdr: plan.priceIdr,
    subtotalIdr: plan.priceIdr,
    activeMonths: plan.activeMonths,
    galleryMax: plan.galleryMax,
    backgroundVideo: plan.backgroundVideo,
    previousPackageCode: current?.code ?? null,
  };
}

/** Target upgrade sah: trial, atau paket berbayar yang lebih rendah. */
export function canUpgradeToPackage(
  entitlementType: unknown,
  currentPackageCode: unknown,
  targetPackageCode: PersonalPackageCode
): boolean {
  if (entitlementType === "trial") return true;
  if (entitlementType !== "personal_package") return false;
  if (!isPersonalPackageCode(currentPackageCode)) return false;
  return (
    PERSONAL_PACKAGE_RANK[targetPackageCode] >
    PERSONAL_PACKAGE_RANK[currentPackageCode]
  );
}
