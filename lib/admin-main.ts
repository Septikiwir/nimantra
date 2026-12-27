import { isIdempotencyKey, isUuid } from "./vendor-credit.ts";
import { csvCell } from "./csv.ts";
import { ACCOUNT_ROLES, isAccountRole, type AccountRole } from "./plans.ts";

export { csvCell };

/**
 * Aturan admin utama Tahap 6 sebagai fungsi murni: pagination/filter
 * daftar akun, validasi aksi sensitif (trial, alih kepemilikan, undangan,
 * undang akun), corong konversi, dan ekspor CSV yang aman. Penegakan
 * atomiknya ada di RPC supabase/admin_main_stage6.sql; file ini menjaga
 * route jujur dan bisa dites tanpa database.
 */

export const ADMIN_PAGE_SIZES = [10, 25, 50, 100] as const;

export type AdminListFilters = {
  search: string;
  kind: "all" | "personal" | "vendor";
  status: "all" | "pending_onboarding" | "pending_payment" | "active" | "suspended";
  role: "all" | AccountRole;
  trial: "all" | "available" | "active" | "expired" | "upgraded" | "revoked";
  page: number;
  pageSize: number;
};

export function parseAdminListFilters(
  params: URLSearchParams
): { ok: true; value: AdminListFilters } | { ok: false; error: string } {
  const kind = params.get("kind") || "all";
  const status = params.get("status") || "all";
  const role = params.get("role") || "all";
  const trial = params.get("trial") || "all";
  if (!["all", "personal", "vendor"].includes(kind)) {
    return { ok: false, error: "Filter jenis tidak valid" };
  }
  if (
    !["all", "pending_onboarding", "pending_payment", "active", "suspended"].includes(status)
  ) {
    return { ok: false, error: "Filter status tidak valid" };
  }
  if (role !== "all" && !isAccountRole(role)) {
    return { ok: false, error: "Filter role tidak valid" };
  }
  if (!["all", "available", "active", "expired", "upgraded", "revoked"].includes(trial)) {
    return { ok: false, error: "Filter trial tidak valid" };
  }
  const pageRaw = Number(params.get("page") || "1");
  const pageSizeRaw = Number(params.get("pageSize") || "25");
  if (!Number.isInteger(pageRaw) || pageRaw < 1 || pageRaw > 10000) {
    return { ok: false, error: "Halaman tidak valid" };
  }
  if (!(ADMIN_PAGE_SIZES as readonly number[]).includes(pageSizeRaw)) {
    return { ok: false, error: "Ukuran halaman tidak valid" };
  }
  return {
    ok: true,
    value: {
      search: (params.get("q") || "").trim().slice(0, 80),
      kind: kind as AdminListFilters["kind"],
      status: status as AdminListFilters["status"],
      role: role as AdminListFilters["role"],
      trial: trial as AdminListFilters["trial"],
      page: pageRaw,
      pageSize: pageSizeRaw,
    },
  };
}

export function paginationMeta(total: number, page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return {
    total,
    page: Math.min(page, totalPages),
    pageSize,
    totalPages,
    from: total === 0 ? 0 : (Math.min(page, totalPages) - 1) * pageSize + 1,
    to: Math.min(total, Math.min(page, totalPages) * pageSize),
  };
}

/** Alasan wajib untuk setiap tindakan sensitif admin utama. */
export function validateSensitiveReason(
  body: unknown
): { ok: true; reason: string } | { ok: false; error: string } {
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length < 3) return { ok: false, error: "Alasan wajib diisi (minimal 3 karakter)" };
  if (reason.length > 500) return { ok: false, error: "Alasan maksimal 500 karakter" };
  return { ok: true, reason };
}

function bodyRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

export type TrialActionInput =
  | { action: "extend"; days: number; reason: string; idempotencyKey: string }
  | { action: "reset"; reason: string; idempotencyKey: string };

