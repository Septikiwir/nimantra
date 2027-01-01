import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import { normalizeLandingContent } from "@/lib/landing-content";
import {
  availableDemoSourceSlots,
  demoMediaSlotMeta,
  demoSourceInvitationSummary,
  demoStorySlotCount,
  extractInvitationDemoMedia,
  isEligibleDemoSourceInvitation,
  mergeCopiedDemoMedia,
  validateDemoMediaCopyRequest,
  type DemoMediaEntry,
  type DemoMediaKind,
  type DemoMediaSlotKey,
  type DemoSourceInvitationRow,
} from "@/lib/demo-media";
import { extractInvitationStoragePath } from "@/lib/entitlements";
import {
  fetchStorageUsage,
  isMissingBatch2Schema,
  resolveAccountPlan,
} from "@/lib/server-entitlements";
import { removeMedia, uploadMedia } from "@/lib/server-storage";

/**
 * Pemilih undangan aktif untuk tab Media Demo.
 *
 * Keamanan/privasi (keputusan pemilik 2027-01-01):
 * - Seluruh endpoint HANYA admin utama (requireSuperAdmin di server);
 *   admin website/operator/member ditolak walau UI disembunyikan.
 * - Hanya undangan aktif/terbit (bukan trial, tidak terhapus, belum
 *   kedaluwarsa) yang bisa dipilih.
 * - Respons daftar hanya slug, nama mempelai, tema, status; detail
 *   hanya slot media. HP/bank/alamat/email/tamu tidak pernah dibaca.
 * - Salin wajib konfirmasi izin eksplisit (consent: true).
 * - Berkas DISALIN ke folder demo khusus admin
 *   (account-<admin>/demo/...), bukan referensi URL pelanggan:
 *   demo tidak berubah/rusak bila undangan pelanggan diubah/dihapus,
 *   dan menghapus media demo tidak menyentuh berkas pelanggan.
 * - Hasil masuk draf CMS (belum publik) sampai admin menerbitkan;
 *   metadata sumber tercatat di draf + snapshot riwayat, dibuang
 *   dari dokumen terbit.
 */

const MAX_BODY_BYTES = 450_000;
const LIST_LIMIT = 20;
const LIST_SCAN_LIMIT = 200;

const LIGHT_SELECT =
  "slug, template_version, is_active, deleted_at, entitlement_type, expires_at, created_at, bride_name:content->couple->bride->>shortName, groom_name:content->couple->groom->>shortName";

type LightRow = DemoSourceInvitationRow & { created_at?: string };

const KIND_MAX_BYTES: Record<DemoMediaKind, number> = {
  image: 15 * 1024 * 1024,
  video: 25 * 1024 * 1024,
  audio: 12 * 1024 * 1024,
};

const EXT_CONTENT_TYPE: Record<string, { kind: DemoMediaKind; type: string }> = {
  jpg: { kind: "image", type: "image/jpeg" },
  jpeg: { kind: "image", type: "image/jpeg" },
  png: { kind: "image", type: "image/png" },
  webp: { kind: "image", type: "image/webp" },
  avif: { kind: "image", type: "image/avif" },
  mp4: { kind: "video", type: "video/mp4" },
  webm: { kind: "video", type: "video/webm" },
  mov: { kind: "video", type: "video/quicktime" },
  mp3: { kind: "audio", type: "audio/mpeg" },
  m4a: { kind: "audio", type: "audio/mp4" },
  ogg: { kind: "audio", type: "audio/ogg" },
  wav: { kind: "audio", type: "audio/wav" },
};

