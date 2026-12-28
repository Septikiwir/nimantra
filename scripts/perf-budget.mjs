#!/usr/bin/env node
/**
 * Anggaran performa per route — Lighthouse Tahap 6 (kunci hasil).
 *
 * Mengukur JS/CSS awal (gzip) yang dirujuk HTML setiap route di
 * perf-budget.config.json, lalu gagal (exit 1) bila melewati anggaran.
 * Route ter-prerender dibaca dari HTML hasil build (.next/server/app);
 * route dinamis (demo) diambil dari server lokal hasil build yang sama
 * (next start sesaat), karena HTML-nya tidak ada di .next.
 *
 * Penegakan otomatis: package.json "postbuild" menjalankan script ini
 * dengan --ci-only sesudah `next build`. Mode itu hanya menegakkan di
 * CI GitHub (env CI terisi DAN bukan Vercel): build Production Vercel
 * tidak ikut gagal karena anggaran, dan build lokal biasa tidak
 * terganggu. Di CI existing (.github/workflows/ci.yml, tanpa workflow
 * baru) langkah Build menjalankan `npm run build`, jadi anggaran ini
 * benar-benar menjadi gerbang PR.
 *
 * Manual: `npm run build && npm run perf:budget`
 * Uji negatif: PERF_BUDGET_CONFIG=<config-ketat.json> npm run perf:budget
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ciOnly = process.argv.includes("--ci-only");

if (ciOnly && !(process.env.CI && !process.env.VERCEL)) {
  // Bukan CI GitHub (lokal / Vercel): jangan tegakkan, jangan ganggu build.
  process.exit(0);
}

const configPath = process.env.PERF_BUDGET_CONFIG
  ? resolve(process.env.PERF_BUDGET_CONFIG)
  : join(root, "perf-budget.config.json");
const config = JSON.parse(readFileSync(configPath, "utf8"));

const kb = (bytes) => bytes / 1024;
const fmt = (value) => value.toFixed(1).padStart(6);

/** JS/CSS awal dari HTML: semua rujukan /_next/static/*.js|css unik. */
function measureHtml(html) {
  const refs = [
    ...new Set(
      [...html.matchAll(/\/_next\/(static\/[^"'\\ ]+?\.(?:js|css))/g)].map(
        (m) => m[1],
      ),
    ),
  ];
  let js = 0;
  let css = 0;
  for (const ref of refs) {
    const file = join(root, ".next", ref);
    if (!existsSync(file)) {
      throw new Error(`aset dirujuk HTML tapi tidak ada di build: ${ref}`);
    }
    const gz = gzipSync(readFileSync(file), { level: 9 }).length;
    if (ref.endsWith(".js")) js += gz;
    else css += gz;
  }
  return { jsGzipKb: kb(js), cssGzipKb: kb(css) };
}

async function fetchRouteHtml(port, url) {
  const res = await fetch(`http://127.0.0.1:${port}${url}`);
  if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
  return res.text();
}

/** Jalankan `next start` sesaat untuk route dinamis, lalu matikan. */
async function withServer(fn) {
  const port = Number(process.env.PERF_BUDGET_PORT || 3217);
  const nextBin = join(root, "node_modules/next/dist/bin/next");
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"],
    { cwd: root, env: process.env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let serverLog = "";
  child.stdout.on("data", (d) => (serverLog += d));
  child.stderr.on("data", (d) => (serverLog += d));
  try {
    const deadline = Date.now() + 60_000;
    for (;;) {
      if (child.exitCode !== null) {
        throw new Error(`next start berhenti dini:\n${serverLog}`);
      }
      try {
        await fetchRouteHtml(port, "/demo/v4");
        break;
      } catch {
        if (Date.now() > deadline) {
          throw new Error(`server lokal tidak siap 60 detik:\n${serverLog}`);
        }
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    return await fn(port);
  } finally {
    child.kill("SIGTERM");
  }
}

async function main() {
  if (!existsSync(join(root, ".next/server/app/index.html"))) {
    throw new Error("hasil build .next tidak ditemukan; jalankan npm run build dulu");
  }
  const dynamic = config.routes.filter((r) => r.url);
  const dynamicHtml = new Map();
  if (dynamic.length > 0) {
    await withServer(async (port) => {
      for (const route of dynamic) {
        dynamicHtml.set(route.route, await fetchRouteHtml(port, route.url));
      }
    });
  }

  let failed = false;
  console.log("Anggaran performa per route (JS/CSS awal, gzip KB)");
  console.log("route                    JS terukur/anggaran   CSS terukur/anggaran");
  for (const route of config.routes) {
    const html = route.html
      ? readFileSync(join(root, route.html), "utf8")
      : dynamicHtml.get(route.route);
    const measured = measureHtml(html);
    const jsOver = measured.jsGzipKb > route.anggaran.jsGzipKb;
    const cssOver = measured.cssGzipKb > route.anggaran.cssGzipKb;
    if (jsOver || cssOver) failed = true;
    console.log(
      `${route.route.padEnd(24)} ${fmt(measured.jsGzipKb)}/${route.anggaran.jsGzipKb}` +
        `${jsOver ? "  MELEWATI" : ""}          ${fmt(measured.cssGzipKb)}/${route.anggaran.cssGzipKb}` +
        `${cssOver ? "  MELEWATI" : ""}`,
    );
  }
  if (failed) {
    console.error(
      "\nGAGAL: ada route melewati anggaran perf-budget.config.json. " +
        "Kecilkan bundle route itu, atau naikkan anggaran secara sadar " +
        "di config + tests/lighthouse-tahap6.test.ts dengan alasan di PR.",
    );
    process.exit(1);
  }
  console.log("\nLulus: semua route di dalam anggaran.");
}

main().catch((error) => {
  console.error(`GAGAL anggaran performa: ${error.message}`);
  process.exit(1);
});
