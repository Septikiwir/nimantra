#!/usr/bin/env node
/**
 * Perekam video demo Ulemika (Opsi A: skrip lokal Playwright + ffmpeg).
 *
 * Membuka demo live (atau --base lain) dalam viewport mobile 390×694,
 * menahan cover, menekan Buka Undangan, scroll perlahan sampai footer,
 * lalu mengubah WebM menjadi MP4 portrait dan memux musik demo.
 *
 * Floating WhatsApp dan pill demo disembunyikan. Cara resmi: token
 * Mode Rekam dari admin utama (POST /api/admin/landing/demo-record-token,
 * perlu env DEMO_RECORD_SECRET di Vercel) lewat --token atau env
 * ULEMIKA_RECORD_TOKEN. Tanpa token, skrip menyembunyikan pill/WA lewat
 * CSS yang disuntikkan ke halaman rekaman lokal saja; halaman publik
 * tidak berubah. Tombol musik tema TETAP tampil (keputusan pemilik).
 *
 * Playwright bukan dependensi produksi; pasang sekali di komputer
 * perekam:  npm i -D playwright && npx playwright install chromium
 * ffmpeg harus ada di PATH.
 *
 * Contoh:
 *   node scripts/record-demo.mjs v1 sogan-keraton lengkung-krem monogram-sakinah
 *   node scripts/record-demo.mjs --duration 45 --out ~/video-demo v1
 *   ULEMIKA_RECORD_TOKEN=... node scripts/record-demo.mjs v1
 */
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const args = process.argv.slice(2);
const themes = [];
const opts = {
  base: "https://ulemika.id",
  duration: 45,
  out: path.resolve("video-demo"),
  token: process.env.ULEMIKA_RECORD_TOKEN || "",
  music: true,
  scale: 2,
  executablePath: process.env.CHROMIUM_PATH || "",
  viaNodeFetch: false,
};
for (let i = 0; i < args.length; i += 1) {
  const a = args[i];
  if (a === "--base") opts.base = args[++i];
  else if (a === "--duration") opts.duration = Number(args[++i]);
  else if (a === "--out") opts.out = path.resolve(args[++i]);
  else if (a === "--token") opts.token = args[++i];
  else if (a === "--scale") opts.scale = Number(args[++i]);
  else if (a === "--no-music") opts.music = false;
  else if (a === "--via-node-fetch") opts.viaNodeFetch = true;
  else if (a === "--help" || a === "-h") {
    console.log("Pakai: node scripts/record-demo.mjs [--base URL] [--duration detik] [--out folder] [--token TOKEN] [--no-music] <tema...>");
    process.exit(0);
  } else themes.push(a);
}
if (!themes.length) {
  console.error("Sebutkan minimal satu slug tema, mis. v1 sogan-keraton");
  process.exit(1);
}

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    console.error(
      "Playwright belum terpasang. Jalankan: npm i -D playwright && npx playwright install chromium"
    );
    process.exit(1);
  }
}

const VIEWPORT = { width: 390, height: 694 };
const COVER_HOLD_MS = 2000;
const HERO_HOLD_MS = 2500;
const FOOTER_HOLD_MS = 2500;

