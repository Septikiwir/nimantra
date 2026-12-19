import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  ORDER_COLUMNS,
  ORDER_COLUMNS_GATEWAY,
  ORDER_COLUMNS_LEGACY,
  ORDER_COLUMNS_PROMO,
  orderPayload,
} from "@/lib/server-credit";
import { isMissingCreditSchema } from "@/lib/vendor-credit";
import { isMissingPromoSchema } from "@/lib/server-promo";

/** Daftar order untuk admin utama, filter status pembayaran. */
export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "pending";
  const allowed = ["pending", "paid", "rejected", "cancelled", "expired", "refunded", "all"];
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
  let data: Record<string, unknown>[] | null = null;
  let error: { code?: string; message: string } | null = null;
  for (const columns of [ORDER_COLUMNS_PROMO, ORDER_COLUMNS_GATEWAY, ORDER_COLUMNS, ORDER_COLUMNS_LEGACY]) {
    const result = (await buildQuery(columns)) as unknown as {
      data: Record<string, unknown>[] | null;
      error: { code?: string; message: string } | null;
    };
    data = result.data;
    error = result.error;
    if (!error) break;
    if (!isMissingCreditSchema(error) && !isMissingPromoSchema(error)) break;
  }
  if (error) {
    if (isMissingCreditSchema(error) || isMissingPromoSchema(error)) {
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
