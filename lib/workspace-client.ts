/**
 * Pilihan workspace + token impersonasi di browser.
 *
 * - Workspace terpilih disimpan localStorage (hanya owner id; server
 *   memvalidasi membership setiap request, pilihan palsu ditolak).
 * - Token impersonasi HANYA sessionStorage (hilang saat tab ditutup),
 *   dikirim lewat header, tidak pernah di URL/log. Banner wajib
 *   tampil selama token ada.
 */

export const WORKSPACE_STORAGE_KEY = "nimantra-workspace-owner";
export const IMPERSONATION_STORAGE_KEY = "nimantra-impersonation";
export const WORKSPACE_CHANGED_EVENT = "nimantra-workspace-changed";

export type ImpersonationSession = {
  token: string;
  targetId: string;
  targetLabel: string;
  expiresAt: string;
  reason: string;
};

export function getSelectedWorkspace(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSelectedWorkspace(ownerId: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (ownerId) window.localStorage.setItem(WORKSPACE_STORAGE_KEY, ownerId);
    else window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // Storage tidak tersedia: workspace sendiri tetap default server.
  }
  window.dispatchEvent(new Event(WORKSPACE_CHANGED_EVENT));
}

export function getImpersonationSession(): ImpersonationSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(IMPERSONATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImpersonationSession;
    if (!parsed?.token || new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(IMPERSONATION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setImpersonationSession(session: ImpersonationSession | null) {
  if (typeof window === "undefined") return;
  try {
    if (session) {
      window.sessionStorage.setItem(IMPERSONATION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.sessionStorage.removeItem(IMPERSONATION_STORAGE_KEY);
    }
  } catch {
    // Tanpa sessionStorage impersonasi tidak bisa dipertahankan antar halaman.
  }
  window.dispatchEvent(new Event(WORKSPACE_CHANGED_EVENT));
}

/**
 * Bersihkan konteks workspace + impersonasi. Wajib dipanggil di
 * setiap sign-out dan pergantian sesi agar akun berikutnya di
 * browser yang sama tidak mewarisi workspace/label target akun
 * sebelumnya (lockout loop + kebocoran label).
 */
export function clearWorkspaceContext() {
  setImpersonationSession(null);
  setSelectedWorkspace(null);
}

/** Header konteks untuk semua fetch admin terautentikasi. */
export function workspaceHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const impersonation = getImpersonationSession();
  if (impersonation) {
    headers["x-nimantra-impersonation"] = impersonation.token;
    return headers;
  }
  const workspace = getSelectedWorkspace();
  if (workspace) headers["x-nimantra-workspace"] = workspace;
  return headers;
}