export function validateTrialAction(
  body: unknown
): { ok: true; value: TrialActionInput } | { ok: false; error: string } {
  const input = bodyRecord(body);
  const reason = validateSensitiveReason(body);
  if (!reason.ok) return reason;
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return { ok: false, error: "Kunci idempotensi tidak valid" };
  }
  if (input.action === "extend") {
    const days = input.days;
    if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > 30) {
      return { ok: false, error: "Perpanjangan trial harus 1-30 hari" };
    }
    return {
      ok: true,
      value: { action: "extend", days, reason: reason.reason, idempotencyKey: input.idempotencyKey },
    };
  }
  if (input.action === "reset") {
    return {
      ok: true,
      value: { action: "reset", reason: reason.reason, idempotencyKey: input.idempotencyKey },
    };
  }
  return { ok: false, error: "Aksi trial tidak valid" };
}

export type InvitationAdminActionInput =
  | { action: "activate" | "deactivate"; reason: string; idempotencyKey: string }
  | { action: "extend"; days: number; reason: string; idempotencyKey: string }
  | {
      action: "transfer";
      targetAccountId: string | null;
      targetEmail: string | null;
      reason: string;
      idempotencyKey: string;
    };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 254 || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

export function validateInvitationAdminAction(
  body: unknown
): { ok: true; value: InvitationAdminActionInput } | { ok: false; error: string } {
  const input = bodyRecord(body);
  const reason = validateSensitiveReason(body);
  if (!reason.ok) return reason;
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return { ok: false, error: "Kunci idempotensi tidak valid" };
  }
  const base = { reason: reason.reason, idempotencyKey: input.idempotencyKey };
  if (input.action === "activate" || input.action === "deactivate") {
    return { ok: true, value: { action: input.action, ...base } };
  }
  if (input.action === "extend") {
    const days = input.days;
    if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > 366) {
      return { ok: false, error: "Perpanjangan undangan harus 1-366 hari" };
    }
    return { ok: true, value: { action: "extend", days, ...base } };
  }
  if (input.action === "transfer") {
    const targetAccountId = isUuid(input.targetAccountId) ? input.targetAccountId : null;
    const targetEmail = normalizeEmail(input.targetEmail);
    if (!targetAccountId && !targetEmail) {
      return { ok: false, error: "Tujuan alih kepemilikan wajib berupa akun atau email terdaftar" };
    }
    return {
      ok: true,
      value: { action: "transfer", targetAccountId, targetEmail, ...base },
    };
  }
  return { ok: false, error: "Aksi undangan tidak valid" };
}

export type InviteAccountInput = {
  email: string;
  role: AccountRole;
  accountKind: "personal" | "vendor" | null;
  displayName: string;
  whatsapp: string | null;
  businessName: string | null;
  serviceCity: string | null;
  reason: string;
  idempotencyKey: string;
};

export function validateInviteAccount(
  body: unknown
): { ok: true; value: InviteAccountInput } | { ok: false; error: string } {
  const input = bodyRecord(body);
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, error: "Email undangan tidak valid" };
  const role: AccountRole =
    input.role === undefined || input.role === null || input.role === ""
      ? "member"
      : isAccountRole(input.role)
        ? input.role
        : ("invalid" as AccountRole);
  if (!(ACCOUNT_ROLES as readonly string[]).includes(role)) {
    return { ok: false, error: "Role akun tidak valid" };
  }
  let accountKind: "personal" | "vendor" | null = null;
  if (role === "member") {
    if (input.accountKind !== "personal" && input.accountKind !== "vendor") {
      return { ok: false, error: "Jenis akun tidak valid" };
    }
    accountKind = input.accountKind;
  }
  const reason = validateSensitiveReason(body);
  if (!reason.ok) return reason;
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return { ok: false, error: "Kunci idempotensi tidak valid" };
  }
  const text = (key: string, max: number) =>
    typeof input[key] === "string" ? (input[key] as string).trim().slice(0, max) : "";
  const whatsappRaw = text("whatsapp", 30).replace(/[^0-9]/g, "");
  const whatsapp = whatsappRaw
    ? whatsappRaw.startsWith("0")
      ? `62${whatsappRaw.slice(1)}`
      : whatsappRaw
    : null;
  if (whatsapp && (whatsapp.length < 9 || whatsapp.length > 15)) {
    return { ok: false, error: "Nomor WhatsApp tidak valid" };
  }
  return {
    ok: true,
    value: {
      email,
      role,
      accountKind,
      displayName: text("displayName", 80),
      whatsapp,
      businessName: text("businessName", 120) || null,
      serviceCity: text("serviceCity", 80) || null,
      reason: reason.reason,
      idempotencyKey: input.idempotencyKey,
    },
  };
}

