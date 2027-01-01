import { NextResponse } from "next/server";
import { draftMode } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireWebsiteOrSuperAdmin } from "@/lib/server-auth";
import {
  DEFAULT_LANDING_CONTENT,
  normalizeLandingContent,
} from "@/lib/landing-content";
import { summarizeLandingChanges } from "@/lib/landing-versions";
import {
  indexingChangeError,
  stampArticleUpdatedAt,
} from "@/lib/article-seo";
import {
  adatCanonicalManualError,
  pageIndexingChangeError,
  stampAdatUpdatedAt,
} from "@/lib/page-seo";
import { googleAnalyticsIdError } from "@/lib/google-analytics";
import { buildServerSeoScoreAudit } from "@/lib/seo-score-server";
import { stripDemoMediaSource } from "@/lib/demo-media";

/**
 * CMS storage for the landing page: one JSON document in `landing_content`
 * (id = 'main'). Reads/writes require a verified admin token and go through
 * the service role, following the existing admin API pattern. The public
 * landing page reads the same row with the anon key (RLS allows anon SELECT
 * only) and falls back to dummy defaults when the table/row is missing.
 *
 * One-time setup SQL lives in supabase/landing_content.sql.
 */

// 400 KB: dokumen CMS kini juga memuat demoMedia 27 tema (URL galeri/kisah per tema).
const MAX_BODY_BYTES = 400_000;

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
        canEditIndexing: auth.account.role === "super_admin",
      });
    }
    console.error("[admin/landing] read failed:", error.message);
    return NextResponse.json({ error: "Gagal memuat konten landing" }, { status: 500 });
  }

  let draftMeta: {
    hasDraft: boolean;
    draftData: ReturnType<typeof normalizeLandingContent> | null;
    draftUpdatedAt: string | null;
    draftUpdatedByEmail: string | null;
    stage9SetupRequired: boolean;
  } = {
    hasDraft: false,
    draftData: null,
    draftUpdatedAt: null,
    draftUpdatedByEmail: null,
    stage9SetupRequired: false,
  };

  const draftRes = await auth.supabase
    .from("landing_content_drafts")
    .select("content, updated_at, updated_by_email")
    .eq("id", "main")
    .maybeSingle();

  if (draftRes.error) {
    if (/(does not exist|schema cache|relation)/i.test(draftRes.error.message)) {
      draftMeta.stage9SetupRequired = true;
    }
  } else if (draftRes.data) {
    draftMeta = {
      hasDraft: true,
      draftData: normalizeLandingContent(draftRes.data.content),
      draftUpdatedAt: draftRes.data.updated_at ?? null,
      draftUpdatedByEmail: draftRes.data.updated_by_email ?? null,
      stage9SetupRequired: false,
    };
  }

  return NextResponse.json({
    data: data ? normalizeLandingContent(data.content) : DEFAULT_LANDING_CONTENT,
    saved: Boolean(data),
    setupRequired: false,
    updatedAt: data?.updated_at ?? null,
    canEditIndexing: auth.account.role === "super_admin",
    ...draftMeta,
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

  const existingRow = await auth.supabase
    .from("landing_content")
    .select("content")
    .eq("id", "main")
    .maybeSingle();
  const prevContent = existingRow.data?.content
    ? normalizeLandingContent(existingRow.data.content)
    : DEFAULT_LANDING_CONTENT;

  const gaError = googleAnalyticsIdError(body);
  if (gaError) {
    return NextResponse.json({ error: gaError }, { status: 400 });
  }
  // Fase 4 PR2: kanonis manual adat domain lain ditolak server untuk
  // semua peran, sebelum normalisasi membuangnya diam-diam.
  const canonicalError = adatCanonicalManualError(body);
  if (canonicalError) {
    return NextResponse.json({ error: canonicalError }, { status: 400 });
  }
  const normalized = normalizeLandingContent(body);
  const indexingError =
    indexingChangeError(auth.account.role, prevContent.blog.articles, normalized.blog.articles) ??
    pageIndexingChangeError(auth.account.role, prevContent, normalized);
  if (indexingError) {
    return NextResponse.json({ error: indexingError }, { status: 403 });
  }
  const now = new Date().toISOString();
  const contentWithSource = {
    ...normalized,
    adatPages: stampAdatUpdatedAt(prevContent.adatPages, normalized.adatPages, now),
    blog: {
      ...normalized.blog,
      articles: stampArticleUpdatedAt(
        prevContent.blog.articles,
        normalized.blog.articles,
        now
      ),
    },
  };
  // Metadata sumber salinan media demo (slug pelanggan) hanya untuk
  // audit di draf + snapshot riwayat; dokumen terbit yang bisa
  // dibaca publik tidak boleh memuatnya.
  const content = {
    ...contentWithSource,
    demoMedia: stripDemoMediaSource(contentWithSource.demoMedia),
  };
  const { data, error } = await auth.supabase
    .from("landing_content")
    .upsert({ id: "main", content, updated_at: now })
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

  // Skor SEO tahap satu dinilai server dari konten yang baru diterbitkan
  // dan disimpan bersama snapshot versi untuk audit Riwayat Versi.
  // Skor rendah tidak pernah memblokir publish.
  const seoScoreAudit = await buildServerSeoScoreAudit(content, body).catch(
    () => null
  );
  // Simpan snapshot riwayat versi & bersihkan draf aktif jika tabel Stage 9 sudah terpasang.
  const summary = summarizeLandingChanges(prevContent, content);
  const revInsert = await auth.supabase.from("landing_content_revisions").insert({
    landing_id: "main",
    actor_id: auth.account.user_id,
    actor_email: auth.account.email,
    actor_role: auth.account.role,
    action_type: "publish",
    section_summary: summary,
    snapshot: seoScoreAudit
      ? { ...contentWithSource, seoScoreAudit }
      : contentWithSource,
    created_at: now,
  });
  if (!revInsert.error) {
    await auth.supabase.from("landing_content_drafts").delete().eq("id", "main");
  }

  try {
    const dm = await draftMode();
    if (dm.isEnabled) dm.disable();
  } catch {
    // Abaikan di luar konteks request HTTP penuh.
  }

  // expire: 0 = cache CMS kedaluwarsa seketika, fetch pertama sesudah
  // publish (termasuk /sitemap.xml oleh Google) membaca konten baru,
  // bukan basi-pertama ala stale-while-revalidate "max".
  revalidateTag("landing-content", { expire: 0 });
  revalidatePath("/sitemap.xml");
  revalidatePath("/blog/[slug]", "page");
  revalidatePath("/[slug]", "page");
  // Media demo baru harus langsung tampil di demo + kartu katalog.
  revalidatePath("/");
  revalidatePath("/katalog");
  revalidatePath("/contoh");
  revalidatePath("/demo/[template]", "page");
  return NextResponse.json({
    data: content,
    saved: true,
    updatedAt: data.updated_at,
    hasDraft: false,
    revisionSaved: !revInsert.error,
    seoScoreAudit,
  });
}
