// Replace sekali pakai folder Supabase fizah-hanif (61 file/265 MiB)
// dengan set bersih repo public/fizah-hanif (31 file/17,14 MiB)
// sebelum penyalinan media lama ke R2 (2026-12-28). Manifest di
// bawah adalah sidik jari set bersih yang dipakai live/demo V1:
// server hanya mengunggah byte yang ukuran+sha256-nya cocok persis,
// dan hanya menghapus file lama di luar manifest setelah ke-31 file
// terverifikasi di Supabase DAN R2. Folder lain tidak disentuh.

export type CleanFile = { path: string; bytes: number; sha256: string };

export const FIZAH_PREFIX = "fizah-hanif/";
export const FIZAH_CLEAN_SET: CleanFile[] = [
  { path: "fizah-hanif/1.webp", bytes: 117902, sha256: "07c9f2dc9d6f045101e069213c31410cb44a7b1adcad8ae9abc62788b1dbe783" },
  { path: "fizah-hanif/2.webp", bytes: 121748, sha256: "0d109ef77421757fd9fdca5d905c74a60e9ec57c3e131ffb41bcb3bec88b11b3" },
  { path: "fizah-hanif/3.webp", bytes: 57404, sha256: "ed3142b6346417413b477fa61f2015439c752152a10279fe923dffbee1e71d9e" },
  { path: "fizah-hanif/4.webp", bytes: 91126, sha256: "52b70db32e8076caf185f425c77e9729039e1a18a862fa54871ea20db4e10e2d" },
  { path: "fizah-hanif/Doa.webp", bytes: 163496, sha256: "b96e096f707c3addcbafcba9eda5dde0ad20daf3b9f14d85aba52e4b9d7bf29d" },
  { path: "fizah-hanif/Fizah.webp", bytes: 142142, sha256: "733174d4f741a77063ac5f54cd37dac307de33eda759f3fc10e3a605ec8499be" },
  { path: "fizah-hanif/Hanif.webp", bytes: 177002, sha256: "dea9f6677553088ea9cfdb322b6921ab38e5550ebb91f4e7fa75b3c8d4a503cb" },
  { path: "fizah-hanif/Qris.webp", bytes: 277728, sha256: "a6542f05804d2d7f2c8aabf854217809cf85964d511e49f23c962e45ce0db6a8" },
  { path: "fizah-hanif/Qris1.jpg", bytes: 120148, sha256: "ee26929771d7e5dab33fddc2853803e10e293723f4fa6ba8f8abff10f5b29d3b" },
  { path: "fizah-hanif/Qris2.jpg", bytes: 4921, sha256: "efb161614b55dee0be413b8be667e57167f7e33d83a754b598dfa692b34ac9b7" },
  { path: "fizah-hanif/Qris3.jpg", bytes: 4599, sha256: "23fe9246d344b5243bba3e6b41588c3e5982c6e096ca3322290f3b54bf6f11a8" },
  { path: "fizah-hanif/gallery-video.mp4", bytes: 7532979, sha256: "ed32d88ad04be99fe2ef231a8f1c7c3ac953d31ad0b19eb9ec213f76f27a4dde" },
  { path: "fizah-hanif/gallery/1.webp", bytes: 37394, sha256: "4e02af0834bd27c1167c3e4f401ad1d444e7e7f41366f42ed5a371c7b7174d72" },
  { path: "fizah-hanif/gallery/10.webp", bytes: 80322, sha256: "92c378355adf542bfc789b22de69516c84059a0a2971bf10f98cd37d3b311ca5" },
  { path: "fizah-hanif/gallery/11.webp", bytes: 185354, sha256: "e9134c8bea91421ddf2f3999b80237ba1d26ed097f38512630363aaf703c0f00" },
  { path: "fizah-hanif/gallery/12.webp", bytes: 320568, sha256: "12931264aabd718910d951bc405f89d9639b426b381ab991f165cb8a365a8c7a" },
  { path: "fizah-hanif/gallery/13.webp", bytes: 173534, sha256: "06203fc5f049b5bbdf67ae55ca2ecfbd2b92900853b4992e837552a40f0aa793" },
  { path: "fizah-hanif/gallery/14.webp", bytes: 164746, sha256: "7f8e47519b7fdcc0d82ca232353c0f06a47f449857fd7dc7eec1e8895bf577d7" },
  { path: "fizah-hanif/gallery/2.webp", bytes: 162864, sha256: "206120de76f91bc8b4261a74a23f0d0d0f599378320010cc04bb2bd39edbfb5f" },
  { path: "fizah-hanif/gallery/3.webp", bytes: 139858, sha256: "8e3e3bc4daeb79c857856ee6e878aa3e6ed42470286ac4f7c3495bcf18231907" },
  { path: "fizah-hanif/gallery/4.webp", bytes: 94464, sha256: "1c74ab0b4a13442ffbd4d3dea957477bbf7e0d0234d4dfa564fa0a9066b1bb3e" },
  { path: "fizah-hanif/gallery/5.webp", bytes: 162700, sha256: "1770a90dad24d4eabaf97e661feda2a9142455d4e12f411b4fb3afb84eb18c39" },
  { path: "fizah-hanif/gallery/6.webp", bytes: 117200, sha256: "202f5029af6fece370791020c69799d4259bbd013088eba54c7a2f9e5906e03f" },
  { path: "fizah-hanif/gallery/7.webp", bytes: 109868, sha256: "82e550c34ba72724e1a47561e750da42e2c4090d527b2dc30ed97f216ce403af" },
  { path: "fizah-hanif/gallery/8.webp", bytes: 36360, sha256: "2573264ac15c9b7001a3c25ac7985d427923f8328103d5128f06df735018f53f" },
  { path: "fizah-hanif/gallery/9.webp", bytes: 199794, sha256: "d38e585766a27350627c4303d0c24eab055159ef0377bc97cfae3b0ac0d6dab9" },
  { path: "fizah-hanif/hero-video.mp4", bytes: 2339628, sha256: "f6f28eb10c0363206156e10c356586e5a2a733929068d39d2d7e63e4e14eed27" },
  { path: "fizah-hanif/logo_hanif.png", bytes: 14218, sha256: "3fce67a1f11edc606b641ec612d447c2d7533c0d10a7f10a371846e6209299e6" },
  { path: "fizah-hanif/music.m4a", bytes: 4397108, sha256: "6c260e53e5867f6283dfe401132cace3a2eb058e6dbfee66a2767886b6bd0bc8" },
  { path: "fizah-hanif/opening.webp", bytes: 343398, sha256: "fe3cedc4309f167201eb03927bc9c7d884e5f8685a26cda343f541ff92e12e06" },
  { path: "fizah-hanif/preview.webp", bytes: 83220, sha256: "6bcf3ee3f5c036dd3e7034c96726fc9e52185ba9f0c2df6029c2e11ea3b95feb" },
];
export const FIZAH_CLEAN_BYTES = FIZAH_CLEAN_SET.reduce((s, f) => s + f.bytes, 0);
/** Satu batch unggah: cukup kecil untuk fungsi Vercel 60 detik. */
export const REPLACE_BATCH_MAX_FILES = 8;
export const REPLACE_BATCH_MAX_BYTES = 16 * 1024 * 1024;
export const REPLACE_CONFIRM = "replace-fizah-hanif";

