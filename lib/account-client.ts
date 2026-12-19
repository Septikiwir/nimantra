import { parseSignupIntent, type SignupIntent } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import { workspaceHeaders } from "@/lib/workspace-client";

export type ClientAccount = {
  userId: string;
  email: string;
  displayName: string;
  accountKind: "personal" | "vendor" | null;
  role: "super_admin" | "operator" | "member";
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

async function accountRequest(path: string, init: RequestInit = {}): Promise<ClientAccount> {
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

/** Buat baris member pending bila login baru; akun lama tidak berubah. */
export function provisionAccount(): Promise<ClientAccount> {
  return accountRequest("/api/account/provision", { method: "POST" });
}

export function fetchMyAccount(): Promise<ClientAccount> {
  return accountRequest("/api/account/me");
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
  if (account.role === "member" && account.status === "pending_onboarding") {
    return intent ? `/onboarding?intent=${intent}` : "/onboarding";
  }
  return "/admin";
}

export function intentFromLocation(): SignupIntent | null {
  if (typeof window === "undefined") return null;
  return parseSignupIntent(new URLSearchParams(window.location.search).get("intent"));
}

export type WorkspaceContextPayload = {
  ownerId: string;
  role: string;
  isOwnWorkspace: boolean;
  ownerKind: string | null;
  ownerPlanCode: string | null;
};

/** Konteks workspace efektif dari server (untuk panel dashboard). */
export async function fetchWorkspaceContext(): Promise<{
  workspace: WorkspaceContextPayload | null;
  impersonation: { targetId: string; expiresAt: string } | null;
}> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) return { workspace: null, impersonation: null };
  const response = await fetch("/api/account/me", {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...workspaceHeaders(),
    },
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) return { workspace: null, impersonation: null };
  return {
    workspace: payload?.workspace ?? null,
    impersonation: payload?.impersonation ?? null,
  };
}
