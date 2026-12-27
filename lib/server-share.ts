import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "./vendor-credit.ts";
import {
  DEFAULT_SHARE_TEMPLATE,
  cleanGuestName,
  defaultShareTemplateForReligion,
  parseGuestNames,
  validateShareTemplate,
} from "./share.ts";

/**
 * Operasi database bersama untuk daftar share terpersonalisasi dan template WA.
 * Dipakai bersama oleh `/api/admin/share` (admin/vendor login) dan
 * `/api/tamu/share` (portal pengantin ber-PIN).
 */

export const SHARE_SQL_HINT =
  "Fitur share belum diaktifkan. Jalankan supabase/personal_packages.sql di Supabase SQL Editor.";

export function isMissingShareSchema(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /invitation_share/.test(error.message || "")
  );
}

export type ShareServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; shareSchemaMissing?: boolean };

export async function loadInvitationShareState(
  supabase: SupabaseClient,
  invitationId: string,
  religion: string | null
): Promise<
  ShareServiceResult<{
    template: string;
    guests: { id: string; name: string; sentAt: string | null; createdAt: string }[];
  }>
> {
  const [settings, guests] = await Promise.all([
    supabase
      .from("invitation_share_settings")
      .select("message_template, updated_at")
      .eq("invitation_id", invitationId)
      .maybeSingle(),
    supabase
      .from("invitation_share_guests")
      .select("id, name, sent_at, created_at")
      .eq("invitation_id", invitationId)
      .order("created_at", { ascending: true })
      .limit(1000),
  ]);
  const failed = [settings, guests].find((r) => r.error);
  if (failed?.error) {
    if (isMissingShareSchema(failed.error)) {
      return {
        ok: false,
        status: 503,
        error: SHARE_SQL_HINT,
        shareSchemaMissing: true,
      };
    }
    console.error("[share] list failed:", failed.error.message);
    return { ok: false, status: 500, error: "Gagal memuat daftar share" };
  }
  return {
    ok: true,
    data: {
      template:
        settings.data?.message_template ||
        defaultShareTemplateForReligion(religion) ||
        DEFAULT_SHARE_TEMPLATE,
      guests: (guests.data || []).map((row) => ({
        id: row.id as string,
        name: row.name as string,
        sentAt: (row.sent_at as string | null) ?? null,
        createdAt: row.created_at as string,
      })),
    },
  };
}

export async function saveInvitationShareTemplate(
  supabase: SupabaseClient,
  invitationId: string,
  rawTemplate: unknown,
  updatedByUserId: string | null
): Promise<ShareServiceResult<{ template: string }>> {
  const validated = validateShareTemplate(rawTemplate);
  if (!validated.ok) {
    return { ok: false, status: 400, error: validated.error };
  }
  const { error } = await supabase.from("invitation_share_settings").upsert(
    {
      invitation_id: invitationId,
      message_template: validated.template,
      updated_by: updatedByUserId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "invitation_id" }
  );
  if (error) {
    if (isMissingShareSchema(error)) {
      return { ok: false, status: 503, error: SHARE_SQL_HINT };
    }
    console.error("[share] template save failed:", error.message);
    return { ok: false, status: 500, error: "Gagal menyimpan template" };
  }
  return { ok: true, data: { template: validated.template } };
}

export async function addInvitationShareGuests(
  supabase: SupabaseClient,
  invitationId: string,
  input: { namesText?: unknown; name?: unknown }
): Promise<
  ShareServiceResult<{
    added: { id: string; name: string; sentAt: string | null; createdAt: string }[];
    skipped: number;
    truncated: boolean;
  }>
> {
  const parsed =
    typeof input.namesText === "string"
      ? parseGuestNames(input.namesText)
      : { names: [cleanGuestName(input.name)].filter(Boolean), truncated: false };
  if (parsed.names.length === 0) {
    return { ok: false, status: 400, error: "Nama tamu wajib diisi" };
  }

  const { data: existingRows, error: existingError } = await supabase
    .from("invitation_share_guests")
    .select("name")
    .eq("invitation_id", invitationId)
    .limit(5000);
  if (existingError) {
    if (isMissingShareSchema(existingError)) {
      return { ok: false, status: 503, error: SHARE_SQL_HINT };
    }
    console.error("[share] existing guests failed:", existingError.message);
    return { ok: false, status: 500, error: "Gagal menambah tamu" };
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
      : await supabase
          .from("invitation_share_guests")
          .insert(freshNames.map((name) => ({ invitation_id: invitationId, name })))
          .select("id, name, sent_at, created_at");
  if (error) {
    if (isMissingShareSchema(error)) {
      return { ok: false, status: 503, error: SHARE_SQL_HINT };
    }
    console.error("[share] add guests failed:", error.message);
    return { ok: false, status: 500, error: "Gagal menambah tamu" };
  }

  const added = (data || []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    sentAt: (row.sent_at as string | null) ?? null,
    createdAt: row.created_at as string,
  }));
  return {
    ok: true,
    data: {
      added,
      skipped: parsed.names.length - added.length,
      truncated: parsed.truncated,
    },
  };
}

export async function toggleInvitationShareGuestSent(
  supabase: SupabaseClient,
  invitationId: string,
  id: unknown,
  sent: unknown
): Promise<
  ShareServiceResult<{
    guest: { id: string; name: string; sentAt: string | null; createdAt: string };
  }>
> {
  if (!isUuid(id) || typeof sent !== "boolean") {
    return { ok: false, status: 400, error: "Data tamu tidak valid" };
  }
  const { data, error } = await supabase
    .from("invitation_share_guests")
    .update({
      sent_at: sent ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("invitation_id", invitationId)
    .select("id, name, sent_at, created_at")
    .maybeSingle();
  if (error) {
    if (isMissingShareSchema(error)) {
      return { ok: false, status: 503, error: SHARE_SQL_HINT };
    }
    console.error("[share] mark sent failed:", error.message);
    return { ok: false, status: 500, error: "Gagal mengubah status terkirim" };
  }
  if (!data) {
    return { ok: false, status: 404, error: "Tamu tidak ditemukan" };
  }
  return {
    ok: true,
    data: {
      guest: {
        id: data.id as string,
        name: data.name as string,
        sentAt: (data.sent_at as string | null) ?? null,
        createdAt: data.created_at as string,
      },
    },
  };
}

export async function removeInvitationShareGuest(
  supabase: SupabaseClient,
  invitationId: string,
  id: unknown
): Promise<ShareServiceResult<{ success: true }>> {
  if (!isUuid(id)) {
    return { ok: false, status: 400, error: "Data tamu tidak valid" };
  }
  const { error } = await supabase
    .from("invitation_share_guests")
    .delete()
    .eq("id", id)
    .eq("invitation_id", invitationId);
  if (error) {
    if (isMissingShareSchema(error)) {
      return { ok: false, status: 503, error: SHARE_SQL_HINT };
    }
    console.error("[share] delete guest failed:", error.message);
    return { ok: false, status: 500, error: "Gagal menghapus tamu" };
  }
  return { ok: true, data: { success: true } };
}