export type OldFile = { path: string; bytes: number };
export type ReplacePlan = {
  /** File manifest yang belum ada / ukurannya beda di folder lama. */
  upload: CleanFile[];
  /** File manifest yang ukurannya sudah sama (tetap diunggah ulang+verifikasi). */
  sameSize: CleanFile[];
  /** File lama di luar manifest: dihapus hanya setelah verifikasi penuh. */
  deleteOld: OldFile[];
  oldFiles: number; oldBytes: number; deleteBytes: number;
};

export function planReplace(oldFiles: OldFile[]): ReplacePlan {
  const scoped = oldFiles.filter((f) => f.path.startsWith(FIZAH_PREFIX));
  const oldByPath = new Map(scoped.map((f) => [f.path, f]));
  const cleanPaths = new Set(FIZAH_CLEAN_SET.map((f) => f.path));
  const upload: CleanFile[] = []; const sameSize: CleanFile[] = [];
  for (const file of FIZAH_CLEAN_SET) {
    const old = oldByPath.get(file.path);
    if (old && old.bytes === file.bytes) sameSize.push(file); else upload.push(file);
  }
  const deleteOld = scoped.filter((f) => !cleanPaths.has(f.path))
    .sort((a, b) => a.path.localeCompare(b.path));
  return { upload, sameSize, deleteOld, oldFiles: scoped.length,
    oldBytes: scoped.reduce((s, f) => s + f.bytes, 0),
    deleteBytes: deleteOld.reduce((s, f) => s + f.bytes, 0) };
}

export type ReplaceRequest =
  | { ok: true; mode: "dry-run" | "apply"; cursor: number }
  | { ok: false; error: string };

/** cursor = indeks file manifest berikutnya; >=31 berarti fase hapus. */
export function validateReplaceRequest(body: unknown): ReplaceRequest {
  if (!body || typeof body !== "object" || Array.isArray(body))
    return { ok: false, error: "Body harus objek JSON" };
  const input = body as Record<string, unknown>;
  if (input.mode !== "dry-run" && input.mode !== "apply")
    return { ok: false, error: 'mode harus "dry-run" atau "apply"' };
  if (input.mode === "apply" && input.confirm !== REPLACE_CONFIRM)
    return { ok: false, error: "Konfirmasi replace tidak cocok" };
  let cursor = 0;
  if (input.cursor !== undefined) {
    if (!Number.isInteger(input.cursor) || (input.cursor as number) < 0 ||
        (input.cursor as number) > FIZAH_CLEAN_SET.length)
      return { ok: false, error: "cursor tidak valid" };
    cursor = input.cursor as number;
  }
  return { ok: true, mode: input.mode, cursor };
}

export function mimeOf(path: string): string {
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".mp4")) return "video/mp4";
  if (path.endsWith(".m4a")) return "audio/mp4";
  return "application/octet-stream";
}
