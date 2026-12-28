import { extractInvitationStoragePath } from "./entitlements.ts";

/**
 * Referensi media di konten undangan.
 *
 * Akar masalah Foto #15 raymond-lusi (2026-12-28): file terhapus
 * permanen dari Supabase + R2, tetapi URL-nya masih tercantum di
 * content.media.gallery tersimpan sehingga galeri tamu berpotensi
 * menampilkan foto rusak. Hapus file dan hapus referensi adalah dua
 * langkah terpisah di alur lama (DELETE /api/upload lalu simpan form),
 * jadi simpan yang balapan/basi bisa menghidupkan referensi file yang
 * sudah tidak ada. Helper ini dipakai server untuk membersihkan
 * referensi saat file dihapus dan menolak referensi file terhapus
 * saat konten disimpan, serta klien untuk melepas item galeri
 * berdasarkan src (bukan indeks yang bisa bergeser).
 */

export type GalleryItem = { src: string; isLandscape: boolean };

/** Lepas item galeri berdasarkan src persis, bukan indeks. */
export function removeGalleryBySrc<T extends { src: string }>(
  gallery: T[],
  src: string
): T[] {
  return gallery.filter((item) => item.src !== src);
}

function referencesDeletedPath(
  value: unknown,
  deletedPaths: ReadonlySet<string>
): boolean {
  const path = extractInvitationStoragePath(value);
  return path !== null && deletedPaths.has(path);
}

/**
 * Salin konten tanpa referensi ke path storage yang sudah terhapus.
 * - Item array string yang menunjuk file terhapus dibuang.
 * - Item array objek dengan `src` menunjuk file terhapus dibuang
 *   (galeri dan kisah).
 * - Field string skalar yang menunjuk file terhapus dikosongkan
 *   (musik, video, foto sampul, QRIS, dan sejenisnya).
 * Konten asal tidak dimutasi. Tanpa path terhapus, konten asal
 * dikembalikan apa adanya.
 */
export function stripMediaReferences<T>(content: T, deletedPaths: ReadonlySet<string>): T {
  if (deletedPaths.size === 0) return content;
  const walk = (node: unknown, depth: number): unknown => {
    if (depth > 10) return node;
    if (typeof node === "string") {
      return referencesDeletedPath(node, deletedPaths) ? "" : node;
    }
    if (Array.isArray(node)) {
      const kept: unknown[] = [];
      for (const item of node) {
        if (typeof item === "string" && referencesDeletedPath(item, deletedPaths)) {
          continue;
        }
        if (
          item &&
          typeof item === "object" &&
          !Array.isArray(item) &&
          referencesDeletedPath(
            (item as Record<string, unknown>).src,
            deletedPaths
          )
        ) {
          continue;
        }
        kept.push(walk(item, depth + 1));
      }
      return kept;
    }
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        out[key] = walk(value, depth + 1);
      }
      return out;
    }
    return node;
  };
  return walk(content, 0) as T;
}

/** True bila konten masih merujuk salah satu path terhapus. */
export function contentReferencesDeletedPath(
  content: unknown,
  deletedPaths: ReadonlySet<string>
): boolean {
  if (deletedPaths.size === 0) return false;
  return JSON.stringify(stripMediaReferences(content, deletedPaths)) !== JSON.stringify(content);
}
