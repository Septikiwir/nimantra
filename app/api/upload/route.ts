import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { isOperator, isSuperAdmin } from "@/lib/account-access";
import {
  requireWorkspace,
  workspaceForInvitationOwner,
  writeWorkspaceAudit,
  type WorkspaceContext,
} from "@/lib/server-workspace";
import { isTrialAccount } from "@/lib/trial";
import {
  extractInvitationStoragePath,
  formatBytes,
} from "@/lib/entitlements";
import {
  BATCH2_SQL_HINT,
  fetchStorageUsage,
  isMissingBatch2Schema,
  resolveAccountPlan,
} from "@/lib/server-entitlements";
import { isIdempotencyKey } from "@/lib/vendor-credit";
import sharp from "sharp";
import {
  MEDIA_LIMITS,
  detectMediaType,
  mediaByteLimit,
  mediaKindOf,
  mediaTooLargeMessage,
} from "@/lib/media-limits";
import { transcodeMedia } from "@/lib/server-media";

// Beban server terkendali: satu utas libvips, tanpa cache antar-request.
sharp.concurrency(1);
sharp.cache(false);

// Only the media types the admin form actually uploads. The stored extension
// is derived from the MIME type, never from the client-supplied filename.
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
};

// Batas per jenis ada di lib/media-limits (foto 15 MB, GIF 8 MB,
// video 25 MB/60 dtk, musik 12 MB/10 mnt) — bukan lagi 50 MB rata.
// Cached egress is billed per byte served to guests, so photos are stored
// as resized WebP instead of the camera original. Gallery/story photos are
// shown small (quality 80, max 1200px); cover/hero/couple photos get
// quality 88, max 1600px. Payment/QRIS images stay PNG (lossless, scannable)
// and are only capped at 1200px. GIFs (possibly animated) pass through.
const CONVERTIBLE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