export async function GET(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const slug = (searchParams.get("slug") || "").trim().toLowerCase();

  if (slug) {
    const { data, error } = await auth.supabase
      .from("invitations")
      .select(
        "slug, template_version, is_active, deleted_at, entitlement_type, expires_at, content"
      )
      .eq("slug", slug)
      .maybeSingle();
    if (error) {
      console.error("[demo-media] detail lookup failed:", error.message);
      return NextResponse.json(
        { error: "Gagal memuat undangan sumber" },
        { status: 500 }
      );
    }
    if (!data || !isEligibleDemoSourceInvitation(data as LightRow)) {
      return NextResponse.json(
        { error: "Undangan aktif tidak ditemukan" },
        { status: 404 }
      );
    }
    const content =
      data.content && typeof data.content === "object"
        ? (data.content as Record<string, unknown>)
        : {};
    const couple =
      content.couple && typeof content.couple === "object"
        ? (content.couple as Record<string, unknown>)
        : {};
    const bride =
      couple.bride && typeof couple.bride === "object"
        ? (couple.bride as Record<string, unknown>)
        : {};
    const groom =
      couple.groom && typeof couple.groom === "object"
        ? (couple.groom as Record<string, unknown>)
        : {};
    return NextResponse.json({
      invitation: demoSourceInvitationSummary({
        ...(data as LightRow),
        bride_name: typeof bride.shortName === "string" ? bride.shortName : "",
        groom_name: typeof groom.shortName === "string" ? groom.shortName : "",
      }),
      media: extractInvitationDemoMedia(content),
    });
  }

  const query = (searchParams.get("q") || "").trim().toLowerCase().slice(0, 80);
  const { data, error } = (await auth.supabase
    .from("invitations")
    .select(LIGHT_SELECT as "*")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(LIST_SCAN_LIMIT)) as unknown as {
    data: LightRow[] | null;
    error: { message: string } | null;
  };
  if (error) {
    console.error("[demo-media] list failed:", error.message);
    return NextResponse.json(
      { error: "Gagal memuat daftar undangan aktif" },
      { status: 500 }
    );
  }
  const invitations = (data ?? [])
    .filter((row) => isEligibleDemoSourceInvitation(row))
    .filter((row) => {
      if (!query) return true;
      const haystack =
        `${row.slug} ${row.bride_name || ""} ${row.groom_name || ""}`.toLowerCase();
      return haystack.includes(query);
    })
    .slice(0, LIST_LIMIT)
    .map(demoSourceInvitationSummary);
  return NextResponse.json({ invitations });
}

interface CopyTask {
  slot: DemoMediaSlotKey;
  index: number;
  sourceUrl: string;
  isLandscape?: boolean;
}

interface CopyOutcome {
  task: CopyTask;
  publicUrl?: string;
  error?: string;
}

