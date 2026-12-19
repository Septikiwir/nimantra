import {
  MEDIA_LIMITS,
  mediaByteLimit,
  mediaKindOf,
  mediaTooLargeMessage,
  platformBodyMessage,
} from "./media-limits";

/**
 * Persiapan unggah di browser agar server tidak dibebani (Batch 4):
 * foto dikecilkan dulu (sisi maks 1920px) sebelum naik, sehingga
 * unggahan kamera belasan MB tidak memakan bandwidth/memori server;
 * server tetap mengonversi final ke WebP (QRIS tetap PNG tajam).
 * Video/musik yang melewati batas body platform ditolak jujur di
 * sini dengan panduan kompresi, bukan gagal di tengah unggah.
 */

export type PreparedUpload =
  | { ok: true; file: File }
  | { ok: false; error: string };

const PHOTO_MAX_EDGE = 1920;
const PAYMENT_MAX_EDGE = 1600;

async function downscalePhoto(file: File, folder: string): Promise<File> {
  if (file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const maxEdge = folder === "payment" ? PAYMENT_MAX_EDGE : PHOTO_MAX_EDGE;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  if (scale >= 1 && file.size <= MEDIA_LIMITS.platformBodyBytes) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // QRIS/logo pembayaran dan PNG transparan tetap PNG; foto lain
  // JPEG kualitas tinggi sebagai perantara, server menjadikannya WebP.
  const keepPng = folder === "payment" || file.type === "image/png";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, keepPng ? "image/png" : "image/jpeg", 0.9)
  );
  if (!blob || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[^.]+$/, keepPng ? ".png" : ".jpg");
  return new File([blob], name, {
    type: keepPng ? "image/png" : "image/jpeg",
  });
}

export async function prepareUploadFile(
  file: File,
  folder: string
): Promise<PreparedUpload> {
  const kind = mediaKindOf(file.type);
  if (!kind) {
    return {
      ok: false,
      error: `Jenis file tidak didukung: ${file.type || "tidak dikenal"}`,
    };
  }
  if (file.size === 0 || file.size > mediaByteLimit(kind)) {
    return { ok: false, error: mediaTooLargeMessage(kind, file.size) };
  }
  const prepared =
    kind === "image" ? await downscalePhoto(file, folder) : file;
  if (prepared.size > MEDIA_LIMITS.platformBodyBytes) {
    return { ok: false, error: platformBodyMessage(kind, prepared.size) };
  }
  return { ok: true, file: prepared };
}
