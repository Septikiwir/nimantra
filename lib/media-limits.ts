/**
 * Batas + preset kompresi media bersama klien + server.
 *
 * Prinsip (keputusan user 2026-12-25): undangan ditampilkan di HP,
 * jadi kualitas dijaga pada ukuran tampil HP, sedangkan file yang
 * disimpan dibuat hemat. Kompresi hanya satu kali dari file asli;
 * file yang sudah kecil dan dimensinya sudah pas disimpan apa adanya
 * tanpa kompresi ulang. Foto menjadi WebP kualitas 80–85 dengan
 * dimensi sesuai slot tampilnya; logo dan QRIS lossless agar tetap
 * tajam dan terbaca; video background 720p tanpa audio; video
 * galeri 720p; musik AAC 128 kbps.
 * Angka di sini satu-satunya sumber kebenaran untuk pesan ke pengguna.
 */

export type MediaKind = "image" | "gif" | "video" | "audio";

export const MEDIA_LIMITS = {
  /** Foto sebelum konversi WebP (browser mengecilkan lebih dulu). */
  imageBytes: 15 * 1024 * 1024,
  gifBytes: 8 * 1024 * 1024,
  videoBytes: 25 * 1024 * 1024,
  audioBytes: 12 * 1024 * 1024,
  /**
   * Batas body request platform serverless saat ini (±4,5 MB).
   * Video/musik di atas ini ditolak jujur di browser sebelum unggah,
   * bukan gagal misterius di tengah jalan. Foto lolos karena
   * dikecilkan di browser lebih dulu.
   */
  platformBodyBytes: 4_400_000,
  videoMaxSeconds: 60,
  audioMaxSeconds: 600,
  /** Piksel input foto maksimum (anti decompression bomb). */
  imageMaxPixels: 50_000_000,
  /** Sisi terpanjang video hasil transkode (720x1280 / 1280x720). */
  videoMaxEdge: 1280,
} as const;

/**
 * Preset foto per slot tampil di HP (lebar undangan maks ±430px,
 * layar retina ±2,5x). `hint` adalah nama field form (segmen ketiga
 * path unggah), misalnya "openingPhoto" atau "paymentQris_0".
 * Lossless untuk logo/QRIS: kualitas persis, tetap tajam terbaca.
 */
export interface ImagePreset {
  maxWidth: number;
  maxHeight: number;
  /** Kualitas WebP 80–85 untuk foto; 100 untuk slot lossless. */
  quality: number;
  lossless: boolean;
  /** Di bawah ukuran ini + dimensi pas + format sudah final = simpan apa adanya. */
  keepAsIsBytes: number;
}

export function imagePreset(folder: string, hint: string): ImagePreset {
  const field = hint.toLowerCase();
  // QRIS, logo bank, chip pembayaran: lossless, tidak boleh ada artefak.
  if (folder === "payment") {
    return { maxWidth: 1200, maxHeight: 1200, quality: 100, lossless: true, keepAsIsBytes: 300 * 1024 };
  }
  // Logo undangan dan logo branding vendor: lossless, transparansi utuh.
  if (folder === "branding" || field.includes("logo")) {
    return { maxWidth: 800, maxHeight: 800, quality: 100, lossless: true, keepAsIsBytes: 300 * 1024 };
  }
  if (folder === "gallery" || folder === "story") {
    return { maxWidth: 1080, maxHeight: 1440, quality: 82, lossless: false, keepAsIsBytes: 350 * 1024 };
  }
  if (folder === "couple") {
    return { maxWidth: 1000, maxHeight: 1250, quality: 85, lossless: false, keepAsIsBytes: 350 * 1024 };
  }
  // Folder demo (tab Media Demo CMS): slot ditentukan hint field,
  // presetnya sama persis dengan slot undangan yang setara.
  if (folder === "demo") {
    if (field.startsWith("gallery") || field.startsWith("story") || field.startsWith("quotebackground")) {
      return { maxWidth: 1080, maxHeight: 1440, quality: 82, lossless: false, keepAsIsBytes: 350 * 1024 };
    }
    if (field.startsWith("bridephoto") || field.startsWith("groomphoto")) {
      return { maxWidth: 1000, maxHeight: 1250, quality: 85, lossless: false, keepAsIsBytes: 350 * 1024 };
    }
  }
  if (field.includes("openingphoto")) {
    return { maxWidth: 1080, maxHeight: 1920, quality: 85, lossless: false, keepAsIsBytes: 450 * 1024 };
  }
  if (field.includes("ogimage")) {
    return { maxWidth: 1200, maxHeight: 630, quality: 85, lossless: false, keepAsIsBytes: 350 * 1024 };
  }
  if (folder === "quote") {
    return { maxWidth: 1080, maxHeight: 1440, quality: 82, lossless: false, keepAsIsBytes: 350 * 1024 };
  }
  if (folder === "blog") {
    // Artikel dibaca juga di desktop, jadi sedikit lebih besar.
    return { maxWidth: 1600, maxHeight: 1200, quality: 85, lossless: false, keepAsIsBytes: 500 * 1024 };
  }
  return { maxWidth: 1080, maxHeight: 1440, quality: 85, lossless: false, keepAsIsBytes: 350 * 1024 };
}

/**
 * Preset video per slot. Background (heroVideo) senyap dan tertutup
 * teks, jadi audio dibuang dan CRF sedikit lebih hemat; video galeri
 * benar-benar ditonton tamu, CRF lebih rendah (lebih bagus) dan
 * audionya dipertahankan AAC 96 kbps. Keduanya 720p (sisi panjang
 * maks 1280) dan maks 30 fps, cukup tajam di layar HP.
 */
