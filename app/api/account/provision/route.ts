import { NextResponse } from "next/server";
import { publicSignupEnabled } from "@/lib/onboarding";
import {
  accountPayload,
  fetchAccountRow,
  hasSuperAdmin,
  toAccountRecord,
  verifyAuthUser,
} from "@/lib/server-auth";

/**
 * Buat baris accounts untuk login baru (Google/email). Idempotent dan
 * selalu member + pending_onboarding: browser tidak bisa mengirim role,
 * plan, atau status. Akun lama dikembalikan apa adanya.
 */
export async function POST(request: Request) {
  const auth = await verifyAuthUser(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { supabase, user } = auth;

  const existing = await fetchAccountRow(supabase, user.id);
  if (existing.error) {
    console.error("[provision] account lookup failed:", existing.error.message);
    return NextResponse.json({ error: "Gagal memeriksa akun" }, { status: 500 });
  }
  if (existing.data) {
    return NextResponse.json({
      account: accountPayload(
        toAccountRecord(existing.data as Record<string, unknown>, user.email)
      ),
      created: false,
    });
  }

  // Sebelum backfill super admin, akun lama adalah admin utama transisi;
  // jangan kunci mereka menjadi member pending.
  const superAdminExists = await hasSuperAdmin(supabase);
  if (superAdminExists === null) {
    return NextResponse.json({ error: "Gagal memeriksa akun" }, { status: 500 });
  }
  if (!superAdminExists) {
    return NextResponse.json({
      account: accountPayload({
        user_id: user.id,
        email: user.email,
        display_name: user.displayName,
        account_kind: null,
        role: "super_admin",
        status: "active",
        trial_state: "available",
        current_plan_code: null,
        plan_expires_at: null,
        quota_override: null,
        legacy: true,
      }),
      created: false,
    });
  }

  if (!publicSignupEnabled()) {
    return NextResponse.json(
      { error: "Pendaftaran akun baru belum dibuka" },
      { status: 403 }
    );
  }

  const { error: insertError } = await supabase.from("accounts").upsert(
    {
      user_id: user.id,
      email: user.email,
      display_name: user.displayName.slice(0, 80),
      account_kind: null,
      role: "member",
      status: "pending_onboarding",
      auth_provider: user.provider === "google" ? "google" : "email",
      trial_state: "available",
    },
    { onConflict: "user_id", ignoreDuplicates: true }
  );
  if (insertError) {
    console.error("[provision] insert failed:", insertError.message);
    return NextResponse.json({ error: "Gagal membuat akun" }, { status: 500 });
  }

  const created = await fetchAccountRow(supabase, user.id);
  if (created.error || !created.data) {
    return NextResponse.json({ error: "Gagal membuat akun" }, { status: 500 });
  }
  return NextResponse.json({
    account: accountPayload(
      toAccountRecord(created.data as Record<string, unknown>, user.email)
    ),
    created: true,
  });
}
