import { parseSignupIntent, type SignupIntent } from "@/lib/onboarding";
import { destinationForRole } from "@/lib/dashboard-routes";
import { supabase } from "@/lib/supabase";
import { WORKSPACE_CHANGED_EVENT, workspaceHeaders } from "@/lib/workspace-client";

export type ClientAccount = {
  userId: string;
  email: string;
  displayName: string;
  accountKind: "personal" | "vendor" | null;
  role: "super_admin" | "operator" | "website_admin" | "member";
  status: "pending_onboarding" | "pending_payment" | "active" | "suspended";
  trialState: string;
  currentPlanCode: string | null;
  planExpiresAt: string | null;
  quotaOverride: number | null;
  whatsapp: string | null;
  businessName: string | null;
  serviceCity: string | null;
  signupIntent: string | null;
  legacy: boolean;
};

export type WorkspaceContextPayload = {
  ownerId: string;
  role: string;
  isOwnWorkspace: boolean;
  ownerKind: string | null;
  ownerPlanCode: string | null;
};

export type AccountOverviewPayload = {
  account: ClientAccount;
  workspace: WorkspaceContextPayload | null;
  impersonation: { targetId: string; expiresAt: string } | null;
  credit: { available: number; nextExpiryAt: string | null } | null;
};

const ACCOUNT_CACHE_TTL_MS = 15_000;
let cachedOverview: { key: string; value: AccountOverviewPayload; expiresAt: number } | null = null;
const inflightOverview = new Map<string, Promise<AccountOverviewPayload>>();
let workspaceListenerBound = false;

export function invalidateAccountCache() {
  cachedOverview = null;
  inflightOverview.clear();
}

function ensureWorkspaceListener() {
  if (workspaceListenerBound || typeof window === "undefined") return;
  workspaceListenerBound = true;
  window.addEventListener(WORKSPACE_CHANGED_EVENT, () => {
    invalidateAccountCache();
  });
}

async function accountRequest(path: string, init: RequestInit = {}): Promise<ClientAccount> {
  invalidateAccountCache();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Sesi login berakhir. Silakan login kembali.");
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${session.access_token}`,
      ...workspaceHeaders(),
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.account) {
    throw new Error(payload?.error || "Gagal memeriksa akun");
  }
  return payload.account as ClientAccount;
}

/**
 * Ambil profil akun + konteks workspace + kredit dari `/api/account/me`
 * dengan deduplikasi in-flight + cache singkat (15s) agar pemanggilan
 * bersamaan oleh Layout, Home, dan Workspace tidak memicu 3 roundtrip DB.
 */
export async function fetchAccountOverview(options: {
  accessToken?: string;
  fresh?: boolean;
} = {}): Promise<AccountOverviewPayload> {
  ensureWorkspaceListener();
  let token = options.accessToken;
  if (!token) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    token = session?.access_token;
  }
  if (!token) throw new Error("Sesi login berakhir. Silakan login kembali.");

  const wsHeaders = workspaceHeaders();
  const cacheKey = `${token.slice(-24)}|${wsHeaders["x-ulemika-workspace"] || ""}|${wsHeaders["x-ulemika-impersonation"] || ""}`;
  const now = Date.now();
  if (!options.fresh && cachedOverview && cachedOverview.key === cacheKey && cachedOverview.expiresAt > now) {
    return cachedOverview.value;
  }
  if (!options.fresh) {
    const pending = inflightOverview.get(cacheKey);
    if (pending) return pending;
  }

  const reqPromise = (async () => {
    const response = await fetch("/api/account/me", {
      headers: {
        Authorization: `Bearer ${token}`,
        ...wsHeaders,
      },
      cache: "no-store",
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.account) {
      throw new Error(payload?.error || "Gagal memeriksa akun");
    }
    const result: AccountOverviewPayload = {
      account: payload.account as ClientAccount,
      workspace: (payload.workspace ?? null) as WorkspaceContextPayload | null,
      impersonation: payload.impersonation
        ? {
            targetId: String(payload.impersonation.targetId),
            expiresAt: String(payload.impersonation.expiresAt),
          }
        : null,
      credit: payload.credit
        ? {
            available: payload.credit.available ?? 0,
            nextExpiryAt: payload.credit.nextExpiryAt ?? null,
          }
        : null,
    };
    cachedOverview = {
      key: cacheKey,
      value: result,
      expiresAt: Date.now() + ACCOUNT_CACHE_TTL_MS,
    };
    return result;
  })();

  inflightOverview.set(cacheKey, reqPromise);
  try {
    return await reqPromise;
  } finally {
    if (inflightOverview.get(cacheKey) === reqPromise) {
      inflightOverview.delete(cacheKey);
    }
  }
}

/** Buat baris member pending bila login baru; akun lama tidak berubah. */
export function provisionAccount(): Promise<ClientAccount> {
  return accountRequest("/api/account/provision", { method: "POST" });
}

export async function fetchMyAccount(options: { fresh?: boolean } = {}): Promise<ClientAccount> {
  const overview = await fetchAccountOverview(options);
  return overview.account;
}

export function submitOnboarding(body: Record<string, unknown>): Promise<ClientAccount> {
  return accountRequest("/api/account/onboarding", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Tujuan setelah login berdasarkan status akun di server. */
export function destinationForAccount(
  account: ClientAccount,
  intent?: SignupIntent | null
): string {
  return destinationForRole(account.role, account.status, intent);
}

export function intentFromLocation(): SignupIntent | null {
  if (typeof window === "undefined") return null;
  return parseSignupIntent(new URLSearchParams(window.location.search).get("intent"));
}

/** Konteks workspace efektif dari server (berbagi cache `/api/account/me`). */
export async function fetchWorkspaceContext(): Promise<{
  workspace: WorkspaceContextPayload | null;
  impersonation: { targetId: string; expiresAt: string } | null;
}> {
  try {
    const overview = await fetchAccountOverview();
    return {
      workspace: overview.workspace,
      impersonation: overview.impersonation,
    };
  } catch {
    return { workspace: null, impersonation: null };
  }
}
