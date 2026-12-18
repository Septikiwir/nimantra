import { NextResponse } from "next/server";
import { buildAccountsCsv, parseAdminListFilters, searchOrFilter } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";

const EXPORT_LIMIT = 5000;
const EXPORT_COLUMNS =
  "user_id, email, display_name, account_kind, role, status, trial_state, current_plan_code, whatsapp, business_name, service_city, signup_intent, created_at";

/**
 * Ekspor daftar akun CSV, khusus admin utama, mengikuti filter yang sama
 * dengan daftar. Sel dinetralkan dari formula spreadsheet dan ekspornya
 * sendiri tercatat di audit log (siapa, kapan, filter, jumlah baris).
 */
export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const parsed = parseAdminListFilters(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { search, kind, status, role, trial } = parsed.value;

  let query = auth.supabase
    .from("accounts")
    .select(EXPORT_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(EXPORT_LIMIT);
  if (kind !== "all") query = query.eq("account_kind", kind);
  if (status !== "all") query = query.eq("status", status);
  if (role !== "all") query = query.eq("role", role);
  if (trial !== "all") query = query.eq("trial_state", trial);
  if (search) {
    query = query.or(
      searchOrFilter(search, ["email", "display_name", "business_name", "whatsapp"])
    );
  }
  const { data, error } = await query;
  if (error) {
    console.error("[admin-users] export failed:", error.message);
    return NextResponse.json({ error: "Gagal mengekspor akun" }, { status: 500 });
  }
  const rows = (data || []) as unknown as Record<string, unknown>[];

  const { error: auditError } = await auth.supabase.from("account_audit_log").insert([
    {
      actor_id: auth.userId,
      account_id: auth.userId,
      action: "accounts_exported",
      after: {
        rows: rows.length,
        truncated: rows.length >= EXPORT_LIMIT,
        filters: { search, kind, status, role, trial },
      },
    },
  ]);
  if (auditError) {
    // Ekspor PII tidak boleh lolos tanpa jejak audit.
    console.error("[admin-users] export audit failed:", auditError.message);
    return NextResponse.json(
      { error: "Ekspor dibatalkan karena audit log gagal dicatat" },
      { status: 500 }
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(buildAccountsCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nimantra-akun-${stamp}.csv"`,
      "Cache-Control": "no-store",
      "X-Export-Rows": String(rows.length),
      "X-Export-Truncated": rows.length >= EXPORT_LIMIT ? "1" : "0",
    },
  });
}
