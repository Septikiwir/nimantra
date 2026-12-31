import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getSharedSupabaseClient } from "../lib/server-auth.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("getSharedSupabaseClient me-reuse instance client untuk url & key yang sama", () => {
  const c1 = getSharedSupabaseClient("https://example.supabase.co", "key-a");
  const c2 = getSharedSupabaseClient("https://example.supabase.co", "key-a");
  const c3 = getSharedSupabaseClient("https://example.supabase.co", "key-b");
  assert.equal(c1, c2);
  assert.notEqual(c1, c3);
});

test("auth server memakai cache token jangka pendek & singleton client", () => {
  const serverAuth = read("lib/server-auth.ts");
  assert.match(serverAuth, /verifiedTokenCache/);
  assert.match(serverAuth, /AUTH_USER_CACHE_TTL_MS/);
  assert.match(serverAuth, /getSharedSupabaseClient/);
  assert.match(read("lib/guest-submissions.ts"), /getSharedSupabaseClient/);
  assert.match(read("lib/guest-portal-server.ts"), /getSharedSupabaseClient/);
});

test("client dashboard melakukan deduplikasi /api/account/me & team claim non-blocking", () => {
  const accountClient = read("lib/account-client.ts");
  assert.match(accountClient, /fetchAccountOverview/);
  assert.match(accountClient, /inflightOverview/);
  assert.match(accountClient, /invalidateAccountCache/);

  for (const layoutPath of ["app/admin/AdminLayoutClient.tsx", "app/dashboard/DashboardLayoutClient.tsx"]) {
    const src = read(layoutPath);
    assert.match(src, /fetchAccountOverview/);
    assert.match(src, /ulemika:team-claimed:/);
    assert.doesNotMatch(src, /await fetch\("\/api\/account\/team\/claim"/);
  }
});

test("route list, analitik, dan tamu tidak mengunduh blob content utuh / select('*')", () => {
  const invList = read("app/api/admin/invitations/route.ts");
  assert.match(invList, /LIGHT_INVITATION_SELECT/);
  assert.match(invList, /bride_name:content->couple->bride->>shortName/);

  const analytics = read("app/api/admin/analytics/route.ts");
  assert.match(analytics, /ANALYTICS_INVITATION_SELECT/);
  assert.match(analytics, /bride_name:content->couple->bride->>shortName/);
  assert.match(analytics, /Promise\.all\(\[/);

  const guests = read("app/api/admin/guests/route.ts");
  assert.match(guests, /GUEST_INVITATION_SELECT/);
  assert.equal(guests.includes('.select("*")'), false);
  assert.match(guests, /"id, name, attendance, created_at"/);
  assert.match(guests, /"id, name, message, created_at"/);
});

test("endpoint berat admin & storage memakai agregasi SQL RPC + Promise.all paralel", () => {
  assert.match(read("lib/server-entitlements.ts"), /account_storage_summary/);
  assert.match(read("app/api/admin/users/route.ts"), /summarize_accounts_metrics/);
  assert.match(read("app/api/admin/users/funnel/route.ts"), /admin_funnel_summary/);
  assert.match(read("app/api/admin/users/[id]/route.ts"), /fetchOwnClaim\(auth\.supabase, id\),/);
});

test("halaman publik memakai unstable_cache & mutasi memicu revalidateTag", () => {
  const guestPage = read("app/[slug]/[template]/page.tsx");
  assert.match(guestPage, /unstable_cache/);
  assert.match(guestPage, /getSharedSupabaseClient/);
  assert.match(guestPage, /invitation:\$\{slug\}/);

  const landingServer = read("lib/landing-server.ts");
  assert.match(landingServer, /unstable_cache/);
  assert.match(landingServer, /"landing-content"/);

  assert.match(read("app/api/admin/landing/route.ts"), /revalidateTag\("landing-content", \{ expire: 0 \}\)/);
  assert.match(read("app/api/admin/landing/route.ts"), /revalidatePath\("\/sitemap\.xml"\)/);
  assert.match(read("app/api/admin/landing/revisions/route.ts"), /revalidatePath\("\/sitemap\.xml"\)/);
  assert.match(read("app/api/invitations/route.ts"), /revalidateTag\(`invitation:\$\{validated\.value\.slug\}`, "max"\)/);
  assert.match(read("app/api/invitations/[id]/route.ts"), /revalidateTag\(`invitation:\$\{ownedInvitation\.slug\}`, "max"\)/);
  assert.match(read("app/api/admin/orders/[id]/confirm/route.ts"), /revalidateTag\("invitations", "max"\)/);
  assert.match(read("app/api/webhooks/xendit/route.ts"), /revalidateTag\("invitations", "max"\)/);
});

test("migrasi SQL perf_optimization.sql membuat indeks parsial & RPC terkunci service_role", () => {
  const sql = read("supabase/perf_optimization.sql");
  assert.match(sql, /invitations_active_created_idx/);
  assert.match(sql, /invitations_owner_active_created_idx/);
  assert.match(sql, /storage_objects_account_status_bytes_idx/);
  for (const fn of [
    "account_storage_summary(uuid)",
    "summarize_accounts_metrics(uuid[])",
    "admin_funnel_summary()",
  ]) {
    const escaped = fn.replace(/[()[\]]/g, "\\$&");
    assert.match(sql, new RegExp(`revoke all on function public\\.${escaped}\\s+from public, anon, authenticated`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${escaped}\\s+to service_role`));
  }
});
