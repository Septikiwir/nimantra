import { NextResponse } from "next/server";
import { requireInternalStaff, requireSuperAdmin } from "@/lib/server-auth";
import { maskWhatsapp } from "@/lib/workspace-access";
import { isOperator } from "@/lib/account-access";
import { LEAD_OUTCOMES, LEAD_STATUSES, validateManualLeadInput, type LeadKind } from "@/lib/lead-validation";

/**
 * Lead submissions inbox. Operator boleh membaca untuk support
 * (WhatsApp tersamar); ubah status/hapus/undang tetap admin utama.
 */
export async function GET(request: Request) {
  const auth = await requireInternalStaff(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let { data, error }: {
    data: Record<string, unknown>[] | null;
    error: { code?: string; message: string } | null;
  } = await auth.supabase
    .from("lead_submissions")
    .select("id, kind, status, name, whatsapp, source, payload, created_at, converted_account_id, converted_at")
    .order("created_at", { ascending: false })
    .limit(500) as unknown as {
      data: Record<string, unknown>[] | null;
      error: { code?: string; message: string } | null;
    };
  if (error && /converted_/.test(error.message || "")) {
    ({ data, error } = await auth.supabase
      .from("lead_submissions")
      .select("id, kind, status, name, whatsapp, source, payload, created_at")
      .order("created_at", { ascending: false })
      .limit(500)) as unknown as {
        data: Record<string, unknown>[] | null;
        error: { code?: string; message: string } | null;
      };
  }
  if (error) {
    console.error("[admin/leads] list failed:", error.message);
    const missing = error.code === "42P01" || /lead_submissions/.test(error.message);
    return NextResponse.json(
      {
        error: missing
          ? "Tabel lead_submissions belum ada. Jalankan supabase/lead_submissions.sql di Supabase SQL Editor."
          : "Gagal memuat kiriman masuk",
        setupRequired: missing,
      },
      { status: missing ? 503 : 500 }
    );
  }
  const leads = (data ?? []).map((lead) =>
    isOperator(auth.account)
      ? { ...lead, whatsapp: maskWhatsapp(String(lead.whatsapp || "")) }
      : lead
  );
  return NextResponse.json({ leads, readOnly: isOperator(auth.account), truncated: leads.length >= 500 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { id, status } = (body ?? {}) as { id?: unknown; status?: unknown };
  if (
    typeof id !== "string" || !id ||
    typeof status !== "string" ||
    !(LEAD_STATUSES as readonly string[]).includes(status)
  ) {
    return NextResponse.json({ error: "id/status tidak valid" }, { status: 400 });
  }
  const { data: existing, error: lookupError } = await auth.supabase
    .from("lead_submissions").select("kind").eq("id", id).maybeSingle();
  if (lookupError) return NextResponse.json({ error: "Gagal memperbarui status" }, { status: 500 });
  if (!existing) return NextResponse.json({ error: "Kiriman tidak ditemukan" }, { status: 404 });
  const allowed = ["baru", "dihubungi", ...(LEAD_OUTCOMES[existing.kind as LeadKind] ?? [])];
  if (!allowed.includes(status)) {
    return NextResponse.json({ error: "Tahap tidak sesuai jenis kiriman" }, { status: 400 });
  }
  const { data: updated, error } = await auth.supabase
    .from("lead_submissions")
    .update({ status })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("[admin/leads] update failed:", error.message);
    return NextResponse.json({ error: "Gagal memperbarui status" }, { status: 500 });
  }
  if (!updated?.length) return NextResponse.json({ error: "Kiriman tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { id } = (body ?? {}) as { id?: unknown };
  if (typeof id !== "string" || !id) {
    return NextResponse.json({ error: "id tidak valid" }, { status: 400 });
  }
  const { data: deleted, error } = await auth.supabase.from("lead_submissions").delete().eq("id", id).select("id");
  if (!error && !deleted?.length) return NextResponse.json({ error: "Kiriman tidak ditemukan" }, { status: 404 });
  if (error) {
    console.error("[admin/leads] delete failed:", error.message);
    return NextResponse.json({ error: "Gagal menghapus kiriman" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}

/**
 * Tambah lead manual dari chat WhatsApp langsung. Hanya admin utama,
 * sama seperti ubah status/hapus. Card langsung masuk tahap Dihubungi
 * karena orangnya sudah chat duluan. Sumber "whatsapp" tidak dikunci
 * constraint database (kolom source teks bebas), jadi tanpa SQL baru.
 */
export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Data lead tidak valid" }, { status: 400 });
  }
  const parsed = validateManualLeadInput(body as Record<string, unknown>);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const lead = parsed.value;

  const { data: duplicate, error: duplicateError } = await auth.supabase
    .from("lead_submissions")
    .select("id, kind, status, name, whatsapp, source, payload, created_at")
    .eq("whatsapp", lead.whatsapp)
    .in("status", ["baru", "dihubungi"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (duplicateError) {
    console.error("[admin/leads] duplicate check failed:", duplicateError.message);
    return NextResponse.json({ error: "Gagal memeriksa duplikat lead" }, { status: 500 });
  }
  if (duplicate) {
    return NextResponse.json(
      {
        error: "Nomor WhatsApp ini sudah ada di lead yang masih terbuka. Buka card lamanya agar tidak dobel.",
        duplicate,
      },
      { status: 409 }
    );
  }

  const { data: created, error } = await auth.supabase
    .from("lead_submissions")
    .insert({
      kind: lead.kind,
      status: "dihubungi",
      name: lead.name,
      whatsapp: lead.whatsapp,
      source: lead.source,
      payload: lead.payload,
    })
    .select("id, kind, status, name, whatsapp, source, payload, created_at")
    .single();
  if (error) {
    console.error("[admin/leads] manual create failed:", error.message);
    return NextResponse.json({ error: "Gagal menambah lead" }, { status: 500 });
  }
  return NextResponse.json({ lead: created }, { status: 201 });
}
