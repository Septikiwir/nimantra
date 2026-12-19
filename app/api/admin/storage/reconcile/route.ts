import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-auth";
import {
  BATCH2_SQL_HINT,
  isMissingBatch2Schema,
} from "@/lib/server-entitlements";

/**
 * Rekonsiliasi media lama oleh admin utama: pindai bucket invitations
 * (terbatas 2.000 objek per jalan), catat file tanpa metadata sebagai
 * legacy_unmetered milik pemilik slug-nya. Media legacy tidak
 * dihitung kuota dan tidak memblokir akun; laporan ini yang membuat
 * admin tahu berapa besar media lama tiap akun. File yang pemiliknya
 * tidak dikenal dilewati dan dilaporkan, tidak ditebak.
 */
const MAX_OBJECTS = 2000;

type StorageEntry = {
  name: string;
  id: string | null;
  metadata?: { size?: number; mimetype?: string } | null;
};

export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const bucket = auth.supabase.storage.from("invitations");
  const files: { path: string; bytes: number; mime: string }[] = [];
  let truncated = false;

  async function walk(prefix: string, depth: number): Promise<void> {
    if (files.length >= MAX_OBJECTS) {
      truncated = true;
      return;
    }
    const { data, error } = await bucket.list(prefix, {
      limit: 1000,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error(error.message);
    for (const entry of (data || []) as StorageEntry[]) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) {
        if (depth < 4) await walk(path, depth + 1);
      } else {
        files.push({
          path,
          bytes:
            typeof entry.metadata?.size === "number" ? entry.metadata.size : 0,
          mime: entry.metadata?.mimetype || "application/octet-stream",
        });
        if (files.length >= MAX_OBJECTS) {
          truncated = true;
          return;
        }
      }
    }
  }

  try {
    await walk("", 0);
  } catch (err) {
    console.error("[storage-reconcile] scan failed:", err);
    return NextResponse.json(
      { error: "Gagal memindai bucket storage" },
      { status: 502 }
    );
  }

  // Pemilik per slug dari undangan; folder branding memakai account-<uuid>.
  const slugs = [...new Set(files.map((f) => f.path.split("/")[0]))];
  const ownerBySlug = new Map<string, { ownerId: string; invitationId: string }>();
  const plainSlugs = slugs.filter((slug) => !slug.startsWith("account-"));
  if (plainSlugs.length > 0) {
    const { data: invitations } = await auth.supabase
      .from("invitations")
      .select("id, slug, owner_id")
      .in("slug", plainSlugs.slice(0, 1000));
    for (const inv of invitations || []) {
      if (inv.owner_id) {
        ownerBySlug.set(inv.slug, {
          ownerId: inv.owner_id,
          invitationId: inv.id,
        });
      }
    }
  }

  let registered = 0;
  let alreadyRegistered = 0;
  let skippedUnknownOwner = 0;
  let legacyBytes = 0;

  for (const file of files) {
    const slug = file.path.split("/")[0];
    const owner = slug.startsWith("account-")
      ? { ownerId: slug.slice("account-".length), invitationId: null }
      : ownerBySlug.get(slug);
    if (!owner) {
      skippedUnknownOwner += 1;
      continue;
    }
    const { data, error } = await auth.supabase.rpc(
      "register_legacy_storage",
      {
        p_account_id: owner.ownerId,
        p_invitation_id: owner.invitationId,
        p_slug: slug,
        p_path: file.path,
        p_bytes: file.bytes,
        p_mime_type: file.mime,
      }
    );
    if (error) {
      if (isMissingBatch2Schema(error)) {
        return NextResponse.json({ error: BATCH2_SQL_HINT }, { status: 503 });
      }
      // Akun pemilik folder branding bisa saja sudah tidak ada.
      skippedUnknownOwner += 1;
      continue;
    }
    const row = data as Record<string, unknown>;
    if (row.already_registered) {
      alreadyRegistered += 1;
    } else {
      registered += 1;
      legacyBytes += file.bytes;
    }
  }

  return NextResponse.json({
    scanned: files.length,
    registered,
    alreadyRegistered,
    skippedUnknownOwner,
    legacyBytesRegistered: legacyBytes,
    truncated,
    note: truncated
      ? "Pemindaian dibatasi 2.000 objek; jalankan lagi untuk melanjutkan sisa bucket."
      : "Media legacy tercatat sebagai legacy_unmetered dan tidak dihitung kuota.",
  });
}
