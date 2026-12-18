import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import {
  isMissingInvitationOwnershipColumn,
  requireAccount,
} from "@/lib/server-auth";
import { canUploadToSlug, isSuperAdmin } from "@/lib/account-access";
import { isTrialAccount } from "@/lib/trial";
import sharp from "sharp";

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

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
// Cached egress is billed per byte served to guests, so photos are stored
// as resized WebP instead of the camera original. Gallery/story photos are
// shown small (quality 80, max 1200px); cover/hero/couple photos get
// quality 88, max 1600px. Payment/QRIS images stay PNG (lossless, scannable)
// and are only capped at 1200px. GIFs (possibly animated) pass through.
const CONVERTIBLE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

function imageProfile(folder: string, hint: string) {
  if (folder === "gallery" || folder === "story") return { maxWidth: 1200, quality: 80 };
  if (hint.includes("logo")) return { maxWidth: 800, quality: 90 };
  return { maxWidth: 1600, quality: 88 };
}
const ALLOWED_FOLDERS = ["couple", "media", "gallery", "story", "payment", "quote"];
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

    const extension = ALLOWED_TYPES[file.type];
    if (!extension) {
      return NextResponse.json(
        { error: `File type not allowed: ${file.type || "unknown"}` },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File must be between 1 byte and 50 MB" },
        { status: 400 }
      );
    }

    // The client only hints "<slug>/<folder>/..."; the server decides the
    // final path so uploads cannot escape the invitation folder or overwrite
    // existing files.
    const segments = requestedPath.split("/").filter(Boolean);
    const slug = (segments[0] || "").toLowerCase();
    const folder = segments[1] || "";
    if (
      segments.length < 2 ||
      slug.length > 80 ||
      !SLUG_PATTERN.test(slug) ||
      !ALLOWED_FOLDERS.includes(folder) ||
      requestedPath.includes("..") ||
      requestedPath.includes("\\")
    ) {
      return NextResponse.json({ error: "Invalid upload path" }, { status: 400 });
    }

    let existingEntitlement: string | null = null;
    let existingPackage: string | null = null;
    if (!isSuperAdmin(auth.account)) {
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
        return NextResponse.json(
          { error: "Kolom kepemilikan undangan belum dibuat" },
          { status: 503 }
        );
      }
      const exists = Boolean(existing && !existing.deleted_at);
      if (!canUploadToSlug(auth.account, existing?.owner_id, exists)) {
        return NextResponse.json({ error: "Undangan tidak ditemukan" }, { status: 404 });
      }
      if (exists) {
        existingEntitlement = existing?.entitlement_type ?? null;
        existingPackage = existing?.package_code ?? null;
      }
    }

    // Batas fitur di upload agar form memberi pesan jelas, bukan
    // diam-diam membuang saat simpan: trial tanpa video/musik; paket
    // pribadi video hanya Premium (musik terbuka semua paket berbayar).
    // Undangan yang sudah ada menentukan paketnya; undangan baru
    // mengikuti plan akun (hak paket lunas tercatat di current_plan).
    if (!isSuperAdmin(auth.account)) {
      const isVideo = file.type.startsWith("video/");
      const isAudio = file.type.startsWith("audio/");
      const trialInvitation =
        existingEntitlement === "trial" ||
        (!existingEntitlement && isTrialAccount(auth.account));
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
              auth.account.account_kind === "personal" &&
              ["sederhana", "favorit", "premium"].includes(
                auth.account.current_plan_code || ""
              )
            ? auth.account.current_plan_code
            : null;
      if (isVideo && personalPackage && personalPackage !== "premium") {
        return NextResponse.json(
          { error: "Video hanya tersedia di Paket Premium." },
          { status: 403 }
        );
      }
    }

    let buffer: Buffer = Buffer.from(await file.arrayBuffer());
    let storedExtension = extension;
    let storedContentType = file.type;

    if (CONVERTIBLE_TYPES.includes(file.type)) {
      try {
        const hint = (segments[2] || "").toLowerCase();
        if (folder === "payment") {
          // QRIS/bank images must stay crisp and scannable: keep PNG,
          // only cap the width losslessly.
          if (file.type === "image/png") {
            buffer = await sharp(buffer)
              .rotate()
              .resize({ width: 1200, withoutEnlargement: true })
              .png({ compressionLevel: 9 })
              .toBuffer();
          } else {
            buffer = await sharp(buffer)
              .rotate()
              .resize({ width: 1200, withoutEnlargement: true })
              .webp({ quality: 95 })
              .toBuffer();
            storedExtension = "webp";
            storedContentType = "image/webp";
          }
        } else {
          const { maxWidth, quality } = imageProfile(folder, hint);
          buffer = await sharp(buffer)
            .rotate()
            .resize({ width: maxWidth, withoutEnlargement: true })
            .webp({ quality })
            .toBuffer();
          storedExtension = "webp";
          storedContentType = "image/webp";
        }
      } catch (conversionError) {
        // A corrupt/unsupported image must not block the admin entirely;
        // store the original and log for follow-up.
        console.error("Image conversion failed, storing original:", conversionError);
        buffer = Buffer.from(await file.arrayBuffer());
        storedExtension = extension;
        storedContentType = file.type;
      }
    }

    const path = `${slug}/${folder}/${Date.now()}-${randomUUID()}.${storedExtension}`;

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
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const {
      data: { publicUrl },
    } = auth.supabase.storage.from("invitations").getPublicUrl(path);

    return NextResponse.json({ publicUrl, path });
  } catch (err) {
    console.error("Upload API Error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
