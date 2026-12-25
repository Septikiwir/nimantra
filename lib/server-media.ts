import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import {
  AUDIO_PRESET,
  MEDIA_LIMITS,
  imagePreset,
  parseFfmpegProbe,
  videoPreset,
} from "./media-limits";

/**
 * Pemrosesan media server dengan preset hemat kualitas HP
 * (keputusan user 2026-12-25, preset di lib/media-limits):
 * - foto menjadi WebP kualitas 80–85 dengan dimensi sesuai slot
 *   tampilnya; logo dan QRIS lossless agar tetap tajam terbaca;
 * - video background 720p tanpa audio, video galeri 720p dengan
 *   audio AAC 96 kbps, musik AAC 128 kbps;
 * - kompresi hanya satu kali dari file asli: file yang sudah kecil,
 *   dimensinya pas, dan formatnya sudah final disimpan apa adanya,
 *   dan hasil kompresi yang tidak lebih kecil dari aslinya dibuang;
 * - satu proses ffmpeg per instance; permintaan bersamaan ditolak
 *   jujur (503) alih-alih menumpuk CPU/memori;
 * - timeout keras (video 25 dtk, musik 15 dtk), 2 thread;
 * - kegagalan/timeout/tidak ada ffmpeg = file asli yang sudah lolos
 *   batas ukuran+durasi tetap disimpan, dan pemanggil melaporkan
 *   processed:false dengan jujur.
 *
 * Binary dicari dari FFMPEG_PATH lalu "ffmpeg" di PATH. Runtime
 * serverless bawaan tidak menyediakan ffmpeg; tanpa binary, batas
 * ukuran/durasi/magic-bytes tetap ditegakkan dan kompresi video/
 * musik menunggu worker transkode terpisah.
 */

// Beban server terkendali: satu utas libvips, tanpa cache antar-request.
sharp.concurrency(1);
sharp.cache(false);

const VIDEO_TIMEOUT_MS = 25_000;
const AUDIO_TIMEOUT_MS = 15_000;
const PROBE_TIMEOUT_MS = 5_000;

let activeTranscodes = 0;

export type TranscodeResult =
  | {
      ok: true;
      buffer: Buffer;
      extension: string;
      contentType: string;
      processed: boolean;
      durationSeconds: number | null;
    }
  | { ok: false; status: number; error: string };

export interface ProcessedImage {
  buffer: Buffer;
  extension: string;
  contentType: string;
  processed: boolean;
}

/**
 * Foto -> WebP preset slot; logo/QRIS -> PNG lossless (atau WebP
 * lossless bila PNG-nya jauh lebih besar dari aslinya, tetap
 * lossless dan terbaca). Melempar error bila file rusak/piksel
 * terlalu besar; pemanggil menolaknya jujur.
 */