function imageProfile(folder: string, hint: string) {
  if (folder === "gallery" || folder === "story") return { maxWidth: 1200, quality: 80 };
  if (folder === "blog") return { maxWidth: 1600, quality: 88 };
  if (hint.includes("logo")) return { maxWidth: 800, quality: 90 };
  return { maxWidth: 1600, quality: 88 };
}
const ALLOWED_FOLDERS = ["couple", "media", "gallery", "story", "payment", "quote", "branding", "blog"];
const SLUG_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export async function POST(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const requestedPath = formData.get("path");

    if (!(file instanceof File) || typeof requestedPath !== "string") {
      return NextResponse.json(
        { error: "Missing file or path" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES[file.type]) {
      return NextResponse.json(
        { error: `Jenis file tidak didukung: ${file.type || "tidak dikenal"}` },
        { status: 400 }
      );
    }
    // Tipe ditentukan isi file (magic bytes), bukan klaim MIME klien:
    // file menyamar ditolak sebelum menyentuh storage.
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    const detectedType = detectMediaType(head);
    const extension = detectedType ? ALLOWED_TYPES[detectedType] : undefined;
    const kind = detectedType ? mediaKindOf(detectedType) : null;
    if (!detectedType || !extension || !kind) {
      return NextResponse.json(
        { error: "Isi file tidak dikenali sebagai foto, video, atau musik yang didukung." },
        { status: 400 }
      );
    }
    if (file.size === 0 || file.size > mediaByteLimit(kind)) {
      return NextResponse.json(
        { error: mediaTooLargeMessage(kind, file.size) },
        { status: 413 }
      );
    }

    // The client only hints "<slug>/<folder>/..."; the server decides the
    // final path so uploads cannot escape the invitation folder or overwrite
    // existing files.
    const segments = requestedPath.split("/").filter(Boolean);
    const folder = segments[1] || "";
    const isBrandingUpload = folder === "branding";
    // Foto isi artikel blog: hanya admin utama (CMS Konten Website memang
    // khusus admin utama), tidak terikat slug undangan, folder akun
    // ditentukan server dari sesi (anti-IDOR seperti branding).
    const isBlogUpload = folder === "blog";
    if (isBlogUpload && !isSuperAdmin(auth.account)) {
      return NextResponse.json(
        { error: "Foto blog hanya bisa diunggah admin utama." },
        { status: 403 }
      );
    }
    // Logo branding tidak terikat slug undangan: folder akun ditentukan
    // server dari workspace tervalidasi (owner/admin staf), segmen slug
    // dari browser diabaikan (anti-IDOR).
    let workspace: WorkspaceContext | null = null;
    if (isBrandingUpload) {
      const resolved = await requireWorkspace(auth, request, "branding:write");
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.error }, { status: resolved.status });
      }
      workspace = resolved.workspace;
    }
    const slug = isBrandingUpload
      ? `account-${workspace?.ownerId ?? auth.userId}`
      : isBlogUpload
        ? `account-${auth.userId}`
        : (segments[0] || "").toLowerCase();
    if (isBrandingUpload) {
      if (workspace?.owner.account_kind !== "vendor") {
        return NextResponse.json(
          { error: "Logo branding hanya untuk akun vendor." },
          { status: 403 }
        );
      }
      if (!detectedType.startsWith("image/") || detectedType === "image/gif") {
        return NextResponse.json(
          { error: "Logo brand harus gambar JPG, PNG, WebP, atau AVIF." },
          { status: 400 }
        );
      }
    }
    if (isBlogUpload && (!detectedType.startsWith("image/") || detectedType === "image/gif")) {
      return NextResponse.json(
        { error: "Foto artikel harus gambar JPG, PNG, WebP, atau AVIF." },
        { status: 400 }
      );
    }
    if (
      segments.length < 2 ||
      slug.length > 120 ||
      !SLUG_PATTERN.test(slug) ||
      !ALLOWED_FOLDERS.includes(folder) ||
      requestedPath.includes("..") ||
      requestedPath.includes("\\")
    ) {
      return NextResponse.json({ error: "Invalid upload path" }, { status: 400 });
    }

    let existingEntitlement: string | null = null;
    let existingPackage: string | null = null;
    let existingInvitationId: string | null = null;
    if (!isBrandingUpload && !isBlogUpload) {
      const { data: existing, error: existingError } = await auth.supabase
        .from("invitations")
        .select("id, owner_id, deleted_at, entitlement_type, package_code")
        .eq("slug", slug)
        .maybeSingle();
      if (existingError) {
        if (!isMissingInvitationOwnershipColumn(existingError)) {
          console.error("[upload] ownership lookup failed:", existingError.message);
          return NextResponse.json({ error: "Upload failed" }, { status: 500 });
        }
        if (!auth.account.legacy) {
          return NextResponse.json(
            { error: "Kolom kepemilikan undangan belum dibuat" },
            { status: 503 }
          );
        }
      }
      const exists = Boolean(existing && !existing.deleted_at);
      if (exists && existing) {
        const resolved = await workspaceForInvitationOwner(
          auth,
          request,
          existing.owner_id ?? null,
          "upload"
        );
        if (!resolved.ok) {
          return NextResponse.json(
            { error: "Undangan tidak ditemukan" },
            { status: 404 }
          );
        }
        workspace = resolved.workspace;
        existingEntitlement = existing.entitlement_type ?? null;
        existingPackage = existing.package_code ?? null;
        existingInvitationId = existing.id ?? null;
      } else {
        // Slug baru: workspace efektif menentukan pemilik media.
        // Operator tidak membuat slug baru (hanya bantu edit yang ada).
        if (isOperator(auth.account)) {
          return NextResponse.json(
            { error: "Operator hanya boleh upload ke undangan yang sudah ada." },
            { status: 403 }
          );
        }
        const resolved = await requireWorkspace(auth, request, "upload");
        if (!resolved.ok) {
          return NextResponse.json({ error: resolved.error }, { status: resolved.status });
        }
        workspace = resolved.workspace;
      }
    }
    const storageAccount = workspace?.owner ?? auth.account;
    const storageAccountId = workspace?.ownerId ?? auth.userId;

    // Batas fitur di upload agar form memberi pesan jelas, bukan
    // diam-diam membuang saat simpan: trial tanpa video/musik; paket
    // pribadi video hanya Premium (musik terbuka semua paket berbayar).
    // Undangan yang sudah ada menentukan paketnya; undangan baru
    // mengikuti plan akun (hak paket lunas tercatat di current_plan).
    if (!isBrandingUpload && !isBlogUpload && workspace?.role !== "super_admin") {
      const isVideo = kind === "video";
      const isAudio = kind === "audio";
      const trialInvitation =
        existingEntitlement === "trial" ||
        (!existingEntitlement && isTrialAccount(storageAccount));
      if (trialInvitation && (isVideo || isAudio)) {
        return NextResponse.json(
          {
            error:
              "Video dan musik tidak tersedia pada trial. Upgrade untuk memakai fitur ini.",
          },
          { status: 403 }
        );
      }
      const personalPackage =
        existingEntitlement === "personal_package"
          ? existingPackage
          : !existingEntitlement &&
              storageAccount.account_kind === "personal" &&
              ["sederhana", "favorit", "premium"].includes(
                storageAccount.current_plan_code || ""
              )
            ? storageAccount.current_plan_code
            : null;
      if (isVideo && personalPackage && personalPackage !== "premium") {
        return NextResponse.json(
          { error: "Video hanya tersedia di Paket Premium." },
          { status: 403 }
        );
      }
    }

    let buffer: Buffer = Buffer.from(await file.arrayBuffer());
    const originalBytes = buffer.length;
    let storedExtension = extension;
    let storedContentType = detectedType;
    let processed = false;

    if (kind === "video" || kind === "audio") {
      const transcoded = await transcodeMedia({
        buffer,
        kind,
        sourceExtension: extension,
        sourceContentType: detectedType,
      });
      if (!transcoded.ok) {
        return NextResponse.json(
          { error: transcoded.error },
          { status: transcoded.status }
        );
      }
      buffer = transcoded.buffer;
      storedExtension = transcoded.extension;
      storedContentType = transcoded.contentType;
      processed = transcoded.processed;
    } else if (CONVERTIBLE_TYPES.includes(detectedType)) {
      try {
        const hint = (segments[2] || "").toLowerCase();
        const sharpOptions = {
          limitInputPixels: MEDIA_LIMITS.imageMaxPixels,
          animated: detectedType === "image/gif",
        };
        if (folder === "payment" && detectedType !== "image/gif") {
          // QRIS/bank images must stay crisp and scannable: keep PNG,
          // only cap the width losslessly.
          if (detectedType === "image/png") {
            buffer = await sharp(buffer, sharpOptions)
              .rotate()
              .resize({ width: 1200, withoutEnlargement: true })
              .png({ compressionLevel: 9 })
              .toBuffer();
          } else {
            buffer = await sharp(buffer, sharpOptions)
              .rotate()
              .resize({ width: 1200, withoutEnlargement: true })
              .webp({ quality: 95 })
              .toBuffer();
            storedExtension = "webp";
            storedContentType = "image/webp";
          }
        } else {
          const { maxWidth, quality } = isBrandingUpload
            ? { maxWidth: 800, quality: 90 }
            : detectedType === "image/gif"
              ? { maxWidth: 800, quality: 80 }
              : imageProfile(folder, hint);
          buffer = await sharp(buffer, sharpOptions)
            .rotate()
            .resize({ width: maxWidth, withoutEnlargement: true })
            .webp({ quality })
            .toBuffer();
          storedExtension = "webp";
          storedContentType = "image/webp";
        }
        processed = true;
      } catch (conversionError) {
        // File rusak/terlalu besar pikselnya ditolak jujur, bukan
        // disimpan mentah memenuhi storage.
        console.error("Image conversion failed:", conversionError);
        return NextResponse.json(
          {
            error:
              "Foto tidak bisa diproses (rusak atau resolusi terlalu besar). " +
              "Kecilkan ke maksimal 4000px lalu coba lagi.",
          },
          { status: 400 }
        );
      }
    }

    const path = `${slug}/${folder}/${Date.now()}-${randomUUID()}.${storedExtension}`;

    // Kuota storage per akun (Batch 2): byte AKTUAL setelah konversi
    // WebP/kompresi direservasi atomik sebelum file naik. Upload
    // bersamaan tidak bisa menembus kuota; kegagalan upload/commit
    // melepas reservasi sehingga kuota tidak terbakar.
    const plan = await resolveAccountPlan(auth.supabase, storageAccount);
    const usage = await fetchStorageUsage(auth.supabase, storageAccount, plan);
    const quotaBytes = usage.quotaBytes;
    const headerKey = request.headers.get("idempotency-key");
    const idempotencyKey = isIdempotencyKey(headerKey)
      ? headerKey
      : `upload-${randomUUID()}`;
    let metered = false;

    const reserve = await auth.supabase.rpc("reserve_storage", {
      p_account_id: storageAccountId,
      p_invitation_id: existingInvitationId,
      p_slug: slug,
      p_path: path,
      p_bytes: buffer.length,
      p_mime_type: storedContentType,
      p_idempotency_key: idempotencyKey,
      p_quota_bytes: quotaBytes,
      p_source: isBrandingUpload ? "branding" : "upload",
    });
    if (reserve.error) {
      const message = reserve.error.message || "";
      if (message.startsWith("STORAGE_QUOTA_EXCEEDED")) {
        const used = usage.committedBytes + usage.reservedBytes;
        return NextResponse.json(
          {
            error:
              `Storage penuh: terpakai ${formatBytes(used)}` +
              (quotaBytes !== null ? ` dari ${formatBytes(quotaBytes)}` : "") +
              `, sisa ${formatBytes(Math.max(0, (quotaBytes ?? used) - used))}, ` +
              `file ini ${formatBytes(buffer.length)} setelah kompresi. ` +
              "Hapus media lama di form/dashboard atau upgrade paket untuk menambah ruang.",
            storage: {
              usedBytes: used,
              quotaBytes,
              remainingBytes: Math.max(0, (quotaBytes ?? used) - used),
              fileBytes: buffer.length,
            },
          },
          { status: 413 }
        );
      }
      if (isMissingBatch2Schema(reserve.error) || message.startsWith("ACCOUNT_NOT_FOUND")) {
        // Pra-SQL: member gagal tertutup dengan petunjuk jujur;
        // admin utama lama tetap bisa upload (tidak terukur) agar
        // operasional tidak berhenti sebelum SQL dijalankan.
        if (!(isSuperAdmin(auth.account) && storageAccountId === auth.userId)) {
          return NextResponse.json({ error: BATCH2_SQL_HINT }, { status: 503 });
        }
      } else {
        console.error("[upload] reserve failed:", message);
        return NextResponse.json({ error: "Upload failed" }, { status: 500 });
      }
    } else {
      metered = true;
    }

    const releaseReservation = async () => {
      if (!metered) return;
      await auth.supabase.rpc("release_storage", {
        p_account_id: storageAccountId,
        p_path: path,
      });
    };

    const { error } = await auth.supabase.storage
      .from("invitations")
      .upload(path, buffer, {
        contentType: storedContentType,
        // Filenames are unique per upload, so a one-year cache is safe and
        // keeps repeat guest views off uncached egress.
        cacheControl: "31536000",
        upsert: false,
      });

    if (error) {
      await releaseReservation();
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (metered) {
      const commit = await auth.supabase.rpc("commit_storage", {
        p_account_id: storageAccountId,
        p_path: path,
        p_bytes: buffer.length,
        p_quota_bytes: quotaBytes,
      });
      if (commit.error) {
        // File tidak boleh hidup tanpa metadata: hapus dari bucket,
        // lepas reservasi, laporkan gagal.
        await auth.supabase.storage.from("invitations").remove([path]);
        await releaseReservation();
        console.error("[upload] commit failed:", commit.error.message);
        return NextResponse.json(
          { error: "Upload gagal dicatat kuotanya. Coba lagi." },
          { status: 500 }
        );
      }
    }

    const {
      data: { publicUrl },
    } = auth.supabase.storage.from("invitations").getPublicUrl(path);

    return NextResponse.json({
      publicUrl,
      path,
      bytes: buffer.length,
      originalBytes,
      processed,
      storageMetered: metered,
    });
  } catch (err) {
    console.error("Upload API Error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

/**
 * Hapus media Nimantra dan bebaskan kuota SETELAH file terkonfirmasi
 * terhapus dari bucket. Hanya pemilik metadata (atau pemilik undangan
 * untuk media legacy tanpa metadata) dan admin utama. URL eksternal
 * ditolak: bukan file Nimantra, tidak dihitung, tidak dihapus server.
 */
export async function DELETE(request: Request) {
  const auth = await requireAccount(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const input = (body || {}) as Record<string, unknown>;
  const path =
    extractInvitationStoragePath(input.url) ||
    (typeof input.path === "string" &&
    extractInvitationStoragePath(
      `https://storage.invalid/storage/v1/object/public/invitations/${input.path}`
    ));
  if (!path) {
    return NextResponse.json(
      { error: "Hanya file storage Nimantra yang bisa dihapus lewat sini." },
      { status: 400 }
    );
  }

  const { data: object, error: objectError } = await auth.supabase
    .from("storage_objects")
    .select("account_id, bytes, status, slug")
    .eq("path", path)
    .maybeSingle();
  if (objectError && !isMissingBatch2Schema(objectError)) {
    console.error("[upload-delete] lookup failed:", objectError.message);
    return NextResponse.json({ error: "Gagal memeriksa media" }, { status: 500 });
  }

  let ownerId: string | null = object?.account_id ?? null;
  if (!object) {
    // Media legacy tanpa metadata: kepemilikan dari slug undangan.
    const slug = path.split("/")[0];
    if (slug.startsWith("account-")) {
      ownerId = slug.slice("account-".length);
    } else {
      const { data: invitation } = await auth.supabase
        .from("invitations")
        .select("owner_id")
        .eq("slug", slug)
        .maybeSingle();
      ownerId = invitation?.owner_id ?? null;
    }
  }
  // Operator hanya bantu edit (upload media baru); menghapus media
  // akun lain permanen dan di luar batas operator.
  if (isOperator(auth.account)) {
    return NextResponse.json(
      { error: "Operator tidak boleh menghapus media. Minta pemilik atau admin utama." },
      { status: 403 }
    );
  }
  let auditWorkspace: { ownerId: string; role: string } | null = null;
  if (!isSuperAdmin(auth.account)) {
    if (!ownerId) {
      return NextResponse.json({ error: "Media tidak ditemukan" }, { status: 404 });
    }
    const permission = path.includes("/branding/") ? "branding:write" : "upload";
    const resolved = await workspaceForInvitationOwner(
      auth,
      request,
      ownerId,
      permission
    );
    if (!resolved.ok) {
      return NextResponse.json({ error: "Media tidak ditemukan" }, { status: 404 });
    }
    auditWorkspace = {
      ownerId: resolved.workspace.ownerId,
      role: resolved.workspace.role,
    };
  }
  if (object?.status === "deleted") {
    return NextResponse.json({ success: true, freedBytes: 0, alreadyDeleted: true });
  }

  const { error: removeError } = await auth.supabase.storage
    .from("invitations")
    .remove([path]);
  if (removeError) {
    return NextResponse.json(
      { error: "File belum terhapus dari storage; kuota belum dibebaskan. Coba lagi." },
      { status: 502 }
    );
  }

  let freedBytes = 0;
  if (object && ownerId) {
    const marked = await auth.supabase.rpc("mark_storage_deleted", {
      p_account_id: ownerId,
      p_path: path,
    });
    if (marked.error) {
      console.error("[upload-delete] mark failed:", marked.error.message);
      return NextResponse.json(
        {
          error:
            "File sudah terhapus tetapi catatan kuota gagal diperbarui. Hubungi admin Nimantra untuk rekonsiliasi.",
        },
        { status: 500 }
      );
    }
    freedBytes = object.status === "committed" ? object.bytes : 0;
  }
  if (auditWorkspace && auditWorkspace.ownerId !== auth.userId) {
    await writeWorkspaceAudit(auth.supabase, {
      actorId: auth.userId,
      ownerAccountId: auditWorkspace.ownerId,
      action: "media_deleted_by_actor",
      role: auditWorkspace.role,
      after: { path },
    });
  }
  return NextResponse.json({ success: true, freedBytes });
}
