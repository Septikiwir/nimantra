import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  MEDIA_LIMITS,
  detectMediaType,
  mediaByteLimit,
  mediaTooLargeMessage,
  parseFfmpegProbe,
} from "../lib/media-limits.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("magic bytes menentukan tipe, bukan MIME klien", () => {
  assert.equal(detectMediaType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(
    detectMediaType(new TextEncoder().encode("RIFFxxxxWEBP")),
    "image/webp"
  );
  assert.equal(
    detectMediaType(new TextEncoder().encode("RIFFxxxxWAVE")),
    "audio/wav"
  );
  assert.equal(detectMediaType(new TextEncoder().encode("GIF89a")), "image/gif");
  assert.equal(
    detectMediaType(new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20])),
    "video/quicktime"
  );
  assert.equal(detectMediaType(new TextEncoder().encode("<html>")), null);
});

test("batas per jenis jauh di bawah 50 MB lama", () => {
  assert.equal(mediaByteLimit("image"), 15 * 1024 * 1024);
  assert.equal(mediaByteLimit("video"), 25 * 1024 * 1024);
  assert.equal(mediaByteLimit("audio"), 12 * 1024 * 1024);
  assert.match(mediaTooLargeMessage("video", 30 * 1024 * 1024), /60 detik/);
  assert.equal(MEDIA_LIMITS.videoMaxSeconds, 60);
  assert.equal(MEDIA_LIMITS.audioMaxSeconds, 600);
});

test("probe ffmpeg membaca durasi dan resolusi", () => {
  const info = parseFfmpegProbe(
    "Duration: 00:01:23.45, start: 0.000000, bitrate: 4200 kb/s\n" +
      "Stream #0:0: Video: h264, yuv420p, 1080x1920, 4000 kb/s"
  );
  assert.equal(Math.round(info.durationSeconds ?? 0), 83);
  assert.equal(info.width, 1080);
  assert.equal(info.height, 1920);
  assert.equal(info.bitrateKbps, 4200);
});

test("ucapan ditunda sampai cover dibuka dan di-cache CDN", () => {
  const engine = read("components/templates/InvitationEngine.tsx");
  // Lighthouse Tahap 5 memperketat gerbangnya: cover dibuka DAN
  // section RSVP mendekati viewport (wishesNear).
  assert.match(engine, /if \(preview \|\| coverOnly \|\| !opened \|\| !wishesNear\) return;/);
  for (const name of ["TemplateV1", "TemplateV4"]) {
    assert.match(
      read(`components/${name}.tsx`),
      /if \(coverOnly \|\| \(!preview && !isInvitationOpen\)\) return;/,
      name
    );
  }
  const guest = read("lib/guest-submissions.ts");
  assert.match(guest, /s-maxage=30, stale-while-revalidate=120/);
  assert.match(guest, /consumeRateLimit/);
  assert.doesNotMatch(read("lib/guest-client.ts"), /cache: "no-store"\s*\}\s*\);\s*if \(!response\.ok\) return \{ wishes/);
});

test("upload: WebP, transkode terbatas, QRIS PNG, konkurensi satu", () => {
  const upload = read("app/api/upload/route.ts");
  assert.match(upload, /detectMediaType/);
  assert.match(read("lib/server-media.ts"), /sharp\.concurrency\(1\)/);
  assert.match(read("lib/server-media.ts"), /limitInputPixels/);
  assert.match(read("lib/server-media.ts"), /\.png\(\{ compressionLevel: 9 \}\)/);
  const media = read("lib/server-media.ts");
  assert.match(media, /activeTranscodes >= 1/);
  assert.match(media, /VIDEO_TIMEOUT_MS = 25_000/);
  assert.match(media, /libx264/);
  assert.match(media, /"-c:a", "aac"/);
  assert.match(read("lib/client-media.ts"), /downscalePhoto/);
});

test("font per permukaan dan katalog/blog statis", () => {
  const layout = read("app/layout.tsx");
  assert.doesNotMatch(layout, /eb-garamond|cormorant|jost|fraunces/);
  assert.match(read("app/CatalogPreview.tsx"), /template-fonts/);
  assert.doesNotMatch(read("app/katalog/page.tsx"), /searchParams/);
  assert.match(read("app/blog/[slug]/page.tsx"), /generateStaticParams/);
});
