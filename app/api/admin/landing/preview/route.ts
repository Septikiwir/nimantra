import { NextResponse } from "next/server";
import { draftMode } from "next/headers";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "@/lib/landing-content";
import { indexingChangeError } from "@/lib/article-seo";
import { adatCanonicalManualError, pageIndexingChangeError } from "@/lib/page-seo";
import { normalizePreviewPath } from "@/lib/landing-versions";

// 400 KB: dokumen CMS kini juga memuat demoMedia 27 tema (URL galeri/kisah per tema).
const MAX_BODY_BYTES = 400_000;

function isDraftTableMissing(message: string) {
  return (
    /landing_content_drafts/i.test(message) &&
    /(does not exist|schema cache|relation)/i.test(message)
  );
}

/**
 * Keluar dari mode pratinjau tanpa membuka halaman privat. Aman tanpa auth
 * karena hanya mematikan cookie `__prerender_bypass` dan mengarahkan balik ke path publik/admin yang aman.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("disable") === "1") {
    const dm = await draftMode();
    dm.disable();
    const rawNext = searchParams.get("next") || "";
    const target =
      rawNext === "/admin/landing" || rawNext.startsWith("/admin/landing?")
        ? rawNext
        : normalizePreviewPath(rawNext);
    return NextResponse.redirect(new URL(target, request.url));
  }
  return NextResponse.json({ error: "Gunakan POST untuk membuka pratinjau." }, { status: 405 });
}

export async function POST(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Konten pratinjau terlalu besar" }, { status: 413 });
  }

  let body: { content?: unknown; path?: unknown } = {};
  if (raw) {
    try {
      body = JSON.parse(raw) as { content?: unknown; path?: unknown };
    } catch {
      return NextResponse.json({ error: "Format JSON tidak valid" }, { status: 400 });
    }
  }

  if (body.content !== undefined) {
    const canonicalError = adatCanonicalManualError(body.content);
    if (canonicalError) {
      return NextResponse.json({ error: canonicalError }, { status: 400 });
    }
    const normalized = normalizeLandingContent(body.content);
    if (auth.account.role !== "super_admin") {
      const [draftRow, publishedRow] = await Promise.all([
        auth.supabase
          .from("landing_content_drafts")
          .select("content")
          .eq("id", "main")
          .maybeSingle(),
        auth.supabase
          .from("landing_content")
          .select("content")
          .eq("id", "main")
          .maybeSingle(),
      ]);
      const baseline = draftRow.data?.content
        ? normalizeLandingContent(draftRow.data.content)
        : publishedRow.data?.content
          ? normalizeLandingContent(publishedRow.data.content)
          : DEFAULT_LANDING_CONTENT;
      const indexingError =
        indexingChangeError(auth.account.role, baseline.blog.articles, normalized.blog.articles) ??
        pageIndexingChangeError(auth.account.role, baseline, normalized);
      if (indexingError) {
        return NextResponse.json({ error: indexingError }, { status: 403 });
      }
    }
    const { error } = await auth.supabase.from("landing_content_drafts").upsert({
      id: "main",
      content: normalized,
      updated_at: new Date().toISOString(),
      updated_by_id: auth.account.user_id,
      updated_by_email: auth.account.email,
      updated_by_role: auth.account.role,
    });
    if (error) {
      if (isDraftTableMissing(error.message)) {
        return NextResponse.json(
          {
            error:
              "Tabel draf belum tersedia. Jalankan SQL di supabase/stage9_cms_revisions_and_inquiry.sql terlebih dahulu.",
            setupRequired: true,
          },
          { status: 409 }
        );
      }
      console.error("[admin/landing/preview] draft upsert failed:", error.message);
      return NextResponse.json({ error: "Gagal menyiapkan pratinjau draf" }, { status: 500 });
    }
  }

  const dm = await draftMode();
  dm.enable();

  const previewUrl = normalizePreviewPath(body.path);
  return NextResponse.json({
    ok: true,
    previewUrl,
  });
}