export type CreateDirectUserInput = {
  email: string;
  role: AccountRole;
  accountKind: "personal" | "vendor" | null;
  displayName: string;
  password: string;
  reason: string;
  idempotencyKey: string;
};

export function validateCreateDirectUser(
  body: unknown
): { ok: true; value: CreateDirectUserInput } | { ok: false; error: string } {
  const input = bodyRecord(body);
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, error: "Email pengguna tidak valid" };
  if (!isAccountRole(input.role)) {
    return { ok: false, error: "Role pengguna tidak valid" };
  }
  let accountKind: "personal" | "vendor" | null = null;
  if (input.role === "member") {
    if (input.accountKind !== "personal" && input.accountKind !== "vendor") {
      return { ok: false, error: "Jenis akun member wajib dipilih (vendor/pribadi)" };
    }
    accountKind = input.accountKind;
  }
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 8 || password.length > 128) {
    return { ok: false, error: "Kata sandi minimal 8 karakter" };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { ok: false, error: "Kata sandi wajib mengandung huruf dan angka" };
  }
  const reason = validateSensitiveReason(body);
  if (!reason.ok) return reason;
  if (!isIdempotencyKey(input.idempotencyKey)) {
    return { ok: false, error: "Kunci idempotensi tidak valid" };
  }
  const displayName =
    typeof input.displayName === "string" ? input.displayName.trim().slice(0, 80) : "";
  return {
    ok: true,
    value: {
      email,
      role: input.role,
      accountKind,
      displayName,
      password,
      reason: reason.reason,
      idempotencyKey: input.idempotencyKey,
    },
  };
}

export type FunnelCounts = {
  registered: number;
  onboardingCompleted: number;
  trialStarted: number;
  trialActive: number;
  trialExpiredNotUpgraded: number;
  upgraded: number;
  paidOrders: number;
  pendingOrders: number;
  suspended: number;
};

export function funnelRates(counts: FunnelCounts) {
  const rate = (part: number, whole: number) =>
    whole <= 0 ? 0 : Math.round((part / whole) * 1000) / 10;
  return {
    onboardingRate: rate(counts.onboardingCompleted, counts.registered),
    trialRate: rate(counts.trialStarted, counts.onboardingCompleted),
    upgradeRate: rate(counts.upgraded, counts.trialStarted),
    overallRate: rate(counts.upgraded, counts.registered),
  };
}

export function buildAccountsCsv(rows: Record<string, unknown>[]): string {
  const headers = [
    "user_id", "email", "display_name", "account_kind", "role", "status",
    "trial_state", "current_plan_code", "whatsapp", "business_name",
    "service_city", "signup_intent", "created_at",
  ];
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => csvCell(row[h])).join(","));
  }
  // BOM agar Excel membaca UTF-8 (nama Indonesia) dengan benar.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** Trial dianggap habis untuk corong bila state expired atau undangan trial lewat. */
export function isTrialExpiredNotUpgraded(
  trialState: string,
  trialExpiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (trialState === "upgraded") return false;
  if (trialState === "expired") return true;
  if (trialState !== "active" || !trialExpiresAt) return false;
  const expiry = Date.parse(trialExpiresAt);
  return Number.isFinite(expiry) && expiry <= now.getTime();
}

/** Escape wildcard LIKE/ILIKE agar email a_b tidak cocok dengan aab. */
export function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

/**
 * Filter OR pencarian PostgREST yang aman untuk tanda kurung/koma:
 * nilai dikutip dan wildcard di-escape.
 */
export function searchOrFilter(search: string, columns: string[]): string {
  const pattern = `%${escapeIlike(search)}%`.replace(/"/g, '\\"');
  return columns.map((column) => `${column}.ilike."${pattern}"`).join(",");
}
