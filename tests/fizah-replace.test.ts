import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import {
  FIZAH_CLEAN_BYTES,
  FIZAH_CLEAN_SET,
  REPLACE_CONFIRM,
  planReplace,
  validateReplaceRequest,
} from "../lib/fizah-replace.ts";

// Replace fizah-hanif sekali pakai (2026-12-28): manifest harus sama
// persis set bersih repo, hapus hanya file lama di luar manifest,
// apply wajib confirm, endpoint+panel hanya super_admin.

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("manifest sama persis set bersih public/fizah-hanif 31 file", () => {
  const base = new URL("../public/fizah-hanif/", import.meta.url).pathname;
  const found: { path: string; bytes: number; sha256: string }[] = [];
  const walk = (dir: string, prefix: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full, `${prefix}${name}/`);
      else {
        const data = readFileSync(full);
        found.push({
          path: `fizah-hanif/${prefix}${name}`,
          bytes: data.length,
          sha256: createHash("sha256").update(data).digest("hex"),
        });
      }
    }
  };
  walk(base, "");
  found.sort((a, b) => (a.path < b.path ? -1 : 1));
  assert.deepEqual(found, FIZAH_CLEAN_SET);
  assert.equal(FIZAH_CLEAN_SET.length, 31);
  assert.equal(FIZAH_CLEAN_BYTES, 17_973_793);
});

test("rencana: hapus hanya file lama fizah di luar manifest", () => {
  const plan = planReplace([
    { path: "fizah-hanif/1.webp", bytes: FIZAH_CLEAN_SET[0].bytes },
    { path: "fizah-hanif/hero-video.mp4", bytes: 99_000_000 },
    { path: "fizah-hanif/lama-1.webp", bytes: 1_000 },
    { path: "fizah-hanif/gallery/lama-2.webp", bytes: 2_000 },
    { path: "raymond-lusi/gallery/a.webp", bytes: 3_000 },
  ]);
  assert.equal(plan.oldFiles, 4);
  assert.deepEqual(
    plan.deleteOld.map((f) => f.path),
    ["fizah-hanif/gallery/lama-2.webp", "fizah-hanif/lama-1.webp"]
  );
  assert.equal(plan.sameSize.length, 1);
  assert.equal(plan.upload.length, 30);
});

test("apply wajib confirm dan cursor dalam rentang manifest", () => {
  assert.equal(validateReplaceRequest({ mode: "dry-run" }).ok, true);
  assert.equal(validateReplaceRequest({ mode: "apply" }).ok, false);
  assert.deepEqual(
    validateReplaceRequest({ mode: "apply", confirm: REPLACE_CONFIRM, cursor: 31 }),
    { ok: true, mode: "apply", cursor: 31 }
  );
  assert.equal(
    validateReplaceRequest({ mode: "apply", confirm: REPLACE_CONFIRM, cursor: 32 }).ok,
    false
  );
  assert.equal(
    validateReplaceRequest({ mode: "apply", confirm: REPLACE_CONFIRM, cursor: -1 }).ok,
    false
  );
});

test("endpoint super_admin dan panel terpasang di atas panel salin", () => {
  const route = read("app/api/admin/storage/replace-fizah-hanif/route.ts");
  assert.match(route, /requireSuperAdmin/);
  assert.match(route, /maxDuration = 60/);
  const settings = read("app/admin/settings/page.tsx");
  assert.ok(
    settings.indexOf("<FizahReplacePanel />") <
      settings.indexOf("<MediaCopyR2Panel />")
  );
  const server = read("lib/server-fizah-replace.ts");
  // Hapus hanya setelah verifikasi penuh kedua backend.
  assert.ok(server.indexOf("verifyCleanSet") < server.indexOf("bucket.remove"));
  assert.match(server, /upsert: true/);
});

test("semua referensi /fizah-hanif live/demo/katalog ada di manifest", () => {
  // Audit 2026-12-28: halaman live, demo V1, katalog, dan demo
  // versi-baru memakai media V1 dari public/fizah-hanif. Tidak boleh
  // ada referensi file lama di luar set bersih yang akan dihapus.
  const out = execSync(
    "grep -rEoh '/fizah-hanif/[A-Za-z0-9_./-]+' app components lib --include='*.ts' --include='*.tsx' || true",
    { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" }
  );
  const refs = [...new Set(out.split("\n").filter(Boolean))]
    .filter((ref) => /\.(webp|jpg|jpeg|png|mp4|m4a)$/.test(ref));
  assert.ok(refs.length >= 25, `referensi ditemukan: ${refs.length}`);
  const manifest = new Set(FIZAH_CLEAN_SET.map((f) => `/${f.path}`));
  for (const ref of refs) {
    assert.ok(manifest.has(ref), `referensi di luar set bersih: ${ref}`);
  }
});
