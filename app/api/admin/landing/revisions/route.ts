import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "@/lib/landing-content";
import {
  indexingChangeError,
  stampArticleUpdatedAt,
} from "@/lib/article-seo";
import {
  adatCanonicalManualError,
  pageIndexingChangeError,
  stampAdatUpdatedAt,
} from "@/lib/page-seo";
import { buildServerSeoScoreAudit } from "@/lib/seo-score-server";
import { stripDemoMediaSource } from "@/lib/demo-media";

function isRevisionsTableMissing(message: string) {
  return (
    /landing_content_revisions/i.test(message) &&
    /(does not exist|schema cache|relation)/i.test(message)
  );
}

export async function GET(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { data, error } = await auth.supabase
    .from("landing_content_revisions")
    .select("id, actor_email, actor_role, action_type, section_summary, created_at")
    .eq("landing_id", "main")
    .order("created_at", { ascending: false })
    .limit(25);

  if (error) {
    if (isRevisionsTableMissing(error.message)) {
      return NextResponse.json({
        revisions: [],
        setupRequired: true,
      });
    }
    console.error("[admin/landing/revisions] list failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat riwayat versi CMS" }, { status: 500 });
  }

  return NextResponse.json({
    revisions: data ?? [],
    setupRequired: false,
  });
}

export async function POST(request: Request) {
  const auth = await requireWebsiteOrSuperAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = (await request.json().catch(() => null)) as { revisionId?: unknown } | null;
  const revisionId = typeof body?.revisionId === "string" ? body.revisionId.trim() : "";
  if (!revisionId) {
    return NextResponse.json({ error: "ID versi wajib diisi" }, { status: 400 });
  }

  const { data: targetRow, error: fetchError } = await auth.supabase
    .from("landing_content_revisions")
    .select("id, snapshot, created_at, section_summary")
    .eq("id", revisionId)
    .eq("landing_id", "main")
    .maybeSingle();

  if (fetchError) {
    if (isRevisionsTableMissing(fetchError.message)) {
      return NextResponse.json(
        {
          error:
            "Tabel riwayat versi belum dibuat. Jalankan SQL di supabase/stage9_cms_revisions_and_inquiry.sql.",
          setupRequired: true,
        },
        { status: 409 }
      );
    }
    console.error("[admin/landing/revisions] lookup failed:", fetchError.message);
    return NextResponse.json({ error: "Gagal membaca versi yang dipilih" }, { status: 500 });
  }

  if (!targetRow) {
    return NextResponse.json({ error: "Versi tidak ditemukan" }, { status: 404 });
  }

  const canonicalError = adatCanonicalManualError(targetRow.snapshot);
  if (canonicalError) {
    return NextResponse.json({ error: canonicalError }, { status: 400 });
  }
  const snapshot = normalizeLandingContent(targetRow.snapshot);
  const currentRow = await auth.supabase
    .from("landing_content")
    .select("content")
    .eq("id", "main")
    .maybeSingle();
  const current = currentRow.data?.content
    ? normalizeLandingContent(currentRow.data.content)
    : DEFAULT_LANDING_CONTENT;
  const indexingError =
    indexingChangeError(auth.account.role, current.blog.articles, snapshot.blog.articles) ??
    pageIndexingChangeError(auth.account.role, current, snapshot);
  if (indexingError) {
    return NextResponse.json({ error: indexingError }, { status: 403 });
  }
  const now = new Date().toISOString();
  const restoredWithSource = {
    ...snapshot,
    adatPages: stampAdatUpdatedAt(current.adatPages, snapshot.adatPages, now),
    blog: {
      ...snapshot.blog,
      articles: stampArticleUpdatedAt(
        current.blog.articles,
        snapshot.blog.articles,
        now
      ),
    },
  };
  // Sama seperti publish: metadata sumber media demo tidak ikut ke
  // dokumen publik, hanya dipertahankan di snapshot riwayat.
  const restored = {
    ...restoredWithSource,
    demoMedia: stripDemoMediaSource(restoredWithSource.demoMedia),
  };

  const { error: publishError } = await auth.supabase
    .from("landing_content")
    .upsert({ id: "main", content: restored, updated_at: now });

  if (publishError) {
    console.error("[admin/landing/revisions] publish failed:", publishError.message);
    return NextResponse.json({ error: "Gagal memulihkan versi konten" }, { status: 500 });
  }

  const seoScoreAudit = await buildServerSeoScoreAudit(restored).catch(
    () => null
  );
  await auth.supabase.from("landing_content_revisions").insert({
    landing_id: "main",
    actor_id: auth.account.user_id,
    actor_email: auth.account.email,
    actor_role: auth.account.role,
    action_type: "restore",
    section_summary: `Pulihkan versi ${new Date(targetRow.created_at).toLocaleString("id-ID")} (${targetRow.section_summary || "Snapshot"})`,
    snapshot: seoScoreAudit
      ? { ...restoredWithSource, seoScoreAudit }
      : restoredWithSource,
    created_at: now,
  });

  await auth.supabase.from("landing_content_drafts").delete().eq("id", "main");
  revalidateTag("landing-content", { expire: 0 });
  revalidatePath("/sitemap.xml");
  revalidatePath("/blog/[slug]", "page");
  revalidatePath("/[slug]", "page");
  revalidatePath("/");
  revalidatePath("/katalog");
  revalidatePath("/contoh");
  revalidatePath("/demo/[template]", "page");

  return NextResponse.json({
    data: restored,
    saved: true,
    updatedAt: now,
    seoScoreAudit,
  });
}