export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Permintaan terlalu besar" }, { status: 413 });
  }
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body harus berupa JSON" }, { status: 400 });
  }

  const validated = validateDemoMediaCopyRequest(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const { slug, theme, slots } = validated;
  if (!body.content || typeof body.content !== "object") {
    return NextResponse.json(
      { error: "Konten editor wajib dikirim agar hasil salinan masuk draf yang sama." },
      { status: 400 }
    );
  }
  const editorContent = normalizeLandingContent(body.content);

  const { data: invitation, error: invitationError } = await auth.supabase
    .from("invitations")
    .select(
      "slug, template_version, is_active, deleted_at, entitlement_type, expires_at, content"
    )
    .eq("slug", slug)
    .maybeSingle();
  if (invitationError) {
    console.error("[demo-media] source lookup failed:", invitationError.message);
    return NextResponse.json(
      { error: "Gagal memuat undangan sumber" },
      { status: 500 }
    );
  }
  if (!invitation || !isEligibleDemoSourceInvitation(invitation as LightRow)) {
    return NextResponse.json(
      { error: "Undangan aktif tidak ditemukan" },
      { status: 404 }
    );
  }

  const sourceMedia = extractInvitationDemoMedia(invitation.content);
  const available = availableDemoSourceSlots(theme, sourceMedia);
  const chosen = slots.filter((slot) => available.includes(slot));
  if (chosen.length === 0) {
    return NextResponse.json(
      { error: "Slot terpilih tidak terisi di undangan sumber." },
      { status: 400 }
    );
  }

  const tasks: CopyTask[] = [];
  for (const slot of chosen) {
    if (slot === "gallery") {
      sourceMedia.gallery.forEach((item, index) =>
        tasks.push({ slot, index, sourceUrl: item.src, isLandscape: item.isLandscape })
      );
    } else if (slot === "story") {
      sourceMedia.story
        .slice(0, demoStorySlotCount(theme))
        .forEach((src, index) => {
          if (src) tasks.push({ slot, index, sourceUrl: src });
        });
    } else {
      tasks.push({ slot, index: 0, sourceUrl: sourceMedia[slot] });
    }
  }

  // Kuota storage akun admin utama, pola yang sama dengan /api/upload.
  const plan = await resolveAccountPlan(auth.supabase, auth.account);
  const usage = await fetchStorageUsage(auth.supabase, auth.account, plan);
  const quotaBytes = usage.quotaBytes;
  // Tangkap sebelum closure: narrowing auth.ok tidak terbawa ke
  // fungsi async bersarang menurut TypeScript.
  const supabase = auth.supabase;
  const adminUserId = auth.userId;

  async function copyOne(task: CopyTask): Promise<CopyOutcome> {
    try {
      const kind = demoMediaSlotMeta(task.slot).kind;
      const sourcePath = extractInvitationStoragePath(task.sourceUrl);
      if (!sourcePath) {
        throw new Error("bukan berkas storage Ulemika, tidak bisa disalin");
      }
      const extension = (sourcePath.split(".").pop() || "").toLowerCase();
      const extInfo = EXT_CONTENT_TYPE[extension];
      if (!extInfo || extInfo.kind !== kind) {
        throw new Error(`format .${extension || "?"} tidak sesuai slot ${kind}`);
      }
      const { data: blob, error: downloadError } = await supabase.storage
        .from("invitations")
        .download(sourcePath);
      if (downloadError || !blob) {
        throw new Error(
          `berkas sumber gagal diunduh${downloadError ? `: ${downloadError.message}` : ""}`
        );
      }
      const buffer = Buffer.from(await blob.arrayBuffer());
      if (buffer.length === 0 || buffer.length > KIND_MAX_BYTES[kind]) {
        throw new Error("ukuran berkas sumber di luar batas slot demo");
      }

      const destPath = `account-${adminUserId}/demo/${Date.now()}-${randomUUID()}.${extension}`;
      let metered = false;
      const reserve = await supabase.rpc("reserve_storage", {
        p_account_id: adminUserId,
        p_invitation_id: null,
        p_slug: `account-${adminUserId}`,
        p_path: destPath,
        p_bytes: buffer.length,
        p_mime_type: extInfo.type,
        p_idempotency_key: `demo-copy-${randomUUID()}`,
        p_quota_bytes: quotaBytes,
        p_source: "upload",
      });
      if (reserve.error) {
        const message = reserve.error.message || "";
        if (message.startsWith("STORAGE_QUOTA_EXCEEDED")) {
          throw new Error("storage akun admin penuh");
        }
        if (!isMissingBatch2Schema(reserve.error)) {
          throw new Error("gagal mencatat kuota storage");
        }
        // Pra-SQL Batch 2: admin utama tetap bisa menyalin tanpa
        // metering, sama seperti jalur upload lama.
      } else {
        metered = true;
      }
      const release = async () => {
        if (!metered) return;
        await supabase.rpc("release_storage", {
          p_account_id: adminUserId,
          p_path: destPath,
        });
      };

      let uploaded: Awaited<ReturnType<typeof uploadMedia>>;
      try {
        uploaded = await uploadMedia({
          supabase: supabase,
          path: destPath,
          buffer,
          contentType: extInfo.type,
        });
      } catch (uploadError) {
        await release();
        throw uploadError;
      }
      if (metered) {
        const commit = await supabase.rpc("commit_storage", {
          p_account_id: adminUserId,
          p_path: destPath,
          p_bytes: buffer.length,
          p_quota_bytes: quotaBytes,
        });
        if (commit.error) {
          await removeMedia({ supabase: supabase, path: destPath }).catch(
            () => undefined
          );
          await release();
          throw new Error("salinan gagal dicatat kuotanya");
        }
      }
      return { task, publicUrl: uploaded.publicUrl };
    } catch (err) {
      return {
        task,
        error: err instanceof Error ? err.message : "gagal menyalin berkas",
      };
    }
  }

  // Konkurensi terbatas; urutan hasil dipertahankan untuk galeri/kisah.
  const outcomes: CopyOutcome[] = new Array(tasks.length);
  let cursor = 0;
  async function worker() {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= tasks.length) return;
      outcomes[index] = await copyOne(tasks[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(3, tasks.length) }, () => worker())
  );

  const copied: DemoMediaEntry = {};
  const copiedSlots: DemoMediaSlotKey[] = [];
  const failures: { slot: DemoMediaSlotKey; index: number; error: string }[] = [];
  for (const outcome of outcomes) {
    if (!outcome.publicUrl) {
      failures.push({
        slot: outcome.task.slot,
        index: outcome.task.index,
        error: outcome.error || "gagal menyalin berkas",
      });
      continue;
    }
    const { slot, index } = outcome.task;
    if (slot === "gallery") {
      copied.gallery = copied.gallery ?? [];
      copied.gallery.push({
        src: outcome.publicUrl,
        isLandscape: outcome.task.isLandscape === true,
      });
    } else if (slot === "story") {
      copied.story = copied.story ?? [];
      while (copied.story.length <= index) copied.story.push("");
      copied.story[index] = outcome.publicUrl;
    } else {
      copied[slot] = outcome.publicUrl;
    }
    if (!copiedSlots.includes(slot)) copiedSlots.push(slot);
  }

  if (copiedSlots.length === 0) {
    return NextResponse.json(
      {
        error: "Tidak ada berkas yang berhasil disalin ke folder demo.",
        failures,
      },
      { status: 502 }
    );
  }

  const now = new Date().toISOString();
  const source = {
    slug,
    copiedAt: now,
    copiedBy: auth.account.email,
    slots: copiedSlots,
  };
  const merged = normalizeLandingContent({
    ...editorContent,
    demoMedia: {
      ...editorContent.demoMedia,
      [theme]: mergeCopiedDemoMedia(
        editorContent.demoMedia[theme],
        copied,
        source
      ),
    },
  });
  // Penjaga: URL hasil salinan tidak boleh hilang diam-diam oleh
  // normalisasi (mis. origin Supabase belum terkonfigurasi).
  const mergedEntry = merged.demoMedia[theme];
  const survived = copiedSlots.filter((slot) => {
    if (!mergedEntry) return false;
    if (slot === "gallery") return (mergedEntry.gallery?.length ?? 0) > 0;
    if (slot === "story") return Boolean(mergedEntry.story?.some(Boolean));
    return Boolean(mergedEntry[slot]);
  });
  if (survived.length === 0) {
    return NextResponse.json(
      {
        error:
          "Berkas tersalin tetapi URL-nya ditolak normalisasi CMS. Periksa konfigurasi host media, lalu coba lagi.",
        failures,
      },
      { status: 500 }
    );
  }

  const { error: draftError } = await auth.supabase
    .from("landing_content_drafts")
    .upsert({
      id: "main",
      content: merged,
      updated_at: now,
      updated_by_id: auth.account.user_id,
      updated_by_email: auth.account.email,
      updated_by_role: auth.account.role,
    });
  if (draftError) {
    const tableMissing =
      /landing_content_drafts/i.test(draftError.message) &&
      /(does not exist|schema cache|relation)/i.test(draftError.message);
    console.error("[demo-media] draft upsert failed:", draftError.message);
    return NextResponse.json(
      {
        error: tableMissing
          ? "Tabel draf CMS belum tersedia. Jalankan SQL di supabase/stage9_cms_revisions_and_inquiry.sql terlebih dahulu."
          : "Berkas tersalin tetapi draf CMS gagal disimpan. Coba lagi.",
        setupRequired: tableMissing,
        failures,
      },
      { status: tableMissing ? 409 : 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    data: merged,
    theme,
    copiedSlots: survived,
    failures,
    source,
    updatedAt: now,
  });
}
