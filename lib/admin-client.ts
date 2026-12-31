import { authHeaders } from "@/lib/client-auth";

/** Authenticated fetch for admin read APIs (server verifies the token). */
export async function adminFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { ...(await authHeaders()), ...(init.headers || {}) },
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!response.ok) {
    const error = new Error(body?.error || `Permintaan gagal (${response.status})`) as Error & {
      body?: unknown;
      status?: number;
    };
    error.body = body;
    error.status = response.status;
    throw error;
  }
  return body as T;
}
