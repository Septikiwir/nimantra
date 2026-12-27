import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "@/lib/landing-content";

/**
 * CMS storage for the landing page: one JSON document in `landing_content`
 * (id = 'main'). Reads/writes require a verified admin token and go through
 * the service role, following the existing admin API pattern. The public
 * landing page reads the same row with the anon key (RLS allows anon SELECT
 * only) and falls back to dummy defaults when the table/row is missing.
 *
 * One-time setup SQL lives in supabase/landing_content.sql.
 */

const MAX_BODY_BYTES = 200_000;

function tableMissing(message: string) {
  return /landing_content/.test(message) && /(does not exist|schema cache|relation)/i.test(message);
}

export async function GET(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { data, error } = await auth.supabase
    .from("landing_content")
    .select("content, updated_at")
    .eq("id", "main")
    .maybeSingle();

  if (error) {
    if (tableMissing(error.message)) {
      return NextResponse.json({
        data: DEFAULT_LANDING_CONTENT,
        saved: false,
        setupRequired: true,
      });
    }
    console.error("[admin/landing] read failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat konten landing" }, { status: 500 });
  }

  return NextResponse.json({
    data: data ? normalizeLandingContent(data.content) : DEFAULT_LANDING_CONTENT,
    saved: Boolean(data),
    setupRequired: false,
    updatedAt: data?.updated_at ?? null,
  });
}

export async function PUT(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Konten terlalu besar" }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Body harus berupa JSON" }, { status: 400 });
  }

  const content = normalizeLandingContent(body);
  const { data, error } = await auth.supabase
    .from("landing_content")
    .upsert({ id: "main", content, updated_at: new Date().toISOString() })
    .select("updated_at")
    .single();

  if (error) {
    if (tableMissing(error.message)) {
      return NextResponse.json(
        {
          error:
            "Tabel landing_content belum dibuat. Jalankan SQL di supabase/landing_content.sql pada Supabase SQL Editor, lalu simpan lagi.",
          setupRequired: true,
        },
        { status: 409 }
      );
    }
    console.error("[admin/landing] save failed:", error.message);
    return NextResponse.json({ error: "Gagal menyimpan konten landing" }, { status: 500 });
  }

  revalidateTag("landing-content", "max");
  return NextResponse.json({ data: content, saved: true, updatedAt: data.updated_at });
}