async function recordTheme(browser, theme) {
  const work = await mkdtemp(path.join(tmpdir(), `rekam-${theme}-`));
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: opts.scale,
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir: work, size: VIEWPORT },
  });
  const page = await context.newPage();
  if (opts.viaNodeFetch) {
    // Jaringan yang hanya mengizinkan proxy untuk proses Node (bukan
    // Chromium): teruskan permintaan halaman lewat fetch Node.
    await page.route("**/*", async (route) => {
      const req = route.request();
      try {
        const res = await fetch(req.url(), {
          method: req.method(),
          headers: req.headers(),
          body: ["GET", "HEAD"].includes(req.method()) ? undefined : req.postDataBuffer() || undefined,
          redirect: "manual",
        });
        const headers = {};
        res.headers.forEach((value, key) => {
          if (!["content-encoding", "content-length", "transfer-encoding"].includes(key)) headers[key] = value;
        });
        await route.fulfill({ status: res.status, headers, body: Buffer.from(await res.arrayBuffer()) });
      } catch {
        await route.abort().catch(() => undefined);
      }
    });
  }
  const startedAt = Date.now();
  const query = opts.token ? `?rekam=${encodeURIComponent(opts.token)}` : "";
  const url = `${opts.base.replace(/\/$/, "")}/demo/${theme}${query}`;
  console.log(`[${theme}] membuka ${url}`);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

  // Sembunyikan pill demo + floating WhatsApp + scrollbar di rekaman.
  // Tombol musik tema sengaja tidak disentuh.
  // scroll-behavior WAJIB auto: globals.css memasang smooth di html,
  // dan penetapan scrollTop per frame dengan smooth memulai animasi
  // baru tiap frame — halaman merayap ±120px/detik menahan, lalu
  // mengejar cepat ke footer begitu target berhenti (terukur di V1).
  await page.addStyleTag({
    content: `
      [data-demo-pill="true"]{display:none!important}
      a[href*="wa.me"],a[href*="api.whatsapp.com"]{display:none!important}
      html,body{scroll-behavior:auto!important;scrollbar-width:none!important}
      html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}
    `,
  }).catch(() => undefined);

  // Pramuat gambar di latar selagi cover ditahan supaya scroll tidak
  // tersendat decode gambar lazy di tengah jalan.
  await page.evaluate(() => {
    for (const img of Array.from(document.images)) {
      img.loading = "eager";
      img.decode().catch(() => undefined);
    }
  }).catch(() => undefined);

  // Tunggu cover siap: sinyal Mode Rekam bila ada, selain itu font +
  // gambar pertama selesai, lalu beri waktu animasi masuk cover.
  await page
    .waitForFunction(
      () => window.__ULEMIKA_RECORD_READY__ === true,
      null,
      { timeout: 9000 }
    )
    .catch(async () => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images)
            .filter((img) => img.complete && img.naturalWidth > 0)
            .slice(0, 8)
            .map((img) => img.decode().catch(() => undefined))
        );
      }).catch(() => undefined);
    });
  const readyAt = Date.now();
  await page.waitForTimeout(COVER_HOLD_MS);

  const openButton = page.getByRole("button", { name: /buka undangan/i }).first();
  await openButton.click({ timeout: 15000 });
  const openedAt = Date.now();
  // Animasi pembuka sebagian tema berjalan sampai ±9,5 detik dan
  // scroll terkunci selama itu; tunggu halaman benar-benar bisa
  // di-scroll (animasi pembuka ikut terekam), maksimal 14 detik.
  await page
    .waitForFunction(
      () => {
        // Versi-baru mengunci body selama animasi pembuka (±9,5 dtk);
        // root tema sendiri terlihat "bisa scroll" sejak awal padahal
        // overflow hidden, jadi syaratnya dokumen yang memanjang dan
        // kunci body lepas.
        const doc = document.documentElement;
        return (
          doc.scrollHeight > window.innerHeight + 200 &&
          getComputedStyle(document.body).overflow !== "hidden"
        );
      },
      null,
      { timeout: 14000 }
    )
    .catch(() => undefined);
  const unlockWaitMs = Date.now() - openedAt;
  await page.waitForTimeout(HERO_HOLD_MS);

  // Musik demo: ambil sumber audio yang sedang diputar tema.
  const musicSrc = opts.music
    ? await page.evaluate(() => {
        const audio = document.querySelector("audio");
        return audio ? audio.currentSrc || audio.src : "";
      }).catch(() => "")
    : "";

  // Tunggu pramuat gambar selesai (dibatasi) selagi hero ditahan,
  // supaya tidak ada decode besar di tengah scroll.
  const preloadStartedAt = Date.now();
  await page.evaluate(async () => {
    const pending = Array.from(document.images).map((img) => {
      img.loading = "eager";
      return img.decode().catch(() => undefined);
    });
    await Promise.race([
      Promise.all(pending),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  }).catch(() => undefined);
  const preloadMs = Date.now() - preloadStartedAt;

  // Scroll perlahan sampai footer, kecepatan merata: ramp naik/turun
  // singkat di awal/akhir, selebihnya konstan. Posisi digerakkan
  // integrator kecepatan per frame (dt dibatasi) — bukan fungsi
  // waktu dinding — jadi frame yang tersendat tidak membuat posisi
  // melompat mengejar target. Bergerak bertahap supaya animasi
  // reveal section (IntersectionObserver) berjalan.
  // Scroll diperlambat 20% dari koreografi awal (keputusan pemilik):
  // waktu scroll ×1,25 sehingga kecepatan jelajah ×0,8 untuk semua
  // tema, termasuk yang belum menyentuh batas kecepatan di bawah.
  const scrollMs = Math.round(
    Math.max(
      8000,
      opts.duration * 1000 -
        COVER_HOLD_MS -
        unlockWaitMs -
        HERO_HOLD_MS -
        preloadMs -
        FOOTER_HOLD_MS
    ) * 1.25
  );
  const scrollStats = await page.evaluate(async (ms) => {
    const doc = document.scrollingElement || document.documentElement;
    const inner = Array.from(document.querySelectorAll("div"))
      .filter((e) => e.scrollHeight > e.clientHeight + 200 && e.clientHeight >= window.innerHeight - 4)
      .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    const scroller = doc.scrollHeight > window.innerHeight + 200 ? doc : inner || doc;
    // Matikan smooth-scroll di penggulung mana pun yang dipakai.
    for (const el of [document.documentElement, document.body, scroller]) {
      if (el && el.style) el.style.setProperty("scroll-behavior", "auto", "important");
    }
    const startY = scroller.scrollTop;
    const maxYOf = () => Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    let maxY = maxYOf();
    const distance = Math.max(0, maxY - startY);
    // Batas kecepatan jelajah ±288px/detik (20% lebih lambat dari
    // ±360px/detik awal): tema dengan animasi pembuka panjang
    // (versi-baru ±9,5 dtk) memperpanjang durasi total, bukan
    // memaksa scroll cepat mengejar target.
    ms = Math.max(ms, distance / 0.288 + 1500);
    const rampMs = Math.min(1500, ms * 0.08);
    // Profil trapesium: luas di bawah kurva kecepatan = jarak.
    const cruiseSpeed = distance / Math.max(1, ms - rampMs);
    let y = startY;
    let speed = 0;
    let last = performance.now();
    const t0 = last;
    let lastMeasure = last;
    await new Promise((resolve) => {
      const step = (now) => {
        const elapsed = now - t0;
        // dt dibatasi 50ms: frame tersendat memperpanjang scroll
        // sedikit, tidak melompat.
        const dt = Math.min(50, Math.max(0, now - last));
        last = now;
        if (now - lastMeasure > 500) {
          lastMeasure = now;
          maxY = Math.max(maxY, maxYOf());
        }
        const remaining = maxY - y;
        const rampIn = Math.min(1, elapsed / rampMs);
        // Ramp turun berbasis waktu, bukan sisa jarak: kecepatan
        // sebanding sisa jarak meluruh asimtotik dan tidak pernah
        // tiba di footer.
        const rampOut = Math.min(1, Math.max(0, (ms - elapsed) / rampMs));
        const ease = (v) => v * v * (3 - 2 * v);
        let targetSpeed =
          elapsed > ms
            ? cruiseSpeed * 0.5
            : cruiseSpeed * Math.min(ease(rampIn), ease(rampOut));
        // Umpan balik lembut: bila tinggi konten berubah, sesuaikan
        // kecepatan perlahan agar tetap tiba di footer tepat waktu.
        const timeLeft = Math.max(1, ms - elapsed);
        const needed = remaining / timeLeft;
        targetSpeed = Math.min(
          cruiseSpeed * 1.35,
          Math.max(cruiseSpeed * 0.65, targetSpeed * 0.7 + needed * 0.3)
        );
        // Dekat footer melambat, tetapi beri lantai kecepatan agar
        // benar-benar tiba; sisa ≤2px diselesaikan di bawah.
        if (remaining < cruiseSpeed * rampMs) {
          targetSpeed = Math.max(
            0.08,
            Math.min(targetSpeed, Math.max(0.08, remaining / 400))
          );
        }
        // Kecepatan berubah halus, tidak melonjak antar-frame.
        speed += (targetSpeed - speed) * Math.min(1, dt / 180);
        y = Math.min(maxY, y + speed * dt);
        scroller.scrollTop = y;
        if (remaining <= 2 || elapsed > ms * 1.6) {
          scroller.scrollTop = maxYOf();
          resolve();
        } else {
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    });
    return {
      distance: Math.round(distance),
      cruisePxPerSec: Math.round(cruiseSpeed * 1000),
      scrollMs: Math.round(performance.now() - t0),
      finalY: Math.round(scroller.scrollTop),
      maxY: Math.round(maxYOf()),
    };
  }, scrollMs);
  console.log(
    `[${theme}] scroll ${scrollStats.distance}px, kecepatan jelajah ` +
      `${scrollStats.cruisePxPerSec}px/dtk, ${scrollStats.scrollMs}ms, ` +
      `akhir ${scrollStats.finalY}/${scrollStats.maxY}px`
  );
  await page.waitForTimeout(FOOTER_HOLD_MS);

  const video = page.video();
  await context.close();
  const webmPath = video ? await video.path() : "";
  if (!webmPath) throw new Error("Video WebM tidak dihasilkan Playwright");

  await mkdir(opts.out, { recursive: true });
  const mp4Path = path.join(opts.out, `demo-${theme}.mp4`);
  const trimSeconds = Math.max(0, (readyAt - startedAt) / 1000 - 0.3);
  const musicDelaySeconds = Math.max(0, (openedAt - readyAt) / 1000 + 0.3);

  let musicPath = "";
  if (musicSrc) {
    try {
      const res = await fetch(musicSrc);
      if (res.ok) {
        musicPath = path.join(work, "musik");
        await writeFile(musicPath, Buffer.from(await res.arrayBuffer()));
      }
    } catch {
      musicPath = "";
    }
  }

  // Durasi akhir bisa melebihi target (animasi pembuka panjang /
  // batas kecepatan scroll), jadi fade musik mengikuti panjang
  // rekaman sebenarnya.
  const recordedSeconds =
    (COVER_HOLD_MS + unlockWaitMs + HERO_HOLD_MS + preloadMs + scrollStats.scrollMs + FOOTER_HOLD_MS) /
    1000;
  const ffmpegArgs = ["-y", "-ss", String(trimSeconds), "-i", webmPath];
  if (musicPath) {
    ffmpegArgs.push("-i", musicPath);
    ffmpegArgs.push(
      "-filter_complex",
      `[0:v]scale=${VIEWPORT.width * opts.scale}:${VIEWPORT.height * opts.scale}:flags=lanczos[v];[1:a]adelay=${Math.round(musicDelaySeconds * 1000)}:all=1,afade=t=out:st=${Math.max(1, recordedSeconds - 2)}:d=2[a]`,
      "-map", "[v]", "-map", "[a]", "-shortest"
    );
  }
  if (!musicPath) {
    ffmpegArgs.push("-vf", `scale=${VIEWPORT.width * opts.scale}:${VIEWPORT.height * opts.scale}:flags=lanczos`);
  }
  ffmpegArgs.push(
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
    "-movflags", "+faststart",
    ...(musicPath ? ["-c:a", "aac", "-b:a", "128k"] : ["-an"]),
    mp4Path
  );
  await execFileAsync("ffmpeg", ffmpegArgs, { maxBuffer: 32 * 1024 * 1024 });

  const { stdout } = await execFileAsync("ffprobe", [
    "-v", "error", "-show_entries", "format=duration,size",
    "-show_entries", "stream=width,height,codec_type",
    "-of", "json", mp4Path,
  ]);
  const probe = JSON.parse(stdout);
  await rm(work, { recursive: true, force: true });
  console.log(
    `[${theme}] selesai: ${mp4Path} durasi ${Number(probe.format.duration).toFixed(1)} dtk, ` +
      `${(Number(probe.format.size) / 1024 / 1024).toFixed(1)} MB, musik ${musicPath ? "ikut" : "tidak"}`
  );
  return mp4Path;
}

// Di jaringan berproxy (mis. VM kantor), Chromium perlu proxy dari env.
const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy || "";
let proxy;
if (proxyUrl) {
  try {
    const u = new URL(proxyUrl);
    proxy = {
      server: `${u.protocol}//${u.host}`,
      ...(u.username ? { username: decodeURIComponent(u.username) } : {}),
      ...(u.password ? { password: decodeURIComponent(u.password) } : {}),
    };
  } catch { proxy = undefined; }
}

const browser = await chromium.launch({
  headless: true,
  ...(proxy && !opts.viaNodeFetch ? { proxy } : {}),
  ...(opts.executablePath ? { executablePath: opts.executablePath } : {}),
  args: ["--autoplay-policy=no-user-gesture-required", "--disable-dev-shm-usage", "--no-sandbox"],
});
try {
  for (const theme of themes) {
    await recordTheme(browser, theme);
  }
} finally {
  await browser.close();
}
