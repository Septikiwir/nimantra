import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MEDIA_LIMITS, parseFfmpegProbe } from "./media-limits";

/**
 * Transkode video/musik server dengan beban terkendali (Batch 4):
 * - satu proses ffmpeg per instance; permintaan bersamaan ditolak
 *   jujur (503) alih-alih menumpuk CPU/memori;
 * - timeout keras (video 25 dtk, musik 15 dtk), 2 thread;
 * - file ditulis ke temp dan diproses dari disk, bukan ditahan
 *   sebagai banyak salinan buffer;
 * - hasil hanya dipakai bila lebih kecil (atau MOV -> MP4 demi
 *   kompatibilitas); kegagalan/timeout/tidak ada ffmpeg = file asli
 *   yang sudah lolos batas ukuran+durasi tetap disimpan, dan
 *   pemanggil melaporkan processed:false dengan jujur.
 *
 * Binary dicari dari FFMPEG_PATH lalu "ffmpeg" di PATH. Runtime
 * serverless bawaan tidak menyediakan ffmpeg; tanpa binary, batas
 * ukuran/durasi/magic-bytes tetap ditegakkan dan kompresi video/
 * musik menunggu worker transkode terpisah (lihat laporan Batch 4).
 */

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
    const outputExtension = isVideo ? "mp4" : "mp3";
    const outputContentType = isVideo ? "video/mp4" : "audio/mpeg";
    const outputPath = join(dir, `output.${outputExtension}`);
    const edge = MEDIA_LIMITS.videoMaxEdge;
    const args = isVideo
      ? [
          "-hide_banner", "-loglevel", "error", "-y",
          "-i", inputPath,
          "-vf",
          `scale='min(${edge},iw)':'min(${edge},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`,
          "-c:v", "libx264", "-preset", "veryfast", "-crf", "28",
          "-profile:v", "high", "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-b:a", "96k",
          "-movflags", "+faststart",
          "-threads", "2",
          outputPath,
        ]
      : [
          "-hide_banner", "-loglevel", "error", "-y",
          "-i", inputPath,
          "-vn", "-c:a", "libmp3lame", "-b:a", "128k", "-ac", "2",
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
      return {
        ok: true,
        buffer: input.buffer,
        extension: input.sourceExtension,
        contentType: input.sourceContentType,
        processed: false,
        durationSeconds: duration,
      };
    }
    const output = await readFile(outputPath);
    const keepConverted =
      output.length > 0 &&
      (output.length < input.buffer.length ||
        input.sourceExtension === "mov" ||
        input.sourceExtension === "wav");
    if (!keepConverted) {
      return {
        ok: true,
        buffer: input.buffer,
        extension: input.sourceExtension,
        contentType: input.sourceContentType,
        processed: false,
        durationSeconds: duration,
      };
    }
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