export interface VideoPreset {
  slot: "background" | "gallery" | "generic";
  maxEdge: number;
  crf: number;
  /** null = buang trek audio. */
  audioBitrateKbps: number | null;
  maxFps: number;
  /** MP4 H.264 di bawah bitrate ini + dimensi pas = simpan apa adanya. */
  keepAsIsBitrateKbps: number;
}

export function videoPreset(hint: string): VideoPreset {
  const field = hint.toLowerCase();
  if (field.includes("herovideo") || field.includes("background")) {
    return { slot: "background", maxEdge: 1280, crf: 27, audioBitrateKbps: null, maxFps: 30, keepAsIsBitrateKbps: 1800 };
  }
  if (field.includes("galleryvideo")) {
    return { slot: "gallery", maxEdge: 1280, crf: 24, audioBitrateKbps: 96, maxFps: 30, keepAsIsBitrateKbps: 2600 };
  }
  return { slot: "generic", maxEdge: 1280, crf: 25, audioBitrateKbps: 96, maxFps: 30, keepAsIsBitrateKbps: 2200 };
}

/** Musik: AAC 128 kbps stereo; file yang sudah ≤160 kbps disimpan apa adanya. */
export const AUDIO_PRESET = {
  bitrateKbps: 128,
  keepAsIsBitrateKbps: 160,
} as const;

export function mediaKindOf(mimeType: string): MediaKind | null {
  if (mimeType === "image/gif") return "gif";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  return null;
}

export function mediaByteLimit(kind: MediaKind): number {
  switch (kind) {
    case "image":
      return MEDIA_LIMITS.imageBytes;
    case "gif":
      return MEDIA_LIMITS.gifBytes;
    case "video":
      return MEDIA_LIMITS.videoBytes;
    case "audio":
      return MEDIA_LIMITS.audioBytes;
  }
}

export function formatMediaBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

const KIND_LABEL: Record<MediaKind, string> = {
  image: "Foto",
  gif: "GIF",
  video: "Video",
  audio: "Musik",
};

/** Pesan penolakan jujur, sama di browser dan server. */
export function mediaTooLargeMessage(kind: MediaKind, bytes: number): string {
  return (
    `${KIND_LABEL[kind]} terlalu besar (${formatMediaBytes(bytes)}). ` +
    `Maksimal ${formatMediaBytes(mediaByteLimit(kind))} sebelum kompresi. ` +
    (kind === "video"
      ? "Potong durasinya (maks. 60 detik) atau kompres ke 720p dulu."
      : kind === "audio"
        ? "Potong durasinya (maks. 10 menit) atau kompres ke AAC/MP3 96–128 kbps dulu."
        : "Kecilkan resolusinya dulu, lalu coba lagi.")
  );
}

export function platformBodyMessage(kind: MediaKind, bytes: number): string {
  return (
    `${KIND_LABEL[kind]} ${formatMediaBytes(bytes)} melewati batas unggah ` +
    `sekali kirim (${formatMediaBytes(MEDIA_LIMITS.platformBodyBytes)}). ` +
    (kind === "video"
      ? "Kompres ke 720p dan potong maks. 60 detik agar muat dan ringan dibuka tamu."
      : "Kompres ke AAC/MP3 96–128 kbps agar muat dan ringan diputar tamu.")
  );
}

/**
 * Deteksi tipe dari magic bytes, bukan MIME kiriman klien.
 * Mengembalikan MIME kanonis atau null bila tidak dikenali.
 */
export function detectMediaType(head: Uint8Array): string | null {
  const b = head;
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...b.slice(start, start + length));
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return "image/png";
  }
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    return "image/webp";
  }
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") {
    return "audio/wav";
  }
  if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) {
    return "image/gif";
  }
  if (b.length >= 4 && ascii(0, 4) === "OggS") return "audio/ogg";
  if (b.length >= 3 && ascii(0, 3) === "ID3") return "audio/mpeg";
  if (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) {
    return "audio/mpeg";
  }
  if (
    b.length >= 4 &&
    b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3
  ) {
    return "video/webm";
  }
  if (b.length >= 12 && ascii(4, 4) === "ftyp") {
    const brand = ascii(8, 4);
    if (brand.startsWith("avif") || brand.startsWith("avis")) return "image/avif";
    if (brand.startsWith("M4A") || brand.startsWith("M4B")) return "audio/mp4";
    if (brand.startsWith("qt")) return "video/quicktime";
    return "video/mp4";
  }
  return null;
}

/** Parse durasi + resolusi + codec dari stderr `ffmpeg -i` (tanpa ffprobe). */
export function parseFfmpegProbe(stderr: string): {
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  bitrateKbps: number | null;
  videoCodec: string | null;
  hasAudio: boolean;
  fps: number | null;
} {
  const duration = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const durationSeconds = duration
    ? Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3])
    : null;
  const video = stderr.match(/Video:\s*([a-z0-9]+)[^\n]*?(\d{2,5})x(\d{2,5})/i);
  const bitrate = stderr.match(/bitrate:\s*(\d+)\s*kb\/s/);
  const fps = stderr.match(/(\d+(?:\.\d+)?)\s*fps/);
  return {
    durationSeconds,
    width: video ? Number(video[2]) : null,
    height: video ? Number(video[3]) : null,
    bitrateKbps: bitrate ? Number(bitrate[1]) : null,
    videoCodec: video ? video[1].toLowerCase() : null,
    hasAudio: /Stream #[^\n]*Audio:/.test(stderr),
    fps: fps ? Number(fps[1]) : null,
  };
}
