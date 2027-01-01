import { NextResponse } from "next/server";
import { draftMode } from "next/headers";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "@/lib/landing-content";
import { indexingChangeError } from "@/lib/article-seo";
import { adatCanonicalManualError, pageIndexingChangeError } from "@/lib/page-seo";
import { googleAnalyticsIdError } from "@/lib/google-analytics";
import { buildServerSeoScoreAudit } from "@/lib/seo-score-server";

// 400 KB: dokumen CMS kini juga memuat demoMedia 27 tema (URL galeri/kisah per tema).
const MAX_BODY_BYTES = 400_000;

function isStage9TableMissing(message: string) {
  return (
    /(landing_content_drafts|landing_content_revisions)/i.test(message) &&
    /(does not exist|schema cache|relation)/i.test(message)
  );
}

export async function GET(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { data, error } = await auth.supabase
    .from("landing_content_drafts")
    .select("content, updated_at, updated_by_email, updated_by_role")
    .eq("id", "main")
    .maybeSingle();

  if (error) {
    if (isStage9TableMissing(error.message)) {
      return NextResponse.json({
        hasDraft: false,
        data: null,
        setupRequired: true,
      });
    }
    console.error("[admin/landing/draft] read failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat draf konten" }, { status: 500 });
  }

  return NextResponse.json({
    hasDraft: Boolean(data),
    data: data ? normalizeLandingContent(data.content) : null,
    updatedAt: data?.updated_at ?? null,
    updatedByEmail: data?.updated_by_email ?? null,
    updatedByRole: data?.updated_by_role ?? null,
    setupRequired: false,
  });
}

export async function PUT(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Draf konten terlalu besar" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid" }, { status: 400 });
  }

  const gaError = googleAnalyticsIdError(body);
  if (gaError) {
    return NextResponse.json({ error: gaError }, { status: 400 });
  }
  const canonicalError = adatCanonicalManualError(body);
  if (canonicalError) {
    return NextResponse.json({ error: canonicalError }, { status: 400 });
  }
  const content = normalizeLandingContent(body);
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
      indexingChangeError(auth.account.role, baseline.blog.articles, content.blog.articles) ??
      pageIndexingChangeError(auth.account.role, baseline, content);
    if (indexingError) {
      return NextResponse.json({ error: indexingError }, { status: 403 });
    }
  }
  const now = new Date().toISOString();
  // Penilaian yang sama dengan publish, disimpan bersama draf;
  // normalisasi saat baca membuangnya dari konten tampil.
  const seoScoreAudit = await buildServerSeoScoreAudit(content, body).catch(
    () => null
  );
  const { data, error } = await auth.supabase
    .from("landing_content_drafts")
    .upsert({
      id: "main",
      content: seoScoreAudit ? { ...content, seoScoreAudit } : content,
      updated_at: now,
      updated_by_id: auth.account.user_id,
      updated_by_email: auth.account.email,
      updated_by_role: auth.account.role,
    })
    .select("updated_at")
    .single();

  if (error) {
    if (isStage9TableMissing(error.message)) {
      return NextResponse.json(
        {
          error:
            "Tabel draf CMS belum dibuat. Jalankan SQL di supabase/stage9_cms_revisions_and_inquiry.sql pada Supabase SQL Editor.",
          setupRequired: true,
        },
        { status: 409 }
      );
    }
    console.error("[admin/landing/draft] save failed:", error.message);
    return NextResponse.json({ error: "Gagal menyimpan draf konten" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    hasDraft: true,
    data: content,
    updatedAt: data?.updated_at ?? now,
    updatedByEmail: auth.account.email,
    seoScoreAudit,
  });
}

export async function DELETE(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { error } = await auth.supabase
    .from("landing_content_drafts")
    .delete()
    .eq("id", "main");

  if (error && !isStage9TableMissing(error.message)) {
    console.error("[admin/landing/draft] delete failed:", error.message);
    return NextResponse.json({ error: "Gagal membuang draf konten" }, { status: 500 });
  }

  try {
    const dm = await draftMode();
    dm.disable();
  } catch {
    // Ignore when draft cookie header isn't writable in direct test invocations.
  }

  return NextResponse.json({ ok: true, hasDraft: false });
}
