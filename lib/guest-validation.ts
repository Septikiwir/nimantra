// Pure validation for public guest submissions (RSVP + wishes), split out
// of guest-submissions.ts so it can be unit-tested without Supabase/Next.

export const MAX_NAME_LENGTH = 80;
export const MAX_MESSAGE_LENGTH = 500;
export const MAX_GUEST_COUNT = 10;
export const ATTENDANCE_VALUES = ["Hadir", "Tidak Hadir"] as const;
export const SLUG_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export function normalizeSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  if (slug.length < 3 || slug.length > 80 || !SLUG_PATTERN.test(slug)) {
    return null;
  }
  return slug;
}

export function isValidSlug(value: unknown): boolean {
  return normalizeSlug(value) !== null;
}

type CommonResult =
  | { ok: true; name: string; slug: string }
  | { ok: false; error: string };

export function validateGuestCommon(
  input: Record<string, unknown>,
  allowedFields: readonly string[]
): CommonResult {
  for (const key of Object.keys(input)) {
    if (!allowedFields.includes(key)) {
      return { ok: false, error: `Unexpected field: ${key}` };
    }
  }
  // Honeypot: real guests never fill the hidden `website` field.
  if (typeof input.website === "string" && input.website.trim() !== "") {
    return { ok: false, error: "Submission rejected" };
  }
  if (typeof input.name !== "string" || input.name.trim() === "") {
    return { ok: false, error: "name is required" };
  }
  const name = input.name.trim();
  if (name.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `name must be at most ${MAX_NAME_LENGTH} characters` };
  }
  if (typeof input.slug !== "string") {
    return { ok: false, error: "slug is required" };
  }
  const slug = normalizeSlug(input.slug);
  if (!slug) {
    return { ok: false, error: "slug is invalid" };
  }
  return { ok: true, name, slug };
}

export type RsvpInput = { name: string; slug: string; attendance: string };
export type WishInput = { name: string; slug: string; message: string };

export function validateRsvpInput(
  input: Record<string, unknown>
): { ok: true; value: RsvpInput } | { ok: false; error: string } {
  const common = validateGuestCommon(input, [
    "name",
    "slug",
    "attendance",
    "guestCount",
    "website",
  ]);
  if (!common.ok) return common;
  if (
    typeof input.attendance !== "string" ||
    !(ATTENDANCE_VALUES as readonly string[]).includes(input.attendance)
  ) {
    return {
      ok: false,
      error: `attendance must be one of ${ATTENDANCE_VALUES.join(", ")}`,
    };
  }
  // Templates do not collect a guest count yet and `rsvp` has no column for
  // it; validate it if a future form sends one, but do not store it.
  if (input.guestCount !== undefined) {
    if (
      typeof input.guestCount !== "number" ||
      !Number.isInteger(input.guestCount) ||
      input.guestCount < 1 ||
      input.guestCount > MAX_GUEST_COUNT
    ) {
      return {
        ok: false,
        error: `guestCount must be an integer between 1 and ${MAX_GUEST_COUNT}`,
      };
    }
  }
  return {
    ok: true,
    value: { name: common.name, slug: common.slug, attendance: input.attendance },
  };
}

export function validateWishInput(
  input: Record<string, unknown>
): { ok: true; value: WishInput } | { ok: false; error: string } {
  const common = validateGuestCommon(input, ["name", "slug", "message", "website"]);
  if (!common.ok) return common;
  if (typeof input.message !== "string" || input.message.trim() === "") {
    return { ok: false, error: "message is required" };
  }
  const message = input.message.trim();
  if (message.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      error: `message must be at most ${MAX_MESSAGE_LENGTH} characters`,
    };
  }
  return { ok: true, value: { name: common.name, slug: common.slug, message } };
}
