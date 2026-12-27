import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/server-auth";
import { workspaceForInvitationOwner } from "@/lib/server-workspace";
import type { WorkspacePermission } from "@/lib/workspace-access";
import { isUuid } from "@/lib/vendor-credit";
import {
  DEFAULT_SHARE_TEMPLATE,
  cleanGuestName,
  defaultShareTemplateForReligion,
  parseGuestNames,
  validateShareTemplate,
} from "@/lib/share";
import { isReligionKey } from "@/lib/religious-presets";

/**
 * Share terpersonalisasi per undangan: template teks kiriman dan daftar
 * nama tamu (status terkirim ditandai manual). Akses mengikuti
 * workspace undangan: viewer/operator/impersonasi baca saja,
 * editor/admin/owner menulis. Tidak pernah masuk content publik.
 */

const SHARE_SQL_HINT =
  "Fitur share belum diaktifkan. Jalankan supabase/personal_packages.sql di Supabase SQL Editor.";

function isMissingShareSchema(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /invitation_share/.test(error.message || "")
  );
}

async function resolveInvitation(
  request: Request,
  slug: string,
  permission: WorkspacePermission
) {
  const auth = await requireAccount(request);
  if (!auth.ok) return { ok: false as const, status: auth.status, error: auth.error };
  if (!slug) return { ok: false as const, status: 400, error: "Slug wajib diisi" };
  const { data: row, error } = await auth.supabase
    .from("invitations")
    .select("id, slug, owner_id, deleted_at, content")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !row || row.deleted_at) {
    return { ok: false as const, status: 404, error: "Undangan tidak ditemukan" };
  }
  const owned = await workspaceForInvitationOwner(
    auth,
    request,
    row.owner_id ?? null,
    permission
  );
  if (!owned.ok) return { ok: false as const, status: owned.status, error: owned.error };
  const rawReligion = (
    row.content as { media?: { religion?: unknown } } | null
  )?.media?.religion;
  return {
    ok: true as const,
    auth,
    invitation: {
      id: row.id as string,
      slug: row.slug as string,
      religion: isReligionKey(rawReligion) ? rawReligion : null,
    },
    workspace: owned.workspace,
  };
}

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug")?.trim() || "";
  const resolved = await resolveInvitation(request, slug, "share:read");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { auth, invitation } = resolved;
  const [settings, guests] = await Promise.all([
    auth.supabase
      .from("invitation_share_settings")
      .select("message_template, updated_at")
      .eq("invitation_id", invitation.id)
      .maybeSingle(),
    auth.supabase
      .from("invitation_share_guests")
      .select("id, name, sent_at, created_at")
      .eq("invitation_id", invitation.id)
      .order("created_at", { ascending: true })
      .limit(1000),
  ]);
  const failed = [settings, guests].find((r) => r.error);
  if (failed?.error) {
    if (isMissingShareSchema(failed.error)) {
      return NextResponse.json(
        { error: SHARE_SQL_HINT, shareSchemaMissing: true },
        { status: 503 }
      );
    }
    console.error("[admin/share] list failed:", failed.error.message);
    return NextResponse.json({ error: "Gagal memuat daftar share" }, { status: 500 });
  }
  return NextResponse.json({
    template:
      settings.data?.message_template ||
      defaultShareTemplateForReligion(invitation.religion) ||
      DEFAULT_SHARE_TEMPLATE,
    religion: invitation.religion,
    guests: (guests.data || []).map((row) => ({
      id: row.id,
      name: row.name,
      sentAt: row.sent_at ?? null,
      createdAt: row.created_at,
    })),
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const resolved = await resolveInvitation(request, slug, "share:write");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { auth, invitation } = resolved;

  // Simpan template teks kiriman.
  if (input.template !== undefined) {
    const validated = validateShareTemplate(input.template);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const { error } = await auth.supabase
      .from("invitation_share_settings")
      .upsert(
        {
          invitation_id: invitation.id,
          message_template: validated.template,
          updated_by: auth.userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "invitation_id" }
      );
    if (error) {
      if (isMissingShareSchema(error)) {
        return NextResponse.json({ error: SHARE_SQL_HINT }, { status: 503 });
      }
      console.error("[admin/share] template save failed:", error.message);
      return NextResponse.json({ error: "Gagal menyimpan template" }, { status: 500 });
    }
    return NextResponse.json({ template: validated.template });
  }

  // Tambah tamu: satu nama, atau tempel banyak baris sekaligus.
  const parsed =
    typeof input.namesText === "string"
      ? parseGuestNames(input.namesText)
      : { names: [cleanGuestName(input.name)].filter(Boolean), truncated: false };
  if (parsed.names.length === 0) {
    return NextResponse.json({ error: "Nama tamu wajib diisi" }, { status: 400 });
  }
  // Duplikat yang sudah ada dilewati; unique index database tetap
  // menjadi penjaga terakhir bila dua request bersamaan.
  const { data: existingRows, error: existingError } = await auth.supabase
    .from("invitation_share_guests")
    .select("name")
    .eq("invitation_id", invitation.id)
    .limit(5000);
  if (existingError) {
    if (isMissingShareSchema(existingError)) {
      return NextResponse.json({ error: SHARE_SQL_HINT }, { status: 503 });
    }
    console.error("[admin/share] existing guests failed:", existingError.message);
    return NextResponse.json({ error: "Gagal menambah tamu" }, { status: 500 });
  }
  const existingNames = new Set(
    (existingRows || []).map((row) => String(row.name).trim().toLowerCase())
  );
  const freshNames = parsed.names.filter(
    (name) => !existingNames.has(name.toLowerCase())
  );
  const { data, error } =
    freshNames.length === 0
      ? { data: [], error: null }
      : await auth.supabase
          .from("invitation_share_guests")
          .insert(
            freshNames.map((name) => ({ invitation_id: invitation.id, name }))
          )
          .select("id, name, sent_at, created_at");
  if (error) {
    if (isMissingShareSchema(error)) {
      return NextResponse.json({ error: SHARE_SQL_HINT }, { status: 503 });
    }
    console.error("[admin/share] add guests failed:", error.message);
    return NextResponse.json({ error: "Gagal menambah tamu" }, { status: 500 });
  }
  const added = (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    sentAt: row.sent_at ?? null,
    createdAt: row.created_at,
  }));
  return NextResponse.json({
    added,
    skipped: parsed.names.length - added.length,
    truncated: parsed.truncated,
  });
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const resolved = await resolveInvitation(request, slug, "share:write");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  if (!isUuid(input.id) || typeof input.sent !== "boolean") {
    return NextResponse.json({ error: "Data tamu tidak valid" }, { status: 400 });
  }
  const { data, error } = await resolved.auth.supabase
    .from("invitation_share_guests")
    .update({
      sent_at: input.sent ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
    .eq("invitation_id", resolved.invitation.id)
    .select("id, name, sent_at, created_at")
    .maybeSingle();
  if (error) {
    if (isMissingShareSchema(error)) {
      return NextResponse.json({ error: SHARE_SQL_HINT }, { status: 503 });
    }
    console.error("[admin/share] mark sent failed:", error.message);
    return NextResponse.json({ error: "Gagal mengubah status terkirim" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Tamu tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({
    guest: {
      id: data.id,
      name: data.name,
      sentAt: data.sent_at ?? null,
      createdAt: data.created_at,
    },
  });
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  const input = (body ?? {}) as Record<string, unknown>;
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  const resolved = await resolveInvitation(request, slug, "share:write");
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  if (!isUuid(input.id)) {
    return NextResponse.json({ error: "Data tamu tidak valid" }, { status: 400 });
  }
  const { error } = await resolved.auth.supabase
    .from("invitation_share_guests")
    .delete()
    .eq("id", input.id)
    .eq("invitation_id", resolved.invitation.id);
  if (error) {
    if (isMissingShareSchema(error)) {
      return NextResponse.json({ error: SHARE_SQL_HINT }, { status: 503 });
    }
    console.error("[admin/share] delete guest failed:", error.message);
    return NextResponse.json({ error: "Gagal menghapus tamu" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
