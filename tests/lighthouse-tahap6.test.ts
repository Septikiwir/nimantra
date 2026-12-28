import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Lighthouse Tahap 6 — kunci hasil.
 * Mengunci (1) angka anggaran bundle per route + penegakannya di CI
 * existing tanpa workflow baru, (2) ambang Lighthouse 5 halaman plan,
 * (3) dokumen workflow manual untuk pemilik repo, dan (4) invariant
 * paling kritis Tahap 1–5 dalam satu tempat (detailnya tetap di
 * tests/lighthouse-tahap{1,2,3,4-5}.test.ts). Menaikkan anggaran atau
 * melonggarkan ambang wajib mengubah test ini secara sadar di PR yang
 * sama, dengan alasan — tidak boleh longgar diam-diam.
 */
const read = (p: string) =>
  readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const readJson = (p: string) => JSON.parse(read(p));

test("anggaran bundle per route terkunci pada angka Tahap 4-5 + ruang wajar", () => {
  const config = readJson("perf-budget.config.json");
  const budgets = Object.fromEntries(
    config.routes.map((r: { route: string; anggaran: unknown }) => [
      r.route,
      r.anggaran,
    ]),
  );
  assert.deepEqual(budgets, {
    "/": { jsGzipKb: 238, cssGzipKb: 40 },
    "/katalog": { jsGzipKb: 238, cssGzipKb: 40 },
    "/demo/sogan-keraton": { jsGzipKb: 223, cssGzipKb: 46 },
    "/demo/v4": { jsGzipKb: 223, cssGzipKb: 46 },
    "/fizah-hanif": { jsGzipKb: 265, cssGzipKb: 27 },
  });
  // Anggaran tidak boleh di bawah angka terukur saat dikunci
  // (kalau tidak, CI langsung merah) dan tidak longgar berlebihan
  // (maksimal +15% dari terukur).
  for (const route of config.routes) {
    for (const key of ["jsGzipKb", "cssGzipKb"] as const) {
      assert.ok(
        route.anggaran[key] >= route.terukur[key],
        `${route.route} ${key} anggaran di bawah terukur`,
      );
      assert.ok(
        route.anggaran[key] <= route.terukur[key] * 1.15,
        `${route.route} ${key} anggaran terlalu longgar`,
      );
    }
  }
});

test("anggaran ditegakkan CI existing sesudah build, bukan di Vercel/lokal", () => {
  const pkg = readJson("package.json");
  assert.equal(pkg.scripts.postbuild, "node scripts/perf-budget.mjs --ci-only");
  assert.equal(pkg.scripts["perf:budget"], "node scripts/perf-budget.mjs");
  const script = read("scripts/perf-budget.mjs");
  // Hanya CI GitHub: env CI terisi DAN bukan Vercel (Vercel juga CI=1).
  assert.match(script, /process\.env\.CI && !process\.env\.VERCEL/);
  assert.match(script, /gzipSync/);
  assert.match(script, /process\.exit\(1\)/);
  // CI existing menjalankan npm run build pada PR — itulah gerbangnya;
  // tidak ada workflow baru yang dibutuhkan untuk anggaran ini.
  const ci = read(".github/workflows/ci.yml");
  assert.match(ci, /pull_request:/);
  assert.match(ci, /run: npm run build/);
});

