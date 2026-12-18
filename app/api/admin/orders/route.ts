import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  ORDER_COLUMNS,
  ORDER_COLUMNS_LEGACY,
  orderPayload,
} from "@/lib/server-credit";
import { isMissingCreditSchema } from "@/lib/vendor-credit";

/** Daftar order untuk admin utama, filter status pembayaran. */
export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "pending";
  const allowed = ["pending", "paid", "rejected", "cancelled", "expired", "all"];
  if (!allowed.includes(status)) {
    return NextResponse.json({ error: "Filter status tidak valid" }, { status: 400 });
  }

  const buildQuery = (columns: string) => {
    let query = auth.supabase
      .from("orders")
      .select(columns)
      .order("created_at", { ascending: false })
      .limit(100);
    if (status !== "all") query = query.eq("payment_status", status);
    return query;
  };
  let { data, error }: {
    data: Record<string, unknown>[] | null;
    error: { code?: string; message: string } | null;
  } = (await buildQuery(ORDER_COLUMNS)) as unknown as {
    data: Record<string, unknown>[] | null;
    error: { code?: string; message: string } | null;
  };
  if (error && isMissingCreditSchema(error)) {
    ({ data, error } = (await buildQuery(ORDER_COLUMNS_LEGACY)) as unknown as {
      data: Record<string, unknown>[] | null;
      error: { code?: string; message: string } | null;
    });
  }
  if (error) {
    if (isMissingCreditSchema(error)) {
      return NextResponse.json({ orders: [], creditSchemaMissing: true });
    }
    console.error("[admin-orders] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat order" }, { status: 500 });
  }

  // Lampirkan identitas pembeli agar admin utama tidak menebak akun.
  const rows = (data || []) as Record<string, unknown>[];
  const accountIds = [...new Set(rows.map((r) => String(r.account_id)))];
  const buyers = new Map<string, Record<string, unknown>>();
  if (accountIds.length > 0) {
    const { data: accounts } = await auth.supabase
      .from("accounts")
      .select("user_id, email, display_name, business_name, whatsapp")
      .in("user_id", accountIds);
    for (const account of accounts || []) {
      buyers.set(String(account.user_id), account as Record<string, unknown>);
    }
  }

  return NextResponse.json({
    orders: rows.map((row) => ({
      ...orderPayload(row),
      buyer: buyers.get(String(row.account_id))
        ? {
            email: buyers.get(String(row.account_id))?.email,
            displayName: buyers.get(String(row.account_id))?.display_name,
            businessName: buyers.get(String(row.account_id))?.business_name,
            whatsapp: buyers.get(String(row.account_id))?.whatsapp,
          }
        : null,
    })),
  });
}
