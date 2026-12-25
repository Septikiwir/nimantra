import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  AUDIO_PRESET,
  imagePreset,
  parseFfmpegProbe,
  videoPreset,
} from "../lib/media-limits.ts";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Preset hemat kualitas HP (keputusan user 2026-12-25): undangan
// ditampilkan di HP, kualitas dijaga pada ukuran tampil HP,
// penyimpanan hemat, kompresi satu kali dari file asli.

test("preset foto: WebP 80-85 dimensi HP, logo dan QRIS lossless", () => {
  const gallery = imagePreset("gallery", "gallery_1");
  assert.equal(gallery.quality, 82);
  assert.equal(gallery.lossless, false);
  assert.ok(gallery.maxWidth <= 1080);

  const opening = imagePreset("media", "openingPhoto_abc");
  assert.equal(opening.quality, 85);
  assert.equal(opening.maxWidth, 1080);
  assert.equal(opening.maxHeight, 1920);

  const couple = imagePreset("couple", "bridePhoto_abc");
  assert.equal(couple.quality, 85);

  for (const [folder, hint] of [
    ["payment", "paymentQris_0"],
    ["payment", "paymentLogo_0"],
    ["media", "logo_abc"],
    ["branding", "logo"],
  ] as const) {
    const preset = imagePreset(folder, hint);
    assert.equal(preset.lossless, true, `${folder}/${hint}`);
    assert.equal(preset.quality, 100, `${folder}/${hint}`);
  }
});

test("preset video: background 720p tanpa audio, galeri 720p beraudio", () => {
  const background = videoPreset("heroVideo_abc");
  assert.equal(background.slot, "background");
  assert.equal(background.maxEdge, 1280);
  assert.equal(background.audioBitrateKbps, null);

  const gallery = videoPreset("galleryVideo_abc");
  assert.equal(gallery.slot, "gallery");
  assert.equal(gallery.maxEdge, 1280);
  assert.equal(gallery.audioBitrateKbps, 96);
  assert.ok(gallery.crf < background.crf, "galeri ditonton, kualitas lebih dijaga");
});

test("preset musik AAC 128 kbps, yang sudah kecil disimpan apa adanya", () => {
  assert.equal(AUDIO_PRESET.bitrateKbps, 128);
  assert.ok(AUDIO_PRESET.keepAsIsBitrateKbps >= AUDIO_PRESET.bitrateKbps);
});

test("probe membaca codec, audio, dan fps untuk keputusan apa adanya", () => {
  const info = parseFfmpegProbe(
    "Duration: 00:00:12.00, start: 0.000000, bitrate: 1500 kb/s\n" +
      "Stream #0:0: Video: h264 (High), yuv420p, 720x1280, 1400 kb/s, 30 fps\n" +
      "Stream #0:1: Audio: aac, 44100 Hz, stereo, 96 kb/s"
  );
  assert.equal(info.videoCodec, "h264");
  assert.equal(info.hasAudio, true);
  assert.equal(info.fps, 30);
  assert.equal(info.width, 720);
  assert.equal(info.height, 1280);
});

test("server menerapkan preset dan tidak mengompres ulang yang sudah pas", () => {
  const media = read("lib/server-media.ts");
  assert.match(media, /imagePreset\(folder, hint\)/);
  assert.match(media, /videoPreset\(input\.hint\)/);
  assert.match(media, /lossless: true/);
  assert.match(media, /"-an"/, "video background membuang audio");
  assert.match(media, /"-c:a", "aac", "-b:a", `\$\{AUDIO_PRESET\.bitrateKbps\}k`/);
  assert.doesNotMatch(media, /libmp3lame/, "musik bukan MP3 lagi");
  assert.match(media, /keepAsIsBytes/);
  assert.match(media, /keepAsIsBitrateKbps/);

  const upload = read("app/api/upload/route.ts");
  assert.match(upload, /processImage\(/);
  assert.match(upload, /hint,/);

  const client = read("lib/client-media.ts");
  assert.match(
    client,
    /if \(file\.size <= MEDIA_LIMITS\.platformBodyBytes\) return file;/,
    "browser tidak mengompres ganda foto yang muat sekali kirim"
  );
});
