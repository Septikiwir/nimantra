import { normalizeIndonesianWhatsapp } from "./whatsapp-claim.ts";
import {
  PERSONAL_PACKAGES,
  VENDOR_PLANS,
  type AccountKind,
  type PersonalPackageCode,
  type VendorPlanCode,
} from "./plans.ts";

/** Pilihan awal yang terbawa dari CTA melewati login Google. */
export type SignupIntent = "trial" | PersonalPackageCode | VendorPlanCode;

export const SIGNUP_INTENTS: SignupIntent[] = [
  "trial",
  "sederhana",
  "favorit",
  "premium",
  "starter",
  "bronze",
  "silver",
  "gold",
];

export function parseSignupIntent(value: unknown): SignupIntent | null {
  return typeof value === "string" &&
    (SIGNUP_INTENTS as string[]).includes(value)
    ? (value as SignupIntent)
    : null;
}

/** Jenis akun yang disarankan intent; trial bebas dipilih saat onboarding. */
export function intentAccountKind(intent: SignupIntent | null): AccountKind | null {
  if (!intent || intent === "trial") return null;
  return intent in PERSONAL_PACKAGES ? "personal" : "vendor";
}

export function intentMatchesKind(intent: SignupIntent, kind: AccountKind): boolean {
  if (intent === "trial") return true;
  return intentAccountKind(intent) === kind;
}

export function intentLabel(intent: SignupIntent | null): string {
  if (!intent) return "Trial gratis";
  if (intent === "trial") return "Trial gratis 7 hari";
  if (intent in PERSONAL_PACKAGES) {
    return PERSONAL_PACKAGES[intent as PersonalPackageCode].name;
  }
  return `Kredit ${VENDOR_PLANS[intent as VendorPlanCode].name}`;
}

export type OnboardingInput = {
  accountKind: AccountKind;
  displayName: string;
  whatsapp: string;
  businessName: string;
  serviceCity: string;
  intent: SignupIntent;
};

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/**
 * Normalisasi ketat WhatsApp seluler Indonesia ke digit E.164 tanpa
 * "+" (08.../628.../+628...). Nomor rumah/asing/terlalu pendek
 * menghasilkan "" agar validasi menolaknya, bukan menebak.
 */
export function normalizeWhatsapp(value: unknown): string {
  return normalizeIndonesianWhatsapp(value) || "";
}

export function validateOnboarding(
  body: unknown
): { ok: true; value: OnboardingInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Data onboarding tidak valid" };
  }
  const input = body as Record<string, unknown>;
  const accountKind =
    input.accountKind === "personal" || input.accountKind === "vendor"
      ? input.accountKind
      : null;
  if (!accountKind) return { ok: false, error: "Pilih jenis akun terlebih dahulu" };

  const displayName = cleanText(input.displayName, 80);
  if (displayName.length < 2) return { ok: false, error: "Nama tampilan wajib diisi" };

  const whatsapp = normalizeWhatsapp(input.whatsapp);
  if (!whatsapp) {
    return {
      ok: false,
      error:
        "Nomor WhatsApp tidak valid. Gunakan nomor seluler Indonesia, mis. 081234567890.",
    };
  }

  const businessName = cleanText(input.businessName, 100);
  const serviceCity = cleanText(input.serviceCity, 80);
  if (accountKind === "vendor" && businessName.length < 2) {
    return { ok: false, error: "Nama usaha wajib diisi untuk akun vendor" };
  }
  if (accountKind === "vendor" && serviceCity.length < 2) {
    return { ok: false, error: "Kota layanan wajib diisi untuk akun vendor" };
  }

  const intent = parseSignupIntent(input.intent) ?? "trial";
  if (!intentMatchesKind(intent, accountKind)) {
    return {
      ok: false,
      error:
        accountKind === "personal"
          ? "Pilihan paket tidak sesuai untuk akun pribadi"
          : "Pilihan plan tidak sesuai untuk akun vendor",
    };
  }

  return {
    ok: true,
    value: {
      accountKind,
      displayName,
      whatsapp,
      businessName: accountKind === "vendor" ? businessName : "",
      serviceCity: accountKind === "vendor" ? serviceCity : "",
      intent,
    },
  };
}

/** Status akun setelah onboarding: trial langsung aktif, berbayar menunggu pembayaran. */
export function statusAfterOnboarding(intent: SignupIntent): "active" | "pending_payment" {
  return intent === "trial" ? "active" : "pending_payment";
}

export function publicSignupEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SIGNUP_ENABLED === "true";
}