export async function processImage(input: {
  buffer: Buffer;
  folder: string;
  hint: string;
  detectedType: string;
}): Promise<ProcessedImage> {
  const { buffer, folder, hint, detectedType } = input;
  // GIF animasi menjadi WebP animasi kecil; preset slot foto biasa
  // terlalu besar untuk animasi.
  const preset =
    detectedType === "image/gif"
      ? { maxWidth: 800, maxHeight: 800, quality: 80, lossless: false, keepAsIsBytes: 0 }
      : imagePreset(folder, hint);
  const sharpOptions = {
    limitInputPixels: MEDIA_LIMITS.imageMaxPixels,
    animated: detectedType === "image/gif",
  };
  const metadata = await sharp(buffer, sharpOptions).metadata();
  const width = metadata.width ?? 0;
  const height = metadata.pageHeight ?? metadata.height ?? 0;
  const needsRotate = (metadata.orientation ?? 1) > 1;
  const fitsPreset = width <= preset.maxWidth && height <= preset.maxHeight;
  const finalFormat = preset.lossless
    ? detectedType === "image/png" || detectedType === "image/webp"
    : detectedType === "image/webp";

  // Sudah kecil, dimensinya pas, formatnya final: simpan apa adanya,
  // jangan kompres ulang file yang sudah terkompresi.
  if (
    !needsRotate &&
    fitsPreset &&
    finalFormat &&
    buffer.length <= preset.keepAsIsBytes
  ) {
    return {
      buffer,
      extension: detectedType === "image/png" ? "png" : "webp",
      contentType: detectedType,
      processed: false,
    };
  }

  const pipeline = sharp(buffer, sharpOptions)
    .rotate()
    .resize({
      width: preset.maxWidth,
      height: preset.maxHeight,
      fit: "inside",
      withoutEnlargement: true,
    });

  let output: Buffer;
  let extension: string;
  let contentType: string;
  if (preset.lossless) {
    output = await pipeline.clone().png({ compressionLevel: 9 }).toBuffer();
    extension = "png";
    contentType = "image/png";
    if (output.length > buffer.length && detectedType !== "image/png") {
      // Logo/QRIS dari foto JPG bisa membengkak sebagai PNG; WebP
      // lossless sama tajamnya dan biasanya jauh lebih kecil.
      const webp = await pipeline
        .webp({ lossless: true, effort: 6 })
        .toBuffer();
      if (webp.length < output.length) {
        output = webp;
        extension = "webp";
        contentType = "image/webp";
      }
    }
  } else {
    output = await pipeline.webp({ quality: preset.quality }).toBuffer();
    extension = "webp";
    contentType = "image/webp";
  }

  // Hasil yang tidak lebih kecil dari aslinya tidak dipakai, kecuali
  // dimensi aslinya memang melebihi preset (harus diperkecil demi
  // egress tamu) atau orientasinya harus diluruskan.
  if (output.length >= buffer.length && fitsPreset && !needsRotate) {
    return {
      buffer,
      extension:
        detectedType === "image/jpeg"
          ? "jpg"
          : detectedType.replace("image/", ""),
      contentType: detectedType,
      processed: false,
    };
  }
  return { buffer: output, extension, contentType, processed: true };
}

function ffmpegBinary(): string {
  return process.env.FFMPEG_PATH || "ffmpeg";
}

function runFfmpeg(
  args: string[],
  timeoutMs: number
): Promise<{ code: number | null; stderr: string; timedOut: boolean; missing: boolean }> {
  return new Promise((resolve) => {
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const child = spawn(ffmpegBinary(), args, {
      stdio: ["ignore", "ignore", "pipe"],
    });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 64_000) stderr += chunk.toString("utf8");
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code: null,
        stderr,
        timedOut,
        missing: error.code === "ENOENT",
      });
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stderr, timedOut, missing: false });
    });
  });
}

async function probe(
  inputPath: string
): Promise<ReturnType<typeof parseFfmpegProbe> | null> {
  const result = await runFfmpeg(["-hide_banner", "-i", inputPath], PROBE_TIMEOUT_MS);
  if (result.missing) return null;
  return parseFfmpegProbe(result.stderr);
}

