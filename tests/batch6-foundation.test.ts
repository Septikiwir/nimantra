import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("boundary error/loading/404 ada dan berbahasa pengguna", () => {
  for (const path of ["app/error.tsx", "app/global-error.tsx", "app/not-found.tsx", "app/loading.tsx"]) {
    assert.ok(read(path).length > 100, path);
  }
  assert.match(read("app/error.tsx"), /Coba Lagi/);
  assert.match(read("app/not-found.tsx"), /Halaman tidak ditemukan/);
});

test("observability menyaring kunci sensitif dan tidak melempar", () => {
  const source = read("lib/observability.ts");
  assert.match(source, /SENSITIVE_KEY/);
  assert.match(source, /ALERT_WEBHOOK_URL/);
  assert.match(source, /AbortSignal\.timeout\(3000\)/);
  assert.match(read("instrumentation.ts"), /onRequestError/);
});

test("cron dan webhook pembayaran melaporkan kegagalan", () => {
  assert.match(read("app/api/cron/notifications/route.ts"), /cron\.notifications\.failed/);
  assert.match(read("app/api/webhooks/xendit/route.ts"), /xendit\.webhook\.failed/);
  // Payload mentah webhook tidak boleh ikut ke alert.
  assert.doesNotMatch(read("app/api/webhooks/xendit/route.ts"), /reportServerError\([^)]*body/);
});

test("cron notifikasi dipaginasi urutan stabil, bukan 500 teratas", () => {
  const source = read("lib/server-notifications.ts");
  assert.match(source, /\.order\("user_id", \{ ascending: true \}\)/);
  assert.match(source, /\.range\(from, from \+ pageSize - 1\)/);
  assert.doesNotMatch(source, /order\("updated_at", \{ ascending: false \}\)\s*\n\s*\.limit\(limit \+ 1\)/);
});

test("analitik agregasi di SQL dengan fallback jujur", () => {
  const route = read("app/api/admin/analytics/route.ts");
  assert.match(route, /rpc\("analytics_guest_counts"/);
  assert.match(route, /p_owner_id: superAdmin \? null : workspace\.ownerId/);
  const sql = read("supabase/batch6_foundation.sql");
  assert.match(sql, /analytics_guest_counts/);
  assert.match(sql, /group by r\.invitation_slug/);
  assert.match(sql, /revoke all on function public\.analytics_guest_counts\(uuid\)\s*\n\s*from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.analytics_guest_counts\(uuid\)\s*\n\s*to service_role/);
});

test("baseline tabel inti + manifest urutan SQL ada", () => {
  const sql = read("supabase/batch6_foundation.sql");
  for (const table of ["invitations", "rsvp", "wishes"]) {
    assert.match(sql, new RegExp(`create table if not exists public\\.${table}`));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  const manifest = read("supabase/README.md");
  assert.match(manifest, /accounts_foundation\.sql/);
  assert.match(manifest, /batch6_foundation\.sql/);
  assert.match(manifest, /bukan dump struktur produksi/);
});
