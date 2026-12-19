import { supabase } from "@/lib/supabase";
import { workspaceHeaders } from "@/lib/workspace-client";

/**
 * Headers for calling the admin mutation APIs. The server verifies the
 * Supabase Auth access token on every request, so admin fetches must send
 * the current session token.
 */
export async function authHeaders(
  extra: Record<string, string> = {}
): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Sesi login berakhir. Silakan login kembali.");
  }

  return {
    ...extra,
    Authorization: `Bearer ${session.access_token}`,
    // Konteks workspace/impersonasi selalu dari penyimpanan sesi
    // browser dan divalidasi ulang server setiap request.
    ...workspaceHeaders(),
  };
}