export async function transcodeMedia(input: {
  buffer: Buffer;
  kind: "video" | "audio";
  /** Nama field form, misalnya "heroVideo" / "galleryVideo" / "music". */
  hint: string;
  sourceExtension: string;
  sourceContentType: string;
}): Promise<TranscodeResult> {
  if (activeTranscodes >= 1) {
    return {
      ok: false,
      status: 503,
      error:
        "Server sedang memproses media lain. Tunggu sebentar lalu coba unggah lagi.",
    };
  }
  activeTranscodes += 1;
  const dir = await mkdtemp(join(tmpdir(), "nimantra-media-"));
  try {
    const inputPath = join(dir, `input.${input.sourceExtension}`);
    await writeFile(inputPath, input.buffer);
    const info = await probe(inputPath);
    const duration = info?.durationSeconds ?? null;
    const keepOriginal = (): TranscodeResult => ({
      ok: true,
      buffer: input.buffer,
      extension: input.sourceExtension,
      contentType: input.sourceContentType,
      processed: false,
      durationSeconds: duration,
    });

    // Batas durasi/dimensi ditegakkan dari isi file, bukan klaim klien.
    if (input.kind === "video") {
      if (duration !== null && duration > MEDIA_LIMITS.videoMaxSeconds) {
        return {
          ok: false,
          status: 400,
          error: `Video terlalu panjang (${Math.round(duration)} detik). Maksimal ${MEDIA_LIMITS.videoMaxSeconds} detik untuk undangan.`,
        };
      }
      if (
        (info?.width ?? 0) > 3840 ||
        (info?.height ?? 0) > 3840
      ) {
        return {
          ok: false,
          status: 400,
          error: "Resolusi video di atas 4K. Kompres ke 1080p atau 720p dulu.",
        };
      }
    } else if (duration !== null && duration > MEDIA_LIMITS.audioMaxSeconds) {
      return {
        ok: false,
        status: 400,
        error: `Musik terlalu panjang (${Math.round(duration / 60)} menit). Maksimal 10 menit.`,
      };
    }

    const isVideo = input.kind === "video";
    const preset = videoPreset(input.hint);

    // Sudah pas: simpan apa adanya, jangan transkode ulang.
    // Video MP4 H.264 720p dengan bitrate wajar (background juga
    // harus sudah tanpa audio); musik non-WAV ≤160 kbps.
    if (isVideo && info) {
      const fitsEdge =
        (info.width ?? Infinity) <= preset.maxEdge &&
        (info.height ?? Infinity) <= preset.maxEdge;
      if (
        input.sourceExtension === "mp4" &&
        info.videoCodec === "h264" &&
        fitsEdge &&
        (info.bitrateKbps ?? Infinity) <= preset.keepAsIsBitrateKbps &&
        (preset.audioBitrateKbps !== null || !info.hasAudio)
      ) {
        return keepOriginal();
      }
    }
    if (
      !isVideo &&
      info &&
      input.sourceExtension !== "wav" &&
      (info.bitrateKbps ?? Infinity) <= AUDIO_PRESET.keepAsIsBitrateKbps
    ) {
      return keepOriginal();
    }

    const outputExtension = isVideo ? "mp4" : "m4a";
    const outputContentType = isVideo ? "video/mp4" : "audio/mp4";
    const outputPath = join(dir, `output.${outputExtension}`);
    const edge = preset.maxEdge;
    const fpsFilter =
      info?.fps && info.fps > preset.maxFps ? `,fps=${preset.maxFps}` : "";
    const args = isVideo
      ? [
          "-hide_banner", "-loglevel", "error", "-y",
          "-i", inputPath,
          "-vf",
          `scale='min(${edge},iw)':'min(${edge},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2${fpsFilter}`,
          "-c:v", "libx264", "-preset", "veryfast", "-crf", String(preset.crf),
          "-profile:v", "high", "-pix_fmt", "yuv420p",
          ...(preset.audioBitrateKbps === null
            ? ["-an"]
            : ["-c:a", "aac", "-b:a", `${preset.audioBitrateKbps}k`]),
          "-movflags", "+faststart",
          "-threads", "2",
          outputPath,
        ]
      : [
          "-hide_banner", "-loglevel", "error", "-y",
          "-i", inputPath,
          "-vn", "-c:a", "aac", "-b:a", `${AUDIO_PRESET.bitrateKbps}k`, "-ac", "2",
          "-movflags", "+faststart",
          "-threads", "2",
          outputPath,
        ];
    const result = await runFfmpeg(
      args,
      isVideo ? VIDEO_TIMEOUT_MS : AUDIO_TIMEOUT_MS
    );
    if (result.missing || result.timedOut || result.code !== 0) {
      // Jujur: file asli (sudah lolos batas) disimpan apa adanya.
      console.error(
        `[media] transcode ${input.kind} skipped missing=${result.missing} timeout=${result.timedOut} code=${result.code}`
      );
      return keepOriginal();
    }
    const output = await readFile(outputPath);
    // Hasil hanya dipakai bila lebih kecil, atau demi kompatibilitas
    // (MOV/WAV) dan demi membuang audio video background.
    const stripBackgroundAudio =
      isVideo && preset.audioBitrateKbps === null && (info?.hasAudio ?? false);
    const keepConverted =
      output.length > 0 &&
      (output.length < input.buffer.length ||
        input.sourceExtension === "mov" ||
        input.sourceExtension === "wav" ||
        stripBackgroundAudio);
    if (!keepConverted) return keepOriginal();
    return {
      ok: true,
      buffer: output,
      extension: outputExtension,
      contentType: outputContentType,
      processed: true,
      durationSeconds: duration,
    };
  } finally {
    activeTranscodes -= 1;
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