test("Lighthouse: 5 halaman plan dengan ambang target plan", () => {
  const lhci = readJson(".lighthouserc.json");
  assert.deepEqual(lhci.ci.collect.url, [
    "https://ulemika.id/",
    "https://ulemika.id/katalog",
    "https://ulemika.id/demo/sogan-keraton",
    "https://ulemika.id/demo/v4",
    "https://ulemika.id/raymond-lusi/v4",
  ]);
  assert.equal(lhci.ci.collect.numberOfRuns, 3);
  const byPattern = Object.fromEntries(
    lhci.ci.assert.assertMatrix.map(
      (entry: { matchingUrlPattern: string; assertions: unknown }) => [
        entry.matchingUrlPattern,
        entry.assertions,
      ],
    ),
  );
  const perf = (pattern: string) =>
    byPattern[pattern]["categories:performance"][1].minScore;
  const lcp = (pattern: string) =>
    byPattern[pattern]["largest-contentful-paint"][1].maxNumericValue;
  const tbt = (pattern: string) =>
    byPattern[pattern]["total-blocking-time"][1].maxNumericValue;
  const patterns = Object.keys(byPattern);
  assert.equal(patterns.length, 4);
  const [home, katalog, demoBaru, v4] = patterns;
  assert.deepEqual([perf(home), lcp(home), tbt(home)], [0.9, 2500, 200]);
  assert.deepEqual([perf(katalog), lcp(katalog), tbt(katalog)], [0.85, 2500, 300]);
  assert.deepEqual([perf(demoBaru), lcp(demoBaru), tbt(demoBaru)], [0.85, 2500, 300]);
  assert.deepEqual([perf(v4), lcp(v4), tbt(v4)], [0.75, 3500, 400]);
  for (const pattern of patterns) {
    assert.equal(
      byPattern[pattern]["cumulative-layout-shift"][1].maxNumericValue,
      0.1,
      pattern,
    );
    assert.equal(byPattern[pattern]["categories:performance"][0], "error");
  }
  // Marketing: Accessibility/Best Practices/SEO >= 95 sebagai error.
  for (const pattern of [home, katalog]) {
    for (const category of [
      "categories:accessibility",
      "categories:best-practices",
      "categories:seo",
    ]) {
      assert.deepEqual(
        byPattern[pattern][category].slice(0, 1),
        ["error"],
        `${pattern} ${category}`,
      );
      assert.equal(byPattern[pattern][category][1].minScore, 0.95);
    }
  }
  // Laporan tidak diunggah ke penyimpanan publik (ada undangan live).
  assert.equal(lhci.ci.upload.target, "filesystem");
});

test("dokumen workflow manual lengkap untuk pemilik repo", () => {
  const doc = read("docs/lighthouse-ci-workflow.md");
  assert.match(doc, /\.github\/workflows\/lighthouse\.yml/);
  assert.match(doc, /treosh\/lighthouse-ci-action@v12/);
  assert.match(doc, /configPath: \.\/\.lighthouserc\.json/);
  assert.match(doc, /cron: "0 19 \* \* 0"/);
  assert.match(doc, /workflow_dispatch:/);
  assert.match(doc, /Run workflow/);
});

test("invariant kritis Tahap 1-5 tetap terkunci", () => {
  // Tahap 1: homepage tidak menyeret katalog template secara statis.
  const landing = read("app/LandingClient.tsx");
  assert.doesNotMatch(landing, /from "\.\/CatalogPreview"/);
  // Tahap 5: shell landing server component, tanpa framer-motion.
  assert.doesNotMatch(landing, /^"use client";/m);
  assert.doesNotMatch(landing, /from "framer-motion"/);
  // Tahap 2: CSS template tidak di globals homepage.
  assert.ok(!read("app/globals.css").includes(".opening-screen"));
  // Tahap 3: video hero V1/V4 preload none + poster.
  for (const p of ["components/TemplateV1.tsx", "components/TemplateV4.tsx"]) {
    const src = read(p);
    assert.ok(src.includes('preload="none"'), p);
    assert.ok(!src.includes('preload="metadata"'), p);
  }
  // Tahap 4: QR + html-to-image dynamic, gtag hanya setelah aksi pertama.
  for (const p of [
    "components/TemplateV1.tsx",
    "components/TemplateV4.tsx",
    "components/templates/InvitationEngine.tsx",
  ]) {
    const src = read(p);
    assert.doesNotMatch(src, /from "qrcode\.react"/, p);
    assert.doesNotMatch(src, /from "html-to-image"/, p);
  }
  assert.match(read("app/GoogleAnalytics.tsx"), /!interacted/);
  // Tahap 5: ucapan diambil saat section RSVP mendekati viewport.
  assert.match(
    read("components/templates/InvitationEngine.tsx"),
    /rootMargin: "800px 0px"/,
  );
});
