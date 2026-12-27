import { normalizeIndonesianWhatsapp } from "./whatsapp-claim.ts";
import {
  VENDOR_PLANS,
  type AccountKind,
  type VendorPlanCode,
} from "./plans.ts";

/** Pilihan awal yang terbawa dari CTA melewati login Google (khusus Vendor). */
export type SignupIntent = VendorPlanCode;

export const SIGNUP_INTENTS: SignupIntent[] = [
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

/** Seluruh intent pendaftaran mandiri adalah akun vendor. */
export function intentAccountKind(intent: SignupIntent | null): AccountKind | null {
  if (!intent) return null;
  return intent in VENDOR_PLANS ? "vendor" : null;
}

export function intentMatchesKind(intent: SignupIntent, kind: AccountKind): boolean {
  return kind === "vendor" && intentAccountKind(intent) === "vendor";
}

export function intentLabel(intent: SignupIntent | null): string {
  if (!intent) return "Akun Vendor Self-Serve";
  return `Kredit ${VENDOR_PLANS[intent].name}`;
}

export type OnboardingInput = {
  accountKind: "vendor";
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
  if (input.accountKind !== "vendor") {
    return {
      ok: false,
      error:
        "Pendaftaran mandiri khusus untuk akun vendor/WO. Untuk undangan pribadi, hubungi tim kami lewat WhatsApp.",
    };
  }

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
  if (businessName.length < 2) {
    return { ok: false, error: "Nama usaha wajib diisi untuk akun vendor" };
  }
  if (serviceCity.length < 2) {
    return { ok: false, error: "Kota layanan wajib diisi untuk akun vendor" };
  }

  const rawIntent = input.intent;
  let intent: SignupIntent = "starter";
  if (rawIntent !== undefined && rawIntent !== null && rawIntent !== "") {
    const parsed = parseSignupIntent(rawIntent);
    if (!parsed) {
      return {
        ok: false,
        error: "Pilih plan kredit vendor (Starter, Bronze, Silver, atau Gold).",
      };
    }
    intent = parsed;
  }

  return {
    ok: true,
    value: {
      accountKind: "vendor",
      displayName,
      whatsapp,
      businessName,
      serviceCity,
      intent,
    },
  };
}

/** Seluruh akun onboarding vendor menunggu pembayaran kredit sebelum aktif penuh. */
export function statusAfterOnboarding(intent?: SignupIntent): "pending_payment" {
  void intent;
  return "pending_payment";
}

export function publicSignupEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SIGNUP_ENABLED === "true";
}
