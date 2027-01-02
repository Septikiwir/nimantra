import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { isTemplateId } from "@/lib/templates";
import {
  RECORD_TOKEN_TTL_MS,
  createRecordToken,
  recordModeSecret,
} from "@/lib/record-mode";

/**
 * Token Mode Rekam demo (video promosi, Opsi A skrip lokal).
 *
 * Hanya admin utama. Token berumur 15 menit dan hanya sah untuk satu
 * tema; URL hasil dipakai skrip scripts/record-demo.mjs. Tanpa env
 * DEMO_RECORD_SECRET endpoint menjawab 503 jujur dan mode rekam tidak
 * pernah aktif, demo publik tetap menampilkan pill + floating WA.
 */
export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const secret = recordModeSecret();
  if (!secret) {
    return NextResponse.json(
      {
        error:
          "DEMO_RECORD_SECRET belum diatur di Vercel Production. Atur env itu lalu redeploy agar Mode Rekam bisa dipakai.",
      },
      { status: 503 }
    );
  }

  let theme = "";
  try {
    const body = (await request.json()) as { theme?: unknown };
    theme = typeof body.theme === "string" ? body.theme.toLowerCase() : "";
  } catch {
    theme = "";
  }
  if (!isTemplateId(theme)) {
    return NextResponse.json({ error: "Tema tidak dikenal" }, { status: 400 });
  }

  const token = createRecordToken(theme, secret);
  if (!token) {
    return NextResponse.json(
      { error: "Token rekam gagal dibuat" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    theme,
    token,
    path: `/demo/${theme}?rekam=${token}`,
    expiresInSeconds: Math.round(RECORD_TOKEN_TTL_MS / 1000),
  });
}
