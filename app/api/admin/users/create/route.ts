import { NextResponse } from "next/server";
import { validateCreateDirectUser } from "@/lib/admin-main";
import { requireSuperAdmin } from "@/lib/server-auth";
import { createDirectAccount } from "@/lib/server-invite";

/**
 * Buat akun pengguna langsung (email + kata sandi) dari halaman admin utama,
 * misalnya untuk membuat akun Admin Website atau Operator tanpa perlu menunggu
 * email konfirmasi undangan. Kata sandi tidak disimpan atau dicatat di audit.
 */
export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = await request.json().catch(() => null);
  const validated = validateCreateDirectUser(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const result = await createDirectAccount(
    auth.supabase,
    auth.userId,
    validated.value
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result, { status: result.idempotentReplay ? 200 : 201 });
}
