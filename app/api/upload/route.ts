import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { requireAuthenticatedAdmin } from "@/lib/server-auth";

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
const ALLOWED_FOLDERS = ["couple", "media", "gallery", "story", "payment", "quote"];
const SLUG_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export async function POST(request: Request) {
  const auth = await requireAuthenticatedAdmin(request);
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

    const path = `${slug}/${folder}/${Date.now()}-${randomUUID()}.${extension}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error } = await auth.supabase.storage
      .from("invitations")
      .upload(path, buffer, {
        contentType: file.type,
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
