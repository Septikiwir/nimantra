import type { SupabaseClient } from "@supabase/supabase-js";
import {
  collectContentStrings,
  extractInvitationStoragePath,
} from "@/lib/entitlements";
import {
  contentReferencesDeletedPath,
  stripMediaReferences,
} from "@/lib/media-references";
import { isMissingBatch2Schema } from "@/lib/server-entitlements";

/**
 * Penjaga server agar konten tersimpan tidak pernah merujuk file
 * storage yang sudah terhapus permanen (lihat lib/media-references).
 * Dipakai saat simpan undangan (POST/PATCH) dan saat hapus media
 * (DELETE /api/upload membersihkan referensi tersimpan sekalian).
 */

/**
 * Buang referensi ke file berstatus deleted dari konten yang akan
 * disimpan. Simpan dari form basi (tab lama) tidak bisa menghidupkan
 * referensi foto yang sudah dihapus. Bila tabel metadata belum ada
 * (skema lama), konten dikembalikan apa adanya: jalur legacy tidak
 * boleh berhenti, dan hapus media tetap membersihkan referensi
 * lewat stripStoredMediaReference.
 */
export async function stripDeletedStorageReferences<T extends Record<string, unknown>>(
  supabase: SupabaseClient,
  content: T
): Promise<T> {
  const paths = [
    ...new Set(
      collectContentStrings(content)
        .map((url) => extractInvitationStoragePath(url))
        .filter((path): path is string => Boolean(path))
    ),
  ];
  if (paths.length === 0) return content;
  const { data, error } = await supabase
    .from("storage_objects")
    .select("path")
    .in("path", paths)
    .eq("status", "deleted");
  if (error) {
    if (!isMissingBatch2Schema(error)) {
      console.error(
        "[media-references] lookup deleted failed:",
        error.message
      );
    }
    return content;
  }
  const deleted = new Set(
    (data || []).map((row) => row.path as string)
  );
  if (deleted.size === 0) return content;
  return stripMediaReferences(content, deleted);
}

/**
 * Bersihkan referensi satu path terhapus dari konten undangan
 * tersimpan (slug = segmen pertama path). Idempoten: undangan tidak
 * ditemukan atau referensi sudah bersih dianggap selesai. Mengembalikan
 * true bila konten benar-benar diubah.
 */
export async function stripStoredMediaReference(
  supabase: SupabaseClient,
  path: string
): Promise<boolean> {
  const slug = path.split("/")[0];
  if (!slug || slug.startsWith("account-")) return false;
  const { data: invitation, error } = await supabase
    .from("invitations")
    .select("id, content")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!invitation) return false;
  const content =
    invitation.content &&
    typeof invitation.content === "object" &&
    !Array.isArray(invitation.content)
      ? (invitation.content as Record<string, unknown>)
      : {};
  const deleted = new Set([path]);
  if (!contentReferencesDeletedPath(content, deleted)) return false;
  const cleaned = stripMediaReferences(content, deleted);
  const { error: updateError } = await supabase
    .from("invitations")
    .update({ content: cleaned })
    .eq("id", invitation.id);
  if (updateError) throw new Error(updateError.message);
  return true;
}
